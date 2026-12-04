
import { randomUUID } from 'node:crypto';

import { PrismaPg } from '@prisma/adapter-pg';
import {
    BadRequestException,
    NotFoundException,
} from '@nestjs/common';

import {
    beforeAll,
    afterAll,
    beforeEach,
    afterEach,
    describe,
    expect,
    it,
} from 'vitest';

import {
    PrismaClient,
    Prisma,
} from '../../generated/prisma/client.js';

import type { PrismaService } from '../../src/prisma/prisma.service.js';

import { ExtraServicesService } from '../../src/extra-services/extra-services.service.js';

import { ListExtraServicesQueryDto } from '../../src/extra-services/dto/list-extra-services-query.dto.js';

import type { CreateExtraServiceDto } from '../../src/extra-services/dto/create-extra-service.dto.js';

// 1. Test veritabanı güvenlik kontrolü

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

// 2. Gerçek Prisma bağlantısı

const prisma = new PrismaClient({
    adapter: new PrismaPg({
        connectionString: databaseUrl,
    }),
});

const service = new ExtraServicesService(
    prisma as unknown as PrismaService,
);

describe('I2 - ExtraServicesService PostgreSQL Integration', () => {
    let tenantA: string;
    let tenantB: string;

    let databaseVerified = false;

    const defaultDto = {
        name: 'Baby Seat',
        description: 'Child safety seat',
        pricingType: 'PER_DAY',
        price: '150.00',
        currency: 'TRY',
    } satisfies CreateExtraServiceDto;

    beforeAll(async () => {
        await prisma.$connect();

        const result = await prisma.$queryRaw<
            Array<{ name: string }>
        >`
            SELECT current_database() AS name
        `;

        if (result[0]?.name !== 'rentacar_test') {
            throw new Error(
                'Unexpected database connection.',
            );
        }

        databaseVerified = true;
    });

    // Her test için birbirinden bağımsız iki şirket oluşturulur.

    beforeEach(async () => {
        tenantA = randomUUID();
        tenantB = randomUUID();

        await prisma.tenant.createMany({
            data: [
                {
                    id: tenantA,
                    name: 'I2 Test Tenant A',
                    slug: `i2-${tenantA}`,
                    status: 'APPROVED',
                },
                {
                    id: tenantB,
                    name: 'I2 Test Tenant B',
                    slug: `i2-${tenantB}`,
                    status: 'APPROVED',
                },
            ],
        });
    });

    // Yalnızca ilgili testin oluşturduğu kayıtlar temizlenir.

    afterEach(async () => {
        if (
            !databaseVerified ||
            !tenantA ||
            !tenantB
        ) {
            return;
        }

        const tenantIds = [tenantA, tenantB];

        const where = {
            tenantId: {
                in: tenantIds,
            },
        };

        await prisma.$transaction([
            prisma.reservationExtra.deleteMany({ where }),
            prisma.reservation.deleteMany({ where }),
            prisma.extraService.deleteMany({ where }),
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

    // Ek hizmet oluşturma yardımcı fonksiyonu.

    async function createExtraService(
        tenantId: string = tenantA,
        overrides: Partial<CreateExtraServiceDto> = {},
    ) {
        return service.createForTenant(
            tenantId,
            {
                ...defaultDto,
                ...overrides,
            },
        );
    }

    // 3. Rezervasyon fixture oluşturma.

    async function createReservationFixture(
        extraServiceId: string,
        db: Prisma.TransactionClient = prisma,
        ownerTenantId: string = tenantA,
    ) {
        const customerId = randomUUID();
        const vehicleId = randomUUID();
        const locationId = randomUUID();
        const reservationId = randomUUID();
        const reservationExtraId = randomUUID();

        const extraService =
            await db.extraService.findUniqueOrThrow({
                where: {
                    id: extraServiceId,
                },
            });

        const quantity = 1;
        const rentalDays = 2;

        const extrasTotal = extraService.price.mul(
            extraService.pricingType === 'PER_DAY'
                ? rentalDays * quantity
                : quantity,
        );

        const rentalTotal =
            new Prisma.Decimal('3600.00').plus(
                extrasTotal,
            );

        await db.$executeRaw`
            INSERT INTO "Customer" (
                "id", "tenantId",
                "firstName", "lastName",
                "phone", "email",
                "dateOfBirth", "updatedAt"
            )
            VALUES (
                ${customerId}, ${ownerTenantId},
                'Test', 'Customer',
                '+905000000000',
                'customer@example.test',
                '2000-01-01', NOW()
            )
        `;

        await db.$executeRaw`
            INSERT INTO "Vehicle" (
                "id", "tenantId", "plate",
                "make", "model", "modelYear",
                "category", "transmission",
                "fuelType", "seatCount",
                "odometerKm", "dailyPrice",
                "currency", "updatedAt"
            )
            VALUES (
                ${vehicleId}, ${ownerTenantId},
                ${`I2-${randomUUID()}`},
                'Toyota', 'Corolla', 2025,
                'SEDAN', 'AUTOMATIC',
                'HYBRID', 5, 1000,
                1800, 'TRY', NOW()
            )
        `;

        await db.$executeRaw`
            INSERT INTO "Location" (
                "id", "tenantId", "name",
                "type", "updatedAt"
            )
            VALUES (
                ${locationId}, ${ownerTenantId},
                'Test Branch',
                'BRANCH', NOW()
            )
        `;

        await db.$executeRaw`
            INSERT INTO "Reservation" (
                "id", "tenantId",
                "customerId", "vehicleId",
                "pickupLocationId",
                "returnLocationId",
                "pickupAt", "returnAt",
                "trackingCodeHash",
                "trackingKeyVersion",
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
                "rentalDays",
                "dailyPriceSnapshot",
                "vehicleTotal",
                "extrasTotal",
                "rentalTotal",
                "currency",
                "updatedAt"
            )
            VALUES (
                ${reservationId}, ${ownerTenantId},
                ${customerId}, ${vehicleId},
                ${locationId}, ${locationId},
                '2027-01-10T09:00:00Z',
                '2027-01-12T09:00:00Z',
                ${randomUUID()}, 1,
                'Test', 'Customer',
                '+905000000000',
                'customer@example.test',
                'Toyota', 'Corolla',
                'TEST-PLATE', 'SEDAN',
                'Test Branch', 'Test Branch',
                ${rentalDays},
                1800, 3600,
                ${extrasTotal},
                ${rentalTotal},
                'TRY', NOW()
            )
        `;

        await db.reservationExtra.create({
            data: {
                id: reservationExtraId,
                tenantId: ownerTenantId,
                reservationId,
                extraServiceId,
                nameSnapshot: extraService.name,
                pricingTypeSnapshot:
                    extraService.pricingType,
                unitPriceSnapshot:
                    extraService.price,
                currencySnapshot:
                    extraService.currency,
                quantity,
                totalPrice: extrasTotal,
            },
        });

        return {
            reservationId,
            reservationExtraId,
        };
    }

    // Başka bir PostgreSQL bağlantısının mevcut transaction
    // tarafından gerçekten bloke edildiğini kontrol eder.

    async function waitForBlockedConnection(
        tx: Prisma.TransactionClient,
    ) {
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
                return;
            }

            await new Promise<void>((resolve) => {
                setTimeout(resolve, 20);
            });
        }

        throw new Error(
            'Expected a blocked PostgreSQL connection.',
        );
    }

    // H5 rezervasyon tarafındaki kilitleme protokolünün simülasyonu.

    async function lockAvailableExtraService(
        tx: Prisma.TransactionClient,
        id: string,
    ) {
        return tx.$queryRaw<
            Array<{ id: string }>
        >`
            SELECT "id"
            FROM "ExtraService"
            WHERE "id" = ${id}
              AND "tenantId" = ${tenantA}
              AND "deletedAt" IS NULL
              AND "isActive" = true
            FOR UPDATE
        `;
    }

    // CREATE

    describe('createForTenant', () => {
        it('persists an extra service with correct ownership and defaults', async () => {
            const result = await createExtraService();

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: result.id,
                    },
                });

            expect(saved).toMatchObject({
                tenantId: tenantA,
                name: 'Baby Seat',
                description: 'Child safety seat',
                pricingType: 'PER_DAY',
                currency: 'TRY',
                maxQuantity: 1,
                isActive: true,
                deletedAt: null,
            });

            expect(saved.price.toFixed(2)).toBe('150.00');

            expect(result.price).toBe('150.00');
            expect(result).not.toHaveProperty('tenantId');
            expect(result).not.toHaveProperty('deletedAt');
        });

        it('persists explicitly inactive services', async () => {
            const result = await createExtraService(
                tenantA,
                {
                    isActive: false,
                    maxQuantity: 5,
                },
            );

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: result.id,
                    },
                });

            expect(saved.isActive).toBe(false);
            expect(saved.maxQuantity).toBe(5);
        });

        it.each([
            '0.00',
            '0.01',
            '1234.56',
            '9999999999.99',
        ])(
            'persists decimal price %s accurately',
            async (price) => {
                const result = await createExtraService(
                    tenantA,
                    { price },
                );

                const saved =
                    await prisma.extraService.findUniqueOrThrow({
                        where: {
                            id: result.id,
                        },
                    });

                expect(saved.price.toFixed(2)).toBe(price);
                expect(result.price).toBe(price);
            },
        );

        it.each([null, '', '   '])(
            'normalizes description %s to null',
            async (description) => {
                const result = await createExtraService(
                    tenantA,
                    { description },
                );

                const saved =
                    await prisma.extraService.findUniqueOrThrow({
                        where: {
                            id: result.id,
                        },
                    });

                expect(saved.description).toBeNull();
            },
        );

        it('does not allow a forged tenant ID to change ownership', async () => {
            const dto = {
                ...defaultDto,
                tenantId: tenantB,
            };

            const result = await service.createForTenant(
                tenantA,
                dto,
            );

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: result.id,
                    },
                });

            expect(saved.tenantId).toBe(tenantA);
        });
    });

    // LIST

    describe('findAllForTenant', () => {
        it('lists only services belonging to the requested tenant', async () => {
            const owned = await createExtraService(
                tenantA,
            );

            await createExtraService(tenantB);

            const result = await service.findAllForTenant(
                tenantA,
                new ListExtraServicesQueryDto(),
            );

            expect(
                result.items.map((item) => item.id),
            ).toEqual([owned.id]);

            expect(result.pagination.total).toBe(1);
        });

        it('includes inactive services but excludes soft-deleted services', async () => {
            const inactive = await createExtraService(
                tenantA,
                {
                    name: 'Inactive Service',
                    isActive: false,
                },
            );

            const deleted = await createExtraService(
                tenantA,
                {
                    name: 'Deleted Service',
                },
            );

            await prisma.extraService.update({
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
                new ListExtraServicesQueryDto(),
            );

            expect(
                result.items.map((item) => item.id),
            ).toEqual([inactive.id]);

            expect(result.pagination.total).toBe(1);
        });

        it.each([true, false])(
            'filters by active status %s',
            async (isActive) => {
                await createExtraService(
                    tenantA,
                    { isActive: true },
                );

                await createExtraService(
                    tenantA,
                    { isActive: false },
                );

                const query =
                    new ListExtraServicesQueryDto();

                query.isActive = isActive;

                const result =
                    await service.findAllForTenant(
                        tenantA,
                        query,
                    );

                expect(result.items).toHaveLength(1);

                expect(result.items[0]?.isActive).toBe(
                    isActive,
                );
            },
        );

        it('filters services by pricing type', async () => {
            const fixed = await createExtraService(
                tenantA,
                { pricingType: 'FIXED' },
            );

            await createExtraService(
                tenantA,
                { pricingType: 'PER_DAY' },
            );

            const query =
                new ListExtraServicesQueryDto();

            query.pricingType = 'FIXED';

            const result = await service.findAllForTenant(
                tenantA,
                query,
            );

            expect(
                result.items.map((item) => item.id),
            ).toEqual([fixed.id]);
        });

        it('filters services by currency', async () => {
            const expected = await createExtraService(
                tenantA,
                { currency: 'TRY' },
            );

            await createExtraService(
                tenantA,
                { currency: 'EUR' },
            );

            const query =
                new ListExtraServicesQueryDto();

            query.currency = 'TRY';

            const result = await service.findAllForTenant(
                tenantA,
                query,
            );

            expect(
                result.items.map((item) => item.id),
            ).toEqual([expected.id]);
        });

        it('searches name or description case-insensitively', async () => {
            const nameMatch = await createExtraService(
                tenantA,
                {
                    name: 'Baby Seat',
                    description: 'Safety equipment',
                },
            );

            const descriptionMatch =
                await createExtraService(
                    tenantA,
                    {
                        name: 'Child Seat',
                        description: 'BABY equipment',
                    },
                );

            await createExtraService(
                tenantA,
                {
                    name: 'Navigation',
                    description: 'GPS device',
                },
            );

            await createExtraService(tenantB);

            const query =
                new ListExtraServicesQueryDto();

            query.search = 'baby';

            const result = await service.findAllForTenant(
                tenantA,
                query,
            );

            expect(
                result.items.map((item) => item.id).sort(),
            ).toEqual(
                [nameMatch.id, descriptionMatch.id].sort(),
            );

            expect(result.pagination.total).toBe(2);
        });

        it('combines search and all filters', async () => {
            const expected = await createExtraService(
                tenantA,
                {
                    pricingType: 'FIXED',
                    currency: 'TRY',
                    isActive: false,
                },
            );

            await createExtraService(
                tenantA,
                {
                    pricingType: 'PER_DAY',
                    isActive: false,
                },
            );

            await createExtraService(
                tenantA,
                {
                    pricingType: 'FIXED',
                    isActive: true,
                },
            );

            const query =
                new ListExtraServicesQueryDto();

            query.search = 'baby';
            query.pricingType = 'FIXED';
            query.currency = 'TRY';
            query.isActive = false;

            const result = await service.findAllForTenant(
                tenantA,
                query,
            );

            expect(
                result.items.map((item) => item.id),
            ).toEqual([expected.id]);

            expect(result.pagination.total).toBe(1);
        });

        it('sorts prices numerically in ascending order', async () => {
            for (const price of [
                '100.00',
                '9.00',
                '20.00',
            ]) {
                await createExtraService(
                    tenantA,
                    { price },
                );
            }

            const query =
                new ListExtraServicesQueryDto();

            query.sortBy = 'price';
            query.sortOrder = 'asc';

            const result = await service.findAllForTenant(
                tenantA,
                query,
            );

            expect(
                result.items.map((item) => item.price),
            ).toEqual([
                '9.00',
                '20.00',
                '100.00',
            ]);
        });

        it('sorts prices numerically in descending order', async () => {
            for (const price of [
                '100.00',
                '9.00',
                '20.00',
            ]) {
                await createExtraService(
                    tenantA,
                    { price },
                );
            }

            const query =
                new ListExtraServicesQueryDto();

            query.sortBy = 'price';
            query.sortOrder = 'desc';

            const result = await service.findAllForTenant(
                tenantA,
                query,
            );

            expect(
                result.items.map((item) => item.price),
            ).toEqual([
                '100.00',
                '20.00',
                '9.00',
            ]);
        });

        it('provides deterministic pagination when sort values are identical', async () => {
            const ids: string[] = [];

            for (let index = 0; index < 5; index++) {
                const created =
                    await createExtraService();

                ids.push(created.id);
            }

            ids.sort();

            const query =
                new ListExtraServicesQueryDto();

            query.limit = 2;
            query.sortBy = 'name';
            query.sortOrder = 'asc';

            query.page = 1;

            const firstPage =
                await service.findAllForTenant(
                    tenantA,
                    query,
                );

            query.page = 2;

            const secondPage =
                await service.findAllForTenant(
                    tenantA,
                    query,
                );

            query.page = 3;

            const thirdPage =
                await service.findAllForTenant(
                    tenantA,
                    query,
                );

            expect(
                [
                    ...firstPage.items,
                    ...secondPage.items,
                    ...thirdPage.items,
                ].map((item) => item.id),
            ).toEqual(ids);

            expect(firstPage.pagination).toEqual({
                page: 1,
                limit: 2,
                total: 5,
                totalPages: 3,
            });
        });

        it('returns an empty list for a tenant without services', async () => {
            await createExtraService(tenantB);

            const result = await service.findAllForTenant(
                tenantA,
                new ListExtraServicesQueryDto(),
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

        it('returns an empty page beyond the last page', async () => {
            await createExtraService();

            const query =
                new ListExtraServicesQueryDto();

            query.page = 5;

            const result = await service.findAllForTenant(
                tenantA,
                query,
            );

            expect(result.items).toEqual([]);
            expect(result.pagination.total).toBe(1);
            expect(result.pagination.totalPages).toBe(1);
        });
    });

    // DETAIL

    describe('findOneForTenant', () => {
        it('returns an owned extra service', async () => {
            const created = await createExtraService();

            const result = await service.findOneForTenant(
                tenantA,
                created.id,
            );

            expect(result).toEqual(created);
        });

        it('rejects cross-tenant access', async () => {
            const created =
                await createExtraService(tenantB);

            await expect(
                service.findOneForTenant(
                    tenantA,
                    created.id,
                ),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('returns inactive non-deleted services', async () => {
            const created = await createExtraService(
                tenantA,
                { isActive: false },
            );

            const result = await service.findOneForTenant(
                tenantA,
                created.id,
            );

            expect(result.isActive).toBe(false);
        });

        it('does not return soft-deleted services', async () => {
            const created = await createExtraService();

            await prisma.extraService.update({
                where: {
                    id: created.id,
                },
                data: {
                    deletedAt: new Date(),
                    isActive: false,
                },
            });

            await expect(
                service.findOneForTenant(
                    tenantA,
                    created.id,
                ),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('returns 404 for an unknown service', async () => {
            await expect(
                service.findOneForTenant(
                    tenantA,
                    randomUUID(),
                ),
            ).rejects.toBeInstanceOf(NotFoundException);
        });
    });

    // UPDATE

    describe('updateForTenant', () => {
        it('updates only supplied fields and preserves ownership', async () => {
            const created = await createExtraService(
                tenantA,
                {
                    maxQuantity: 5,
                    isActive: false,
                },
            );

            await service.updateForTenant(
                tenantA,
                created.id,
                {
                    price: '250.00',
                },
            );

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            expect(saved.price.toFixed(2)).toBe('250.00');

            expect(saved).toMatchObject({
                tenantId: tenantA,
                name: created.name,
                description: created.description,
                currency: created.currency,
                pricingType: created.pricingType,
                maxQuantity: 5,
                isActive: false,
            });
        });

        it('updates all mutable fields', async () => {
            const created = await createExtraService();

            const dto = {
                name: 'Navigation',
                description: 'GPS device',
                pricingType: 'FIXED' as const,
                price: '300.00',
                currency: 'EUR' as const,
                maxQuantity: 2,
                isActive: false,
            };

            const result = await service.updateForTenant(
                tenantA,
                created.id,
                dto,
            );

            expect(result).toMatchObject(dto);

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            expect(saved).toMatchObject({
                ...dto,
                price: new Prisma.Decimal(dto.price),
                tenantId: tenantA,
            });
        });

        it('allows clearing a nullable description', async () => {
            const created = await createExtraService();

            const result = await service.updateForTenant(
                tenantA,
                created.id,
                { description: null },
            );

            expect(result.description).toBeNull();

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            expect(saved.description).toBeNull();
        });

        it('allows reactivating an inactive service', async () => {
            const created = await createExtraService(
                tenantA,
                { isActive: false },
            );

            const result = await service.updateForTenant(
                tenantA,
                created.id,
                { isActive: true },
            );

            expect(result.isActive).toBe(true);
        });

        it('rejects an empty update without modifying the record', async () => {
            const created = await createExtraService();

            const before =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            await expect(
                service.updateForTenant(
                    tenantA,
                    created.id,
                    {},
                ),
            ).rejects.toBeInstanceOf(
                BadRequestException,
            );

            const after =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            expect(after).toEqual(before);
        });

        it('rejects cross-tenant updates without changing the record', async () => {
            const created =
                await createExtraService(tenantB);

            await expect(
                service.updateForTenant(
                    tenantA,
                    created.id,
                    {
                        name: 'Unauthorized Update',
                    },
                ),
            ).rejects.toBeInstanceOf(NotFoundException);

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            expect(saved.name).toBe(created.name);
            expect(saved.tenantId).toBe(tenantB);
        });

        it('rejects updates to soft-deleted services', async () => {
            const created = await createExtraService();

            await prisma.extraService.update({
                where: {
                    id: created.id,
                },
                data: {
                    isActive: false,
                    deletedAt: new Date(),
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
        });

        it('preserves reservation snapshots when catalog data changes', async () => {
            const created = await createExtraService();

            const fixture =
                await createReservationFixture(
                    created.id,
                );

            const before =
                await prisma.reservationExtra.findUniqueOrThrow({
                    where: {
                        id: fixture.reservationExtraId,
                    },
                });

            await service.updateForTenant(
                tenantA,
                created.id,
                {
                    name: 'Updated Service',
                    price: '500.00',
                    pricingType: 'FIXED',
                    currency: 'EUR',
                },
            );

            const after =
                await prisma.reservationExtra.findUniqueOrThrow({
                    where: {
                        id: fixture.reservationExtraId,
                    },
                });

            expect(after).toEqual(before);

            expect(after.nameSnapshot).toBe('Baby Seat');

            expect(
                after.unitPriceSnapshot.toFixed(2),
            ).toBe('150.00');

            expect(
                after.totalPrice.toFixed(2),
            ).toBe('300.00');
        });
    });

    // DELETE

    describe('deleteForTenant', () => {
        it('hard deletes an unreferenced service', async () => {
            const created = await createExtraService();

            await service.deleteForTenant(
                tenantA,
                created.id,
            );

            const saved =
                await prisma.extraService.findUnique({
                    where: {
                        id: created.id,
                    },
                });

            expect(saved).toBeNull();
        });

        it('soft deletes a referenced service and preserves snapshots', async () => {
            const created = await createExtraService();

            const fixture =
                await createReservationFixture(
                    created.id,
                );

            const before =
                await prisma.reservationExtra.findUniqueOrThrow({
                    where: {
                        id: fixture.reservationExtraId,
                    },
                });

            await service.deleteForTenant(
                tenantA,
                created.id,
            );

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            expect(saved.isActive).toBe(false);
            expect(saved.deletedAt).toBeInstanceOf(Date);

            const after =
                await prisma.reservationExtra.findUniqueOrThrow({
                    where: {
                        id: fixture.reservationExtraId,
                    },
                });

            expect(after).toEqual(before);
            expect(after.extraServiceId).toBe(created.id);

            const reservation =
                await prisma.reservation.findUniqueOrThrow({
                    where: {
                        id: fixture.reservationId,
                    },
                });

            expect(
                reservation.extrasTotal.toFixed(2),
            ).toBe('300.00');

            expect(
                reservation.rentalTotal.toFixed(2),
            ).toBe('3900.00');
        });

        it('soft deletes a referenced inactive service', async () => {
            const created = await createExtraService(
                tenantA,
                { isActive: false },
            );

            await createReservationFixture(created.id);

            await service.deleteForTenant(
                tenantA,
                created.id,
            );

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            expect(saved.isActive).toBe(false);
            expect(saved.deletedAt).toBeInstanceOf(Date);
        });

        it('rejects cross-tenant deletion', async () => {
            const created =
                await createExtraService(tenantB);

            await expect(
                service.deleteForTenant(
                    tenantA,
                    created.id,
                ),
            ).rejects.toBeInstanceOf(NotFoundException);

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            expect(saved.tenantId).toBe(tenantB);
            expect(saved.deletedAt).toBeNull();
        });

        it('returns 404 for a nonexistent service', async () => {
            await expect(
                service.deleteForTenant(
                    tenantA,
                    randomUUID(),
                ),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('rejects repeated hard deletion', async () => {
            const created = await createExtraService();

            await service.deleteForTenant(
                tenantA,
                created.id,
            );

            await expect(
                service.deleteForTenant(
                    tenantA,
                    created.id,
                ),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('rejects repeated soft deletion and preserves deletedAt', async () => {
            const created = await createExtraService();

            await createReservationFixture(created.id);

            await service.deleteForTenant(
                tenantA,
                created.id,
            );

            const before =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            await expect(
                service.deleteForTenant(
                    tenantA,
                    created.id,
                ),
            ).rejects.toBeInstanceOf(NotFoundException);

            const after =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            expect(after.deletedAt).toEqual(
                before.deletedAt,
            );
        });

        it('hides deleted services from list, detail and update operations', async () => {
            const created = await createExtraService();

            await createReservationFixture(created.id);

            await service.deleteForTenant(
                tenantA,
                created.id,
            );

            const list = await service.findAllForTenant(
                tenantA,
                new ListExtraServicesQueryDto(),
            );

            expect(list.items).toEqual([]);
            expect(list.pagination.total).toBe(0);

            await expect(
                service.findOneForTenant(
                    tenantA,
                    created.id,
                ),
            ).rejects.toBeInstanceOf(NotFoundException);

            await expect(
                service.updateForTenant(
                    tenantA,
                    created.id,
                    { isActive: true },
                ),
            ).rejects.toBeInstanceOf(NotFoundException);
        });
    });

    // DATABASE CONSTRAINTS

    describe('database constraints', () => {
        it('rejects negative prices at database level', async () => {
            await expect(
                createExtraService(
                    tenantA,
                    { price: '-1.00' },
                ),
            ).rejects.toThrow();

            expect(
                await prisma.extraService.count({
                    where: {
                        tenantId: tenantA,
                    },
                }),
            ).toBe(0);
        });

        it('rejects prices exceeding Decimal(12,2)', async () => {
            await expect(
                createExtraService(
                    tenantA,
                    { price: '10000000000.00' },
                ),
            ).rejects.toThrow();
        });

        it.each([0, -1])(
            'rejects invalid maxQuantity %s at database level',
            async (maxQuantity) => {
                await expect(
                    createExtraService(
                        tenantA,
                        { maxQuantity },
                    ),
                ).rejects.toThrow();
            },
        );

        it('rejects a reservation extra referencing another tenant service', async () => {
            const otherService =
                await createExtraService(tenantB);

            await expect(
                prisma.$transaction(async (tx) => {
                    await createReservationFixture(
                        otherService.id,
                        tx,
                        tenantA,
                    );
                }),
            ).rejects.toMatchObject({
                code: 'P2003',
            });

            expect(
                await prisma.reservation.count({
                    where: {
                        tenantId: tenantA,
                    },
                }),
            ).toBe(0);

            expect(
                await prisma.reservationExtra.count({
                    where: {
                        tenantId: tenantA,
                    },
                }),
            ).toBe(0);
        });

        it('prevents direct hard deletion of a referenced service', async () => {
            const created = await createExtraService();

            await createReservationFixture(created.id);

            await expect(
                prisma.extraService.delete({
                    where: {
                        id: created.id,
                    },
                }),
            ).rejects.toMatchObject({
                code: 'P2003',
            });

            expect(
                await prisma.extraService.findUnique({
                    where: {
                        id: created.id,
                    },
                }),
            ).not.toBeNull();
        });
    });

    // CONCURRENT OPERATIONS

    describe('concurrent extra service operations', () => {
        it('allows only one concurrent hard deletion', async () => {
            const created = await createExtraService();

            const results = await Promise.allSettled([
                service.deleteForTenant(
                    tenantA,
                    created.id,
                ),
                service.deleteForTenant(
                    tenantA,
                    created.id,
                ),
            ]);

            const successful = results.filter(
                (result) =>
                    result.status === 'fulfilled',
            );

            const rejected = results.filter(
                (result) =>
                    result.status === 'rejected',
            );

            expect(successful).toHaveLength(1);
            expect(rejected).toHaveLength(1);

            expect(rejected[0]?.reason).toBeInstanceOf(
                NotFoundException,
            );

            expect(
                await prisma.extraService.findUnique({
                    where: {
                        id: created.id,
                    },
                }),
            ).toBeNull();
        });

        it('allows only one concurrent soft deletion', async () => {
            const created = await createExtraService();

            await createReservationFixture(created.id);

            const results = await Promise.allSettled([
                service.deleteForTenant(
                    tenantA,
                    created.id,
                ),
                service.deleteForTenant(
                    tenantA,
                    created.id,
                ),
            ]);

            const successful = results.filter(
                (result) =>
                    result.status === 'fulfilled',
            );

            const rejected = results.filter(
                (result) =>
                    result.status === 'rejected',
            );

            expect(successful).toHaveLength(1);
            expect(rejected).toHaveLength(1);

            expect(rejected[0]?.reason).toBeInstanceOf(
                NotFoundException,
            );

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            expect(saved.isActive).toBe(false);
            expect(saved.deletedAt).toBeInstanceOf(Date);
        });

        it('waits for a concurrent reservation and then soft deletes the service', async () => {
            const created = await createExtraService();

            let deletion:
                Promise<PromiseSettledResult<void>[]> |
                undefined;

            let reservationExtraId = '';

            try {
                await prisma.$transaction(async (tx) => {
                    const locked =
                        await lockAvailableExtraService(
                            tx,
                            created.id,
                        );

                    expect(locked).toHaveLength(1);

                    const fixture =
                        await createReservationFixture(
                            created.id,
                            tx,
                        );

                    reservationExtraId =
                        fixture.reservationExtraId;

                    deletion = Promise.allSettled([
                        service.deleteForTenant(
                            tenantA,
                            created.id,
                        ),
                    ]);

                    await waitForBlockedConnection(tx);
                });
            } finally {
                if (deletion) {
                    expect(await deletion).toEqual([
                        {
                            status: 'fulfilled',
                            value: undefined,
                        },
                    ]);
                }
            }

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            expect(saved.isActive).toBe(false);
            expect(saved.deletedAt).toBeInstanceOf(Date);

            const reservationExtra =
                await prisma.reservationExtra.findUniqueOrThrow({
                    where: {
                        id: reservationExtraId,
                    },
                });

            expect(reservationExtra.extraServiceId).toBe(
                created.id,
            );

            expect(reservationExtra.nameSnapshot).toBe(
                created.name,
            );
        }, 15000);

        it('hard deletes the service after a concurrent reservation rolls back', async () => {
            const created = await createExtraService();

            const rollbackError = new Error(
                'Simulated reservation rollback',
            );

            let deletion:
                Promise<PromiseSettledResult<void>[]> |
                undefined;

            let reservationId = '';

            try {
                await expect(
                    prisma.$transaction(async (tx) => {
                        const locked =
                            await lockAvailableExtraService(
                                tx,
                                created.id,
                            );

                        expect(locked).toHaveLength(1);

                        const fixture =
                            await createReservationFixture(
                                created.id,
                                tx,
                            );

                        reservationId =
                            fixture.reservationId;

                        deletion = Promise.allSettled([
                            service.deleteForTenant(
                                tenantA,
                                created.id,
                            ),
                        ]);

                        await waitForBlockedConnection(tx);

                        throw rollbackError;
                    }),
                ).rejects.toBe(rollbackError);
            } finally {
                if (deletion) {
                    expect(await deletion).toEqual([
                        {
                            status: 'fulfilled',
                            value: undefined,
                        },
                    ]);
                }
            }

            expect(reservationId).not.toBe('');

            expect(
                await prisma.reservation.findUnique({
                    where: {
                        id: reservationId,
                    },
                }),
            ).toBeNull();

            expect(
                await prisma.extraService.findUnique({
                    where: {
                        id: created.id,
                    },
                }),
            ).toBeNull();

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

        it.each(['hard', 'soft'] as const)(
            'rejects new reservation selection when %s deletion wins the race',
            async (deletionType) => {
                const created =
                    await createExtraService();

                if (deletionType === 'soft') {
                    await createReservationFixture(
                        created.id,
                    );
                }

                let reservationAttempt:
                    Promise<
                        PromiseSettledResult<boolean>[]
                    > |
                    undefined;

                try {
                    await prisma.$transaction(async (tx) => {
                        const locked =
                            await lockAvailableExtraService(
                                tx,
                                created.id,
                            );

                        expect(locked).toHaveLength(1);

                        // Silme transaction'ının simülasyonu.

                        if (deletionType === 'hard') {
                            await tx.extraService.deleteMany({
                                where: {
                                    id: created.id,
                                    tenantId: tenantA,
                                    deletedAt: null,
                                },
                            });
                        } else {
                            await tx.extraService.updateMany({
                                where: {
                                    id: created.id,
                                    tenantId: tenantA,
                                    deletedAt: null,
                                },
                                data: {
                                    deletedAt: new Date(),
                                    isActive: false,
                                },
                            });
                        }

                        // Rezervasyon ayrı bir bağlantıda başlar.

                        reservationAttempt =
                            Promise.allSettled([
                                prisma.$transaction(
                                    async (reservationTx) => {
                                        const available =
                                            await lockAvailableExtraService(
                                                reservationTx,
                                                created.id,
                                            );

                                        if (
                                            available.length === 0
                                        ) {
                                            return false;
                                        }

                                        await createReservationFixture(
                                            created.id,
                                            reservationTx,
                                        );

                                        return true;
                                    },
                                ),
                            ]);

                        await waitForBlockedConnection(tx);
                    });
                } finally {
                    if (reservationAttempt) {
                        expect(
                            await reservationAttempt,
                        ).toEqual([
                            {
                                status: 'fulfilled',
                                value: false,
                            },
                        ]);
                    }
                }

                const saved =
                    await prisma.extraService.findUnique({
                        where: {
                            id: created.id,
                        },
                    });

                const referenceCount =
                    await prisma.reservationExtra.count({
                        where: {
                            tenantId: tenantA,
                            extraServiceId: created.id,
                        },
                    });

                if (deletionType === 'hard') {
                    expect(saved).toBeNull();
                    expect(referenceCount).toBe(0);
                } else {
                    expect(saved?.isActive).toBe(false);

                    expect(
                        saved?.deletedAt,
                    ).toBeInstanceOf(Date);

                    expect(referenceCount).toBe(1);
                }
            },
            15000,
        );
    });
});
