import { randomUUID } from 'node:crypto';

import { PrismaPg } from '@prisma/adapter-pg';
import { NotFoundException } from '@nestjs/common';

import {
    beforeAll,
    afterAll,
    beforeEach,
    afterEach,
    describe,
    expect,
    it,
} from 'vitest';

import { PrismaClient, type Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../src/prisma/prisma.service.js';
import { LocationsService } from '../../src/locations/locations.service.js';
import { ListLocationsQueryDto } from '../../src/locations/dto/list-locations-query.dto.js';

// 1. Validate the test database connection.

const databaseUrl = process.env['TEST_DATABASE_URL'];

if (!databaseUrl) {
    throw new Error('TEST_DATABASE_URL is required.');
}

const url = new URL(databaseUrl);

if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1'].includes(url.hostname) ||
    url.pathname !== '/rentacar_test' ||
    url.port !== '5432'
) {
    throw new Error(
        'Only the local rentacar_test database is allowed.',
    );
}

// 2. Create a real Prisma connection.

const prisma = new PrismaClient({
    adapter: new PrismaPg({
        connectionString: databaseUrl,
    }),
});

const service = new LocationsService(
    prisma as unknown as PrismaService,
);

describe('I1 - LocationsService PostgreSQL Integration', () => {
    let tenantA: string;
    let tenantB: string;

    let databaseVerified = false;

    beforeAll(async () => {
        await prisma.$connect();

        const result = await prisma.$queryRaw<
            Array<{ name: string }>
        >`
            SELECT current_database() AS name
        `;

        if (result[0]?.name !== 'rentacar_test') {
            throw new Error('Unexpected database connection.');
        }

        databaseVerified = true;
    });

    beforeEach(async () => {
        tenantA = randomUUID();
        tenantB = randomUUID();

        await prisma.tenant.createMany({
            data: [
                {
                    id: tenantA,
                    name: 'I1 Test Tenant A',
                    slug: `i1-${tenantA}`,
                    status: 'APPROVED',
                },
                {
                    id: tenantB,
                    name: 'I1 Test Tenant B',
                    slug: `i1-${tenantB}`,
                    status: 'APPROVED',
                },
            ],
        });
    });

    afterEach(async () => {
        if (!databaseVerified || !tenantA || !tenantB) {
            return;
        }

        // Delete only records owned by this test.

        const tenantIds = [tenantA, tenantB];

        const where = {
            tenantId: {
                in: tenantIds,
            },
        };

        await prisma.$transaction([
            prisma.reservationExtra.deleteMany({ where }),
            prisma.reservation.deleteMany({ where }),
            prisma.customer.deleteMany({ where }),
            prisma.vehicle.deleteMany({ where }),
            prisma.location.deleteMany({ where }),
            prisma.tenant.deleteMany({
                where: {
                    id: {
                        in: tenantIds,
                    },
                },
            }),
        ]);
    });

    afterAll(async () => {
        await prisma.$disconnect();
    });

    // 3. Reservation fixture helper.

    async function createReservationFixture(
        pickupLocationId: string,
        returnLocationId: string,
        db: Prisma.TransactionClient = prisma,
    ) {
        const customerId = randomUUID();
        const vehicleId = randomUUID();
        const reservationId = randomUUID();

        await db.$executeRaw`
            INSERT INTO "Customer" (
                "id", "tenantId", "firstName", "lastName",
                "phone", "email", "dateOfBirth", "updatedAt"
            )
            VALUES (
                ${customerId}, ${tenantA}, 'Test', 'Customer',
                '+905000000000', 'customer@example.test',
                '2000-01-01', NOW()
            )
        `;

        await db.$executeRaw`
            INSERT INTO "Vehicle" (
                "id", "tenantId", "plate", "make", "model",
                "modelYear", "category", "transmission",
                "fuelType", "seatCount", "odometerKm",
                "dailyPrice", "currency", "updatedAt"
            )
            VALUES (
                ${vehicleId}, ${tenantA}, ${`I1-${randomUUID()}`},
                'Toyota', 'Corolla',
                2025, 'SEDAN', 'AUTOMATIC',
                'HYBRID', 5, 1000,
                1800, 'TRY', NOW()
            )
        `;

        const pickup = await db.location.findUniqueOrThrow({
            where: {
                id: pickupLocationId,
            },
        });

        const returnLocation =
            await prisma.location.findUniqueOrThrow({
                where: {
                    id: returnLocationId,
                },
            });

        await db.$executeRaw`
            INSERT INTO "Reservation" (
                "id", "tenantId", "customerId", "vehicleId",
                "pickupLocationId", "returnLocationId",
                "pickupAt", "returnAt",
                "trackingCodeHash", "trackingKeyVersion",
                "customerFirstNameSnapshot",
                "customerLastNameSnapshot",
                "customerPhoneSnapshot",
                "customerEmailSnapshot",
                "vehicleMakeSnapshot",
                "vehicleModelSnapshot",
                "vehiclePlateSnapshot",
                "vehicleCategorySnapshot",
                "pickupLocationNameSnapshot",
                "returnLocationNameSnapshot",
                "rentalDays", "dailyPriceSnapshot",
                "vehicleTotal", "extrasTotal", "rentalTotal",
                "currency", "updatedAt"
            )
            VALUES (
                ${reservationId}, ${tenantA},
                ${customerId}, ${vehicleId},
                ${pickupLocationId}, ${returnLocationId},
                '2027-01-10T09:00:00Z',
                '2027-01-12T09:00:00Z',
                ${randomUUID()}, 1,
                'Test', 'Customer',
                '+905000000000', 'customer@example.test',
                'Toyota', 'Corolla', 'TEST-PLATE', 'SEDAN',
                ${pickup.name}, ${returnLocation.name},
                2, 1800, 3600, 0, 3600,
                'TRY', NOW()
            )
        `;

        return reservationId;
    }

    // CREATE

    describe('createForTenant', () => {
        it('persists a location with the correct tenant and defaults', async () => {
            const result = await service.createForTenant(
                tenantA,
                {
                    name: 'Merkez Ofis',
                    type: 'BRANCH',
                },
            );

            const saved = await prisma.location.findUniqueOrThrow({
                where: {
                    id: result.id,
                },
            });

            expect(saved).toMatchObject({
                tenantId: tenantA,
                name: 'Merkez Ofis',
                type: 'BRANCH',
                address: null,
                isActive: true,
                allowsPickup: true,
                allowsReturn: true,
                deletedAt: null,
            });

            expect(result).not.toHaveProperty('tenantId');
            expect(result).not.toHaveProperty('deletedAt');
        });

        it('persists explicitly disabled capabilities', async () => {
            const result = await service.createForTenant(
                tenantA,
                {
                    name: 'Disabled Capabilities',
                    type: 'OTHER',
                    allowsPickup: false,
                    allowsReturn: false,
                },
            );

            const saved = await prisma.location.findUniqueOrThrow({
                where: {
                    id: result.id,
                },
            });

            expect(saved.isActive).toBe(true);
            expect(saved.allowsPickup).toBe(false);
            expect(saved.allowsReturn).toBe(false);
        });

        it('does not allow a forged tenant ID to change ownership', async () => {
            const dto = {
                name: 'Forged Tenant',
                type: 'BRANCH' as const,
                tenantId: tenantB,
            };

            const result = await service.createForTenant(
                tenantA,
                dto,
            );

            const saved = await prisma.location.findUniqueOrThrow({
                where: {
                    id: result.id,
                },
            });

            expect(saved.tenantId).toBe(tenantA);
        });
    });

    // LIST

    describe('findAllForTenant', () => {
        it('lists only locations belonging to the requested tenant', async () => {
            const locationA = await service.createForTenant(
                tenantA,
                {
                    name: 'Tenant A Location',
                    type: 'BRANCH',
                },
            );

            await service.createForTenant(tenantB, {
                name: 'Tenant B Location',
                type: 'BRANCH',
            });

            const result = await service.findAllForTenant(
                tenantA,
                new ListLocationsQueryDto(),
            );

            expect(result.items.map((item) => item.id)).toEqual([
                locationA.id,
            ]);

            expect(result.pagination.total).toBe(1);
        });

        it('includes passive locations and excludes soft-deleted locations', async () => {
            const passive = await service.createForTenant(
                tenantA,
                {
                    name: 'Passive Location',
                    type: 'BRANCH',
                    isActive: false,
                },
            );

            const deleted = await service.createForTenant(
                tenantA,
                {
                    name: 'Deleted Location',
                    type: 'OTHER',
                },
            );

            await prisma.location.update({
                where: {
                    id: deleted.id,
                },
                data: {
                    isActive: false,
                    deletedAt: new Date(),
                },
            });

            const result = await service.findAllForTenant(
                tenantA,
                new ListLocationsQueryDto(),
            );

            expect(result.items.map((item) => item.id)).toEqual([
                passive.id,
            ]);

            expect(result.pagination.total).toBe(1);
        });

        it('applies filters and case-insensitive search', async () => {
            const expected = await service.createForTenant(
                tenantA,
                {
                    name: 'Airport Terminal',
                    address: 'Ankara',
                    type: 'AIRPORT',
                    isActive: false,
                },
            );

            await service.createForTenant(tenantA, {
                name: 'Airport Branch',
                address: 'Ankara',
                type: 'BRANCH',
                isActive: false,
            });

            await service.createForTenant(tenantA, {
                name: 'Active Airport',
                address: 'Ankara',
                type: 'AIRPORT',
                isActive: true,
            });

            const query = new ListLocationsQueryDto();

            query.search = 'ankara';
            query.type = 'AIRPORT';
            query.isActive = false;

            const result = await service.findAllForTenant(
                tenantA,
                query,
            );

            expect(result.items.map((item) => item.id)).toEqual([
                expected.id,
            ]);

            expect(result.pagination.total).toBe(1);
        });

        it('returns consistent pagination and stable ordering', async () => {
            const ids: string[] = [];

            for (let index = 0; index < 3; index++) {
                const location = await service.createForTenant(
                    tenantA,
                    {
                        name: 'Same Name',
                        type: 'BRANCH',
                    },
                );

                ids.push(location.id);
            }

            ids.sort();

            const query = new ListLocationsQueryDto();

            query.page = 1;
            query.limit = 2;
            query.sortBy = 'name';
            query.sortOrder = 'asc';

            const firstPage = await service.findAllForTenant(
                tenantA,
                query,
            );

            query.page = 2;

            const secondPage = await service.findAllForTenant(
                tenantA,
                query,
            );

            expect(
                firstPage.items.map((item) => item.id),
            ).toEqual(ids.slice(0, 2));

            expect(
                secondPage.items.map((item) => item.id),
            ).toEqual(ids.slice(2));

            expect(firstPage.pagination).toEqual({
                page: 1,
                limit: 2,
                total: 3,
                totalPages: 2,
            });

            expect(secondPage.pagination.total).toBe(3);
        });

        it('returns an empty list for a tenant without locations', async () => {
            await service.createForTenant(tenantB, {
                name: 'Other Tenant Location',
                type: 'BRANCH',
            });

            const result = await service.findAllForTenant(
                tenantA,
                new ListLocationsQueryDto(),
            );

            expect(result).toEqual({
                items: [],
                pagination: {
                    page: 1,
                    limit: 20,
                    total: 0,
                    totalPages: 0,
                },
            });
        });
    });

    // DETAIL

    describe('findOneForTenant', () => {
        it('returns an owned location', async () => {
            const created = await service.createForTenant(
                tenantA,
                {
                    name: 'Merkez Ofis',
                    type: 'BRANCH',
                },
            );

            const result = await service.findOneForTenant(
                tenantA,
                created.id,
            );

            expect(result).toEqual(created);
        });

        it('rejects cross-tenant access', async () => {
            const created = await service.createForTenant(
                tenantB,
                {
                    name: 'Tenant B Location',
                    type: 'BRANCH',
                },
            );

            await expect(
                service.findOneForTenant(tenantA, created.id),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('does not return a soft-deleted location', async () => {
            const created = await service.createForTenant(
                tenantA,
                {
                    name: 'Deleted Location',
                    type: 'BRANCH',
                },
            );

            await prisma.location.update({
                where: {
                    id: created.id,
                },
                data: {
                    isActive: false,
                    deletedAt: new Date(),
                },
            });

            await expect(
                service.findOneForTenant(tenantA, created.id),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('returns passive locations to the tenant administrator', async () => {
            const created = await service.createForTenant(
                tenantA,
                {
                    name: 'Passive Location',
                    type: 'BRANCH',
                    isActive: false,
                },
            );

            const result = await service.findOneForTenant(
                tenantA,
                created.id,
            );

            expect(result.isActive).toBe(false);
        });
    });

    // UPDATE

    describe('updateForTenant', () => {
        it('updates only supplied fields and preserves ownership', async () => {
            const created = await service.createForTenant(
                tenantA,
                {
                    name: 'Original Name',
                    type: 'BRANCH',
                    address: 'Original Address',
                },
            );

            await service.updateForTenant(
                tenantA,
                created.id,
                {
                    name: 'Updated Name',
                    allowsPickup: false,
                },
            );

            const saved = await prisma.location.findUniqueOrThrow({
                where: {
                    id: created.id,
                },
            });

            expect(saved).toMatchObject({
                tenantId: tenantA,
                name: 'Updated Name',
                type: 'BRANCH',
                address: 'Original Address',
                allowsPickup: false,
                allowsReturn: true,
                isActive: true,
            });
        });

        it('allows clearing a nullable address', async () => {
            const created = await service.createForTenant(
                tenantA,
                {
                    name: 'Address Test',
                    type: 'BRANCH',
                    address: 'Old Address',
                },
            );

            const result = await service.updateForTenant(
                tenantA,
                created.id,
                {
                    address: null,
                },
            );

            expect(result.address).toBeNull();

            const saved = await prisma.location.findUniqueOrThrow({
                where: {
                    id: created.id,
                },
            });

            expect(saved.address).toBeNull();
        });

        it('allows reactivating a passive location', async () => {
            const created = await service.createForTenant(
                tenantA,
                {
                    name: 'Passive Location',
                    type: 'BRANCH',
                    isActive: false,
                },
            );

            const result = await service.updateForTenant(
                tenantA,
                created.id,
                {
                    isActive: true,
                },
            );

            expect(result.isActive).toBe(true);
        });

        it('rejects cross-tenant updates without changing the record', async () => {
            const created = await service.createForTenant(
                tenantB,
                {
                    name: 'Original Name',
                    type: 'BRANCH',
                },
            );

            await expect(
                service.updateForTenant(
                    tenantA,
                    created.id,
                    {
                        name: 'Unauthorized Update',
                    },
                ),
            ).rejects.toBeInstanceOf(NotFoundException);

            const saved = await prisma.location.findUniqueOrThrow({
                where: {
                    id: created.id,
                },
            });

            expect(saved.name).toBe('Original Name');
            expect(saved.tenantId).toBe(tenantB);
        });

        it('rejects updates to soft-deleted locations', async () => {
            const created = await service.createForTenant(
                tenantA,
                {
                    name: 'Deleted Location',
                    type: 'BRANCH',
                },
            );

            await prisma.location.update({
                where: {
                    id: created.id,
                },
                data: {
                    deletedAt: new Date(),
                    isActive: false,
                },
            });

            await expect(
                service.updateForTenant(
                    tenantA,
                    created.id,
                    {
                        isActive: true,
                    },
                ),
            ).rejects.toBeInstanceOf(NotFoundException);

            const saved = await prisma.location.findUniqueOrThrow({
                where: {
                    id: created.id,
                },
            });

            expect(saved.deletedAt).not.toBeNull();
            expect(saved.isActive).toBe(false);
        });
    });

    // DELETE

    describe('deleteForTenant', () => {
        it('hard deletes an unreferenced location', async () => {
            const created = await service.createForTenant(
                tenantA,
                {
                    name: 'Unreferenced Location',
                    type: 'BRANCH',
                },
            );

            await service.deleteForTenant(
                tenantA,
                created.id,
            );

            const saved = await prisma.location.findUnique({
                where: {
                    id: created.id,
                },
            });

            expect(saved).toBeNull();
        });

        it('hard deletes an unreferenced passive location', async () => {
            const created = await service.createForTenant(
                tenantA,
                {
                    name: 'Passive Location',
                    type: 'OTHER',
                    isActive: false,
                },
            );

            await service.deleteForTenant(
                tenantA,
                created.id,
            );

            expect(
                await prisma.location.findUnique({
                    where: {
                        id: created.id,
                    },
                }),
            ).toBeNull();
        });

        it('rejects cross-tenant deletion without removing the record', async () => {
            const created = await service.createForTenant(
                tenantB,
                {
                    name: 'Other Tenant Location',
                    type: 'BRANCH',
                },
            );

            await expect(
                service.deleteForTenant(
                    tenantA,
                    created.id,
                ),
            ).rejects.toBeInstanceOf(NotFoundException);

            const saved = await prisma.location.findUniqueOrThrow({
                where: {
                    id: created.id,
                },
            });

            expect(saved.tenantId).toBe(tenantB);
            expect(saved.deletedAt).toBeNull();
        });

        it('soft deletes a location referenced as pickup', async () => {
            const pickup = await service.createForTenant(
                tenantA,
                {
                    name: 'Airport',
                    type: 'AIRPORT',
                },
            );

            const returnLocation = await service.createForTenant(
                tenantA,
                {
                    name: 'City Center',
                    type: 'BRANCH',
                },
            );

            const reservationId =
                await createReservationFixture(
                    pickup.id,
                    returnLocation.id,
                );

            await service.deleteForTenant(
                tenantA,
                pickup.id,
            );

            const saved = await prisma.location.findUniqueOrThrow({
                where: {
                    id: pickup.id,
                },
            });

            expect(saved.isActive).toBe(false);
            expect(saved.deletedAt).toBeInstanceOf(Date);

            const reservation =
                await prisma.reservation.findUniqueOrThrow({
                    where: {
                        id: reservationId,
                    },
                });

            expect(reservation.pickupLocationId).toBe(
                pickup.id,
            );

            expect(reservation.pickupLocationNameSnapshot).toBe(
                'Airport',
            );
        });

        it('soft deletes a location referenced as return', async () => {
            const pickup = await service.createForTenant(
                tenantA,
                {
                    name: 'Airport',
                    type: 'AIRPORT',
                },
            );

            const returnLocation = await service.createForTenant(
                tenantA,
                {
                    name: 'Hotel',
                    type: 'HOTEL',
                },
            );

            const reservationId =
                await createReservationFixture(
                    pickup.id,
                    returnLocation.id,
                );

            await service.deleteForTenant(
                tenantA,
                returnLocation.id,
            );

            const saved = await prisma.location.findUniqueOrThrow({
                where: {
                    id: returnLocation.id,
                },
            });

            expect(saved.isActive).toBe(false);
            expect(saved.deletedAt).not.toBeNull();

            const reservation =
                await prisma.reservation.findUniqueOrThrow({
                    where: {
                        id: reservationId,
                    },
                });

            expect(reservation.returnLocationId).toBe(
                returnLocation.id,
            );

            expect(reservation.returnLocationNameSnapshot).toBe(
                'Hotel',
            );
        });

        it('preserves snapshots after renaming and deleting a referenced location', async () => {
            const location = await service.createForTenant(
                tenantA,
                {
                    name: 'Original Location',
                    type: 'BRANCH',
                },
            );

            const reservationId =
                await createReservationFixture(
                    location.id,
                    location.id,
                );

            await service.updateForTenant(
                tenantA,
                location.id,
                {
                    name: 'New Location Name',
                },
            );

            await service.deleteForTenant(
                tenantA,
                location.id,
            );

            const reservation =
                await prisma.reservation.findUniqueOrThrow({
                    where: {
                        id: reservationId,
                    },
                });

            expect(reservation.pickupLocationId).toBe(
                location.id,
            );

            expect(reservation.returnLocationId).toBe(
                location.id,
            );

            expect(
                reservation.pickupLocationNameSnapshot,
            ).toBe('Original Location');

            expect(
                reservation.returnLocationNameSnapshot,
            ).toBe('Original Location');

            const saved = await prisma.location.findUniqueOrThrow({
                where: {
                    id: location.id,
                },
            });

            expect(saved.name).toBe('New Location Name');
            expect(saved.deletedAt).not.toBeNull();

            const result = await service.findAllForTenant(
                tenantA,
                new ListLocationsQueryDto(),
            );

            expect(result.items).toHaveLength(0);

            await expect(
                service.findOneForTenant(
                    tenantA,
                    location.id,
                ),
            ).rejects.toBeInstanceOf(NotFoundException);

            await expect(
                service.updateForTenant(
                    tenantA,
                    location.id,
                    {
                        isActive: true,
                    },
                ),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('rejects repeated deletion of a soft-deleted location', async () => {
            const location = await service.createForTenant(
                tenantA,
                {
                    name: 'Referenced Location',
                    type: 'BRANCH',
                },
            );

            await createReservationFixture(
                location.id,
                location.id,
            );

            await service.deleteForTenant(
                tenantA,
                location.id,
            );

            const before = await prisma.location.findUniqueOrThrow({
                where: {
                    id: location.id,
                },
            });

            await expect(
                service.deleteForTenant(
                    tenantA,
                    location.id,
                ),
            ).rejects.toBeInstanceOf(NotFoundException);

            const after = await prisma.location.findUniqueOrThrow({
                where: {
                    id: location.id,
                },
            });

            expect(after.deletedAt).toEqual(before.deletedAt);
        });

        it('rejects deletion of a nonexistent location', async () => {
            await expect(
                service.deleteForTenant(
                    tenantA,
                    randomUUID(),
                ),
            ).rejects.toBeInstanceOf(NotFoundException);
        });
    });

    describe('concurrent location operations', () => {
        it('allows only one concurrent hard deletion', async () => {
            const location = await service.createForTenant(
                tenantA,
                {
                    name: 'Concurrent Hard Delete',
                    type: 'BRANCH',
                },
            );

            const results = await Promise.allSettled([
                service.deleteForTenant(
                    tenantA,
                    location.id,
                ),
                service.deleteForTenant(
                    tenantA,
                    location.id,
                ),
            ]);

            const successful = results.filter(
                (result) => result.status === 'fulfilled',
            );

            const rejected = results.filter(
                (result) => result.status === 'rejected',
            );

            expect(successful).toHaveLength(1);
            expect(rejected).toHaveLength(1);

            expect(rejected[0]?.reason).toBeInstanceOf(
                NotFoundException,
            );

            const saved = await prisma.location.findUnique({
                where: {
                    id: location.id,
                },
            });

            expect(saved).toBeNull();
        });

        it('allows only one concurrent soft deletion', async () => {
            const location = await service.createForTenant(
                tenantA,
                {
                    name: 'Concurrent Soft Delete',
                    type: 'BRANCH',
                },
            );

            const reservationId =
                await createReservationFixture(
                    location.id,
                    location.id,
                );

            const results = await Promise.allSettled([
                service.deleteForTenant(
                    tenantA,
                    location.id,
                ),
                service.deleteForTenant(
                    tenantA,
                    location.id,
                ),
            ]);

            const successful = results.filter(
                (result) => result.status === 'fulfilled',
            );

            const rejected = results.filter(
                (result) => result.status === 'rejected',
            );

            expect(successful).toHaveLength(1);
            expect(rejected).toHaveLength(1);

            expect(rejected[0]?.reason).toBeInstanceOf(
                NotFoundException,
            );

            const saved =
                await prisma.location.findUniqueOrThrow({
                    where: {
                        id: location.id,
                    },
                });

            expect(saved.isActive).toBe(false);
            expect(saved.deletedAt).not.toBeNull();

            const reservation =
                await prisma.reservation.findUniqueOrThrow({
                    where: {
                        id: reservationId,
                    },
                });

            expect(reservation.pickupLocationId).toBe(
                location.id,
            );

            expect(reservation.returnLocationId).toBe(
                location.id,
            );
        });

        it('waits for a concurrent reservation and then soft deletes the location', async () => {
            const location = await service.createForTenant(
                tenantA,
                {
                    name: 'Reservation Race Location',
                    type: 'BRANCH',
                },
            );

            let reservationId = '';

            let deletion:
                Promise<PromiseSettledResult<void>[]> | undefined;

            try {
                await prisma.$transaction(async (tx) => {
                    // Simulate the reservation-side locking protocol.

                    const locked = await tx.$queryRaw<
                        Array<{ id: string }>
                    >`
                    SELECT "id"
                    FROM "Location"
                    WHERE "id" = ${location.id}
                      AND "tenantId" = ${tenantA}
                      AND "deletedAt" IS NULL
                      AND "isActive" = true
                      AND "allowsPickup" = true
                      AND "allowsReturn" = true
                    FOR UPDATE
                `;

                    expect(locked).toHaveLength(1);

                    reservationId =
                        await createReservationFixture(
                            location.id,
                            location.id,
                            tx,
                        );

                    // Start deletion on a separate connection.

                    deletion = Promise.allSettled([
                        service.deleteForTenant(
                            tenantA,
                            location.id,
                        ),
                    ]);

                    // Verify that PostgreSQL is actually blocking
                    // another connection on this transaction.

                    let blocked = false;

                    const deadline = Date.now() + 2000;

                    while (Date.now() < deadline) {
                        const result = await tx.$queryRaw<
                            Array<{ blocked: boolean }>
                        >`
                        SELECT EXISTS (
                            SELECT 1
                            FROM pg_stat_activity AS activity
                            WHERE activity.datname = current_database()
                              AND pg_backend_pid() = ANY(
                                  pg_blocking_pids(activity.pid)
                              )
                        ) AS blocked
                    `;

                        if (result[0]?.blocked) {
                            blocked = true;
                            break;
                        }

                        await new Promise<void>((resolve) => {
                            setTimeout(resolve, 20);
                        });
                    }

                    expect(blocked).toBe(true);

                    // Returning commits the reservation transaction
                    // and releases the location lock.
                });
            } finally {
                if (deletion) {
                    const results = await deletion;

                    expect(results[0]?.status).toBe(
                        'fulfilled',
                    );
                }
            }

            expect(reservationId).not.toBe('');

            const saved =
                await prisma.location.findUniqueOrThrow({
                    where: {
                        id: location.id,
                    },
                });

            expect(saved.isActive).toBe(false);
            expect(saved.deletedAt).not.toBeNull();

            const reservation =
                await prisma.reservation.findUniqueOrThrow({
                    where: {
                        id: reservationId,
                    },
                });

            expect(reservation.pickupLocationId).toBe(
                location.id,
            );

            expect(reservation.returnLocationId).toBe(
                location.id,
            );

            expect(
                reservation.pickupLocationNameSnapshot,
            ).toBe('Reservation Race Location');

            expect(
                reservation.returnLocationNameSnapshot,
            ).toBe('Reservation Race Location');
        }, 15000);
    });

    it.each(['hard', 'soft'] as const)(
        'rejects new reservation selection when %s deletion wins the race',
        async (deletionType) => {
            const location = await service.createForTenant(
                tenantA,
                {
                    name: 'Deletion First Location',
                    type: 'BRANCH',
                },
            );

            let existingReservationId: string | undefined;

            if (deletionType === 'soft') {
                existingReservationId =
                    await createReservationFixture(
                        location.id,
                        location.id,
                    );
            }

            let reservationAttempt:
                Promise<PromiseSettledResult<boolean>[]> | undefined;

            try {
                await prisma.$transaction(async (tx) => {
                    const locked = await tx.$queryRaw<
                        Array<{ id: string }>
                    >`
                    SELECT "id"
                    FROM "Location"
                    WHERE "id" = ${location.id}
                      AND "tenantId" = ${tenantA}
                    FOR UPDATE
                `;

                    expect(locked).toHaveLength(1);

                    // Simulate the deletion-side transaction.

                    if (deletionType === 'hard') {
                        await tx.location.deleteMany({
                            where: {
                                id: location.id,
                                tenantId: tenantA,
                            },
                        });
                    } else {
                        await tx.location.updateMany({
                            where: {
                                id: location.id,
                                tenantId: tenantA,
                            },
                            data: {
                                isActive: false,
                                deletedAt: new Date(),
                            },
                        });
                    }

                    // Start a reservation attempt on another connection.

                    reservationAttempt = Promise.allSettled([
                        prisma.$transaction(async (reservationTx) => {
                            const availableLocations =
                                await reservationTx.$queryRaw<
                                    Array<{ id: string }>
                                >`
                                SELECT "id"
                                FROM "Location"
                                WHERE "id" = ${location.id}
                                  AND "tenantId" = ${tenantA}
                                  AND "deletedAt" IS NULL
                                  AND "isActive" = true
                                  AND "allowsPickup" = true
                                  AND "allowsReturn" = true
                                FOR UPDATE
                            `;

                            if (availableLocations.length === 0) {
                                return false;
                            }

                            await createReservationFixture(
                                location.id,
                                location.id,
                                reservationTx,
                            );

                            return true;
                        }),
                    ]);

                    let blocked = false;

                    const deadline = Date.now() + 2000;

                    while (Date.now() < deadline) {
                        const result = await tx.$queryRaw<
                            Array<{ blocked: boolean }>
                        >`
                        SELECT EXISTS (
                            SELECT 1
                            FROM pg_stat_activity AS activity
                            WHERE activity.datname = current_database()
                              AND pg_backend_pid() = ANY(
                                  pg_blocking_pids(activity.pid)
                              )
                        ) AS blocked
                    `;

                        if (result[0]?.blocked) {
                            blocked = true;
                            break;
                        }

                        await new Promise<void>((resolve) => {
                            setTimeout(resolve, 20);
                        });
                    }

                    expect(blocked).toBe(true);
                });
            } finally {
                if (reservationAttempt) {
                    const results = await reservationAttempt;

                    expect(results).toEqual([
                        {
                            status: 'fulfilled',
                            value: false,
                        },
                    ]);
                }
            }

            const reservationCount =
                await prisma.reservation.count({
                    where: {
                        tenantId: tenantA,
                        OR: [
                            {
                                pickupLocationId: location.id,
                            },
                            {
                                returnLocationId: location.id,
                            },
                        ],
                    },
                });

            const saved = await prisma.location.findUnique({
                where: {
                    id: location.id,
                },
            });

            if (deletionType === 'hard') {
                expect(saved).toBeNull();
                expect(reservationCount).toBe(0);
            } else {
                expect(saved?.isActive).toBe(false);
                expect(saved?.deletedAt).toBeInstanceOf(Date);
                expect(reservationCount).toBe(1);

                const existingReservation =
                    await prisma.reservation.findUniqueOrThrow({
                        where: {
                            id: existingReservationId!,
                        },
                    });

                expect(
                    existingReservation.pickupLocationNameSnapshot,
                ).toBe('Deletion First Location');

                expect(
                    existingReservation.returnLocationNameSnapshot,
                ).toBe('Deletion First Location');
            }
        },
        15000,
    );

    it('hard deletes the location after a concurrent reservation rolls back', async () => {
        const location = await service.createForTenant(
            tenantA,
            {
                name: 'Rollback Location',
                type: 'BRANCH',
            },
        );

        const rollbackError = new Error(
            'Simulated reservation rollback',
        );

        let reservationId = '';

        let deletion:
            Promise<PromiseSettledResult<void>[]> | undefined;

        try {
            await expect(
                prisma.$transaction(async (tx) => {
                    const locked = await tx.$queryRaw<
                        Array<{ id: string }>
                    >`
                    SELECT "id"
                    FROM "Location"
                    WHERE "id" = ${location.id}
                      AND "tenantId" = ${tenantA}
                      AND "deletedAt" IS NULL
                    FOR UPDATE
                `;

                    expect(locked).toHaveLength(1);

                    reservationId =
                        await createReservationFixture(
                            location.id,
                            location.id,
                            tx,
                        );

                    deletion = Promise.allSettled([
                        service.deleteForTenant(
                            tenantA,
                            location.id,
                        ),
                    ]);

                    let blocked = false;

                    const deadline = Date.now() + 2000;

                    while (Date.now() < deadline) {
                        const result = await tx.$queryRaw<
                            Array<{ blocked: boolean }>
                        >`
                        SELECT EXISTS (
                            SELECT 1
                            FROM pg_stat_activity AS activity
                            WHERE activity.datname = current_database()
                              AND pg_backend_pid() = ANY(
                                  pg_blocking_pids(activity.pid)
                              )
                        ) AS blocked
                    `;

                        if (result[0]?.blocked) {
                            blocked = true;
                            break;
                        }

                        await new Promise<void>((resolve) => {
                            setTimeout(resolve, 20);
                        });
                    }

                    expect(blocked).toBe(true);

                    // Force the reservation transaction to roll back.

                    throw rollbackError;
                }),
            ).rejects.toBe(rollbackError);
        } finally {
            if (deletion) {
                const results = await deletion;

                expect(results).toEqual([
                    {
                        status: 'fulfilled',
                        value: undefined,
                    },
                ]);
            }
        }

        expect(reservationId).not.toBe('');

        const reservation = await prisma.reservation.findUnique({
            where: {
                id: reservationId,
            },
        });

        expect(reservation).toBeNull();

        const saved = await prisma.location.findUnique({
            where: {
                id: location.id,
            },
        });

        expect(saved).toBeNull();

        expect(
            await prisma.customer.count({
                where: {
                    tenantId: tenantA,
                },
            }),
        ).toBe(0);

        expect(
            await prisma.vehicle.count({
                where: {
                    tenantId: tenantA,
                },
            }),
        ).toBe(0);
    }, 15000);
});