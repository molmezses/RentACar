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
} from '../generated/prisma/client.js';

import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';

import type {
    CreateReservationDto,
} from '../src/reservations/create/dto/create-reservation.dto.js';

import {
    PublicErrorCode,
} from '../src/public-tenant/errors/public-error-code.js';

import {
    hashIdempotencyKey,
} from '../src/reservations/create/idempotency-key.js';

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
    generateTrackingCode,
} from '../src/reservations/create/tracking-code.js';


// Veritabanı güvenlik kontrolü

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


// Test için bağımsız güvenlik anahtarları

const configValues = new Map<string, string>([
    [
        'RESERVATION_IDEMPOTENCY_FINGERPRINT_KEY_V1',
        randomBytes(32).toString('hex'),
    ],
    [
        'RESERVATION_IDEMPOTENCY_RESPONSE_ENCRYPTION_KEY_V1',
        randomBytes(32).toString('hex'),
    ],
]);

const config = {
    get: (key: string) => configValues.get(key),

    getOrThrow: (key: string): string => {

        const value = configValues.get(key);

        if (value === undefined) {
            throw new Error('Missing test configuration.');
        }

        return value;
    },
} as unknown as ConfigService;

const fingerprintService =
    new ReservationRequestFingerprintService(config);

const cryptoService =
    new ReservationIdempotencyCryptoService(config);

const service = new ReservationIdempotencyService(
    fingerprintService,
    cryptoService,
);


type TenantFixture = {
    tenantId: string;
    vehicleId: string;
    locationId: string;
    plate: string;
};


const transactionOptions = {
    isolationLevel: 'ReadCommitted',
    maxWait: 5000,
    timeout: 15000,
} as const;


