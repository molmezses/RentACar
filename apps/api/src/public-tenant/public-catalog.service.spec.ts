import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Prisma } from '../../generated/prisma/client.js';
import {
    ExtraServicePricingType,
    LocationType,
    VehicleCurrency,
} from '../../generated/prisma/enums.js';

import type { PrismaService } from '../prisma/prisma.service.js';
import type { PublicTenantContext } from './public-tenant-context.js';
import { PublicCatalogService } from './public-catalog.service.js';

describe('PublicCatalogService', () => {
    const prisma = {
        location: {
            findMany: vi.fn(),
        },
        extraService: {
            findMany: vi.fn(),
        },
    };

    let service: PublicCatalogService;

    const context: PublicTenantContext = {
        tenantId: 'tenant-123',
        slug: 'atlas-rent-a-car',
        name: 'Atlas Rent A Car',
        timeZone: 'Europe/Istanbul',
    };

    const anotherContext: PublicTenantContext = {
        tenantId: 'tenant-456',
        slug: 'another-rent-a-car',
        name: 'Another Rent A Car',
        timeZone: 'Europe/London',
    };

    const location = {
        id: 'location-123',
        name: 'Ankara Airport',
        type: LocationType.AIRPORT,
        address: 'Ankara, Türkiye',
        allowsPickup: true,
        allowsReturn: true,
        timeZone: 'Europe/Istanbul',
    };

    const extraService = {
        id: 'extra-123',
        name: 'Baby Seat',
        description: 'Child safety seat.',
        pricingType: ExtraServicePricingType.PER_DAY,
        price: new Prisma.Decimal('150.00'),
        currency: VehicleCurrency.TRY,
        maxQuantity: 2,
    };

    beforeEach(() => {
        vi.resetAllMocks();

        service = new PublicCatalogService(
            prisma as unknown as PrismaService,
        );
    });

    describe('getTenant', () => {
        it('returns the public tenant response', () => {
            expect(service.getTenant(context)).toEqual({
                slug: context.slug,
                name: context.name,
                timeZone: context.timeZone,
            });
        });

        it('does not expose tenantId', () => {
            expect(
                service.getTenant(context),
            ).not.toHaveProperty('tenantId');
        });

        it('does not query the database', () => {
            service.getTenant(context);

            expect(
                prisma.location.findMany,
            ).not.toHaveBeenCalled();

            expect(
                prisma.extraService.findMany,
            ).not.toHaveBeenCalled();
        });

        it('uses the supplied tenant context', () => {
            expect(service.getTenant(anotherContext)).toEqual({
                slug: anotherContext.slug,
                name: anotherContext.name,
                timeZone: anotherContext.timeZone,
            });
        });

        it('returns exactly the allowed public fields', () => {
            expect(
                Object.keys(service.getTenant(context)).sort(),
            ).toEqual(['name', 'slug', 'timeZone']);
        });

        it('does not expose additional private fields', () => {
            const extendedContext = {
                ...context,
                passwordHash: 'test-hash',
                email: 'test@example.com',
                status: 'APPROVED',
            };

            expect(service.getTenant(extendedContext)).toEqual({
                slug: context.slug,
                name: context.name,
                timeZone: context.timeZone,
            });
        });
    });

    describe('findLocations', () => {
        it('queries locations using the exact public catalog contract', async () => {
            prisma.location.findMany.mockResolvedValue([]);

            await service.findLocations(context);

            expect(prisma.location.findMany).toHaveBeenCalledWith({
                where: {
                    tenantId: context.tenantId,
                    isActive: true,
                    deletedAt: null,
                    OR: [
                        { allowsPickup: true },
                        { allowsReturn: true },
                    ],
                },
                select: {
                    id: true,
                    name: true,
                    type: true,
                    address: true,
                    allowsPickup: true,
                    allowsReturn: true,
                    timeZone: true,
                },
                orderBy: [
                    { name: 'asc' },
                    { id: 'asc' },
                ],
            });
        });

        it('scopes the query to the supplied tenant', async () => {
            prisma.location.findMany.mockResolvedValue([]);

            await service.findLocations(context);

            expect(prisma.location.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        tenantId: context.tenantId,
                    }),
                }),
            );
        });

        it('uses a different tenant scope for another context', async () => {
            prisma.location.findMany.mockResolvedValue([]);

            await service.findLocations(anotherContext);

            expect(prisma.location.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        tenantId: anotherContext.tenantId,
                    }),
                }),
            );
        });

        it('does not reuse tenant context between requests', async () => {
            prisma.location.findMany.mockResolvedValue([]);

            await service.findLocations(context);
            await service.findLocations(anotherContext);

            expect(prisma.location.findMany).toHaveBeenNthCalledWith(
                1,
                expect.objectContaining({
                    where: expect.objectContaining({
                        tenantId: context.tenantId,
                    }),
                }),
            );

            expect(prisma.location.findMany).toHaveBeenNthCalledWith(
                2,
                expect.objectContaining({
                    where: expect.objectContaining({
                        tenantId: anotherContext.tenantId,
                    }),
                }),
            );
        });

        it('queries only active locations', async () => {
            prisma.location.findMany.mockResolvedValue([]);

            await service.findLocations(context);

            expect(prisma.location.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        isActive: true,
                    }),
                }),
            );
        });

        it('excludes soft-deleted locations in the query', async () => {
            prisma.location.findMany.mockResolvedValue([]);

            await service.findLocations(context);

            expect(prisma.location.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        deletedAt: null,
                    }),
                }),
            );
        });

        it('requires at least one location capability', async () => {
            prisma.location.findMany.mockResolvedValue([]);

            await service.findLocations(context);

            expect(prisma.location.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        OR: [
                            { allowsPickup: true },
                            { allowsReturn: true },
                        ],
                    }),
                }),
            );
        });

        it('selects only the required public fields', async () => {
            prisma.location.findMany.mockResolvedValue([]);

            await service.findLocations(context);

            const query = prisma.location.findMany.mock.calls[0][0];

            expect(Object.keys(query.select).sort()).toEqual([
                'address',
                'allowsPickup',
                'allowsReturn',
                'id',
                'name',
                'timeZone',
                'type',
            ]);
        });

        it('requests deterministic ordering', async () => {
            prisma.location.findMany.mockResolvedValue([]);

            await service.findLocations(context);

            expect(prisma.location.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    orderBy: [
                        { name: 'asc' },
                        { id: 'asc' },
                    ],
                }),
            );
        });

        it('returns an empty array when no locations exist', async () => {
            prisma.location.findMany.mockResolvedValue([]);

            await expect(
                service.findLocations(context),
            ).resolves.toEqual([]);
        });

        it('maps one location correctly', async () => {
            prisma.location.findMany.mockResolvedValue([location]);

            await expect(
                service.findLocations(context),
            ).resolves.toEqual([location]);
        });

        it('maps multiple locations', async () => {
            const secondLocation = {
                ...location,
                id: 'location-456',
                name: 'Istanbul Office',
                type: LocationType.BRANCH,
            };

            prisma.location.findMany.mockResolvedValue([
                location,
                secondLocation,
            ]);

            await expect(
                service.findLocations(context),
            ).resolves.toEqual([
                location,
                secondLocation,
            ]);
        });

        it('preserves the ordering returned by the database', async () => {
            const first = {
                ...location,
                id: 'location-001',
                name: 'Ankara Office',
            };

            const second = {
                ...location,
                id: 'location-002',
                name: 'Ankara Office',
            };

            prisma.location.findMany.mockResolvedValue([
                first,
                second,
            ]);

            const result = await service.findLocations(context);

            expect(result.map((item) => item.id)).toEqual([
                'location-001',
                'location-002',
            ]);
        });

        it.each([
            [true, false],
            [false, true],
            [true, true],
        ])(
            'preserves capability flags: pickup=%s return=%s',
            async (allowsPickup, allowsReturn) => {
                const item = {
                    ...location,
                    allowsPickup,
                    allowsReturn,
                };

                prisma.location.findMany.mockResolvedValue([item]);

                const result = await service.findLocations(context);

                expect(result[0].allowsPickup).toBe(allowsPickup);
                expect(result[0].allowsReturn).toBe(allowsReturn);
            },
        );

        it('preserves a null address', async () => {
            prisma.location.findMany.mockResolvedValue([
                {
                    ...location,
                    address: null,
                },
            ]);

            const result = await service.findLocations(context);

            expect(result[0].address).toBeNull();
        });

        it('preserves a null time zone', async () => {
            prisma.location.findMany.mockResolvedValue([
                {
                    ...location,
                    timeZone: null,
                },
            ]);

            const result = await service.findLocations(context);

            expect(result[0].timeZone).toBeNull();
        });

        it('does not expose additional internal fields', async () => {
            prisma.location.findMany.mockResolvedValue([
                {
                    ...location,
                    tenantId: context.tenantId,
                    isActive: true,
                    deletedAt: null,
                    createdAt: new Date(),
                    updatedAt: new Date(),
                },
            ]);

            await expect(
                service.findLocations(context),
            ).resolves.toEqual([location]);
        });

        it('queries locations exactly once', async () => {
            prisma.location.findMany.mockResolvedValue([]);

            await service.findLocations(context);

            expect(
                prisma.location.findMany,
            ).toHaveBeenCalledTimes(1);
        });

        it('does not query extra services', async () => {
            prisma.location.findMany.mockResolvedValue([]);

            await service.findLocations(context);

            expect(
                prisma.extraService.findMany,
            ).not.toHaveBeenCalled();
        });

        it('propagates database errors', async () => {
            const error = new Error('Database unavailable');

            prisma.location.findMany.mockRejectedValue(error);

            await expect(
                service.findLocations(context),
            ).rejects.toBe(error);
        });

        it('does not retry failed database queries', async () => {
            prisma.location.findMany.mockRejectedValue(
                new Error('Database unavailable'),
            );

            await expect(
                service.findLocations(context),
            ).rejects.toThrow('Database unavailable');

            expect(
                prisma.location.findMany,
            ).toHaveBeenCalledTimes(1);
        });
    });

    describe('findExtraServices', () => {
        it('queries extra services using the exact public catalog contract', async () => {
            prisma.extraService.findMany.mockResolvedValue([]);

            await service.findExtraServices(context);

            expect(prisma.extraService.findMany).toHaveBeenCalledWith({
                where: {
                    tenantId: context.tenantId,
                    isActive: true,
                    deletedAt: null,
                },
                select: {
                    id: true,
                    name: true,
                    description: true,
                    pricingType: true,
                    price: true,
                    currency: true,
                    maxQuantity: true,
                },
                orderBy: [
                    { name: 'asc' },
                    { id: 'asc' },
                ],
            });
        });

        it('scopes the query to the supplied tenant', async () => {
            prisma.extraService.findMany.mockResolvedValue([]);

            await service.findExtraServices(context);

            expect(prisma.extraService.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        tenantId: context.tenantId,
                    }),
                }),
            );
        });

        it('uses a different tenant scope for another context', async () => {
            prisma.extraService.findMany.mockResolvedValue([]);

            await service.findExtraServices(anotherContext);

            expect(prisma.extraService.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        tenantId: anotherContext.tenantId,
                    }),
                }),
            );
        });

        it('does not reuse tenant context between requests', async () => {
            prisma.extraService.findMany.mockResolvedValue([]);

            await service.findExtraServices(context);
            await service.findExtraServices(anotherContext);

            expect(
                prisma.extraService.findMany,
            ).toHaveBeenNthCalledWith(
                1,
                expect.objectContaining({
                    where: expect.objectContaining({
                        tenantId: context.tenantId,
                    }),
                }),
            );

            expect(
                prisma.extraService.findMany,
            ).toHaveBeenNthCalledWith(
                2,
                expect.objectContaining({
                    where: expect.objectContaining({
                        tenantId: anotherContext.tenantId,
                    }),
                }),
            );
        });

        it('queries only active extra services', async () => {
            prisma.extraService.findMany.mockResolvedValue([]);

            await service.findExtraServices(context);

            expect(prisma.extraService.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        isActive: true,
                    }),
                }),
            );
        });

        it('excludes soft-deleted extra services in the query', async () => {
            prisma.extraService.findMany.mockResolvedValue([]);

            await service.findExtraServices(context);

            expect(prisma.extraService.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        deletedAt: null,
                    }),
                }),
            );
        });

        it('does not restrict the catalog to one currency', async () => {
            prisma.extraService.findMany.mockResolvedValue([]);

            await service.findExtraServices(context);

            const query =
                prisma.extraService.findMany.mock.calls[0][0];

            expect(query.where).not.toHaveProperty('currency');
        });

        it('selects only the required public fields', async () => {
            prisma.extraService.findMany.mockResolvedValue([]);

            await service.findExtraServices(context);

            const query =
                prisma.extraService.findMany.mock.calls[0][0];

            expect(Object.keys(query.select).sort()).toEqual([
                'currency',
                'description',
                'id',
                'maxQuantity',
                'name',
                'price',
                'pricingType',
            ]);
        });

        it('requests deterministic ordering', async () => {
            prisma.extraService.findMany.mockResolvedValue([]);

            await service.findExtraServices(context);

            expect(prisma.extraService.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    orderBy: [
                        { name: 'asc' },
                        { id: 'asc' },
                    ],
                }),
            );
        });

        it('returns an empty array when no extra services exist', async () => {
            prisma.extraService.findMany.mockResolvedValue([]);

            await expect(
                service.findExtraServices(context),
            ).resolves.toEqual([]);
        });

        it('maps an extra service correctly', async () => {
            prisma.extraService.findMany.mockResolvedValue([
                extraService,
            ]);

            await expect(
                service.findExtraServices(context),
            ).resolves.toEqual([
                {
                    ...extraService,
                    price: '150.00',
                },
            ]);
        });

        it('maps multiple extra services', async () => {
            const secondService = {
                ...extraService,
                id: 'extra-456',
                name: 'Additional Driver',
                price: new Prisma.Decimal('250.50'),
            };

            prisma.extraService.findMany.mockResolvedValue([
                extraService,
                secondService,
            ]);

            await expect(
                service.findExtraServices(context),
            ).resolves.toEqual([
                {
                    ...extraService,
                    price: '150.00',
                },
                {
                    ...secondService,
                    price: '250.50',
                },
            ]);
        });

        it('preserves the ordering returned by the database', async () => {
            const first = {
                ...extraService,
                id: 'extra-001',
            };

            const second = {
                ...extraService,
                id: 'extra-002',
            };

            prisma.extraService.findMany.mockResolvedValue([
                first,
                second,
            ]);

            const result =
                await service.findExtraServices(context);

            expect(result.map((item) => item.id)).toEqual([
                'extra-001',
                'extra-002',
            ]);
        });

        it.each([
            ['0', '0.00'],
            ['0.01', '0.01'],
            ['150', '150.00'],
            ['150.5', '150.50'],
            ['150.99', '150.99'],
            ['9999999999.99', '9999999999.99'],
        ])(
            'formats Decimal price %s as %s',
            async (input, expected) => {
                prisma.extraService.findMany.mockResolvedValue([
                    {
                        ...extraService,
                        price: new Prisma.Decimal(input),
                    },
                ]);

                const result =
                    await service.findExtraServices(context);

                expect(result[0].price).toBe(expected);
                expect(typeof result[0].price).toBe('string');
            },
        );

        it.each([
            ExtraServicePricingType.PER_DAY,
            ExtraServicePricingType.FIXED,
        ])(
            'preserves pricing type %s',
            async (pricingType) => {
                prisma.extraService.findMany.mockResolvedValue([
                    {
                        ...extraService,
                        pricingType,
                    },
                ]);

                const result =
                    await service.findExtraServices(context);

                expect(result[0].pricingType).toBe(pricingType);
            },
        );

        it('preserves all supported currencies', async () => {
            const items = Object.values(VehicleCurrency).map(
                (currency, index) => ({
                    ...extraService,
                    id: `extra-${index}`,
                    currency,
                }),
            );

            prisma.extraService.findMany.mockResolvedValue(items);

            const result =
                await service.findExtraServices(context);

            expect(result.map((item) => item.currency)).toEqual(
                Object.values(VehicleCurrency),
            );
        });

        it('preserves a null description', async () => {
            prisma.extraService.findMany.mockResolvedValue([
                {
                    ...extraService,
                    description: null,
                },
            ]);

            const result =
                await service.findExtraServices(context);

            expect(result[0].description).toBeNull();
        });

        it('preserves maximum quantity', async () => {
            prisma.extraService.findMany.mockResolvedValue([
                {
                    ...extraService,
                    maxQuantity: 5,
                },
            ]);

            const result =
                await service.findExtraServices(context);

            expect(result[0].maxQuantity).toBe(5);
        });

        it('does not expose additional internal fields', async () => {
            prisma.extraService.findMany.mockResolvedValue([
                {
                    ...extraService,
                    tenantId: context.tenantId,
                    isActive: true,
                    deletedAt: null,
                    createdAt: new Date(),
                    updatedAt: new Date(),
                },
            ]);

            await expect(
                service.findExtraServices(context),
            ).resolves.toEqual([
                {
                    ...extraService,
                    price: '150.00',
                },
            ]);
        });

        it('queries extra services exactly once', async () => {
            prisma.extraService.findMany.mockResolvedValue([]);

            await service.findExtraServices(context);

            expect(
                prisma.extraService.findMany,
            ).toHaveBeenCalledTimes(1);
        });

        it('does not query locations', async () => {
            prisma.extraService.findMany.mockResolvedValue([]);

            await service.findExtraServices(context);

            expect(
                prisma.location.findMany,
            ).not.toHaveBeenCalled();
        });

        it('propagates database errors', async () => {
            const error = new Error('Database unavailable');

            prisma.extraService.findMany.mockRejectedValue(error);

            await expect(
                service.findExtraServices(context),
            ).rejects.toBe(error);
        });

        it('does not retry failed database queries', async () => {
            prisma.extraService.findMany.mockRejectedValue(
                new Error('Database unavailable'),
            );

            await expect(
                service.findExtraServices(context),
            ).rejects.toThrow('Database unavailable');

            expect(
                prisma.extraService.findMany,
            ).toHaveBeenCalledTimes(1);
        });
    });
});
