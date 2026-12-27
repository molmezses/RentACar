//Rezervasyon oluşturulmadan önce gerekli tüm kontrolleri yapma
import {
    BadRequestException,
    ConflictException,
    Injectable,
} from '@nestjs/common';

import {
    FleetStatus,
} from '../../../generated/prisma/client.js';

import type {
    Prisma,
} from '../../../generated/prisma/client.js';

import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

import {
    AvailabilityService,
} from '../availability/availability.service.js';

import {
    PricingService,
} from '../pricing/pricing.service.js';

import {
    parseReservationDateRange,
} from '../utils/parse-reservation-date-range.js';

import {
    calculateRentalDays,
} from '../pricing/calculate-rental-days.js';

import type {
    CreateReservationDto,
} from './dto/create-reservation.dto.js';

import {
    ReservationCatalogLockService,
} from './reservation-catalog-lock.service.js';

import type {
    LockedReservationTenant,
} from './reservation-catalog-lock.service.js';

import {
    assertCustomerAge,
} from './validate-customer-age.js';

import {
    verifyReservationQuoteIdentity,
    assertReservationQuotePrice,
} from './reservation-quote-validation.js';


@Injectable()
export class ReservationPreparationService {

    constructor(
        //catalogLog:ilgili veritabanı kayıtlarını kilitler
        private readonly catalogLock:
            ReservationCatalogLockService,
        //availability:lokasyon ve müsaitlik kurallarını yönetir
        private readonly availability:
            AvailabilityService,
        //pricing:fiyatlandırma ve ek hizmet hesaplamlarını yapar
        private readonly pricing:
            PricingService,
    ) {}

    //Rezervasyon oluşturulabilmesi için gerekli bütün doğrulamaları gerçekleştirip kullanılacak verileri hazırla
    async prepare(
        tx: Prisma.TransactionClient, //aktif rezervasyon transactionu
        tenant: LockedReservationTenant, //Önceden doğrulanmış ve kilitlenmiş şirket bilgileri
        dto: CreateReservationDto, //müşterinin gönderdiği rezervasyon bilgileri
    ) {

        const tenantId = tenant.tenantId;

        await this.catalogLock.lockCatalog(
            tx,
            tenantId,
            dto,
        );

        const {
            pickupLocation,
            returnLocation,
        } = await this.loadLocations(
            tx,
            tenantId,
            dto,
        );

        //Timezone belirleme
        const pickupTimeZone =
            pickupLocation.timeZone ??
            tenant.timeZone;

        const returnTimeZone =
            returnLocation.timeZone ??
            tenant.timeZone;
        //Tarih doğrulama
        const {
            pickupAt,
            returnAt,
        } = this.validateDateRange(
            dto.pickupAt,
            dto.returnAt,
            pickupTimeZone,
            returnTimeZone,
        );

        //Yaş doğrulama
        assertCustomerAge(
            dto.customer.dateOfBirth,
            pickupAt,
            pickupTimeZone,
        );

        const extras = (dto.extras ?? []).map(
            (extra) => ({
                extraServiceId: extra.extraServiceId,
                quantity: extra.quantity,
            }),
        );

        const quotePayload =
            verifyReservationQuoteIdentity(
                dto.quoteToken,
                {
                    tenantId,

                    vehicleId: dto.vehicleId,

                    pickupLocationId:
                        dto.pickupLocationId,

                    returnLocationId:
                        dto.returnLocationId,

                    pickupAt:
                        pickupAt.toISOString(),

                    returnAt:
                        returnAt.toISOString(),

                    extras,
                },
            );
        //Fiyatı yeniden hesaplama
        const {
            quote,
            extraLines,
        } = await this.calculateCurrentQuote(
            tx,
            tenantId,
            dto.vehicleId,
            pickupAt,
            returnAt,
            extras,
        );

        assertReservationQuotePrice(
            quotePayload,
            quote,
        );

        //araç bilgilerinin alınması
        const vehicle = await tx.vehicle.findFirst({
            where: {
                id: dto.vehicleId,
                tenantId,
                fleetStatus: FleetStatus.ACTIVE,
            },
            select: {
                id: true,
                make: true,
                model: true,
                plate: true,
                category: true,
            },
        });

        if (!vehicle) {

            throw new PublicApiException(
                PublicErrorCode.RESERVATION_CONFLICT,
            );
        }

        if (pickupAt.getTime() <= Date.now()) {

            throw new PublicApiException(
                PublicErrorCode.INVALID_DATE_RANGE,
            );
        }

        return {
            pickupAt,
            returnAt,
            pickupLocation,
            returnLocation,
            vehicle,
            quote,
            extraLines,
        };
    }


    private async loadLocations(
        tx: Prisma.TransactionClient,
        tenantId: string,
        dto: CreateReservationDto,
    ) {

        try {

            return await this.availability.validateLocations(
                tenantId,
                dto.pickupLocationId,
                dto.returnLocationId,
                tx,
            );

        } catch (error) {

            if (error instanceof BadRequestException) {

                throw new PublicApiException(
                    PublicErrorCode.VALIDATION_ERROR,
                );
            }

            throw error;
        }
    }


    private validateDateRange(
        pickupAtInput: string,
        returnAtInput: string,
        pickupTimeZone: string,
        returnTimeZone: string,
    ): {
        pickupAt: Date;
        returnAt: Date;
    } {

        try {

            const range = parseReservationDateRange(
                pickupAtInput,
                returnAtInput,
                pickupTimeZone,
                returnTimeZone,
            );

            calculateRentalDays(
                range.pickupAt,
                range.returnAt,
            );

            if (
                range.pickupAt.getTime() <= Date.now()
            ) {

                throw new BadRequestException(
                    'Pickup date must be in the future.',
                );
            }

            return range;

        } catch {

            throw new PublicApiException(
                PublicErrorCode.INVALID_DATE_RANGE,
            );
        }
    }


    private async calculateCurrentQuote(
        tx: Prisma.TransactionClient,
        tenantId: string,
        vehicleId: string,
        pickupAt: Date,
        returnAt: Date,
        extras: Array<{
            extraServiceId: string;
            quantity: number;
        }>,
    ) {

        try {

            return await this.pricing.calculateQuoteDetails(
                tenantId,
                vehicleId,
                pickupAt,
                returnAt,
                extras,
                tx,
            );

        } catch (error) {

            if (error instanceof ConflictException) {

                throw new PublicApiException(
                    PublicErrorCode.RESERVATION_CONFLICT,
                );
            }

            if (error instanceof BadRequestException) {

                throw new PublicApiException(
                    PublicErrorCode.VALIDATION_ERROR,
                );
            }

            throw error;
        }
    }
}