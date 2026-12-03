import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    BadRequestException,
    ConflictException,
    NotFoundException,
    UnauthorizedException,
} from '@nestjs/common';

import { LocationsController } from './locations.controller.js';
import type { LocationsService } from './locations.service.js';
import type { TenantAuthenticatedRequest } from '../auth/guards/tenant-jwt-auth.guard.js';

import type { CreateLocationDto } from './dto/create-location.dto.js';
import type { UpdateLocationDto } from './dto/update-location.dto.js';
import { ListLocationsQueryDto } from './dto/list-locations-query.dto.js';
import type { TenantLocationResponseDto } from './dto/location-response.dto.js';
import { LocationType } from '../../generated/prisma/enums.js';

describe('LocationsController', () => {
    let controller: LocationsController;

    const serviceMock = {
        createForTenant: vi.fn(),
        findAllForTenant: vi.fn(),
        findOneForTenant: vi.fn(),
        updateForTenant: vi.fn(),
        deleteForTenant: vi.fn(),
    };

    const tenantId = 'tenant-1';
    const locationId = 'location-1';

    const request = {
        tenantAdmin: {
            id: 'admin-1',
            tenantId,
            email: 'admin@example.com',
            sessionId: 'session-1',
        },
    } as TenantAuthenticatedRequest;

    const unauthorizedRequest = {} as TenantAuthenticatedRequest;

    const createDto = {
        name: 'Merkez Ofis',
        type: LocationType.BRANCH,
    } satisfies CreateLocationDto;

    const updateDto = {
        isActive: false,
    } satisfies UpdateLocationDto;

    const locationResponse = {
        id: locationId,
        name: 'Merkez Ofis',
        type: LocationType.BRANCH,
        address: null,
        isActive: true,
        allowsPickup: true,
        allowsReturn: true,
        createdAt: '2026-12-02T10:00:00.000Z',
        updatedAt: '2026-12-02T10:00:00.000Z',
    } satisfies TenantLocationResponseDto;

    const listResponse = {
        items: [locationResponse],
        pagination: {
            page: 1,
            limit: 20,
            total: 1,
            totalPages: 1,
        },
    };

    beforeEach(() => {
        vi.resetAllMocks();

        controller = new LocationsController(
            serviceMock as unknown as LocationsService,
        );

        serviceMock.createForTenant.mockResolvedValue(
            locationResponse,
        );

        serviceMock.findAllForTenant.mockResolvedValue(
            listResponse,
        );

        serviceMock.findOneForTenant.mockResolvedValue(
            locationResponse,
        );

        serviceMock.updateForTenant.mockResolvedValue({
            ...locationResponse,
            isActive: false,
        });

        serviceMock.deleteForTenant.mockResolvedValue(undefined);
    });

    // POST /tenant/locations

    describe('create', () => {
        it('should pass the authenticated tenant ID and DTO to the service', async () => {
            await controller.create(request, createDto);

            expect(
                serviceMock.createForTenant,
            ).toHaveBeenCalledWith(tenantId, createDto);
        });

        it('should return the created location response', async () => {
            const result = await controller.create(
                request,
                createDto,
            );

            expect(result).toEqual(locationResponse);
        });

        it('should use the authenticated tenant ID instead of a forged DTO tenant ID', async () => {
            const maliciousDto = {
                ...createDto,
                tenantId: 'tenant-2',
            };

            await controller.create(request, maliciousDto);

            expect(
                serviceMock.createForTenant,
            ).toHaveBeenCalledWith(
                'tenant-1',
                maliciousDto,
            );
        });

        it('should reject a request without an authenticated tenant', async () => {
            await expect(
                controller.create(
                    unauthorizedRequest,
                    createDto,
                ),
            ).rejects.toBeInstanceOf(UnauthorizedException);

            expect(
                serviceMock.createForTenant,
            ).not.toHaveBeenCalled();
        });

        it('should propagate service errors', async () => {
            const error = new BadRequestException(
                'Invalid location data.',
            );

            serviceMock.createForTenant.mockRejectedValueOnce(
                error,
            );

            await expect(
                controller.create(request, createDto),
            ).rejects.toBe(error);
        });
    });

    // GET /tenant/locations

    describe('findAll', () => {
        it('should pass the authenticated tenant ID and query to the service', async () => {
            const query = new ListLocationsQueryDto();

            await controller.findAll(request, query);

            expect(
                serviceMock.findAllForTenant,
            ).toHaveBeenCalledWith(tenantId, query);
        });

        it('should forward pagination, filters and sorting', async () => {
            const query = new ListLocationsQueryDto();

            query.page = 2;
            query.limit = 10;
            query.search = 'Ankara';
            query.type = LocationType.AIRPORT;
            query.isActive = false;
            query.sortBy = 'name';
            query.sortOrder = 'asc';

            await controller.findAll(request, query);

            expect(
                serviceMock.findAllForTenant,
            ).toHaveBeenCalledWith(tenantId, query);
        });

        it('should return the list and pagination response', async () => {
            const result = await controller.findAll(
                request,
                new ListLocationsQueryDto(),
            );

            expect(result).toEqual(listResponse);
        });

        it('should use the authenticated tenant ID instead of a forged query tenant ID', async () => {
            const query = new ListLocationsQueryDto();

            Object.assign(query, {
                tenantId: 'tenant-2',
            });

            await controller.findAll(request, query);

            expect(
                serviceMock.findAllForTenant,
            ).toHaveBeenCalledWith('tenant-1', query);
        });

        it('should reject a request without an authenticated tenant', async () => {
            await expect(
                controller.findAll(
                    unauthorizedRequest,
                    new ListLocationsQueryDto(),
                ),
            ).rejects.toBeInstanceOf(UnauthorizedException);

            expect(
                serviceMock.findAllForTenant,
            ).not.toHaveBeenCalled();
        });

        it('should propagate service errors', async () => {
            const error = new Error('Location query failed');

            serviceMock.findAllForTenant.mockRejectedValueOnce(
                error,
            );

            await expect(
                controller.findAll(
                    request,
                    new ListLocationsQueryDto(),
                ),
            ).rejects.toBe(error);
        });
    });

    // GET /tenant/locations/:id

    describe('findOne', () => {
        it('should pass the authenticated tenant ID and location ID to the service', async () => {
            await controller.findOne(request, locationId);

            expect(
                serviceMock.findOneForTenant,
            ).toHaveBeenCalledWith(tenantId, locationId);
        });

        it('should use the supplied location ID', async () => {
            await controller.findOne(request, 'location-2');

            expect(
                serviceMock.findOneForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                'location-2',
            );
        });

        it('should return the location response', async () => {
            const result = await controller.findOne(
                request,
                locationId,
            );

            expect(result).toEqual(locationResponse);
        });

        it('should reject a request without an authenticated tenant', async () => {
            await expect(
                controller.findOne(
                    unauthorizedRequest,
                    locationId,
                ),
            ).rejects.toBeInstanceOf(UnauthorizedException);

            expect(
                serviceMock.findOneForTenant,
            ).not.toHaveBeenCalled();
        });

        it('should propagate NotFoundException', async () => {
            const error = new NotFoundException(
                'Location not found.',
            );

            serviceMock.findOneForTenant.mockRejectedValueOnce(
                error,
            );

            await expect(
                controller.findOne(request, locationId),
            ).rejects.toBe(error);
        });
    });

    // PATCH /tenant/locations/:id

    describe('update', () => {
        it('should pass tenant ID, location ID and DTO to the service', async () => {
            await controller.update(
                request,
                locationId,
                updateDto,
            );

            expect(
                serviceMock.updateForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                locationId,
                updateDto,
            );
        });

        it('should preserve false values in the update DTO', async () => {
            const dto = {
                isActive: false,
                allowsPickup: false,
                allowsReturn: false,
            } satisfies UpdateLocationDto;

            await controller.update(
                request,
                locationId,
                dto,
            );

            expect(
                serviceMock.updateForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                locationId,
                dto,
            );
        });

        it('should preserve a null address in the update DTO', async () => {
            const dto = {
                address: null,
            } satisfies UpdateLocationDto;

            await controller.update(
                request,
                locationId,
                dto,
            );

            expect(
                serviceMock.updateForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                locationId,
                dto,
            );
        });

        it('should return the updated location response', async () => {
            const result = await controller.update(
                request,
                locationId,
                updateDto,
            );

            expect(result).toEqual({
                ...locationResponse,
                isActive: false,
            });
        });

        it('should use the authenticated tenant ID instead of a forged DTO tenant ID', async () => {
            const maliciousDto = {
                ...updateDto,
                tenantId: 'tenant-2',
            };

            await controller.update(
                request,
                locationId,
                maliciousDto,
            );

            expect(
                serviceMock.updateForTenant,
            ).toHaveBeenCalledWith(
                'tenant-1',
                locationId,
                maliciousDto,
            );
        });

        it('should reject a request without an authenticated tenant', async () => {
            await expect(
                controller.update(
                    unauthorizedRequest,
                    locationId,
                    updateDto,
                ),
            ).rejects.toBeInstanceOf(UnauthorizedException);

            expect(
                serviceMock.updateForTenant,
            ).not.toHaveBeenCalled();
        });

        it('should propagate BadRequestException', async () => {
            const error = new BadRequestException(
                'At least one location field must be provided.',
            );

            serviceMock.updateForTenant.mockRejectedValueOnce(
                error,
            );

            await expect(
                controller.update(
                    request,
                    locationId,
                    {},
                ),
            ).rejects.toBe(error);
        });

        it('should propagate NotFoundException', async () => {
            const error = new NotFoundException(
                'Location not found.',
            );

            serviceMock.updateForTenant.mockRejectedValueOnce(
                error,
            );

            await expect(
                controller.update(
                    request,
                    locationId,
                    updateDto,
                ),
            ).rejects.toBe(error);
        });
    });

    // DELETE /tenant/locations/:id

    describe('delete', () => {
        it('should pass the authenticated tenant ID and location ID to the service', async () => {
            await controller.delete(request, locationId);

            expect(
                serviceMock.deleteForTenant,
            ).toHaveBeenCalledWith(tenantId, locationId);
        });

        it('should return no response body after successful deletion', async () => {
            const result = await controller.delete(
                request,
                locationId,
            );

            expect(result).toBeUndefined();
        });

        it('should reject a request without an authenticated tenant', async () => {
            await expect(
                controller.delete(
                    unauthorizedRequest,
                    locationId,
                ),
            ).rejects.toBeInstanceOf(UnauthorizedException);

            expect(
                serviceMock.deleteForTenant,
            ).not.toHaveBeenCalled();
        });

        it('should propagate NotFoundException', async () => {
            const error = new NotFoundException(
                'Location not found.',
            );

            serviceMock.deleteForTenant.mockRejectedValueOnce(
                error,
            );

            await expect(
                controller.delete(request, locationId),
            ).rejects.toBe(error);
        });

        it('should propagate ConflictException', async () => {
            const error = new ConflictException(
                'Location deletion conflict.',
            );

            serviceMock.deleteForTenant.mockRejectedValueOnce(
                error,
            );

            await expect(
                controller.delete(request, locationId),
            ).rejects.toBe(error);
        });

        it('should propagate unexpected service errors', async () => {
            const error = new Error('Deletion failed');

            serviceMock.deleteForTenant.mockRejectedValueOnce(
                error,
            );

            await expect(
                controller.delete(request, locationId),
            ).rejects.toBe(error);
        });
    });
});