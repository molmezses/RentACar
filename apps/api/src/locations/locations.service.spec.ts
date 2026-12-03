import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LocationsService } from './locations.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { Location } from '../../generated/prisma/client.js';
import { LocationType } from '../../generated/prisma/enums.js';
import type { CreateLocationDto } from './dto/create-location.dto.js';
import { ListLocationsQueryDto } from './dto/list-locations-query.dto.js';
import { BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import type { UpdateLocationDto } from './dto/update-location.dto.js';
import { Prisma } from '../../generated/prisma/client.js';

describe('LocationsService', () => {
    let service: LocationsService;

    const prismaMock = {
        $transaction: vi.fn(),
        location: {
            create: vi.fn(),
            findMany: vi.fn(),
            count: vi.fn(),
            findFirst: vi.fn(),
            updateManyAndReturn: vi.fn(),
        },
    };

    const txMock = {
        $queryRaw: vi.fn(),
        reservation: {
            findFirst: vi.fn(),
        },
        location: {
            updateMany: vi.fn(),
            deleteMany: vi.fn(),
        },
    };

    const tenantId = 'tenant-1';

    const validDto = {
        name: 'Merkez Ofis',
        type: LocationType.BRANCH,
    } satisfies CreateLocationDto;

    const createdLocation: Location = {
        id: 'location-1',
        tenantId,
        name: 'Merkez Ofis',
        type: LocationType.BRANCH,
        address: null,
        isActive: true,
        allowsPickup: true,
        allowsReturn: true,
        deletedAt: null,
        timeZone: null,
        createdAt: new Date('2026-12-02T10:00:00.000Z'),
        updatedAt: new Date('2026-12-02T10:00:00.000Z'),
    };

    beforeEach(() => {
        vi.resetAllMocks();

        service = new LocationsService(
            prismaMock as unknown as PrismaService,
        );

        prismaMock.location.create.mockResolvedValue(createdLocation);
    });

    describe('createForTenant', () => {

        it('should create a location successfully', async () => {
            const result = await service.createForTenant(
                tenantId,
                validDto,
            );

            expect(prismaMock.location.create).toHaveBeenCalledTimes(1);
            expect(result.id).toBe('location-1');
            expect(result.name).toBe('Merkez Ofis');
        });

        it('should create a location with the authenticated tenant ID', async () => {
            await service.createForTenant(tenantId, validDto);

            expect(prismaMock.location.create).toHaveBeenCalledWith({
                data: {
                    tenantId: 'tenant-1',
                    name: 'Merkez Ofis',
                    type: LocationType.BRANCH,
                    address: null,
                    isActive: true,
                    allowsPickup: true,
                    allowsReturn: true,
                },
            });
        });

        it('should use the supplied authenticated tenant ID', async () => {
            await service.createForTenant('tenant-2', validDto);

            expect(prismaMock.location.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    tenantId: 'tenant-2',
                }),
            });
        });

        it('should not trust a tenant ID supplied inside the DTO', async () => {
            const maliciousDto = {
                ...validDto,
                tenantId: 'tenant-2',
            };

            await service.createForTenant('tenant-1', maliciousDto);

            expect(prismaMock.location.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    tenantId: 'tenant-1',
                }),
            });
        });

        it('should default omitted boolean fields to true', async () => {
            await service.createForTenant(tenantId, validDto);

            expect(prismaMock.location.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    isActive: true,
                    allowsPickup: true,
                    allowsReturn: true,
                }),
            });
        });

        it.each([
            'isActive',
            'allowsPickup',
            'allowsReturn',
        ] as const)(
            'should preserve false for %s',
            async (field) => {
                await service.createForTenant(tenantId, {
                    ...validDto,
                    [field]: false,
                });

                expect(prismaMock.location.create).toHaveBeenCalledWith({
                    data: expect.objectContaining({
                        [field]: false,
                    }),
                });
            },
        );

        it('should allow both capabilities to be false', async () => {
            await service.createForTenant(tenantId, {
                ...validDto,
                allowsPickup: false,
                allowsReturn: false,
            });

            expect(prismaMock.location.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    allowsPickup: false,
                    allowsReturn: false,
                }),
            });
        });

        it('should trim the address before saving', async () => {
            await service.createForTenant(tenantId, {
                ...validDto,
                address: '   Ankara, Türkiye   ',
            });

            expect(prismaMock.location.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    address: 'Ankara, Türkiye',
                }),
            });
        });

        it.each([undefined, null, '', '   '])(
            'should store an empty or missing address as null: %s',
            async (address) => {
                await service.createForTenant(tenantId, {
                    ...validDto,
                    address,
                });

                expect(prismaMock.location.create).toHaveBeenCalledWith({
                    data: expect.objectContaining({
                        address: null,
                    }),
                });
            },
        );

        it.each(Object.values(LocationType))(
            'should pass location type %s to Prisma',
            async (type) => {
                await service.createForTenant(tenantId, {
                    ...validDto,
                    type,
                });

                expect(prismaMock.location.create).toHaveBeenCalledWith({
                    data: expect.objectContaining({
                        type,
                    }),
                });
            },
        );

        it('should not pass system-managed fields to Prisma', async () => {
            const maliciousDto = {
                ...validDto,
                id: 'custom-id',
                deletedAt: new Date(),
                createdAt: new Date(),
                updatedAt: new Date(),
                timeZone: 'Europe/London',
            };

            await service.createForTenant(tenantId, maliciousDto);

            const call = prismaMock.location.create.mock.calls[0][0];

            expect(call.data).not.toHaveProperty('id');
            expect(call.data).not.toHaveProperty('deletedAt');
            expect(call.data).not.toHaveProperty('createdAt');
            expect(call.data).not.toHaveProperty('updatedAt');
            expect(call.data).not.toHaveProperty('timeZone');
        });

        it('should return the mapped location response', async () => {
            const result = await service.createForTenant(
                tenantId,
                validDto,
            );

            expect(result).toEqual({
                id: 'location-1',
                name: 'Merkez Ofis',
                type: LocationType.BRANCH,
                address: null,
                isActive: true,
                allowsPickup: true,
                allowsReturn: true,
                createdAt: '2026-12-02T10:00:00.000Z',
                updatedAt: '2026-12-02T10:00:00.000Z',
            });
        });

        it('should not expose internal database fields', async () => {
            const result = await service.createForTenant(
                tenantId,
                validDto,
            );

            expect(result).not.toHaveProperty('tenantId');
            expect(result).not.toHaveProperty('deletedAt');
            expect(result).not.toHaveProperty('timeZone');
        });

        it('should propagate unexpected database errors', async () => {
            const error = new Error('Database connection failed');

            prismaMock.location.create.mockRejectedValueOnce(error);

            await expect(
                service.createForTenant(tenantId, validDto),
            ).rejects.toThrow('Database connection failed');
        });
    });

    describe('findAllForTenant', () => {
        let query: ListLocationsQueryDto;

        beforeEach(() => {
            query = new ListLocationsQueryDto();

            prismaMock.location.findMany.mockResolvedValue([
                createdLocation,
            ]);

            prismaMock.location.count.mockResolvedValue(1);
        });

        // Default query

        it('should list locations with default pagination and sorting', async () => {
            await service.findAllForTenant(tenantId, query);

            expect(prismaMock.location.findMany).toHaveBeenCalledWith({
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

        it('should return the correct response structure', async () => {
            const result = await service.findAllForTenant(
                tenantId,
                query,
            );

            expect(result).toEqual({
                items: [
                    {
                        id: 'location-1',
                        name: 'Merkez Ofis',
                        type: LocationType.BRANCH,
                        address: null,
                        isActive: true,
                        allowsPickup: true,
                        allowsReturn: true,
                        createdAt: '2026-12-02T10:00:00.000Z',
                        updatedAt: '2026-12-02T10:00:00.000Z',
                    },
                ],
                pagination: {
                    page: 1,
                    limit: 20,
                    total: 1,
                    totalPages: 1,
                },
            });
        });

        // Tenant isolation

        it.each(['tenant-1', 'tenant-2'])(
            'should scope both queries to tenant %s',
            async (requestedTenantId) => {
                await service.findAllForTenant(
                    requestedTenantId,
                    query,
                );

                expect(
                    prismaMock.location.findMany,
                ).toHaveBeenCalledWith(
                    expect.objectContaining({
                        where: {
                            tenantId: requestedTenantId,
                            deletedAt: null,
                        },
                    }),
                );

                expect(
                    prismaMock.location.count,
                ).toHaveBeenCalledWith({
                    where: {
                        tenantId: requestedTenantId,
                        deletedAt: null,
                    },
                });
            },
        );

        it('should ignore a forged tenant ID in the query', async () => {
            Object.assign(query, {
                tenantId: 'tenant-2',
            });

            await service.findAllForTenant('tenant-1', query);

            expect(
                prismaMock.location.findMany,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {
                        tenantId: 'tenant-1',
                        deletedAt: null,
                    },
                }),
            );

            expect(
                prismaMock.location.count,
            ).toHaveBeenCalledWith({
                where: {
                    tenantId: 'tenant-1',
                    deletedAt: null,
                },
            });
        });

        // Soft delete

        it('should exclude soft-deleted locations from both queries', async () => {
            await service.findAllForTenant(tenantId, query);

            expect(
                prismaMock.location.findMany,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        deletedAt: null,
                    }),
                }),
            );

            expect(
                prismaMock.location.count,
            ).toHaveBeenCalledWith({
                where: expect.objectContaining({
                    deletedAt: null,
                }),
            });
        });

        // Pagination

        it('should calculate skip and take correctly', async () => {
            query.page = 3;
            query.limit = 10;

            await service.findAllForTenant(tenantId, query);

            expect(
                prismaMock.location.findMany,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    skip: 20,
                    take: 10,
                }),
            );
        });

        it.each([
            { total: 45, limit: 20, expected: 3 },
            { total: 40, limit: 10, expected: 4 },
            { total: 62, limit: 20, expected: 4 },
            { total: 0, limit: 20, expected: 0 },
        ])(
            'should calculate total pages for total=$total and limit=$limit',
            async ({ total, limit, expected }) => {
                query.limit = limit;

                prismaMock.location.count.mockResolvedValue(total);

                if (total === 0) {
                    prismaMock.location.findMany.mockResolvedValue([]);
                }

                const result = await service.findAllForTenant(
                    tenantId,
                    query,
                );

                expect(result.pagination.total).toBe(total);
                expect(result.pagination.totalPages).toBe(expected);
            },
        );

        it('should not apply pagination to the count query', async () => {
            query.page = 3;
            query.limit = 10;

            await service.findAllForTenant(tenantId, query);

            expect(prismaMock.location.count).toHaveBeenCalledWith({
                where: {
                    tenantId,
                    deletedAt: null,
                },
            });
        });

        it('should return an empty list when the page is beyond the last page', async () => {
            query.page = 10;
            query.limit = 20;

            prismaMock.location.findMany.mockResolvedValue([]);
            prismaMock.location.count.mockResolvedValue(45);

            const result = await service.findAllForTenant(
                tenantId,
                query,
            );

            expect(result.items).toEqual([]);

            expect(result.pagination).toEqual({
                page: 10,
                limit: 20,
                total: 45,
                totalPages: 3,
            });
        });

        // Active status

        it.each([true, false])(
            'should preserve the active status filter: %s',
            async (isActive) => {
                query.isActive = isActive;

                await service.findAllForTenant(tenantId, query);

                const expectedWhere = {
                    tenantId,
                    deletedAt: null,
                    isActive,
                };

                expect(
                    prismaMock.location.findMany,
                ).toHaveBeenCalledWith(
                    expect.objectContaining({
                        where: expectedWhere,
                    }),
                );

                expect(
                    prismaMock.location.count,
                ).toHaveBeenCalledWith({
                    where: expectedWhere,
                });
            },
        );

        it('should not filter by active status when omitted', async () => {
            await service.findAllForTenant(tenantId, query);

            const call =
                prismaMock.location.findMany.mock.calls[0][0];

            expect(call.where).not.toHaveProperty('isActive');
        });

        it('should return passive locations when no active filter is supplied', async () => {
            prismaMock.location.findMany.mockResolvedValue([
                {
                    ...createdLocation,
                    isActive: false,
                },
            ]);

            const result = await service.findAllForTenant(
                tenantId,
                query,
            );

            expect(result.items[0].isActive).toBe(false);
        });

        // Location type

        it.each(Object.values(LocationType))(
            'should filter locations by type: %s',
            async (type) => {
                query.type = type;

                await service.findAllForTenant(tenantId, query);

                const expectedWhere = {
                    tenantId,
                    deletedAt: null,
                    type,
                };

                expect(
                    prismaMock.location.findMany,
                ).toHaveBeenCalledWith(
                    expect.objectContaining({
                        where: expectedWhere,
                    }),
                );

                expect(
                    prismaMock.location.count,
                ).toHaveBeenCalledWith({
                    where: expectedWhere,
                });
            },
        );

        it('should not apply a location type filter when omitted', async () => {
            await service.findAllForTenant(tenantId, query);

            const call =
                prismaMock.location.findMany.mock.calls[0][0];

            expect(call.where).not.toHaveProperty('type');
        });

        // Search

        it('should search by name or address case-insensitively', async () => {
            query.search = 'Ankara';

            await service.findAllForTenant(tenantId, query);

            const expectedWhere = {
                tenantId,
                deletedAt: null,
                OR: [
                    {
                        name: {
                            contains: 'Ankara',
                            mode: 'insensitive',
                        },
                    },
                    {
                        address: {
                            contains: 'Ankara',
                            mode: 'insensitive',
                        },
                    },
                ],
            };

            expect(
                prismaMock.location.findMany,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expectedWhere,
                }),
            );

            expect(
                prismaMock.location.count,
            ).toHaveBeenCalledWith({
                where: expectedWhere,
            });
        });

        it.each([undefined, ''])(
            'should not apply search filtering for: %s',
            async (search) => {
                query.search = search;

                await service.findAllForTenant(tenantId, query);

                const call =
                    prismaMock.location.findMany.mock.calls[0][0];

                expect(call.where).not.toHaveProperty('OR');
            },
        );

        // Sorting

        it.each([
            ['name', 'asc'],
            ['name', 'desc'],
            ['createdAt', 'asc'],
            ['createdAt', 'desc'],
        ] as const)(
            'should sort by %s in %s order with an ID tie-breaker',
            async (sortBy, sortOrder) => {
                query.sortBy = sortBy;
                query.sortOrder = sortOrder;

                await service.findAllForTenant(tenantId, query);

                expect(
                    prismaMock.location.findMany,
                ).toHaveBeenCalledWith(
                    expect.objectContaining({
                        orderBy: [
                            { [sortBy]: sortOrder },
                            { id: 'asc' },
                        ],
                    }),
                );
            },
        );

        // Combined filters

        it('should combine pagination, filters, search and sorting', async () => {
            query.page = 2;
            query.limit = 10;
            query.type = LocationType.AIRPORT;
            query.isActive = false;
            query.search = 'Ankara';
            query.sortBy = 'name';
            query.sortOrder = 'asc';

            await service.findAllForTenant(tenantId, query);

            const expectedWhere = {
                tenantId,
                deletedAt: null,
                type: LocationType.AIRPORT,
                isActive: false,
                OR: [
                    {
                        name: {
                            contains: 'Ankara',
                            mode: 'insensitive',
                        },
                    },
                    {
                        address: {
                            contains: 'Ankara',
                            mode: 'insensitive',
                        },
                    },
                ],
            };

            expect(
                prismaMock.location.findMany,
            ).toHaveBeenCalledWith({
                where: expectedWhere,
                skip: 10,
                take: 10,
                orderBy: [
                    { name: 'asc' },
                    { id: 'asc' },
                ],
            });

            expect(
                prismaMock.location.count,
            ).toHaveBeenCalledWith({
                where: expectedWhere,
            });
        });

        // Empty result

        it('should return an empty response when no locations exist', async () => {
            prismaMock.location.findMany.mockResolvedValue([]);
            prismaMock.location.count.mockResolvedValue(0);

            const result = await service.findAllForTenant(
                tenantId,
                query,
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

        // Response mapping

        it('should map every location in the result', async () => {
            prismaMock.location.findMany.mockResolvedValue([
                createdLocation,
                {
                    ...createdLocation,
                    id: 'location-2',
                    name: 'Havalimani',
                },
            ]);

            prismaMock.location.count.mockResolvedValue(2);

            const result = await service.findAllForTenant(
                tenantId,
                query,
            );

            expect(result.items).toHaveLength(2);

            expect(result.items.map(item => item.id)).toEqual([
                'location-1',
                'location-2',
            ]);
        });

        it('should not expose internal database fields', async () => {
            const result = await service.findAllForTenant(
                tenantId,
                query,
            );

            for (const item of result.items) {
                expect(item).not.toHaveProperty('tenantId');
                expect(item).not.toHaveProperty('deletedAt');
                expect(item).not.toHaveProperty('timeZone');
            }
        });

        it('should return locations with both capabilities disabled', async () => {
            prismaMock.location.findMany.mockResolvedValue([
                {
                    ...createdLocation,
                    allowsPickup: false,
                    allowsReturn: false,
                },
            ]);

            const result = await service.findAllForTenant(
                tenantId,
                query,
            );

            expect(result.items[0].allowsPickup).toBe(false);
            expect(result.items[0].allowsReturn).toBe(false);
        });

        // Error handling

        it('should propagate errors from findMany', async () => {
            prismaMock.location.findMany.mockRejectedValueOnce(
                new Error('Location query failed'),
            );

            await expect(
                service.findAllForTenant(tenantId, query),
            ).rejects.toThrow('Location query failed');
        });

        it('should propagate errors from count', async () => {
            prismaMock.location.count.mockRejectedValueOnce(
                new Error('Location count failed'),
            );

            await expect(
                service.findAllForTenant(tenantId, query),
            ).rejects.toThrow('Location count failed');
        });

        it('should execute both database queries exactly once', async () => {
            await service.findAllForTenant(tenantId, query);

            expect(
                prismaMock.location.findMany,
            ).toHaveBeenCalledTimes(1);

            expect(
                prismaMock.location.count,
            ).toHaveBeenCalledTimes(1);
        });
    });

    describe('findOneForTenant', () => {
        const locationId = 'location-1';

        beforeEach(() => {
            prismaMock.location.findFirst.mockResolvedValue(
                createdLocation,
            );
        });

        it('should return a location successfully', async () => {
            const result = await service.findOneForTenant(
                tenantId,
                locationId,
            );

            expect(result.id).toBe(locationId);
            expect(result.name).toBe('Merkez Ofis');
        });

        it('should query by ID, tenant ID and deletedAt', async () => {
            await service.findOneForTenant(tenantId, locationId);

            expect(prismaMock.location.findFirst).toHaveBeenCalledWith({
                where: {
                    id: locationId,
                    tenantId,
                    deletedAt: null,
                },
            });
        });

        it.each(['tenant-1', 'tenant-2'])(
            'should scope the query to tenant %s',
            async (requestedTenantId) => {
                await service.findOneForTenant(
                    requestedTenantId,
                    locationId,
                );

                expect(
                    prismaMock.location.findFirst,
                ).toHaveBeenCalledWith({
                    where: {
                        id: locationId,
                        tenantId: requestedTenantId,
                        deletedAt: null,
                    },
                });
            },
        );

        it('should use the supplied location ID', async () => {
            await service.findOneForTenant(
                tenantId,
                'location-2',
            );

            expect(prismaMock.location.findFirst).toHaveBeenCalledWith({
                where: {
                    id: 'location-2',
                    tenantId,
                    deletedAt: null,
                },
            });
        });

        it('should return a passive location', async () => {
            prismaMock.location.findFirst.mockResolvedValue({
                ...createdLocation,
                isActive: false,
            });

            const result = await service.findOneForTenant(
                tenantId,
                locationId,
            );

            expect(result.isActive).toBe(false);
        });

        it('should not filter by active status', async () => {
            await service.findOneForTenant(tenantId, locationId);

            const call =
                prismaMock.location.findFirst.mock.calls[0][0];

            expect(call.where).not.toHaveProperty('isActive');
        });

        it('should return a location with both capabilities disabled', async () => {
            prismaMock.location.findFirst.mockResolvedValue({
                ...createdLocation,
                allowsPickup: false,
                allowsReturn: false,
            });

            const result = await service.findOneForTenant(
                tenantId,
                locationId,
            );

            expect(result.allowsPickup).toBe(false);
            expect(result.allowsReturn).toBe(false);
        });

        it.each([
            'nonexistent location',
            'location belonging to another tenant',
            'soft-deleted location',
        ])(
            'should return NotFoundException for %s',
            async () => {
                prismaMock.location.findFirst.mockResolvedValue(null);

                await expect(
                    service.findOneForTenant(tenantId, locationId),
                ).rejects.toBeInstanceOf(NotFoundException);
            },
        );

        it('should return a generic not found message', async () => {
            prismaMock.location.findFirst.mockResolvedValue(null);

            await expect(
                service.findOneForTenant(tenantId, locationId),
            ).rejects.toThrow('Location not found.');
        });

        it('should return the mapped location response', async () => {
            const result = await service.findOneForTenant(
                tenantId,
                locationId,
            );

            expect(result).toEqual({
                id: locationId,
                name: 'Merkez Ofis',
                type: LocationType.BRANCH,
                address: null,
                isActive: true,
                allowsPickup: true,
                allowsReturn: true,
                createdAt: '2026-12-02T10:00:00.000Z',
                updatedAt: '2026-12-02T10:00:00.000Z',
            });
        });

        it('should not expose internal database fields', async () => {
            const result = await service.findOneForTenant(
                tenantId,
                locationId,
            );

            expect(result).not.toHaveProperty('tenantId');
            expect(result).not.toHaveProperty('deletedAt');
            expect(result).not.toHaveProperty('timeZone');
        });

        it('should propagate unexpected database errors', async () => {
            prismaMock.location.findFirst.mockRejectedValueOnce(
                new Error('Database query failed'),
            );

            await expect(
                service.findOneForTenant(tenantId, locationId),
            ).rejects.toThrow('Database query failed');
        });

        it('should execute the database query exactly once', async () => {
            await service.findOneForTenant(tenantId, locationId);

            expect(
                prismaMock.location.findFirst,
            ).toHaveBeenCalledTimes(1);
        });
    });

    describe('updateForTenant', () => {
        const locationId = 'location-1';

        beforeEach(() => {
            prismaMock.location.updateManyAndReturn.mockResolvedValue([
                createdLocation,
            ]);
        });

        // Successful update

        it('should update a location successfully', async () => {
            const dto: UpdateLocationDto = {
                name: 'Yeni Merkez Ofis',
            };

            prismaMock.location.updateManyAndReturn.mockResolvedValue([
                {
                    ...createdLocation,
                    name: 'Yeni Merkez Ofis',
                },
            ]);

            const result = await service.updateForTenant(
                tenantId,
                locationId,
                dto,
            );

            expect(result.id).toBe(locationId);
            expect(result.name).toBe('Yeni Merkez Ofis');
        });

        // Tenant isolation and soft delete

        it('should update by ID, tenant ID and deletedAt', async () => {
            await service.updateForTenant(
                tenantId,
                locationId,
                {
                    name: 'Yeni Ofis',
                },
            );

            expect(
                prismaMock.location.updateManyAndReturn,
            ).toHaveBeenCalledWith({
                where: {
                    id: locationId,
                    tenantId,
                    deletedAt: null,
                },
                data: {
                    name: 'Yeni Ofis',
                },
            });
        });

        it.each(['tenant-1', 'tenant-2'])(
            'should scope the update to tenant %s',
            async (requestedTenantId) => {
                await service.updateForTenant(
                    requestedTenantId,
                    locationId,
                    {
                        name: 'Yeni Ofis',
                    },
                );

                expect(
                    prismaMock.location.updateManyAndReturn,
                ).toHaveBeenCalledWith({
                    where: {
                        id: locationId,
                        tenantId: requestedTenantId,
                        deletedAt: null,
                    },
                    data: {
                        name: 'Yeni Ofis',
                    },
                });
            },
        );

        it('should use the supplied location ID', async () => {
            await service.updateForTenant(
                tenantId,
                'location-2',
                {
                    name: 'Yeni Ofis',
                },
            );

            expect(
                prismaMock.location.updateManyAndReturn,
            ).toHaveBeenCalledWith({
                where: {
                    id: 'location-2',
                    tenantId,
                    deletedAt: null,
                },
                data: {
                    name: 'Yeni Ofis',
                },
            });
        });

        // Empty update

        it('should reject an empty update', async () => {
            await expect(
                service.updateForTenant(
                    tenantId,
                    locationId,
                    {},
                ),
            ).rejects.toBeInstanceOf(BadRequestException);

            expect(
                prismaMock.location.updateManyAndReturn,
            ).not.toHaveBeenCalled();
        });

        it('should reject an update containing only undefined values', async () => {
            await expect(
                service.updateForTenant(
                    tenantId,
                    locationId,
                    {
                        name: undefined,
                        isActive: undefined,
                    },
                ),
            ).rejects.toBeInstanceOf(BadRequestException);

            expect(
                prismaMock.location.updateManyAndReturn,
            ).not.toHaveBeenCalled();
        });

        // Partial updates

        it('should update only the supplied name', async () => {
            await service.updateForTenant(
                tenantId,
                locationId,
                {
                    name: 'Yeni Ofis',
                },
            );

            expect(
                prismaMock.location.updateManyAndReturn,
            ).toHaveBeenCalledWith({
                where: {
                    id: locationId,
                    tenantId,
                    deletedAt: null,
                },
                data: {
                    name: 'Yeni Ofis',
                },
            });
        });

        it.each(Object.values(LocationType))(
            'should update the location type to %s',
            async (type) => {
                await service.updateForTenant(
                    tenantId,
                    locationId,
                    { type },
                );

                expect(
                    prismaMock.location.updateManyAndReturn,
                ).toHaveBeenCalledWith(
                    expect.objectContaining({
                        data: { type },
                    }),
                );
            },
        );

        it('should not include undefined fields in update data', async () => {
            await service.updateForTenant(
                tenantId,
                locationId,
                {
                    name: 'Yeni Ofis',
                    address: undefined,
                    isActive: undefined,
                    allowsPickup: undefined,
                    allowsReturn: undefined,
                },
            );

            expect(
                prismaMock.location.updateManyAndReturn,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: {
                        name: 'Yeni Ofis',
                    },
                }),
            );
        });

        // Boolean fields

        it.each([
            'isActive',
            'allowsPickup',
            'allowsReturn',
        ] as const)(
            'should preserve false for %s',
            async (field) => {
                await service.updateForTenant(
                    tenantId,
                    locationId,
                    {
                        [field]: false,
                    },
                );

                expect(
                    prismaMock.location.updateManyAndReturn,
                ).toHaveBeenCalledWith(
                    expect.objectContaining({
                        data: {
                            [field]: false,
                        },
                    }),
                );
            },
        );

        it.each([
            'isActive',
            'allowsPickup',
            'allowsReturn',
        ] as const)(
            'should preserve true for %s',
            async (field) => {
                await service.updateForTenant(
                    tenantId,
                    locationId,
                    {
                        [field]: true,
                    },
                );

                expect(
                    prismaMock.location.updateManyAndReturn,
                ).toHaveBeenCalledWith(
                    expect.objectContaining({
                        data: {
                            [field]: true,
                        },
                    }),
                );
            },
        );

        it('should allow both capabilities to be disabled', async () => {
            await service.updateForTenant(
                tenantId,
                locationId,
                {
                    allowsPickup: false,
                    allowsReturn: false,
                },
            );

            expect(
                prismaMock.location.updateManyAndReturn,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: {
                        allowsPickup: false,
                        allowsReturn: false,
                    },
                }),
            );
        });

        it('should allow a passive location to be reactivated', async () => {
            await service.updateForTenant(
                tenantId,
                locationId,
                {
                    isActive: true,
                },
            );

            expect(
                prismaMock.location.updateManyAndReturn,
            ).toHaveBeenCalledWith({
                where: {
                    id: locationId,
                    tenantId,
                    deletedAt: null,
                },
                data: {
                    isActive: true,
                },
            });
        });

        // Address

        it('should update the address', async () => {
            await service.updateForTenant(
                tenantId,
                locationId,
                {
                    address: 'Ankara',
                },
            );

            expect(
                prismaMock.location.updateManyAndReturn,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: {
                        address: 'Ankara',
                    },
                }),
            );
        });

        it('should trim the address before updating', async () => {
            await service.updateForTenant(
                tenantId,
                locationId,
                {
                    address: '   Ankara   ',
                },
            );

            expect(
                prismaMock.location.updateManyAndReturn,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: {
                        address: 'Ankara',
                    },
                }),
            );
        });

        it.each([null, '', '   '])(
            'should clear the address for value: %s',
            async (address) => {
                await service.updateForTenant(
                    tenantId,
                    locationId,
                    { address },
                );

                expect(
                    prismaMock.location.updateManyAndReturn,
                ).toHaveBeenCalledWith(
                    expect.objectContaining({
                        data: {
                            address: null,
                        },
                    }),
                );
            },
        );

        it('should not modify the address when omitted', async () => {
            await service.updateForTenant(
                tenantId,
                locationId,
                {
                    isActive: false,
                },
            );

            const call =
                prismaMock.location.updateManyAndReturn.mock.calls[0][0];

            expect(call.data).not.toHaveProperty('address');
        });

        // Combined update

        it('should update all supplied mutable fields', async () => {
            const dto: UpdateLocationDto = {
                name: 'Havalimani Ofisi',
                type: LocationType.AIRPORT,
                address: 'Ankara',
                isActive: false,
                allowsPickup: true,
                allowsReturn: false,
            };

            await service.updateForTenant(
                tenantId,
                locationId,
                dto,
            );

            expect(
                prismaMock.location.updateManyAndReturn,
            ).toHaveBeenCalledWith({
                where: {
                    id: locationId,
                    tenantId,
                    deletedAt: null,
                },
                data: {
                    name: 'Havalimani Ofisi',
                    type: LocationType.AIRPORT,
                    address: 'Ankara',
                    isActive: false,
                    allowsPickup: true,
                    allowsReturn: false,
                },
            });
        });

        // Immutable fields

        it('should not allow system-managed fields to reach Prisma', async () => {
            const maliciousDto = {
                name: 'Yeni Ofis',
                id: 'forged-id',
                tenantId: 'tenant-2',
                deletedAt: new Date(),
                createdAt: new Date(),
                updatedAt: new Date(),
                timeZone: 'Europe/London',
            };

            await service.updateForTenant(
                tenantId,
                locationId,
                maliciousDto,
            );

            expect(
                prismaMock.location.updateManyAndReturn,
            ).toHaveBeenCalledWith({
                where: {
                    id: locationId,
                    tenantId,
                    deletedAt: null,
                },
                data: {
                    name: 'Yeni Ofis',
                },
            });
        });

        // Not found

        it.each([
            'nonexistent location',
            'location belonging to another tenant',
            'soft-deleted location',
        ])(
            'should return NotFoundException for %s',
            async () => {
                prismaMock.location.updateManyAndReturn.mockResolvedValue([]);

                await expect(
                    service.updateForTenant(
                        tenantId,
                        locationId,
                        {
                            name: 'Yeni Ofis',
                        },
                    ),
                ).rejects.toBeInstanceOf(NotFoundException);
            },
        );

        it('should return a generic not found message', async () => {
            prismaMock.location.updateManyAndReturn.mockResolvedValue([]);

            await expect(
                service.updateForTenant(
                    tenantId,
                    locationId,
                    {
                        name: 'Yeni Ofis',
                    },
                ),
            ).rejects.toThrow('Location not found.');
        });

        // Response mapping

        it('should return the mapped updated location', async () => {
            prismaMock.location.updateManyAndReturn.mockResolvedValue([
                {
                    ...createdLocation,
                    name: 'Yeni Ofis',
                    isActive: false,
                },
            ]);

            const result = await service.updateForTenant(
                tenantId,
                locationId,
                {
                    name: 'Yeni Ofis',
                    isActive: false,
                },
            );

            expect(result).toEqual({
                id: locationId,
                name: 'Yeni Ofis',
                type: LocationType.BRANCH,
                address: null,
                isActive: false,
                allowsPickup: true,
                allowsReturn: true,
                createdAt: '2026-12-02T10:00:00.000Z',
                updatedAt: '2026-12-02T10:00:00.000Z',
            });
        });

        it('should not expose internal database fields', async () => {
            const result = await service.updateForTenant(
                tenantId,
                locationId,
                {
                    name: 'Yeni Ofis',
                },
            );

            expect(result).not.toHaveProperty('tenantId');
            expect(result).not.toHaveProperty('deletedAt');
            expect(result).not.toHaveProperty('timeZone');
        });

        // Error handling

        it('should propagate unexpected database errors', async () => {
            prismaMock.location.updateManyAndReturn.mockRejectedValueOnce(
                new Error('Location update failed'),
            );

            await expect(
                service.updateForTenant(
                    tenantId,
                    locationId,
                    {
                        name: 'Yeni Ofis',
                    },
                ),
            ).rejects.toThrow('Location update failed');
        });

        it('should execute the update query exactly once', async () => {
            await service.updateForTenant(
                tenantId,
                locationId,
                {
                    name: 'Yeni Ofis',
                },
            );

            expect(
                prismaMock.location.updateManyAndReturn,
            ).toHaveBeenCalledTimes(1);
        });

        it('should not perform a separate location lookup', async () => {
            await service.updateForTenant(
                tenantId,
                locationId,
                {
                    name: 'Yeni Ofis',
                },
            );

            expect(
                prismaMock.location.findFirst,
            ).not.toHaveBeenCalled();
        });
    });

    describe('deleteForTenant', () => {
        const locationId = 'location-1';

        beforeEach(() => {
            prismaMock.$transaction.mockImplementation(
                async (callback) => callback(txMock),
            );

            txMock.$queryRaw.mockResolvedValue([
                { id: locationId },
            ]);

            txMock.reservation.findFirst.mockResolvedValue(null);

            txMock.location.updateMany.mockResolvedValue({
                count: 1,
            });

            txMock.location.deleteMany.mockResolvedValue({
                count: 1,
            });
        });

        // Transaction

        it('should execute the deletion inside a transaction', async () => {
            await service.deleteForTenant(tenantId, locationId);

            expect(
                prismaMock.$transaction,
            ).toHaveBeenCalledTimes(1);
        });

        // Row locking

        it('should lock the location before deletion', async () => {
            await service.deleteForTenant(tenantId, locationId);

            expect(
                txMock.$queryRaw,
            ).toHaveBeenCalledTimes(1);

            const [sql, suppliedId, suppliedTenantId] =
                txMock.$queryRaw.mock.calls[0];

            const statement = Array.from(sql).join('?');

            expect(statement).toContain('FOR UPDATE');
            expect(statement).toContain('FROM "Location"');
            expect(statement).toContain('"id" = ?');
            expect(statement).toContain('"tenantId" = ?');
            expect(statement).toContain('"deletedAt" IS NULL');

            expect(suppliedId).toBe(locationId);
            expect(suppliedTenantId).toBe(tenantId);
        });

        it.each(['tenant-1', 'tenant-2'])(
            'should scope the row lock to tenant %s',
            async (requestedTenantId) => {
                await service.deleteForTenant(
                    requestedTenantId,
                    locationId,
                );

                const call = txMock.$queryRaw.mock.calls[0];

                expect(call[1]).toBe(locationId);
                expect(call[2]).toBe(requestedTenantId);
            },
        );

        it('should use parameterized values in the raw SQL query', async () => {
            const suspiciousId = "' OR 1=1 --";

            await service.deleteForTenant(
                tenantId,
                suspiciousId,
            );

            const [sql, suppliedId] =
                txMock.$queryRaw.mock.calls[0];

            expect(
                Array.from(sql).join(''),
            ).not.toContain(suspiciousId);

            expect(suppliedId).toBe(suspiciousId);
        });

        // Not found

        it.each([
            'nonexistent location',
            'location belonging to another tenant',
            'soft-deleted location',
        ])(
            'should reject deletion of %s',
            async () => {
                txMock.$queryRaw.mockResolvedValue([]);

                await expect(
                    service.deleteForTenant(
                        tenantId,
                        locationId,
                    ),
                ).rejects.toBeInstanceOf(NotFoundException);

                expect(
                    txMock.reservation.findFirst,
                ).not.toHaveBeenCalled();

                expect(
                    txMock.location.updateMany,
                ).not.toHaveBeenCalled();

                expect(
                    txMock.location.deleteMany,
                ).not.toHaveBeenCalled();
            },
        );

        it('should return a generic not found message', async () => {
            txMock.$queryRaw.mockResolvedValue([]);

            await expect(
                service.deleteForTenant(
                    tenantId,
                    locationId,
                ),
            ).rejects.toThrow('Location not found.');
        });

        // Reservation references

        it('should check both pickup and return reservation references', async () => {
            await service.deleteForTenant(
                tenantId,
                locationId,
            );

            expect(
                txMock.reservation.findFirst,
            ).toHaveBeenCalledWith({
                where: {
                    tenantId,
                    OR: [
                        { pickupLocationId: locationId },
                        { returnLocationId: locationId },
                    ],
                },
                select: {
                    id: true,
                },
            });
        });

        it('should check reservation references regardless of status', async () => {
            await service.deleteForTenant(
                tenantId,
                locationId,
            );

            const call =
                txMock.reservation.findFirst.mock.calls[0][0];

            expect(call.where).not.toHaveProperty('status');
        });

        // Hard delete

        it('should hard delete a location without reservation references', async () => {
            await service.deleteForTenant(
                tenantId,
                locationId,
            );

            expect(
                txMock.location.deleteMany,
            ).toHaveBeenCalledWith({
                where: {
                    id: locationId,
                    tenantId,
                    deletedAt: null,
                },
            });

            expect(
                txMock.location.updateMany,
            ).not.toHaveBeenCalled();
        });

        it('should execute the hard delete exactly once', async () => {
            await service.deleteForTenant(
                tenantId,
                locationId,
            );

            expect(
                txMock.location.deleteMany,
            ).toHaveBeenCalledTimes(1);
        });

        it('should return void after a successful hard delete', async () => {
            const result = await service.deleteForTenant(
                tenantId,
                locationId,
            );

            expect(result).toBeUndefined();
        });

        it('should reject when no record was hard deleted', async () => {
            txMock.location.deleteMany.mockResolvedValue({
                count: 0,
            });

            await expect(
                service.deleteForTenant(
                    tenantId,
                    locationId,
                ),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        // Soft delete

        it('should soft delete a location referenced by a reservation', async () => {
            txMock.reservation.findFirst.mockResolvedValue({
                id: 'reservation-1',
            });

            await service.deleteForTenant(
                tenantId,
                locationId,
            );

            expect(
                txMock.location.updateMany,
            ).toHaveBeenCalledWith({
                where: {
                    id: locationId,
                    tenantId,
                    deletedAt: null,
                },
                data: {
                    isActive: false,
                    deletedAt: expect.any(Date),
                },
            });
        });

        it('should not hard delete a referenced location', async () => {
            txMock.reservation.findFirst.mockResolvedValue({
                id: 'reservation-1',
            });

            await service.deleteForTenant(
                tenantId,
                locationId,
            );

            expect(
                txMock.location.deleteMany,
            ).not.toHaveBeenCalled();
        });

        it('should only modify the soft delete fields', async () => {
            txMock.reservation.findFirst.mockResolvedValue({
                id: 'reservation-1',
            });

            await service.deleteForTenant(
                tenantId,
                locationId,
            );

            const call =
                txMock.location.updateMany.mock.calls[0][0];

            expect(Object.keys(call.data).sort()).toEqual([
                'deletedAt',
                'isActive',
            ]);
        });

        it('should execute the soft delete exactly once', async () => {
            txMock.reservation.findFirst.mockResolvedValue({
                id: 'reservation-1',
            });

            await service.deleteForTenant(
                tenantId,
                locationId,
            );

            expect(
                txMock.location.updateMany,
            ).toHaveBeenCalledTimes(1);
        });

        it('should return void after a successful soft delete', async () => {
            txMock.reservation.findFirst.mockResolvedValue({
                id: 'reservation-1',
            });

            const result = await service.deleteForTenant(
                tenantId,
                locationId,
            );

            expect(result).toBeUndefined();
        });

        it('should reject when no record was soft deleted', async () => {
            txMock.reservation.findFirst.mockResolvedValue({
                id: 'reservation-1',
            });

            txMock.location.updateMany.mockResolvedValue({
                count: 0,
            });

            await expect(
                service.deleteForTenant(
                    tenantId,
                    locationId,
                ),
            ).rejects.toBeInstanceOf(NotFoundException);

            expect(
                txMock.location.deleteMany,
            ).not.toHaveBeenCalled();
        });

        // Operation order

        it('should lock the row before checking reservations', async () => {
            await service.deleteForTenant(
                tenantId,
                locationId,
            );

            expect(
                txMock.$queryRaw.mock.invocationCallOrder[0],
            ).toBeLessThan(
                txMock.reservation.findFirst.mock
                    .invocationCallOrder[0],
            );
        });

        it('should check reservations before hard deletion', async () => {
            await service.deleteForTenant(
                tenantId,
                locationId,
            );

            expect(
                txMock.reservation.findFirst.mock
                    .invocationCallOrder[0],
            ).toBeLessThan(
                txMock.location.deleteMany.mock
                    .invocationCallOrder[0],
            );
        });

        it('should check reservations before soft deletion', async () => {
            txMock.reservation.findFirst.mockResolvedValue({
                id: 'reservation-1',
            });

            await service.deleteForTenant(
                tenantId,
                locationId,
            );

            expect(
                txMock.reservation.findFirst.mock
                    .invocationCallOrder[0],
            ).toBeLessThan(
                txMock.location.updateMany.mock
                    .invocationCallOrder[0],
            );
        });

        // Foreign key errors

        it('should convert P2003 into ConflictException', async () => {
            const error =
                new Prisma.PrismaClientKnownRequestError(
                    'Foreign key constraint failed',
                    {
                        code: 'P2003',
                        clientVersion: '7.10.1',
                    },
                );

            txMock.location.deleteMany.mockRejectedValueOnce(
                error,
            );

            await expect(
                service.deleteForTenant(
                    tenantId,
                    locationId,
                ),
            ).rejects.toBeInstanceOf(ConflictException);
        });

        it('should return a controlled foreign key error message', async () => {
            const error =
                new Prisma.PrismaClientKnownRequestError(
                    'Foreign key constraint failed',
                    {
                        code: 'P2003',
                        clientVersion: '7.10.1',
                    },
                );

            txMock.location.deleteMany.mockRejectedValueOnce(
                error,
            );

            await expect(
                service.deleteForTenant(
                    tenantId,
                    locationId,
                ),
            ).rejects.toThrow(
                'Location cannot be deleted because it is referenced by another record.',
            );
        });

        it('should propagate other known Prisma errors', async () => {
            const error =
                new Prisma.PrismaClientKnownRequestError(
                    'Unexpected Prisma error',
                    {
                        code: 'P2028',
                        clientVersion: '7.10.1',
                    },
                );

            txMock.location.deleteMany.mockRejectedValueOnce(
                error,
            );

            await expect(
                service.deleteForTenant(
                    tenantId,
                    locationId,
                ),
            ).rejects.toBe(error);
        });

        // Unexpected errors

        it('should propagate row locking errors', async () => {
            const error = new Error('Row locking failed');

            txMock.$queryRaw.mockRejectedValueOnce(error);

            await expect(
                service.deleteForTenant(
                    tenantId,
                    locationId,
                ),
            ).rejects.toBe(error);

            expect(
                txMock.reservation.findFirst,
            ).not.toHaveBeenCalled();
        });

        it('should propagate reservation lookup errors', async () => {
            const error = new Error('Reservation lookup failed');

            txMock.reservation.findFirst.mockRejectedValueOnce(
                error,
            );

            await expect(
                service.deleteForTenant(
                    tenantId,
                    locationId,
                ),
            ).rejects.toBe(error);

            expect(
                txMock.location.deleteMany,
            ).not.toHaveBeenCalled();

            expect(
                txMock.location.updateMany,
            ).not.toHaveBeenCalled();
        });

        it('should propagate hard delete errors', async () => {
            const error = new Error('Hard delete failed');

            txMock.location.deleteMany.mockRejectedValueOnce(
                error,
            );

            await expect(
                service.deleteForTenant(
                    tenantId,
                    locationId,
                ),
            ).rejects.toBe(error);
        });

        it('should propagate soft delete errors', async () => {
            txMock.reservation.findFirst.mockResolvedValue({
                id: 'reservation-1',
            });

            const error = new Error('Soft delete failed');

            txMock.location.updateMany.mockRejectedValueOnce(
                error,
            );

            await expect(
                service.deleteForTenant(
                    tenantId,
                    locationId,
                ),
            ).rejects.toBe(error);
        });

        it('should propagate transaction errors', async () => {
            const error = new Error('Transaction failed');

            prismaMock.$transaction.mockRejectedValueOnce(
                error,
            );

            await expect(
                service.deleteForTenant(
                    tenantId,
                    locationId,
                ),
            ).rejects.toBe(error);
        });
    });
});