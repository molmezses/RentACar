import {
    randomBytes,
    randomUUID,
} from 'node:crypto';

import type {
    ConfigService,
} from '@nestjs/config';

import {
    PrismaPg,
} from '@prisma/adapter-pg';

import {
    PrismaClient,
    ReservationOutboxEventType,
} from '../generated/prisma/client.js';

import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type {
    PrismaService,
} from '../src/prisma/prisma.service.js';

import type {
    CreateReservationDto,
} from '../src/reservations/create/dto/create-reservation.dto.js';

import {
    PublicErrorCode,
} from '../src/public-tenant/errors/public-error-code.js';

import {
    AvailabilityService,
} from '../src/reservations/availability/availability.service.js';

import {
    PricingService,
} from '../src/reservations/pricing/pricing.service.js';

import {
    ReservationCatalogLockService,
} from '../src/reservations/create/reservation-catalog-lock.service.js';

import {
    ReservationPreparationService,
} from '../src/reservations/create/reservation-preparation.service.js';

import {
    TrackingCodeCryptoService,
} from '../src/reservations/create/tracking-code-crypto.service.js';

import {
    ReservationRequestFingerprintService,
} from '../src/reservations/create/reservation-request-fingerprint.service.js';

import {
    ReservationIdempotencyCryptoService,
} from '../src/reservations/create/reservation-idempotency-crypto.service.js';

import {
    ReservationIdempotencyService,
} from '../src/reservations/create/reservation-idempotency.service.js';

import {
    ReservationOutboxProducer,
} from '../src/reservations/outbox/reservation-outbox.producer.js';

import {
    ReservationOutboxCryptoService,
} from '../src/reservations/outbox/reservation-outbox-crypto.service.js';

import {
    ReservationCreateService,
    MAX_TRACKING_CODE_ATTEMPTS,
} from '../src/reservations/create/reservation-create.service.js';

import {
    LocationsService,
} from '../src/locations/locations.service.js';

import {
    ExtraServicesService,
} from '../src/extra-services/extra-services.service.js';

import {
    VehiclesService,
} from '../src/vehicles/vehicles.service.js';

import {
    PublicApiException,
} from '../src/public-tenant/errors/public-api.exception.js';

import {
    Test,
} from '@nestjs/testing';

import {
    ValidationPipe,
} from '@nestjs/common';

import type {
    NestExpressApplication,
} from '@nestjs/platform-express';

import {
    DocumentBuilder,
    SwaggerModule,
} from '@nestjs/swagger';

import request from 'supertest';

import {
    AppModule,
} from '../src/app.module.js';

import {
    configureRequestBodyParsers,
} from '../src/public-tenant/request-size/configure-request-body-parsers.js';

import {
    configureTrustedProxy,
} from '../src/public-tenant/security/configure-trusted-proxy.js';

import {
    Logger,
} from '@nestjs/common';

import {
    RESERVATION_EMAIL_SENDER,
} from '../src/reservations/outbox/reservation-outbox.types.js';

import type {
    ReservationEmailSender,
} from '../src/reservations/outbox/reservation-outbox.types.js';

// Yalnızca yerel test veritabanına izin verilir.

const databaseUrl = process.env['DATABASE_URL'];

if (!databaseUrl) {
    throw new Error('Test DATABASE_URL is required.');
}

const url = new URL(databaseUrl);

if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1'].includes(url.hostname) ||
    url.port !== '5432' ||
    url.pathname !== '/rentacar_test'
) {
    throw new Error(
        'Only local rentacar_test database is allowed.',
    );
}


const prisma = new PrismaClient({
    adapter: new PrismaPg({
        connectionString: databaseUrl,
    }),
});

const prismaService =
    prisma as unknown as PrismaService;


// Testlere özel bağımsız güvenlik anahtarları

const configValues = new Map<string, string>([
    [
        'RESERVATION_TRACKING_HMAC_KEY_V1',
        randomBytes(32).toString('hex'),
    ],
    [
        'RESERVATION_IDEMPOTENCY_FINGERPRINT_KEY_V1',
        randomBytes(32).toString('hex'),
    ],
    [
        'RESERVATION_IDEMPOTENCY_RESPONSE_ENCRYPTION_KEY_V1',
        randomBytes(32).toString('hex'),
    ],
    [
        'RESERVATION_OUTBOX_ENCRYPTION_KEY_V1',
        randomBytes(32).toString('hex'),
    ],
]);


const config = {

    get: (key: string) =>
        configValues.get(key),

    getOrThrow: (key: string): string => {

        const value = configValues.get(key);

        if (value === undefined) {
            throw new Error(
                'Missing test configuration.',
            );
        }

        return value;
    },

} as unknown as ConfigService;


// Gerçek servislerin oluşturulması

const availability =
    new AvailabilityService(prismaService);

const pricing =
    new PricingService(
        prismaService,
        availability,
    );

const catalogLock =
    new ReservationCatalogLockService();

const preparation =
    new ReservationPreparationService(
        catalogLock,
        availability,
        pricing,
    );

const trackingCrypto =
    new TrackingCodeCryptoService(config);

const fingerprint =
    new ReservationRequestFingerprintService(config);

const idempotencyCrypto =
    new ReservationIdempotencyCryptoService(config);

const idempotency =
    new ReservationIdempotencyService(
        fingerprint,
        idempotencyCrypto,
    );

const outboxProducer =
    new ReservationOutboxProducer();

const outboxCrypto =
    new ReservationOutboxCryptoService(config);

const service =
    new ReservationCreateService(
        prismaService,
        idempotency,
        catalogLock,
        preparation,
        trackingCrypto,
        outboxProducer,
        outboxCrypto,
    );


type Fixture = {
    tenantId: string;
    vehicleId: string;
    locationId: string;
    extraServiceId: string;
    adminEmail: string;
};


