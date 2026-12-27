//REZERVASYON OLUŞTURMA
import {
    Injectable,
} from '@nestjs/common';

import {
    ReservationOutboxEventType,
    ReservationStatus,
    VehicleCurrency,
} from '../../../generated/prisma/client.js';

import type {
    Prisma,
} from '../../../generated/prisma/client.js';

import {
    PrismaService,
} from '../../prisma/prisma.service.js';

import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

import type {
    CreateReservationDto,
} from './dto/create-reservation.dto.js';

import {
    ReservationCatalogLockService,
} from './reservation-catalog-lock.service.js';

import {
    ReservationPreparationService,
} from './reservation-preparation.service.js';

import {
    ReservationIdempotencyService,
} from './reservation-idempotency.service.js';

import {
    TrackingCodeCryptoService,
} from './tracking-code-crypto.service.js';

import {
    generateTrackingCode,
    normalizeTrackingCode,
} from './tracking-code.js';

import {
    ReservationOutboxProducer,
} from '../outbox/reservation-outbox.producer.js';

import {
    ReservationOutboxCryptoService,
} from '../outbox/reservation-outbox-crypto.service.js';


export const MAX_TRACKING_CODE_ATTEMPTS = 3;

//Müşteriye döndüreceğimiz başarılı responseun yapısı
export type ReservationCreateResponse = {

    reservation: {
        id: string;
        trackingCode: string;
        status: 'PENDING';

        vehicle: {
            make: string;
            model: string;
        };

        pickup: {
            locationName: string;
            at: string;
        };

        return: {
            locationName: string;
            at: string;
        };

        pricing: {
            rentalDays: number;
            vehicleTotal: string;
            extrasTotal: string;
            rentalTotal: string;
            depositAmount: string | null;
            currency: VehicleCurrency;
        };
    };

    emailNotification: {
        status: 'QUEUED';
    };
};

//Rezervasyon hazırlama tipi
type PreparedReservation = Awaited<
    ReturnType<
        ReservationPreparationService['prepare']
    >
>;


function isRecord(
    value: unknown,
): value is Record<string, unknown> {

    return (
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value)
    );
}


function isMoney(
    value: unknown,
): value is string {

    return (
        typeof value === 'string' &&
        /^(?:0|[1-9]\d{0,9})\.\d{2}$/.test(value)
    );
}


function isIsoInstant(
    value: unknown,
): value is string {

    if (typeof value !== 'string') {
        return false;
    }

    const date = new Date(value);

    return (
        Number.isFinite(date.getTime()) &&
        date.toISOString() === value
    );
}


function isCurrency(
    value: unknown,
): value is VehicleCurrency {

    return Object.values(VehicleCurrency).some(
        (currency) => currency === value,
    );
}


@Injectable()
export class ReservationCreateService {

    constructor(
        private readonly prisma:
            PrismaService,

        private readonly idempotency:
            ReservationIdempotencyService,

        private readonly catalogLock:
            ReservationCatalogLockService,

        private readonly preparation:
            ReservationPreparationService,

        private readonly trackingCrypto:
            TrackingCodeCryptoService,

        private readonly outboxProducer:
            ReservationOutboxProducer,

        private readonly outboxCrypto:
            ReservationOutboxCryptoService,
    ) { }