describe('H5 - Reservation idempotency PostgreSQL', () => {

    let fixture: TenantFixture;

    let databaseVerified = false;

    const tenantIds: string[] = [];


    async function createFixture(): Promise<TenantFixture> {

        const tenantId = randomUUID();

        const vehicleId = randomUUID();

        const locationId = randomUUID();

        const plate = `H5-${vehicleId.slice(0, 8)}`;

        tenantIds.push(tenantId);

        await prisma.tenant.create({
            data: {
                id: tenantId,
                name: 'H5 Test Tenant',
                slug: `h5-${tenantId}`,
                status: 'APPROVED',
                timeZone: 'Europe/Istanbul',
            },
        });

        await prisma.vehicle.create({
            data: {
                id: vehicleId,
                tenantId,
                plate,
                make: 'Renault',
                model: 'Clio',
                modelYear: 2024,
                category: 'SEDAN',
                transmission: 'AUTOMATIC',
                fuelType: 'PETROL',
                seatCount: 5,
                odometerKm: 1000,
                dailyPrice: '1000.00',
                currency: 'TRY',
                fleetStatus: 'ACTIVE',
            },
        });

        await prisma.location.create({
            data: {
                id: locationId,
                tenantId,
                name: 'H5 Test Branch',
                type: 'BRANCH',
                timeZone: 'Europe/Istanbul',
                allowsPickup: true,
                allowsReturn: true,
            },
        });

        return {
            tenantId,
            vehicleId,
            locationId,
            plate,
        };
    }


    function createInput(
        tenant: TenantFixture,
    ): CreateReservationDto {

        return {
            vehicleId: tenant.vehicleId,
            pickupLocationId: tenant.locationId,
            returnLocationId: tenant.locationId,

            pickupAt: '2027-02-01T10:00:00+03:00',
            returnAt: '2027-02-03T10:00:00+03:00',

            quoteToken: 'test-quote-token',

            customer: {
                firstName: 'Test',
                lastName: 'Customer',
                phone: '+905000000000',
                email: 'customer@example.test',
                dateOfBirth: '1998-05-10',
            },
        };
    }


    async function createOrReplay(
        tenant: TenantFixture,
        rawKey: string,
        dto = createInput(tenant),
        failAfterPersist = false,
    ) {

        return prisma.$transaction(async (tx) => {

            const idempotency =
                await service.lockAndRead(
                    tx,
                    tenant.tenantId,
                    rawKey,
                    dto,
                );

            if (idempotency.kind === 'replay') {
                return {
                    kind: 'replay' as const,
                    responseJson: idempotency.responseJson,
                };
            }

            const customer = await tx.customer.create({
                data: {
                    tenantId: tenant.tenantId,
                    firstName: dto.customer.firstName,
                    lastName: dto.customer.lastName,
                    phone: dto.customer.phone,
                    email: dto.customer.email,
                    dateOfBirth: new Date(
                        dto.customer.dateOfBirth,
                    ),
                },
            });

            const reservation = await tx.reservation.create({
                data: {
                    tenantId: tenant.tenantId,
                    customerId: customer.id,
                    vehicleId: tenant.vehicleId,

                    pickupLocationId: tenant.locationId,
                    returnLocationId: tenant.locationId,

                    pickupAt: new Date(dto.pickupAt),
                    returnAt: new Date(dto.returnAt),

                    status: 'PENDING',

                    trackingCodeHash:
                        randomBytes(32).toString('hex'),

                    trackingKeyVersion: 1,

                    customerFirstNameSnapshot:
                        dto.customer.firstName,

                    customerLastNameSnapshot:
                        dto.customer.lastName,

                    customerPhoneSnapshot:
                        dto.customer.phone,

                    customerEmailSnapshot:
                        dto.customer.email,

                    vehicleMakeSnapshot: 'Renault',
                    vehicleModelSnapshot: 'Clio',
                    vehiclePlateSnapshot: tenant.plate,
                    vehicleCategorySnapshot: 'SEDAN',

                    pickupLocationNameSnapshot:
                        'H5 Test Branch',

                    returnLocationNameSnapshot:
                        'H5 Test Branch',

                    rentalDays: 2,
                    dailyPriceSnapshot: '1000.00',
                    vehicleTotal: '2000.00',
                    extrasTotal: '0.00',
                    rentalTotal: '2000.00',
                    currency: 'TRY',
                },
            });

            const responseJson = JSON.stringify({
                reservationId: reservation.id,
                status: reservation.status,
                trackingCode: generateTrackingCode(),
            });

            await service.persistCompletedResponse(
                tx,
                idempotency,
                reservation.id,
                responseJson,
            );

            if (failAfterPersist) {
                throw new Error('Forced transaction failure.');
            }

            return {
                kind: 'new' as const,
                responseJson,
            };

        }, transactionOptions);
    }


    async function countRecords(tenantId: string) {

        const [
            customers,
            reservations,
            idempotencyRecords,
        ] = await Promise.all([
            prisma.customer.count({
                where: { tenantId },
            }),
            prisma.reservation.count({
                where: { tenantId },
            }),
            prisma.reservationIdempotency.count({
                where: { tenantId },
            }),
        ]);

        return {
            customers,
            reservations,
            idempotencyRecords,
        };
    }


    beforeAll(async () => {

        await prisma.$connect();

        const rows = await prisma.$queryRaw<
            Array<{ name: string }>
        >`SELECT current_database() AS name`;

        if (rows[0]?.name !== 'rentacar_test') {
            throw new Error('Wrong test database.');
        }

        databaseVerified = true;
    }, 20000);


    beforeEach(async () => {

        fixture = await createFixture();

    }, 20000);


    afterEach(async () => {

        if (!databaseVerified || tenantIds.length === 0) {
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

            prisma.reservation.deleteMany({
                where,
            }),

            prisma.customer.deleteMany({
                where,
            }),

            prisma.location.deleteMany({
                where,
            }),

            prisma.vehicle.deleteMany({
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

        await prisma.$disconnect();
    });


    it('creates a reservation and replays the original response', async () => {

        const key = randomUUID();

        const first = await createOrReplay(
            fixture,
            key,
        );

        const second = await createOrReplay(
            fixture,
            key,
        );

        expect(first.kind).toBe('new');

        expect(second.kind).toBe('replay');

        expect(second.responseJson).toBe(
            first.responseJson,
        );

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual({
            customers: 1,
            reservations: 1,
            idempotencyRecords: 1,
        });

        const record =
            await prisma.reservationIdempotency.findUniqueOrThrow({
                where: {
                    tenantId_keyHash: {
                        tenantId: fixture.tenantId,
                        keyHash: hashIdempotencyKey(
                            fixture.tenantId,
                            key,
                        ),
                    },
                },
            });

        expect(record.encryptedResponse).not.toBeNull();

        expect(record.encryptedResponse).not.toBe(
            first.responseJson,
        );
    });


    it('creates only one reservation for concurrent identical requests', async () => {

        const key = randomUUID();

        const [first, second] = await Promise.all([

            createOrReplay(fixture, key),

            createOrReplay(fixture, key),
        ]);

        expect(
            [first.kind, second.kind].sort(),
        ).toEqual([
            'new',
            'replay',
        ]);

        expect(first.responseJson).toBe(
            second.responseJson,
        );

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual({
            customers: 1,
            reservations: 1,
            idempotencyRecords: 1,
        });

    }, 20000);


    it('rejects a different payload using the same key', async () => {

        const key = randomUUID();

        await createOrReplay(
            fixture,
            key,
        );

        const changedInput = createInput(fixture);

        changedInput.customer.firstName =
            'Different Customer';

        await expect(
            createOrReplay(
                fixture,
                key,
                changedInput,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.IDEMPOTENCY_CONFLICT,
        });

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual({
            customers: 1,
            reservations: 1,
            idempotencyRecords: 1,
        });
    });


    it('allows the same key independently across different tenants', async () => {

        const secondTenant = await createFixture();

        const key = randomUUID();

        const [first, second] = await Promise.all([

            createOrReplay(fixture, key),

            createOrReplay(secondTenant, key),
        ]);

        expect(first.kind).toBe('new');

        expect(second.kind).toBe('new');

        expect(first.responseJson).not.toBe(
            second.responseJson,
        );

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual({
            customers: 1,
            reservations: 1,
            idempotencyRecords: 1,
        });

        expect(
            await countRecords(secondTenant.tenantId),
        ).toEqual({
            customers: 1,
            reservations: 1,
            idempotencyRecords: 1,
        });

    }, 20000);


    it('rolls back all records when the transaction fails', async () => {

        const key = randomUUID();

        await expect(
            createOrReplay(
                fixture,
                key,
                createInput(fixture),
                true,
            ),
        ).rejects.toThrow(
            'Forced transaction failure.',
        );

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual({
            customers: 0,
            reservations: 0,
            idempotencyRecords: 0,
        });

        const retry = await createOrReplay(
            fixture,
            key,
        );

        expect(retry.kind).toBe('new');

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual({
            customers: 1,
            reservations: 1,
            idempotencyRecords: 1,
        });
    });


    it('does not create another reservation after replay expiry', async () => {

        const key = randomUUID();

        await createOrReplay(fixture, key);

        await prisma.reservationIdempotency.update({
            where: {
                tenantId_keyHash: {
                    tenantId: fixture.tenantId,
                    keyHash: hashIdempotencyKey(
                        fixture.tenantId,
                        key,
                    ),
                },
            },
            data: {
                responseExpiresAt: new Date(
                    Date.now() - 1000,
                ),

                encryptedResponse: null,
            },
        });

        await expect(
            createOrReplay(fixture, key),
        ).rejects.toMatchObject({
            code:
                PublicErrorCode.IDEMPOTENCY_REPLAY_EXPIRED,
        });

        expect(
            await countRecords(fixture.tenantId),
        ).toEqual({
            customers: 1,
            reservations: 1,
            idempotencyRecords: 1,
        });
    });


    it('enforces the tenant and key unique constraint', async () => {

        const firstKey = randomUUID();

        const secondKey = randomUUID();

        await createOrReplay(fixture, firstKey);

        await createOrReplay(fixture, secondKey);

        await expect(
            prisma.reservationIdempotency.update({
                where: {
                    tenantId_keyHash: {
                        tenantId: fixture.tenantId,
                        keyHash: hashIdempotencyKey(
                            fixture.tenantId,
                            secondKey,
                        ),
                    },
                },
                data: {
                    keyHash: hashIdempotencyKey(
                        fixture.tenantId,
                        firstKey,
                    ),
                },
            }),
        ).rejects.toMatchObject({
            code: 'P2002',
        });
    });


    it('holds the advisory lock until the transaction ends', async () => {

        const key = randomUUID();

        const keyHash = hashIdempotencyKey(
            fixture.tenantId,
            key,
        );

        const lockKey =
            `reservation-idempotency:${keyHash}`;

        await prisma.$transaction(async (tx) => {

            await service.lockAndRead(
                tx,
                fixture.tenantId,
                key,
                createInput(fixture),
            );

            const rows = await prisma.$transaction(
                async (secondTx) => {

                    return secondTx.$queryRaw<
                        Array<{ acquired: boolean }>
                    >`
                        SELECT pg_try_advisory_xact_lock(
                            hashtextextended(
                                ${lockKey}::text,
                                0::bigint
                            )
                        ) AS "acquired"
                    `;
                },
                transactionOptions,
            );

            expect(rows[0]?.acquired).toBe(false);

        }, transactionOptions);

        const rows = await prisma.$queryRaw<
            Array<{ acquired: boolean }>
        >`
            SELECT pg_try_advisory_xact_lock(
                hashtextextended(
                    ${lockKey}::text,
                    0::bigint
                )
            ) AS "acquired"
        `;

        expect(rows[0]?.acquired).toBe(true);

    }, 20000);
});