describe('H5 - Reservation creation PostgreSQL', () => {

    const tenantIds: string[] = [];

    let fixture: Fixture;

    let databaseVerified = false;


    async function createFixture(): Promise<Fixture> {

        const tenantId = randomUUID();

        const vehicleId = randomUUID();

        const locationId = randomUUID();

        const extraServiceId = randomUUID();

        const adminEmail =
            `h5-${tenantId}@example.test`;

        tenantIds.push(tenantId);


        await prisma.tenant.create({
            data: {
                id: tenantId,

                name: 'H5 Reservation Test',

                slug: `h5-create-${tenantId}`,

                status: 'APPROVED',

                timeZone: 'UTC',
            },
        });


        await prisma.tenantAdmin.create({
            data: {
                tenantId,

                email: adminEmail,

                passwordHash: 'test-only-password-hash',

                activatedAt: new Date(),

                emailVerifiedAt: new Date(),
            },
        });


        await prisma.vehicle.create({
            data: {
                id: vehicleId,

                tenantId,

                plate: `H5-${vehicleId.slice(0, 8)}`,

                make: 'Renault',

                model: 'Clio',

                modelYear: 2024,

                category: 'SEDAN',

                transmission: 'AUTOMATIC',

                fuelType: 'PETROL',

                seatCount: 5,

                odometerKm: 1000,

                dailyPrice: '1000.00',

                depositAmount: '3000.00',

                currency: 'TRY',

                fleetStatus: 'ACTIVE',
            },
        });


        await prisma.location.create({
            data: {
                id: locationId,

                tenantId,

                name: 'Test Branch',

                address: 'Test Address',

                type: 'BRANCH',

                timeZone: 'UTC',

                allowsPickup: true,

                allowsReturn: true,
            },
        });


        await prisma.extraService.create({
            data: {
                id: extraServiceId,

                tenantId,

                name: 'Child Seat',

                pricingType: 'PER_DAY',

                price: '100.00',

                currency: 'TRY',

                maxQuantity: 5,
            },
        });


        return {
            tenantId,
            vehicleId,
            locationId,
            extraServiceId,
            adminEmail,
        };
    }


    async function createInput(
        tenant: Fixture,
    ): Promise<CreateReservationDto> {

        const dayMs = 24 * 60 * 60 * 1000;

        const pickupAt = new Date(
            Date.now() + 2 * dayMs,
        );

        const returnAt = new Date(
            pickupAt.getTime() + 2 * dayMs,
        );

        const extras = [
            {
                extraServiceId:
                    tenant.extraServiceId,

                quantity: 1,
            },
        ];

        const quote =
            await pricing.calculateQuoteFromInputs(
                tenant.tenantId,

                tenant.vehicleId,

                tenant.locationId,

                tenant.locationId,

                pickupAt.toISOString(),

                returnAt.toISOString(),

                'UTC',

                extras,
            );

        return {
            vehicleId: tenant.vehicleId,

            pickupLocationId:
                tenant.locationId,

            returnLocationId:
                tenant.locationId,

            pickupAt:
                pickupAt.toISOString(),

            returnAt:
                returnAt.toISOString(),

            quoteToken:
                quote.quoteToken,

            flightNumber:
                'TK1234',

            customer: {
                firstName: 'Test',

                lastName: 'Customer',

                phone: '+905000000000',

                email: 'customer@example.test',

                dateOfBirth: '1998-05-10',
            },

            extras,
        };
    }


    async function countRecords(
        tenantId: string,
    ) {

        const [
            customers,
            reservations,
            extras,
            outboxEvents,
            idempotencyRecords,
        ] = await Promise.all([

            prisma.customer.count({
                where: { tenantId },
            }),

            prisma.reservation.count({
                where: { tenantId },
            }),

            prisma.reservationExtra.count({
                where: { tenantId },
            }),

            prisma.reservationOutbox.count({
                where: { tenantId },
            }),

            prisma.reservationIdempotency.count({
                where: { tenantId },
            }),
        ]);

        return {
            customers,
            reservations,
            extras,
            outboxEvents,
            idempotencyRecords,
        };
    }


    const emptyCounts = {
        customers: 0,
        reservations: 0,
        extras: 0,
        outboxEvents: 0,
        idempotencyRecords: 0,
    };


    const successfulCounts = {
        customers: 1,
        reservations: 1,
        extras: 1,
        outboxEvents: 2,
        idempotencyRecords: 1,
    };


    beforeAll(async () => {

        await prisma.$connect();

        const rows = await prisma.$queryRaw<
            Array<{ name: string }>
        >`SELECT current_database() AS name`;

        if (rows[0]?.name !== 'rentacar_test') {
            throw new Error('Wrong database.');
        }

        databaseVerified = true;

        vi.stubEnv(
            'QUOTE_TOKEN_SECRET',
            randomBytes(32).toString('hex'),
        );

    }, 20000);


    beforeEach(async () => {

        fixture = await createFixture();

    }, 20000);


    afterEach(async () => {

        vi.restoreAllMocks();

        if (
            !databaseVerified ||
            tenantIds.length === 0
        ) {
            return;
        }

        const where = {
            tenantId: {
                in: tenantIds,
            },
        };

        await prisma.$transaction([

            prisma.reservationIdempotency.deleteMany({
                where,
            }),

            prisma.reservationOutbox.deleteMany({
                where,
            }),

            prisma.reservationExtra.deleteMany({
                where,
            }),

            prisma.reservation.deleteMany({
                where,
            }),

            prisma.customer.deleteMany({
                where,
            }),

            prisma.extraService.deleteMany({
                where,
            }),

            prisma.location.deleteMany({
                where,
            }),

            prisma.vehicle.deleteMany({
                where,
            }),

            prisma.tenantAdmin.deleteMany({
                where,
            }),

            prisma.tenant.deleteMany({
                where: {
                    id: {
                        in: tenantIds,
                    },
                },
            }),
        ]);

        tenantIds.length = 0;

    }, 20000);


    afterAll(async () => {

        vi.unstubAllEnvs();

        await prisma.$disconnect();
    });


    it('creates a customer reservation snapshots and two outbox events atomically', async () => {

        const input = await createInput(
            fixture,
        );

        const response = await service.create(
            fixture.tenantId,
            randomUUID(),
            input,
        );

        expect(response.reservation.status)
            .toBe('PENDING');

        expect(response.reservation.pricing)
            .toEqual({
                rentalDays: 2,

                vehicleTotal: '2000.00',

                extrasTotal: '200.00',

                rentalTotal: '2200.00',

                depositAmount: '3000.00',

                currency: 'TRY',
            });

        expect(response.emailNotification.status)
            .toBe('QUEUED');

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual(successfulCounts);


        const reservation =
            await prisma.reservation.findUniqueOrThrow({
                where: {
                    id: response.reservation.id,
                },
                include: {
                    customer: true,
                    extras: true,
                },
            });

        expect(reservation.tenantId)
            .toBe(fixture.tenantId);

        expect(reservation.customer.email)
            .toBe(input.customer.email);

        expect(reservation.customer.dateOfBirth)
            .toEqual(
                new Date(
                    '1998-05-10T00:00:00.000Z',
                ),
            );

        expect(reservation.flightNumber)
            .toBe('TK1234');

        expect(reservation.vehicleMakeSnapshot)
            .toBe('Renault');

        expect(reservation.pickupLocationNameSnapshot)
            .toBe('Test Branch');

        expect(
            reservation.dailyPriceSnapshot.toFixed(2),
        ).toBe('1000.00');

        expect(
            reservation.rentalTotal.toFixed(2),
        ).toBe('2200.00');


        expect(reservation.extras)
            .toHaveLength(1);

        const extra = reservation.extras[0];

        expect(extra.extraServiceId)
            .toBe(fixture.extraServiceId);

        expect(extra.nameSnapshot)
            .toBe('Child Seat');

        expect(
            extra.unitPriceSnapshot.toFixed(2),
        ).toBe('100.00');

        expect(
            extra.totalPrice.toFixed(2),
        ).toBe('200.00');


        expect(reservation.trackingCodeHash)
            .toBe(
                trackingCrypto.hashForVersion(
                    response.reservation.trackingCode,

                    reservation.trackingKeyVersion,
                ),
            );

        expect(reservation.trackingCodeHash)
            .not.toBe(
                response.reservation.trackingCode,
            );


        const customerEvent =
            await prisma.reservationOutbox.findFirstOrThrow({
                where: {
                    tenantId: fixture.tenantId,

                    reservationId: reservation.id,

                    eventType:
                        ReservationOutboxEventType.CREATED_CUSTOMER,
                },
            });

        expect(customerEvent.status)
            .toBe('PENDING');

        expect(customerEvent.recipientEmail)
            .toBe(input.customer.email);

        if (!customerEvent.encryptedPayload) {
            throw new Error(
                'Missing encrypted customer payload.',
            );
        }

        expect(
            outboxCrypto.decrypt(
                customerEvent.encryptedPayload,

                fixture.tenantId,

                reservation.id,
            ),
        ).toBe(
            response.reservation.trackingCode,
        );

        expect(customerEvent.encryptedPayload)
            .not.toContain(
                response.reservation.trackingCode,
            );


        const tenantEvent =
            await prisma.reservationOutbox.findFirstOrThrow({
                where: {
                    tenantId: fixture.tenantId,

                    reservationId: reservation.id,

                    eventType:
                        ReservationOutboxEventType.CREATED_TENANT,
                },
            });

        expect(tenantEvent.recipientEmail)
            .toBe(fixture.adminEmail);

        expect(tenantEvent.encryptedPayload)
            .toBeNull();


        const record =
            await prisma.reservationIdempotency.findFirstOrThrow({
                where: {
                    tenantId: fixture.tenantId,
                    reservationId: reservation.id,
                },
            });

        if (!record.encryptedResponse) {
            throw new Error(
                'Missing encrypted idempotency response.',
            );
        }

        const responseJson =
            idempotencyCrypto.decrypt(
                record.encryptedResponse,
                {
                    tenantId: record.tenantId,

                    reservationId:
                        record.reservationId,

                    keyHash: record.keyHash,

                    requestFingerprint:
                        record.requestFingerprint,

                    fingerprintKeyVersion:
                        record.fingerprintKeyVersion,

                    responseExpiresAt:
                        record.responseExpiresAt,
                },
            );

        expect(responseJson)
            .toBe(JSON.stringify(response));

    }, 20000);


    it('creates only one reservation for concurrent requests using the same key', async () => {

        const input = await createInput(fixture);

        const key = randomUUID();

        const [first, second] = await Promise.all([

            service.create(
                fixture.tenantId,
                key,
                input,
            ),

            service.create(
                fixture.tenantId,
                key,
                input,
            ),
        ]);

        expect(first).toEqual(second);

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual(successfulCounts);

    }, 20000);


    it('rejects a changed payload with the same idempotency key', async () => {

        const input = await createInput(fixture);

        const key = randomUUID();

        await service.create(
            fixture.tenantId,
            key,
            input,
        );

        input.customer.firstName =
            'Different Customer';

        await expect(
            service.create(
                fixture.tenantId,
                key,
                input,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.IDEMPOTENCY_CONFLICT,
        });

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual(successfulCounts);
    });


    it('rejects a changed vehicle price without creating records', async () => {

        const input = await createInput(fixture);

        await prisma.vehicle.update({
            where: {
                id: fixture.vehicleId,
            },

            data: {
                dailyPrice: '1500.00',
            },
        });

        await expect(
            service.create(
                fixture.tenantId,
                randomUUID(),
                input,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.PRICE_CHANGED,
        });

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual(emptyCounts);
    });


    it('rejects a changed extra service price', async () => {

        const input = await createInput(fixture);

        await prisma.extraService.update({
            where: {
                id: fixture.extraServiceId,
            },

            data: {
                price: '150.00',
            },
        });

        await expect(
            service.create(
                fixture.tenantId,
                randomUUID(),
                input,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.PRICE_CHANGED,
        });

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual(emptyCounts);
    });


    it('rejects an overlapping confirmed reservation', async () => {

        const input = await createInput(fixture);

        const first = await service.create(
            fixture.tenantId,
            randomUUID(),
            input,
        );

        await prisma.reservation.update({
            where: {
                id: first.reservation.id,
            },

            data: {
                status: 'CONFIRMED',
                confirmedAt: new Date(),
            },
        });

        await expect(
            service.create(
                fixture.tenantId,
                randomUUID(),
                input,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.RESERVATION_CONFLICT,
        });

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual(successfulCounts);
    });


    it('retries a real tracking hash unique conflict and creates a second pending reservation', async () => {

        const input = await createInput(fixture);

        const first = await service.create(
            fixture.tenantId,
            randomUUID(),
            input,
        );

        const existing =
            await prisma.reservation.findUniqueOrThrow({
                where: {
                    id: first.reservation.id,
                },
            });

        const hashSpy = vi.spyOn(
            trackingCrypto,
            'createTrackingCodeHash',
        ).mockReturnValueOnce({

            trackingCodeHash:
                existing.trackingCodeHash,

            trackingKeyVersion:
                existing.trackingKeyVersion,
        });

        const second = await service.create(
            fixture.tenantId,
            randomUUID(),
            input,
        );

        expect(second.reservation.id)
            .not.toBe(first.reservation.id);

        expect(hashSpy)
            .toHaveBeenCalledTimes(2);

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual({
            customers: 2,
            reservations: 2,
            extras: 2,
            outboxEvents: 4,
            idempotencyRecords: 2,
        });

        const secondRecord =
            await prisma.reservation.findUniqueOrThrow({
                where: {
                    id: second.reservation.id,
                },
            });

        expect(secondRecord.trackingCodeHash)
            .toBe(
                trackingCrypto.hashForVersion(
                    second.reservation.trackingCode,
                    secondRecord.trackingKeyVersion,
                ),
            );

    }, 20000);


    it('rolls back a new customer when every tracking hash attempt conflicts', async () => {

        const input = await createInput(fixture);

        const first = await service.create(
            fixture.tenantId,
            randomUUID(),
            input,
        );

        const existing =
            await prisma.reservation.findUniqueOrThrow({
                where: {
                    id: first.reservation.id,
                },
            });

        const hashSpy = vi.spyOn(
            trackingCrypto,
            'createTrackingCodeHash',
        ).mockReturnValue({

            trackingCodeHash:
                existing.trackingCodeHash,

            trackingKeyVersion:
                existing.trackingKeyVersion,
        });

        await expect(
            service.create(
                fixture.tenantId,
                randomUUID(),
                input,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.INTERNAL_ERROR,
        });

        expect(hashSpy).toHaveBeenCalledTimes(
            MAX_TRACKING_CODE_ATTEMPTS,
        );

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual(successfulCounts);

    }, 20000);


    it('rolls back all records when the second outbox event fails', async () => {

        const input = await createInput(fixture);

        const originalEnqueue =
            outboxProducer.enqueue.bind(
                outboxProducer,
            );

        vi.spyOn(
            outboxProducer,
            'enqueue',
        ).mockImplementation(
            async (tx, event) => {

                if (
                    event.eventType ===
                    ReservationOutboxEventType.CREATED_TENANT
                ) {

                    throw new Error(
                        'Forced tenant outbox failure.',
                    );
                }

                await originalEnqueue(
                    tx,
                    event,
                );
            },
        );

        await expect(
            service.create(
                fixture.tenantId,
                randomUUID(),
                input,
            ),
        ).rejects.toThrow(
            'Forced tenant outbox failure.',
        );

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual(emptyCounts);
    });


    it('rolls back all records when idempotency persistence fails', async () => {

        const input = await createInput(fixture);

        vi.spyOn(
            idempotency,
            'persistCompletedResponse',
        ).mockRejectedValueOnce(
            new Error(
                'Forced idempotency persistence failure.',
            ),
        );

        const key = randomUUID();

        await expect(
            service.create(
                fixture.tenantId,
                key,
                input,
            ),
        ).rejects.toThrow(
            'Forced idempotency persistence failure.',
        );

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual(emptyCounts);

        const retry = await service.create(
            fixture.tenantId,
            key,
            input,
        );

        expect(retry.reservation.status)
            .toBe('PENDING');

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual(successfulCounts);

    }, 20000);

    const locationsService =
        new LocationsService(prismaService);

    const extraServicesService =
        new ExtraServicesService(prismaService);

    const vehiclesService =
        new VehiclesService(prismaService);


    type CatalogResource =
        | 'location'
        | 'extra'
        | 'vehicle';


    async function mutateCatalog(
        resource: CatalogResource,
    ): Promise<void> {

        switch (resource) {

            case 'location':
                await locationsService.deleteForTenant(
                    fixture.tenantId,
                    fixture.locationId,
                );
                return;

            case 'extra':
                await extraServicesService.deleteForTenant(
                    fixture.tenantId,
                    fixture.extraServiceId,
                );
                return;

            case 'vehicle':
                await vehiclesService.updateStatusForTenant(
                    fixture.tenantId,
                    fixture.vehicleId,
                    'INACTIVE',
                );
                return;
        }
    }


    async function waitForBlockedTransaction(
        blockerPid: number,
    ): Promise<void> {

        const deadline = Date.now() + 3000;

        while (Date.now() < deadline) {

            const rows = await prisma.$queryRaw<
                Array<{ blocked: boolean }>
            >`
                SELECT EXISTS (
                    SELECT 1
                    FROM pg_stat_activity AS activity
                    WHERE activity.datname = current_database()
                      AND ${blockerPid}::integer =
                          ANY(pg_blocking_pids(activity.pid))
                ) AS blocked
            `;

            if (rows[0]?.blocked === true) {
                return;
            }

            await new Promise<void>((resolve) => {
                setTimeout(resolve, 25);
            });
        }

        throw new Error(
            'Expected a transaction to wait for the reservation lock.',
        );
    }


    async function runCatalogRace(
        resource: CatalogResource,
        input: CreateReservationDto,
        reservationFirst: boolean,
    ) {

        let release!: () => void;

        const gate = new Promise<void>((resolve) => {
            release = resolve;
        });

        let markReady!: (pid: number) => void;

        const ready = new Promise<number>((resolve) => {
            markReady = resolve;
        });

        const originalPrepare =
            preparation.prepare.bind(preparation);


        async function pauseReservation(
            tx: Parameters<
                ReservationPreparationService['prepare']
            >[0],
        ): Promise<void> {

            const rows = await tx.$queryRaw<
                Array<{ pid: number }>
            >`
                SELECT pg_backend_pid() AS pid
            `;

            const pid = rows[0]?.pid;

            if (pid === undefined) {
                throw new Error(
                    'Transaction PID could not be determined.',
                );
            }

            markReady(pid);

            await gate;
        }


        vi.spyOn(
            preparation,
            'prepare',
        ).mockImplementation(async (...args) => {

            if (!reservationFirst) {
                await pauseReservation(args[0]);
            }

            const prepared =
                await originalPrepare(...args);

            if (reservationFirst) {
                await pauseReservation(args[0]);
            }

            return prepared;
        });


        const creation = Promise.allSettled([
            service.create(
                fixture.tenantId,
                randomUUID(),
                input,
            ),
        ]);

        let mutation:
            | Promise<PromiseSettledResult<void>[]>
            | undefined;

        try {

            const blockerPid = await Promise.race([
                ready,
                creation.then(() => {
                    throw new Error(
                        'Reservation finished before reaching the race gate.',
                    );
                }),
            ]);

            mutation = Promise.allSettled([
                mutateCatalog(resource),
            ]);

            if (reservationFirst) {

                await waitForBlockedTransaction(
                    blockerPid,
                );

            } else {

                const [result] = await mutation;

                expect(result.status)
                    .toBe('fulfilled');
            }

        } finally {

            release();

            await creation;

            if (mutation) {
                await mutation;
            }
        }


        if (!mutation) {
            throw new Error(
                'Catalog mutation was not started.',
            );
        }

        const [mutationResult] = await mutation;

        expect(mutationResult.status)
            .toBe('fulfilled');

        const [creationResult] = await creation;

        return creationResult;
    }


    function expectRejectedReservation(
        result: PromiseSettledResult<unknown>,
    ): void {

        expect(result.status)
            .toBe('rejected');

        if (result.status !== 'rejected') {
            throw new Error(
                'Expected reservation creation to fail.',
            );
        }

        const error: unknown = result.reason;

        expect(error)
            .toBeInstanceOf(PublicApiException);

        if (!(error instanceof PublicApiException)) {
            throw new Error(
                'Expected a safe public API exception.',
            );
        }

        expect([400, 404, 409])
            .toContain(error.getStatus());
    }


    it.each([
        'location',
        'extra',
        'vehicle',
    ] as const)(
        'serializes catalog changes when reservation wins: %s',
        async (resource) => {

            const input = await createInput(fixture);

            const result = await runCatalogRace(
                resource,
                input,
                true,
            );

            expect(result.status)
                .toBe('fulfilled');

            expect(
                await countRecords(fixture.tenantId),
            ).toEqual(successfulCounts);


            if (resource === 'location') {

                const location =
                    await prisma.location.findUniqueOrThrow({
                        where: {
                            id: fixture.locationId,
                        },
                    });

                expect(location.isActive)
                    .toBe(false);

                expect(location.deletedAt)
                    .not.toBeNull();

                const reservation =
                    await prisma.reservation.findFirstOrThrow({
                        where: {
                            tenantId: fixture.tenantId,
                        },
                    });

                expect(reservation.pickupLocationId)
                    .toBe(fixture.locationId);

                expect(reservation.pickupLocationNameSnapshot)
                    .toBe('Test Branch');
            }


            if (resource === 'extra') {

                const extraService =
                    await prisma.extraService.findUniqueOrThrow({
                        where: {
                            id: fixture.extraServiceId,
                        },
                    });

                expect(extraService.isActive)
                    .toBe(false);

                expect(extraService.deletedAt)
                    .not.toBeNull();

                const reservationExtra =
                    await prisma.reservationExtra.findFirstOrThrow({
                        where: {
                            tenantId: fixture.tenantId,
                        },
                    });

                expect(reservationExtra.extraServiceId)
                    .toBe(fixture.extraServiceId);

                expect(reservationExtra.nameSnapshot)
                    .toBe('Child Seat');
            }


            if (resource === 'vehicle') {

                const vehicle =
                    await prisma.vehicle.findUniqueOrThrow({
                        where: {
                            id: fixture.vehicleId,
                        },
                    });

                expect(vehicle.fleetStatus)
                    .toBe('INACTIVE');

                const reservation =
                    await prisma.reservation.findFirstOrThrow({
                        where: {
                            tenantId: fixture.tenantId,
                        },
                    });

                expect(reservation.status)
                    .toBe('PENDING');

                expect(reservation.vehicleId)
                    .toBe(fixture.vehicleId);
            }

        },
        20000,
    );


    it.each([
        'location',
        'extra',
        'vehicle',
    ] as const)(
        'rejects reservation when catalog mutation wins: %s',
        async (resource) => {

            const input = await createInput(fixture);

            const result = await runCatalogRace(
                resource,
                input,
                false,
            );

            expectRejectedReservation(result);

            expect(
                await countRecords(fixture.tenantId),
            ).toEqual(emptyCounts);


            if (resource === 'location') {

                const location =
                    await prisma.location.findUnique({
                        where: {
                            id: fixture.locationId,
                        },
                    });

                expect(location)
                    .toBeNull();
            }


            if (resource === 'extra') {

                const extraService =
                    await prisma.extraService.findUnique({
                        where: {
                            id: fixture.extraServiceId,
                        },
                    });

                expect(extraService)
                    .toBeNull();
            }


            if (resource === 'vehicle') {

                const vehicle =
                    await prisma.vehicle.findUniqueOrThrow({
                        where: {
                            id: fixture.vehicleId,
                        },
                    });

                expect(vehicle.fleetStatus)
                    .toBe('INACTIVE');
            }

        },
        20000,
    );


    it.each([
        'location',
        'extra',
    ] as const)(
        'rejects a new reservation after concurrent soft deletion: %s',
        async (resource) => {

            const input = await createInput(fixture);

            const first = await service.create(
                fixture.tenantId,
                randomUUID(),
                input,
            );

            expect(first.reservation.status)
                .toBe('PENDING');


            const second = await runCatalogRace(
                resource,
                input,
                false,
            );

            expectRejectedReservation(second);


            expect(
                await countRecords(fixture.tenantId),
            ).toEqual(successfulCounts);


            if (resource === 'location') {

                const location =
                    await prisma.location.findUniqueOrThrow({
                        where: {
                            id: fixture.locationId,
                        },
                    });

                expect(location.isActive)
                    .toBe(false);

                expect(location.deletedAt)
                    .not.toBeNull();
            }


            if (resource === 'extra') {

                const extraService =
                    await prisma.extraService.findUniqueOrThrow({
                        where: {
                            id: fixture.extraServiceId,
                        },
                    });

                expect(extraService.isActive)
                    .toBe(false);

                expect(extraService.deletedAt)
                    .not.toBeNull();
            }

            const originalReservation =
                await prisma.reservation.findUniqueOrThrow({
                    where: {
                        id: first.reservation.id,
                    },
                });

            expect(originalReservation.status)
                .toBe('PENDING');

        },
        20000,
    );

    describe('Public reservation HTTP', () => {

        let app: NestExpressApplication;


        beforeEach(async () => {

            const moduleRef =
                await Test.createTestingModule({
                    imports: [AppModule],
                }).compile();

            app = moduleRef.createNestApplication<
                NestExpressApplication
            >({
                bodyParser: false,
            });

            configureTrustedProxy(app);

            configureRequestBodyParsers(app);

            app.useGlobalPipes(
                new ValidationPipe({
                    whitelist: true,
                    forbidNonWhitelisted: true,
                    transform: true,
                }),
            );

            await app.init();

        }, 20000);


        afterEach(async () => {

            await app?.close();

        }, 20000);


        function reservationPath(
            tenant: Fixture = fixture,
        ): string {

            return `/public/h5-create-${tenant.tenantId}/reservations`;
        }


        function postReservation(
            input: object | string,
            key: string | null = randomUUID(),
            tenant: Fixture = fixture,
        ) {

            const httpRequest =
                request(app.getHttpServer())
                    .post(reservationPath(tenant))
                    .type('json');

            if (key !== null) {

                httpRequest.set(
                    'Idempotency-Key',
                    key,
                );
            }

            return httpRequest.send(input);
        }


        it('creates a public reservation using a real HTTP quote', async () => {

            const input =
                await createInput(fixture);

            const quoteResponse =
                await request(app.getHttpServer())
                    .post(
                        `${reservationPath()}/quote`,
                    )
                    .send({
                        vehicleId: input.vehicleId,
                        pickupLocationId:
                            input.pickupLocationId,
                        returnLocationId:
                            input.returnLocationId,
                        pickupAt: input.pickupAt,
                        returnAt: input.returnAt,
                        extras: input.extras,
                    })
                    .expect(200);

            const quote = quoteResponse.body as {
                quoteToken: string;
            };

            expect(quote.quoteToken)
                .toEqual(expect.any(String));

            input.quoteToken = quote.quoteToken;


            const response =
                await postReservation(input)
                    .expect(201)
                    .expect(
                        'Cache-Control',
                        'no-store',
                    );

            expect(response.body)
                .toEqual({
                    reservation: {
                        id: expect.any(String),
                        trackingCode: expect.stringMatching(
                            /^RC(?:-[A-F0-9]{4}){8}$/,
                        ),
                        status: 'PENDING',
                        vehicle: {
                            make: 'Renault',
                            model: 'Clio',
                        },
                        pickup: {
                            locationName: 'Test Branch',
                            at: input.pickupAt,
                        },
                        return: {
                            locationName: 'Test Branch',
                            at: input.returnAt,
                        },
                        pricing: {
                            rentalDays: 2,
                            vehicleTotal: '2000.00',
                            extrasTotal: '200.00',
                            rentalTotal: '2200.00',
                            depositAmount: '3000.00',
                            currency: 'TRY',
                        },
                    },
                    emailNotification: {
                        status: 'QUEUED',
                    },
                });

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual(successfulCounts);

        }, 20000);


        it('replays the exact original HTTP response for the same key', async () => {

            const input =
                await createInput(fixture);

            const key = randomUUID();

            const first =
                await postReservation(
                    input,
                    key,
                ).expect(201);

            const replay =
                await postReservation(
                    input,
                    key,
                )
                    .expect(201)
                    .expect(
                        'Cache-Control',
                        'no-store',
                    );

            expect(replay.body)
                .toEqual(first.body);

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual(successfulCounts);

        }, 20000);


        it('returns HTTP 409 for the same key with a changed payload', async () => {

            const input =
                await createInput(fixture);

            const key = randomUUID();

            await postReservation(
                input,
                key,
            ).expect(201);

            input.customer.firstName =
                'Different Customer';

            const response =
                await postReservation(
                    input,
                    key,
                ).expect(409);

            expect(response.body)
                .toMatchObject({
                    error: {
                        code: PublicErrorCode.IDEMPOTENCY_CONFLICT,
                    },
                });

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual(successfulCounts);
        });


        it('rejects an expired replay without creating another reservation', async () => {

            const input =
                await createInput(fixture);

            const key = randomUUID();

            await postReservation(
                input,
                key,
            ).expect(201);

            await prisma.reservationIdempotency.updateMany({
                where: {
                    tenantId: fixture.tenantId,
                },
                data: {
                    responseExpiresAt:
                        new Date(Date.now() - 1000),
                    encryptedResponse: null,
                },
            });

            const response =
                await postReservation(
                    input,
                    key,
                ).expect(409);

            expect(response.body)
                .toMatchObject({
                    error: {
                        code: PublicErrorCode.IDEMPOTENCY_REPLAY_EXPIRED,
                    },
                });

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual(successfulCounts);
        });


        it.each([
            null,
            'invalid-key',
            '550e8400-e29b-11d4-a716-446655440000',
            '550e8400-e29b-41d4-a716-446655440000, 550e8400-e29b-41d4-a716-446655440000',
        ])(
            'rejects a missing or invalid idempotency header: %s',
            async (key) => {

                const input =
                    await createInput(fixture);

                const response =
                    await postReservation(
                        input,
                        key,
                    ).expect(400);

                expect(response.body)
                    .toMatchObject({
                        error: {
                            code: PublicErrorCode.VALIDATION_ERROR,
                        },
                    });

                expect(
                    await countRecords(
                        fixture.tenantId,
                    ),
                ).toEqual(emptyCounts);
            },
        );


        it.each([
            'tenantId',
            'price',
            'customerField',
            'email',
            'dateOfBirth',
        ] as const)(
            'rejects an invalid or unauthorized body field: %s',
            async (field) => {

                const input =
                    await createInput(fixture);

                switch (field) {

                    case 'tenantId':

                        Object.assign(input, {
                            tenantId: 'forged-tenant',
                        });

                        break;

                    case 'price':

                        Object.assign(input, {
                            rentalTotal: '1.00',
                        });

                        break;

                    case 'customerField':

                        Object.assign(input.customer, {
                            role: 'ADMIN',
                        });

                        break;

                    case 'email':

                        Reflect.deleteProperty(
                            input.customer,
                            'email',
                        );

                        break;

                    case 'dateOfBirth':

                        Reflect.deleteProperty(
                            input.customer,
                            'dateOfBirth',
                        );

                        break;
                }


                const response =
                    await postReservation(input)
                        .expect(400);

                expect(response.body)
                    .toMatchObject({
                        error: {
                            code: PublicErrorCode.VALIDATION_ERROR,
                        },
                    });

                expect(
                    await countRecords(
                        fixture.tenantId,
                    ),
                ).toEqual(emptyCounts);
            },
        );


        it('rejects an underage customer with a safe HTTP error', async () => {

            const input =
                await createInput(fixture);

            const pickupYear =
                new Date(input.pickupAt)
                    .getUTCFullYear();

            input.customer.dateOfBirth =
                `${pickupYear - 16}-01-01`;

            const response =
                await postReservation(input)
                    .expect(400);

            expect(response.body)
                .toMatchObject({
                    error: {
                        code: PublicErrorCode.AGE_REQUIREMENT_NOT_MET,
                    },
                });

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual(emptyCounts);
        });


        it('rejects a quote after the vehicle price changes', async () => {

            const input =
                await createInput(fixture);

            await prisma.vehicle.update({
                where: {
                    id: fixture.vehicleId,
                },
                data: {
                    dailyPrice: '1600.00',
                },
            });

            const response =
                await postReservation(input)
                    .expect(409);

            expect(response.body)
                .toMatchObject({
                    error: {
                        code: PublicErrorCode.PRICE_CHANGED,
                    },
                });

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual(emptyCounts);
        });


        it('rejects an overlapping confirmed reservation over HTTP', async () => {

            const input =
                await createInput(fixture);

            await postReservation(input)
                .expect(201);

            await prisma.reservation.updateMany({
                where: {
                    tenantId: fixture.tenantId,
                },
                data: {
                    status: 'CONFIRMED',
                    confirmedAt: new Date(),
                },
            });

            const response =
                await postReservation(input)
                    .expect(409);

            expect(response.body)
                .toMatchObject({
                    error: {
                        code: PublicErrorCode.RESERVATION_CONFLICT,
                    },
                });

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual(successfulCounts);
        });


        it('rejects reservation data belonging to another tenant', async () => {

            const input =
                await createInput(fixture);

            const otherTenant =
                await createFixture();

            const response =
                await postReservation(
                    input,
                    randomUUID(),
                    otherTenant,
                );

            expect([400, 404, 409])
                .toContain(response.status);

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual(emptyCounts);

            expect(
                await countRecords(
                    otherTenant.tenantId,
                ),
            ).toEqual(emptyCounts);
        });


        it('rejects an unavailable tenant with HTTP 404', async () => {

            const input =
                await createInput(fixture);

            await prisma.tenantAdmin.updateMany({
                where: {
                    tenantId: fixture.tenantId,
                },
                data: {
                    disabledAt: new Date(),
                },
            });

            const response =
                await postReservation(input)
                    .expect(404);

            expect(response.body)
                .toMatchObject({
                    error: {
                        code: PublicErrorCode.RESOURCE_NOT_FOUND,
                    },
                });

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual(emptyCounts);
        });


        it('rejects an oversized request with HTTP 413', async () => {

            const input =
                await createInput(fixture);

            Object.assign(input, {
                oversizedField: 'x'.repeat(
                    110 * 1024,
                ),
            });

            const response =
                await postReservation(input)
                    .expect(413);

            expect(response.body)
                .toMatchObject({
                    error: {
                        code: PublicErrorCode.PAYLOAD_TOO_LARGE,
                    },
                });

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual(emptyCounts);
        });


        it('rejects malformed JSON with a safe error response', async () => {

            const response =
                await postReservation(
                    '{"customer":',
                ).expect(400);

            expect(response.body)
                .toMatchObject({
                    error: {
                        code: PublicErrorCode.VALIDATION_ERROR,
                    },
                });

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual(emptyCounts);
        });


        it('enforces the email rate limit and preserves Retry-After', async () => {

            const input =
                await createInput(fixture);

            const key = randomUUID();

            const first =
                await postReservation(
                    input,
                    key,
                ).expect(201);

            for (let index = 0; index < 4; index++) {

                const replay =
                    await postReservation(
                        input,
                        key,
                    ).expect(201);

                expect(replay.body)
                    .toEqual(first.body);
            }

            input.customer.email =
                ' CUSTOMER@example.test ';

            const blocked =
                await postReservation(
                    input,
                    key,
                ).expect(429);

            expect(blocked.body)
                .toMatchObject({
                    error: {
                        code: PublicErrorCode.RATE_LIMITED,
                    },
                });

            const retryAfter = Number(
                blocked.headers['retry-after'],
            );

            expect(retryAfter)
                .toBeGreaterThan(0);

            expect(retryAfter)
                .toBeLessThanOrEqual(600);

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual(successfulCounts);


            input.customer.email =
                'another-customer@example.test';

            await postReservation(
                input,
                randomUUID(),
            ).expect(201);

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual({
                customers: 2,
                reservations: 2,
                extras: 2,
                outboxEvents: 4,
                idempotencyRecords: 2,
            });

        }, 20000);


        it('enforces the IP rate limit without trusting forwarded IP headers', async () => {

            for (let index = 0; index < 100; index++) {

                await request(app.getHttpServer())
                    .post(reservationPath())
                    .set(
                        'X-Forwarded-For',
                        `192.0.2.${index + 1}`,
                    )
                    .set(
                        'Idempotency-Key',
                        randomUUID(),
                    )
                    .send({})
                    .expect(400);
            }


            const response =
                await request(app.getHttpServer())
                    .post(reservationPath())
                    .set(
                        'X-Forwarded-For',
                        '192.0.2.201',
                    )
                    .set(
                        'Idempotency-Key',
                        randomUUID(),
                    )
                    .send({})
                    .expect(429);

            expect(response.body)
                .toMatchObject({
                    error: {
                        code: PublicErrorCode.RATE_LIMITED,
                    },
                });

            expect(
                Number(
                    response.headers['retry-after'],
                ),
            ).toBeGreaterThan(0);

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual(emptyCounts);

        }, 20000);


        it('documents the public reservation contract in Swagger', () => {

            const config = new DocumentBuilder()
                .setTitle('Reservation HTTP Test')
                .setVersion('1.0.0')
                .build();

            const document =
                SwaggerModule.createDocument(
                    app,
                    config,
                );

            const operation =
                document.paths[
                    '/public/{slug}/reservations'
                ]?.post;

            expect(operation)
                .toBeDefined();

            expect(operation?.security)
                .toEqual([]);

            expect(operation?.parameters)
                .toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            name: 'Idempotency-Key',
                            in: 'header',
                            required: true,
                        }),
                    ]),
                );

            expect(operation?.responses)
                .toHaveProperty('201');

            expect(operation?.responses)
                .toHaveProperty('400');

            expect(operation?.responses)
                .toHaveProperty('409');

            expect(operation?.responses)
                .toHaveProperty('413');

            expect(operation?.responses)
                .toHaveProperty('429');
        });

        it('enforces the reservation tenant limit across different email addresses', async () => {

            const input =
                await createInput(fixture);

            for (let index = 0; index < 60; index++) {

                input.customer.email =
                    `customer-${index}@example.test`;

                await postReservation(
                    input,
                    'invalid-key',
                ).expect(400);
            }

            input.customer.email =
                'another-customer@example.test';

            const response =
                await postReservation(input)
                    .expect(429);

            expect(response.body)
                .toMatchObject({
                    error: {
                        code: PublicErrorCode.RATE_LIMITED,
                    },
                });

            const retryAfter = Number(
                response.headers['retry-after'],
            );

            expect(retryAfter)
                .toBeGreaterThan(0);

            expect(retryAfter)
                .toBeLessThanOrEqual(60);

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual(emptyCounts);


            const otherTenant =
                await createFixture();

            const otherInput =
                await createInput(otherTenant);

            await postReservation(
                otherInput,
                randomUUID(),
                otherTenant,
            ).expect(201);

            expect(
                await countRecords(
                    otherTenant.tenantId,
                ),
            ).toEqual(successfulCounts);

        }, 20000);


        it('creates only one reservation for concurrent HTTP retries', async () => {

            const input =
                await createInput(fixture);

            const key = randomUUID();

            const [first, second] =
                await Promise.all([
                    postReservation(
                        input,
                        key,
                    ).expect(201),

                    postReservation(
                        input,
                        key,
                    ).expect(201),
                ]);

            expect(first.body)
                .toEqual(second.body);

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual(successfulCounts);

        }, 20000);


        it('does not depend on SMTP availability during reservation creation', async () => {

            const input =
                await createInput(fixture);

            const emailSender =
                app.get<ReservationEmailSender>(
                    RESERVATION_EMAIL_SENDER,
                );

            const sendSpy = vi.spyOn(
                emailSender,
                'send',
            ).mockRejectedValue(
                new Error(
                    'Simulated SMTP unavailable.',
                ),
            );

            const response =
                await postReservation(input)
                    .expect(201);

            expect(response.body)
                .toMatchObject({
                    reservation: {
                        status: 'PENDING',
                    },
                    emailNotification: {
                        status: 'QUEUED',
                    },
                });

            expect(sendSpy)
                .not.toHaveBeenCalled();

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual(successfulCounts);

            const events =
                await prisma.reservationOutbox.findMany({
                    where: {
                        tenantId: fixture.tenantId,
                    },
                });

            expect(events)
                .toHaveLength(2);

            expect(
                events.every(
                    (event) =>
                        event.status === 'PENDING',
                ),
            ).toBe(true);
        });


        it('does not expose sensitive information in HTTP errors or application error logs', async () => {

            const input =
                await createInput(fixture);

            const sensitiveEmail =
                input.customer.email;

            const sensitiveTrackingCode =
                'RC-A1B2-C3D4-E5F6-7890-1234-5678-9ABC-DEF0';

            const sensitiveMessage =
                `Internal error: ${sensitiveEmail} ${sensitiveTrackingCode}`;

            const reservationService =
                app.get(ReservationCreateService);

            vi.spyOn(
                reservationService,
                'create',
            ).mockRejectedValueOnce(
                new Error(sensitiveMessage),
            );

            const loggerSpy = vi.spyOn(
                Logger.prototype,
                'error',
            ).mockImplementation(() => undefined);

            const response =
                await postReservation(input)
                    .expect(500);

            expect(response.body)
                .toEqual({
                    error: {
                        code: PublicErrorCode.INTERNAL_ERROR,
                        message:
                            'An unexpected error occurred.',
                    },
                });

            const responseText =
                JSON.stringify(response.body);

            expect(responseText)
                .not.toContain(sensitiveEmail);

            expect(responseText)
                .not.toContain(sensitiveTrackingCode);

            expect(loggerSpy)
                .toHaveBeenCalledWith(
                    'Public API server error. HTTP 500',
                );

            const errorLogs =
                JSON.stringify(
                    loggerSpy.mock.calls,
                );

            expect(errorLogs)
                .not.toContain(sensitiveEmail);

            expect(errorLogs)
                .not.toContain(sensitiveTrackingCode);

            expect(
                await countRecords(
                    fixture.tenantId,
                ),
            ).toEqual(emptyCounts);
        });
    });
});