    async create(
        tenantId: string,
        rawKey: unknown,  //clienttan gelen idempotency key
        dto: CreateReservationDto,  //doğrulanmış rezervasyon isteği
    ): Promise<ReservationCreateResponse> {

        return this.prisma.$transaction(

            async (tx) => {
                //Tüm rezervasyon işlemleri
                const idempotencyResult =
                    await this.idempotency.lockAndRead(
                        tx,
                        tenantId,
                        rawKey,
                        dto,
                    );

                const tenant =
                    await this.catalogLock.lockTenant(
                        tx,
                        tenantId,
                    );

                //Aynı rezervasyon daha önce başarıyla oluşturulduysa sadece önceki başarılı yanıt döndürülür
                if (idempotencyResult.kind === 'replay') {
                    return this.readReplayResponse(
                        idempotencyResult.responseJson,
                    );
                }

                const prepared =
                    await this.preparation.prepare(
                        tx,
                        tenant,
                        dto,
                    );

                const customer = await tx.customer.create({
                    data: {
                        tenantId,

                        firstName:
                            dto.customer.firstName,

                        lastName:
                            dto.customer.lastName,

                        phone:
                            dto.customer.phone,

                        email:
                            dto.customer.email,

                        dateOfBirth: new Date(
                            `${dto.customer.dateOfBirth}T00:00:00.000Z`,
                        ),
                    },

                    select: {
                        id: true,
                    },
                });

                //createPendingReservation:yeni takip kodu üretir,HMAC hashini hesaplar,rezervasyonu pending durumunda oluşturur
                const {
                    reservationId,
                    trackingCode,
                } = await this.createPendingReservation(
                    tx,
                    tenantId,
                    customer.id,
                    dto,
                    prepared,
                );

                if (prepared.extraLines.length > 0) {

                    await tx.reservationExtra.createMany({
                        data: prepared.extraLines.map(
                            (extra) => ({
                                tenantId,
                                reservationId,

                                extraServiceId:
                                    extra.extraServiceId,

                                nameSnapshot:
                                    extra.nameSnapshot,

                                pricingTypeSnapshot:
                                    extra.pricingTypeSnapshot,

                                unitPriceSnapshot:
                                    extra.unitPriceSnapshot,

                                currencySnapshot:
                                    extra.currencySnapshot,

                                quantity:
                                    extra.quantity,

                                totalPrice:
                                    extra.totalPrice,
                            }),
                        ),
                    });
                }
                //Müşteriye rezervasyon oluşturulduğuna dair eposta gönderilmesi için event oluşturur. Takip kodu şifrelenir
                await this.outboxProducer.enqueueCreatedCustomer(
                    tx,
                    {
                        tenantId,
                        reservationId,

                        recipientEmail:
                            dto.customer.email,

                        trackingCode,
                    },
                    this.outboxCrypto,
                );
                //Şirket yöneticisine yeni rezervasyon bildirimi göndermek için ikinci eventi oluşturur
                await this.outboxProducer.enqueue(
                    tx,
                    {
                        tenantId,
                        reservationId,

                        recipientEmail:
                            tenant.adminEmail,

                        eventType:
                            ReservationOutboxEventType.CREATED_TENANT,
                    },
                );
                const response = this.buildResponse(
                    reservationId,
                    trackingCode,
                    prepared,
                );

                await this.idempotency.persistCompletedResponse(
                    tx,
                    idempotencyResult,
                    reservationId,
                    JSON.stringify(response),
                );

                return response;
            },

            {
                isolationLevel: 'ReadCommitted',

                maxWait: 5000,

                timeout: 15000,
            },
        );
    }


    private async createPendingReservation(
        tx: Prisma.TransactionClient,
        tenantId: string,
        customerId: string,
        dto: CreateReservationDto,
        prepared: PreparedReservation,
    ): Promise<{
        reservationId: string;
        trackingCode: string;
    }> {

        for (
            let attempt = 0;
            attempt < MAX_TRACKING_CODE_ATTEMPTS;
            attempt++
        ) {

            const trackingCode =
                generateTrackingCode();

            const {
                trackingCodeHash,
                trackingKeyVersion,
            } = this.trackingCrypto.createTrackingCodeHash(
                trackingCode,
            );

            const reservations =
                await tx.reservation.createManyAndReturn({
                    data: {
                        tenantId,
                        customerId,

                        vehicleId:
                            prepared.vehicle.id,

                        pickupLocationId:
                            prepared.pickupLocation.id,

                        returnLocationId:
                            prepared.returnLocation.id,

                        pickupAt:
                            prepared.pickupAt,

                        returnAt:
                            prepared.returnAt,

                        status:
                            ReservationStatus.PENDING,

                        trackingCodeHash,

                        trackingKeyVersion,

                        flightNumber:
                            dto.flightNumber ?? null,

                        customerFirstNameSnapshot:
                            dto.customer.firstName,

                        customerLastNameSnapshot:
                            dto.customer.lastName,

                        customerPhoneSnapshot:
                            dto.customer.phone,

                        customerEmailSnapshot:
                            dto.customer.email,

                        vehicleMakeSnapshot:
                            prepared.vehicle.make,

                        vehicleModelSnapshot:
                            prepared.vehicle.model,

                        vehiclePlateSnapshot:
                            prepared.vehicle.plate,

                        vehicleCategorySnapshot:
                            prepared.vehicle.category,

                        pickupLocationNameSnapshot:
                            prepared.pickupLocation.name,

                        pickupLocationAddressSnapshot:
                            prepared.pickupLocation.address,

                        returnLocationNameSnapshot:
                            prepared.returnLocation.name,

                        returnLocationAddressSnapshot:
                            prepared.returnLocation.address,

                        rentalDays:
                            prepared.quote.rentalDays,

                        dailyPriceSnapshot:
                            prepared.quote.dailyPrice,

                        vehicleTotal:
                            prepared.quote.vehicleTotal,

                        extrasTotal:
                            prepared.quote.extrasTotal,

                        rentalTotal:
                            prepared.quote.rentalTotal,

                        depositAmountSnapshot:
                            prepared.quote.depositAmount,

                        currency:
                            prepared.quote.currency,
                    },

                    skipDuplicates: true,

                    select: {
                        id: true,
                    },
                });

            const reservation = reservations[0];

            if (reservation) {

                return {
                    reservationId: reservation.id,
                    trackingCode,
                };
            }
        }

        throw new PublicApiException(
            PublicErrorCode.INTERNAL_ERROR,
        );
    }

