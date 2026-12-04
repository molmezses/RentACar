
import {
    BadRequestException,
    ConflictException,
    NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ExtraServicesService } from './extra-services.service.js';

describe('ExtraServicesService', () => {
    const tenantId = 'tenant-1';
    const extraServiceId = 'extra-service-1';
    const createdAt = new Date('2026-12-01T10:00:00.000Z');
    const updatedAt = new Date('2026-12-02T10:00:00.000Z');

    const extraService = {
        id: extraServiceId,
        tenantId,
        name: 'Baby Seat',
        description: 'Child safety seat',
        pricingType: 'PER_DAY',
        price: new Prisma.Decimal('150.00'),
        currency: 'TRY',
        maxQuantity: 3,
        isActive: true,
        deletedAt: null,
        createdAt,
        updatedAt,
    };

    const expectedResponse = {
        id: extraServiceId,
        name: 'Baby Seat',
        description: 'Child safety seat',
        pricingType: 'PER_DAY',
        price: '150.00',
        currency: 'TRY',
        maxQuantity: 3,
        isActive: true,
        createdAt: createdAt.toISOString(),
        updatedAt: updatedAt.toISOString(),
    };

    const createDto = {
        name: 'Baby Seat',
        description: 'Child safety seat',
        pricingType: 'PER_DAY' as const,
        price: '150.00',
        currency: 'TRY' as const,
        maxQuantity: 3,
        isActive: true,
    };

    const defaultQuery = {
        page: 1,
        limit: 20,
        sortBy: 'createdAt' as const,
        sortOrder: 'desc' as const,
    };

    const baseWhere = {
        id: extraServiceId,
        tenantId,
        deletedAt: null,
    };

    const transactionClient = {
        $queryRaw: vi.fn(),
        reservationExtra: {
            findFirst: vi.fn(),
        },
        extraService: {
            updateMany: vi.fn(),
            deleteMany: vi.fn(),
        },
    };

    const prisma = {
        extraService: {
            create: vi.fn(),
            findMany: vi.fn(),
            count: vi.fn(),
            findFirst: vi.fn(),
            updateManyAndReturn: vi.fn(),
        },
        $transaction: vi.fn(),
    };

    let service: ExtraServicesService;

    beforeEach(() => {
        vi.resetAllMocks();

        prisma.extraService.create.mockResolvedValue(extraService);
        prisma.extraService.findMany.mockResolvedValue([extraService]);
        prisma.extraService.count.mockResolvedValue(1);
        prisma.extraService.findFirst.mockResolvedValue(extraService);
        prisma.extraService.updateManyAndReturn.mockResolvedValue([
            extraService,
        ]);

        transactionClient.$queryRaw.mockResolvedValue([
            { id: extraServiceId },
        ]);

        transactionClient.reservationExtra.findFirst.mockResolvedValue(null);

        transactionClient.extraService.updateMany.mockResolvedValue({
            count: 1,
        });

        transactionClient.extraService.deleteMany.mockResolvedValue({
            count: 1,
        });

        // Gerçek transaction yerine mock transaction kullanıyoruz.
        prisma.$transaction.mockImplementation(
            async (
                callback: (
                    tx: typeof transactionClient,
                ) => Promise<unknown>,
            ) => callback(transactionClient),
        );

        service = new ExtraServicesService(
            prisma as unknown as PrismaService,
        );
    });

    // CREATE
    describe('createForTenant', () => {
        it('should create an extra service for the authenticated tenant', async () => {
            await service.createForTenant(tenantId, createDto);

            expect(prisma.extraService.create).toHaveBeenCalledOnce();

            expect(prisma.extraService.create).toHaveBeenCalledWith({
                data: {
                    ...createDto,
                    tenantId,
                    price: new Prisma.Decimal('150.00'),
                },
            });
        });

        it('should convert the price string into a Prisma Decimal', async () => {
            await service.createForTenant(tenantId, createDto);

            const data =
                prisma.extraService.create.mock.calls[0][0].data;

            expect(data.price).toBeInstanceOf(Prisma.Decimal);
            expect(data.price.toFixed(2)).toBe('150.00');
        });

        it('should return the mapped response', async () => {
            const result = await service.createForTenant(
                tenantId,
                createDto,
            );

            expect(result).toEqual(expectedResponse);
        });

        it('should not expose internal fields', async () => {
            const result = await service.createForTenant(
                tenantId,
                createDto,
            );

            expect(result).not.toHaveProperty('tenantId');
            expect(result).not.toHaveProperty('deletedAt');
        });

        it('should default maxQuantity to 1', async () => {
            await service.createForTenant(tenantId, {
                ...createDto,
                maxQuantity: undefined,
            });

            expect(prisma.extraService.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    maxQuantity: 1,
                }),
            });
        });

        it('should default isActive to true', async () => {
            await service.createForTenant(tenantId, {
                ...createDto,
                isActive: undefined,
            });

            expect(prisma.extraService.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    isActive: true,
                }),
            });
        });

        it('should preserve an explicit false isActive value', async () => {
            await service.createForTenant(tenantId, {
                ...createDto,
                isActive: false,
            });

            expect(prisma.extraService.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    isActive: false,
                }),
            });
        });

        it.each([undefined, null, '', '   '])(
            'should normalize description %s to null',
            async (description) => {
                await service.createForTenant(tenantId, {
                    ...createDto,
                    description,
                });

                expect(prisma.extraService.create).toHaveBeenCalledWith({
                    data: expect.objectContaining({
                        description: null,
                    }),
                });
            },
        );

        it('should trim description', async () => {
            await service.createForTenant(tenantId, {
                ...createDto,
                description: '  Child safety seat  ',
            });

            expect(prisma.extraService.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    description: 'Child safety seat',
                }),
            });
        });

        it('should support a zero price', async () => {
            await service.createForTenant(tenantId, {
                ...createDto,
                price: '0.00',
            });

            expect(prisma.extraService.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    price: new Prisma.Decimal('0.00'),
                }),
            });
        });

        it('should support the maximum decimal price', async () => {
            await service.createForTenant(tenantId, {
                ...createDto,
                price: '9999999999.99',
            });

            expect(prisma.extraService.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    price: new Prisma.Decimal('9999999999.99'),
                }),
            });
        });

        it('should propagate unexpected database errors', async () => {
            const error = new Error('Database unavailable');

            prisma.extraService.create.mockRejectedValue(error);

            await expect(
                service.createForTenant(tenantId, createDto),
            ).rejects.toBe(error);
        });
    });

    // LIST
    describe('findAllForTenant', () => {
        it('should list only non-deleted records belonging to the tenant', async () => {
            await service.findAllForTenant(tenantId, defaultQuery);

            expect(prisma.extraService.findMany).toHaveBeenCalledWith({
                where: {
                    tenantId,
                    deletedAt: null,
                },
                skip: 0,
                take: 20,
                orderBy: [
                    { createdAt: 'desc' },
                    { id: 'asc' },
                ],
            });
        });

        it('should count records using the same tenant scope', async () => {
            await service.findAllForTenant(tenantId, defaultQuery);

            expect(prisma.extraService.count).toHaveBeenCalledWith({
                where: {
                    tenantId,
                    deletedAt: null,
                },
            });
        });

        it('should not exclude inactive records by default', async () => {
            await service.findAllForTenant(tenantId, defaultQuery);

            const where =
                prisma.extraService.findMany.mock.calls[0][0].where;

            expect(where).not.toHaveProperty('isActive');
        });

        it.each([true, false])(
            'should filter by isActive=%s',
            async (isActive) => {
                await service.findAllForTenant(tenantId, {
                    ...defaultQuery,
                    isActive,
                });

                expect(prisma.extraService.findMany).toHaveBeenCalledWith(
                    expect.objectContaining({
                        where: {
                            tenantId,
                            deletedAt: null,
                            isActive,
                        },
                    }),
                );
            },
        );

        it.each(['PER_DAY', 'FIXED'] as const)(
            'should filter by pricing type %s',
            async (pricingType) => {
                await service.findAllForTenant(tenantId, {
                    ...defaultQuery,
                    pricingType,
                });

                expect(prisma.extraService.findMany).toHaveBeenCalledWith(
                    expect.objectContaining({
                        where: expect.objectContaining({
                            pricingType,
                        }),
                    }),
                );
            },
        );

        it('should filter by currency', async () => {
            await service.findAllForTenant(tenantId, {
                ...defaultQuery,
                currency: 'TRY',
            });

            expect(prisma.extraService.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        currency: 'TRY',
                    }),
                }),
            );
        });

        it('should search name or description case-insensitively', async () => {
            await service.findAllForTenant(tenantId, {
                ...defaultQuery,
                search: 'baby',
            });

            expect(prisma.extraService.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {
                        tenantId,
                        deletedAt: null,
                        OR: [
                            {
                                name: {
                                    contains: 'baby',
                                    mode: 'insensitive',
                                },
                            },
                            {
                                description: {
                                    contains: 'baby',
                                    mode: 'insensitive',
                                },
                            },
                        ],
                    },
                }),
            );
        });

        it.each([undefined, ''])(
            'should omit search conditions for %s',
            async (search) => {
                await service.findAllForTenant(tenantId, {
                    ...defaultQuery,
                    search,
                });

                const where =
                    prisma.extraService.findMany.mock.calls[0][0].where;

                expect(where).not.toHaveProperty('OR');
            },
        );

        it('should combine all provided filters', async () => {
            await service.findAllForTenant(tenantId, {
                ...defaultQuery,
                search: 'seat',
                pricingType: 'FIXED',
                currency: 'TRY',
                isActive: false,
            });

            const where =
                prisma.extraService.findMany.mock.calls[0][0].where;

            expect(where).toEqual({
                tenantId,
                deletedAt: null,
                pricingType: 'FIXED',
                currency: 'TRY',
                isActive: false,
                OR: [
                    {
                        name: {
                            contains: 'seat',
                            mode: 'insensitive',
                        },
                    },
                    {
                        description: {
                            contains: 'seat',
                            mode: 'insensitive',
                        },
                    },
                ],
            });

            expect(prisma.extraService.count).toHaveBeenCalledWith({
                where,
            });
        });

        it.each([
            [1, 20, 0],
            [2, 20, 20],
            [3, 10, 20],
            [5, 5, 20],
            [10, 100, 900],
        ])(
            'should calculate pagination for page %s and limit %s',
            async (page, limit, skip) => {
                await service.findAllForTenant(tenantId, {
                    ...defaultQuery,
                    page,
                    limit,
                });

                expect(prisma.extraService.findMany).toHaveBeenCalledWith(
                    expect.objectContaining({
                        skip,
                        take: limit,
                    }),
                );
            },
        );

        it.each([
            { sortBy: 'name', sortOrder: 'asc' },
            { sortBy: 'name', sortOrder: 'desc' },
            { sortBy: 'price', sortOrder: 'asc' },
            { sortBy: 'price', sortOrder: 'desc' },
            { sortBy: 'createdAt', sortOrder: 'asc' },
            { sortBy: 'createdAt', sortOrder: 'desc' },
        ] as const)(
            'should sort by $sortBy in $sortOrder order',
            async ({ sortBy, sortOrder }) => {
                await service.findAllForTenant(tenantId, {
                    ...defaultQuery,
                    sortBy,
                    sortOrder,
                });

                expect(prisma.extraService.findMany).toHaveBeenCalledWith(
                    expect.objectContaining({
                        orderBy: [
                            { [sortBy]: sortOrder },
                            { id: 'asc' },
                        ],
                    }),
                );
            },
        );

        it('should return mapped items and pagination', async () => {
            const result = await service.findAllForTenant(
                tenantId,
                defaultQuery,
            );

            expect(result).toEqual({
                items: [expectedResponse],
                pagination: {
                    page: 1,
                    limit: 20,
                    total: 1,
                    totalPages: 1,
                },
            });
        });

        it.each([
            [0, 20, 0],
            [1, 20, 1],
            [20, 20, 1],
            [21, 20, 2],
            [40, 20, 2],
            [45, 20, 3],
            [100, 10, 10],
            [101, 10, 11],
        ])(
            'should calculate totalPages for %s records and limit %s',
            async (total, limit, totalPages) => {
                prisma.extraService.count.mockResolvedValue(total);

                const result = await service.findAllForTenant(
                    tenantId,
                    {
                        ...defaultQuery,
                        limit,
                    },
                );

                expect(result.pagination.total).toBe(total);
                expect(result.pagination.totalPages).toBe(totalPages);
            },
        );

        it('should return an empty list when no records exist', async () => {
            prisma.extraService.findMany.mockResolvedValue([]);
            prisma.extraService.count.mockResolvedValue(0);

            const result = await service.findAllForTenant(
                tenantId,
                defaultQuery,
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

        it('should return an empty page beyond the last page', async () => {
            prisma.extraService.findMany.mockResolvedValue([]);
            prisma.extraService.count.mockResolvedValue(45);

            const result = await service.findAllForTenant(
                tenantId,
                {
                    ...defaultQuery,
                    page: 10,
                },
            );

            expect(result.items).toEqual([]);
            expect(result.pagination).toEqual({
                page: 10,
                limit: 20,
                total: 45,
                totalPages: 3,
            });
        });

        it('should map every returned record', async () => {
            prisma.extraService.findMany.mockResolvedValue([
                extraService,
                {
                    ...extraService,
                    id: 'extra-service-2',
                    name: 'Navigation',
                    price: new Prisma.Decimal('250.00'),
                },
            ]);

            const result = await service.findAllForTenant(
                tenantId,
                defaultQuery,
            );

            expect(result.items).toHaveLength(2);
            expect(result.items[0]).toEqual(expectedResponse);
            expect(result.items[1]).toMatchObject({
                id: 'extra-service-2',
                name: 'Navigation',
                price: '250.00',
            });
        });

        it.each(['findMany', 'count'] as const)(
            'should propagate %s database errors',
            async (method) => {
                const error = new Error('Database unavailable');

                prisma.extraService[method].mockRejectedValue(error);

                await expect(
                    service.findAllForTenant(tenantId, defaultQuery),
                ).rejects.toBe(error);
            },
        );
    });

    // DETAIL
    describe('findOneForTenant', () => {
        it('should query by id, tenantId and deletedAt', async () => {
            await service.findOneForTenant(tenantId, extraServiceId);

            expect(prisma.extraService.findFirst).toHaveBeenCalledWith({
                where: baseWhere,
            });
        });

        it('should return the mapped extra service', async () => {
            const result = await service.findOneForTenant(
                tenantId,
                extraServiceId,
            );

            expect(result).toEqual(expectedResponse);
        });

        it('should return inactive non-deleted services', async () => {
            prisma.extraService.findFirst.mockResolvedValue({
                ...extraService,
                isActive: false,
            });

            const result = await service.findOneForTenant(
                tenantId,
                extraServiceId,
            );

            expect(result.isActive).toBe(false);
        });

        it.each([
            'missing service',
            'service belonging to another tenant',
            'soft-deleted service',
        ])('should return 404 for a %s', async () => {
            prisma.extraService.findFirst.mockResolvedValue(null);

            await expect(
                service.findOneForTenant(tenantId, extraServiceId),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('should use the requested tenant and id', async () => {
            await service.findOneForTenant(
                'tenant-2',
                'extra-service-2',
            );

            expect(prisma.extraService.findFirst).toHaveBeenCalledWith({
                where: {
                    id: 'extra-service-2',
                    tenantId: 'tenant-2',
                    deletedAt: null,
                },
            });
        });

        it('should propagate unexpected database errors', async () => {
            const error = new Error('Database unavailable');

            prisma.extraService.findFirst.mockRejectedValue(error);

            await expect(
                service.findOneForTenant(tenantId, extraServiceId),
            ).rejects.toBe(error);
        });
    });

    // UPDATE
    describe('updateForTenant', () => {
        it('should reject an empty update', async () => {
            await expect(
                service.updateForTenant(tenantId, extraServiceId, {}),
            ).rejects.toBeInstanceOf(BadRequestException);

            expect(
                prisma.extraService.updateManyAndReturn,
            ).not.toHaveBeenCalled();
        });

        it('should reject an update containing only undefined values', async () => {
            await expect(
                service.updateForTenant(tenantId, extraServiceId, {
                    name: undefined,
                    price: undefined,
                    isActive: undefined,
                }),
            ).rejects.toBeInstanceOf(BadRequestException);

            expect(
                prisma.extraService.updateManyAndReturn,
            ).not.toHaveBeenCalled();
        });

        it.each([
            {
                dto: { name: 'Navigation' },
                expected: { name: 'Navigation' },
            },
            {
                dto: { description: 'Updated description' },
                expected: { description: 'Updated description' },
            },
            {
                dto: { pricingType: 'FIXED' as const },
                expected: { pricingType: 'FIXED' },
            },
            {
                dto: { price: '250.00' },
                expected: { price: new Prisma.Decimal('250.00') },
            },
            {
                dto: { currency: 'TRY' as const },
                expected: { currency: 'TRY' },
            },
            {
                dto: { maxQuantity: 5 },
                expected: { maxQuantity: 5 },
            },
            {
                dto: { isActive: true },
                expected: { isActive: true },
            },
            {
                dto: { isActive: false },
                expected: { isActive: false },
            },
        ])(
            'should update only the provided fields: $dto',
            async ({ dto, expected }) => {
                await service.updateForTenant(
                    tenantId,
                    extraServiceId,
                    dto,
                );

                expect(
                    prisma.extraService.updateManyAndReturn,
                ).toHaveBeenCalledWith({
                    where: baseWhere,
                    data: expected,
                });
            },
        );

        it('should update all provided fields together', async () => {
            await service.updateForTenant(
                tenantId,
                extraServiceId,
                createDto,
            );

            expect(
                prisma.extraService.updateManyAndReturn,
            ).toHaveBeenCalledWith({
                where: baseWhere,
                data: {
                    ...createDto,
                    price: new Prisma.Decimal('150.00'),
                },
            });
        });

        it.each([null, '', '   '])(
            'should clear description for %s',
            async (description) => {
                await service.updateForTenant(
                    tenantId,
                    extraServiceId,
                    { description },
                );

                expect(
                    prisma.extraService.updateManyAndReturn,
                ).toHaveBeenCalledWith({
                    where: baseWhere,
                    data: {
                        description: null,
                    },
                });
            },
        );

        it('should trim description', async () => {
            await service.updateForTenant(
                tenantId,
                extraServiceId,
                {
                    description: '  Updated description  ',
                },
            );

            expect(
                prisma.extraService.updateManyAndReturn,
            ).toHaveBeenCalledWith({
                where: baseWhere,
                data: {
                    description: 'Updated description',
                },
            });
        });

        it('should preserve omitted fields during a price update', async () => {
            await service.updateForTenant(
                tenantId,
                extraServiceId,
                {
                    price: '300.00',
                },
            );

            const data =
                prisma.extraService.updateManyAndReturn.mock.calls[0][0]
                    .data;

            expect(data).toEqual({
                price: new Prisma.Decimal('300.00'),
            });

            expect(data).not.toHaveProperty('maxQuantity');
            expect(data).not.toHaveProperty('isActive');
            expect(data).not.toHaveProperty('name');
        });

        it.each(['0.00', '9999999999.99'])(
            'should convert price %s into a Decimal',
            async (price) => {
                await service.updateForTenant(
                    tenantId,
                    extraServiceId,
                    { price },
                );

                expect(
                    prisma.extraService.updateManyAndReturn,
                ).toHaveBeenCalledWith({
                    where: baseWhere,
                    data: {
                        price: new Prisma.Decimal(price),
                    },
                });
            },
        );

        it('should scope the update by tenantId, id and deletedAt', async () => {
            await service.updateForTenant(
                'tenant-2',
                'extra-service-2',
                { name: 'Navigation' },
            );

            expect(
                prisma.extraService.updateManyAndReturn,
            ).toHaveBeenCalledWith({
                where: {
                    tenantId: 'tenant-2',
                    id: 'extra-service-2',
                    deletedAt: null,
                },
                data: {
                    name: 'Navigation',
                },
            });
        });

        it.each([
            'missing service',
            'service belonging to another tenant',
            'soft-deleted service',
        ])('should return 404 for a %s', async () => {
            prisma.extraService.updateManyAndReturn.mockResolvedValue([]);

            await expect(
                service.updateForTenant(
                    tenantId,
                    extraServiceId,
                    { name: 'Navigation' },
                ),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('should return the updated mapped record', async () => {
            prisma.extraService.updateManyAndReturn.mockResolvedValue([
                {
                    ...extraService,
                    price: new Prisma.Decimal('300.00'),
                    isActive: false,
                },
            ]);

            const result = await service.updateForTenant(
                tenantId,
                extraServiceId,
                {
                    price: '300.00',
                    isActive: false,
                },
            );

            expect(result).toEqual({
                ...expectedResponse,
                price: '300.00',
                isActive: false,
            });
        });

        it('should not perform a separate read before updating', async () => {
            await service.updateForTenant(
                tenantId,
                extraServiceId,
                { name: 'Navigation' },
            );

            expect(
                prisma.extraService.findFirst,
            ).not.toHaveBeenCalled();

            expect(
                prisma.extraService.updateManyAndReturn,
            ).toHaveBeenCalledOnce();
        });

        it('should propagate unexpected database errors', async () => {
            const error = new Error('Database unavailable');

            prisma.extraService.updateManyAndReturn.mockRejectedValue(
                error,
            );

            await expect(
                service.updateForTenant(
                    tenantId,
                    extraServiceId,
                    { name: 'Navigation' },
                ),
            ).rejects.toBe(error);
        });
    });

    // DELETE
    describe('deleteForTenant', () => {
        it('should execute deletion inside a single transaction', async () => {
            await service.deleteForTenant(tenantId, extraServiceId);

            expect(prisma.$transaction).toHaveBeenCalledOnce();
        });

        it('should lock the extra service using FOR UPDATE', async () => {
            await service.deleteForTenant(tenantId, extraServiceId);

            expect(
                transactionClient.$queryRaw,
            ).toHaveBeenCalledOnce();

            const [strings, ...parameters] =
                transactionClient.$queryRaw.mock.calls[0];

            const sql = strings.join('?');

            expect(sql).toContain('SELECT "id"');
            expect(sql).toContain('FROM "ExtraService"');
            expect(sql).toContain('"id" = ?');
            expect(sql).toContain('"tenantId" = ?');
            expect(sql).toContain('"deletedAt" IS NULL');
            expect(sql).toContain('FOR UPDATE');

            expect(parameters).toEqual([
                extraServiceId,
                tenantId,
            ]);
        });

        it('should lock the record before checking references', async () => {
            await service.deleteForTenant(tenantId, extraServiceId);

            expect(
                transactionClient.$queryRaw.mock.invocationCallOrder[0],
            ).toBeLessThan(
                transactionClient.reservationExtra.findFirst.mock
                    .invocationCallOrder[0],
            );
        });

        it('should check references using tenantId and extraServiceId', async () => {
            await service.deleteForTenant(tenantId, extraServiceId);

            expect(
                transactionClient.reservationExtra.findFirst,
            ).toHaveBeenCalledWith({
                where: {
                    tenantId,
                    extraServiceId,
                },
                select: {
                    id: true,
                },
            });
        });

        it('should hard delete an unreferenced extra service', async () => {
            await service.deleteForTenant(tenantId, extraServiceId);

            expect(
                transactionClient.extraService.deleteMany,
            ).toHaveBeenCalledWith({
                where: baseWhere,
            });

            expect(
                transactionClient.extraService.updateMany,
            ).not.toHaveBeenCalled();
        });

        it('should soft delete a referenced extra service', async () => {
            transactionClient.reservationExtra.findFirst.mockResolvedValue({
                id: 'reservation-extra-1',
            });

            await service.deleteForTenant(tenantId, extraServiceId);

            expect(
                transactionClient.extraService.updateMany,
            ).toHaveBeenCalledWith({
                where: baseWhere,
                data: {
                    deletedAt: expect.any(Date),
                    isActive: false,
                },
            });

            expect(
                transactionClient.extraService.deleteMany,
            ).not.toHaveBeenCalled();
        });

        it('should use a single transaction for soft deletion', async () => {
            transactionClient.reservationExtra.findFirst.mockResolvedValue({
                id: 'reservation-extra-1',
            });

            await service.deleteForTenant(tenantId, extraServiceId);

            expect(prisma.$transaction).toHaveBeenCalledOnce();
        });

        it('should return undefined after hard deletion', async () => {
            const result = await service.deleteForTenant(
                tenantId,
                extraServiceId,
            );

            expect(result).toBeUndefined();
        });

        it('should return undefined after soft deletion', async () => {
            transactionClient.reservationExtra.findFirst.mockResolvedValue({
                id: 'reservation-extra-1',
            });

            const result = await service.deleteForTenant(
                tenantId,
                extraServiceId,
            );

            expect(result).toBeUndefined();
        });

        it('should perform reference checks before hard deletion', async () => {
            await service.deleteForTenant(tenantId, extraServiceId);

            expect(
                transactionClient.reservationExtra.findFirst.mock
                    .invocationCallOrder[0],
            ).toBeLessThan(
                transactionClient.extraService.deleteMany.mock
                    .invocationCallOrder[0],
            );
        });

        it('should perform reference checks before soft deletion', async () => {
            transactionClient.reservationExtra.findFirst.mockResolvedValue({
                id: 'reservation-extra-1',
            });

            await service.deleteForTenant(tenantId, extraServiceId);

            expect(
                transactionClient.reservationExtra.findFirst.mock
                    .invocationCallOrder[0],
            ).toBeLessThan(
                transactionClient.extraService.updateMany.mock
                    .invocationCallOrder[0],
            );
        });

        it.each([
            'missing service',
            'service belonging to another tenant',
            'already deleted service',
        ])('should return 404 for a %s', async () => {
            transactionClient.$queryRaw.mockResolvedValue([]);

            await expect(
                service.deleteForTenant(tenantId, extraServiceId),
            ).rejects.toBeInstanceOf(NotFoundException);

            expect(
                transactionClient.reservationExtra.findFirst,
            ).not.toHaveBeenCalled();

            expect(
                transactionClient.extraService.updateMany,
            ).not.toHaveBeenCalled();

            expect(
                transactionClient.extraService.deleteMany,
            ).not.toHaveBeenCalled();
        });

        it('should return 404 when hard deletion affects no records', async () => {
            transactionClient.extraService.deleteMany.mockResolvedValue({
                count: 0,
            });

            await expect(
                service.deleteForTenant(tenantId, extraServiceId),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('should return 404 when soft deletion affects no records', async () => {
            transactionClient.reservationExtra.findFirst.mockResolvedValue({
                id: 'reservation-extra-1',
            });

            transactionClient.extraService.updateMany.mockResolvedValue({
                count: 0,
            });

            await expect(
                service.deleteForTenant(tenantId, extraServiceId),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('should convert a foreign key violation into 409 Conflict', async () => {
            const error = new Prisma.PrismaClientKnownRequestError(
                'Foreign key constraint failed',
                {
                    code: 'P2003',
                    clientVersion: '7.10.1',
                },
            );

            transactionClient.extraService.deleteMany.mockRejectedValue(
                error,
            );

            await expect(
                service.deleteForTenant(tenantId, extraServiceId),
            ).rejects.toBeInstanceOf(ConflictException);
        });

        it('should convert a transaction-level P2003 error into 409 Conflict', async () => {
            const error = new Prisma.PrismaClientKnownRequestError(
                'Foreign key constraint failed',
                {
                    code: 'P2003',
                    clientVersion: '7.10.1',
                },
            );

            prisma.$transaction.mockRejectedValue(error);

            await expect(
                service.deleteForTenant(tenantId, extraServiceId),
            ).rejects.toBeInstanceOf(ConflictException);
        });

        it.each(['P2002', 'P2025', 'P2034'])(
            'should propagate Prisma error %s without converting it',
            async (code) => {
                const error = new Prisma.PrismaClientKnownRequestError(
                    'Unexpected Prisma error',
                    {
                        code,
                        clientVersion: '7.10.1',
                    },
                );

                transactionClient.extraService.deleteMany.mockRejectedValue(
                    error,
                );

                await expect(
                    service.deleteForTenant(tenantId, extraServiceId),
                ).rejects.toBe(error);
            },
        );

        it('should propagate errors from record locking', async () => {
            const error = new Error('Lock failed');

            transactionClient.$queryRaw.mockRejectedValue(error);

            await expect(
                service.deleteForTenant(tenantId, extraServiceId),
            ).rejects.toBe(error);

            expect(
                transactionClient.reservationExtra.findFirst,
            ).not.toHaveBeenCalled();

            expect(
                transactionClient.extraService.deleteMany,
            ).not.toHaveBeenCalled();

            expect(
                transactionClient.extraService.updateMany,
            ).not.toHaveBeenCalled();
        });

        it('should propagate errors from reference checks', async () => {
            const error = new Error('Reference check failed');

            transactionClient.reservationExtra.findFirst.mockRejectedValue(
                error,
            );

            await expect(
                service.deleteForTenant(tenantId, extraServiceId),
            ).rejects.toBe(error);

            expect(
                transactionClient.extraService.deleteMany,
            ).not.toHaveBeenCalled();

            expect(
                transactionClient.extraService.updateMany,
            ).not.toHaveBeenCalled();
        });

        it('should propagate unexpected hard deletion errors', async () => {
            const error = new Error('Hard deletion failed');

            transactionClient.extraService.deleteMany.mockRejectedValue(
                error,
            );

            await expect(
                service.deleteForTenant(tenantId, extraServiceId),
            ).rejects.toBe(error);
        });

        it('should propagate unexpected soft deletion errors', async () => {
            const error = new Error('Soft deletion failed');

            transactionClient.reservationExtra.findFirst.mockResolvedValue({
                id: 'reservation-extra-1',
            });

            transactionClient.extraService.updateMany.mockRejectedValue(
                error,
            );

            await expect(
                service.deleteForTenant(tenantId, extraServiceId),
            ).rejects.toBe(error);
        });

        it('should propagate unexpected transaction errors', async () => {
            const error = new Error('Transaction failed');

            prisma.$transaction.mockRejectedValue(error);

            await expect(
                service.deleteForTenant(tenantId, extraServiceId),
            ).rejects.toBe(error);
        });
    });
});