    //İlk başarılı rezervasyon yanıtını oluşturur
    private buildResponse(
        reservationId: string,
        trackingCode: string,
        prepared: PreparedReservation,
    ): ReservationCreateResponse {

        return {

            reservation: {
                id: reservationId,

                trackingCode,

                status: 'PENDING',

                vehicle: {
                    make: prepared.vehicle.make,

                    model: prepared.vehicle.model,
                },

                pickup: {
                    locationName:
                        prepared.pickupLocation.name,

                    at:
                        prepared.pickupAt.toISOString(),
                },

                return: {
                    locationName:
                        prepared.returnLocation.name,

                    at:
                        prepared.returnAt.toISOString(),
                },

                pricing: {
                    rentalDays:
                        prepared.quote.rentalDays,

                    vehicleTotal:
                        prepared.quote.vehicleTotal,

                    extrasTotal:
                        prepared.quote.extrasTotal,

                    rentalTotal:
                        prepared.quote.rentalTotal,

                    depositAmount:
                        prepared.quote.depositAmount,

                    currency:
                        prepared.quote.currency,
                },
            },

            emailNotification: {
                status: 'QUEUED',
            },
        };
    }

    //Daha önce şifreli biçimde saklanmış ve şifresi çözülmüş JSON verisini doğrular
    private readReplayResponse(
        responseJson: string,
    ): ReservationCreateResponse {

        let value: unknown;

        try {

            value = JSON.parse(responseJson) as unknown;

        } catch {

            throw new PublicApiException(
                PublicErrorCode.INTERNAL_ERROR,
            );
        }

        if (
            !isRecord(value) ||
            !isRecord(value.reservation) ||
            !isRecord(value.emailNotification)
        ) {

            throw new PublicApiException(
                PublicErrorCode.INTERNAL_ERROR,
            );
        }

        const reservation = value.reservation;

        const notification =
            value.emailNotification;

        const {
            vehicle,
            pickup,
            return: returnLocation,
            pricing,
        } = reservation;

        if (
            typeof reservation.id !== 'string' ||
            reservation.id.length === 0 ||

            typeof reservation.trackingCode !== 'string' ||
            normalizeTrackingCode(
                reservation.trackingCode,
            ) === null ||

            reservation.status !== 'PENDING' ||

            !isRecord(vehicle) ||
            typeof vehicle.make !== 'string' ||
            typeof vehicle.model !== 'string' ||

            !isRecord(pickup) ||
            typeof pickup.locationName !== 'string' ||
            !isIsoInstant(pickup.at) ||

            !isRecord(returnLocation) ||
            typeof returnLocation.locationName !== 'string' ||
            !isIsoInstant(returnLocation.at) ||

            !isRecord(pricing) ||
            typeof pricing.rentalDays !== 'number' ||
            !Number.isSafeInteger(pricing.rentalDays) ||
            pricing.rentalDays < 1 ||
            pricing.rentalDays > 90 ||

            !isMoney(pricing.vehicleTotal) ||
            !isMoney(pricing.extrasTotal) ||
            !isMoney(pricing.rentalTotal) ||

            (
                pricing.depositAmount !== null &&
                !isMoney(pricing.depositAmount)
            ) ||

            !isCurrency(pricing.currency) ||

            notification.status !== 'QUEUED'
        ) {

            throw new PublicApiException(
                PublicErrorCode.INTERNAL_ERROR,
            );
        }

        return {

            reservation: {
                id: reservation.id,

                trackingCode:
                    reservation.trackingCode,

                status: 'PENDING',

                vehicle: {
                    make: vehicle.make,

                    model: vehicle.model,
                },

                pickup: {
                    locationName:
                        pickup.locationName,

                    at: pickup.at,
                },

                return: {
                    locationName:
                        returnLocation.locationName,

                    at: returnLocation.at,
                },

                pricing: {
                    rentalDays:
                        pricing.rentalDays,

                    vehicleTotal:
                        pricing.vehicleTotal,

                    extrasTotal:
                        pricing.extrasTotal,

                    rentalTotal:
                        pricing.rentalTotal,

                    depositAmount:
                        pricing.depositAmount,

                    currency:
                        pricing.currency,
                },
            },

            emailNotification: {
                status: 'QUEUED',
            },
        };
    }
}