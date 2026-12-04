
import {
    BadRequestException,
    ConflictException,
    HttpStatus,
    NotFoundException,
    RequestMethod,
    UnauthorizedException,
} from '@nestjs/common';

import {
    GUARDS_METADATA,
    HTTP_CODE_METADATA,
    METHOD_METADATA,
    PATH_METADATA,
} from '@nestjs/common/constants';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    TenantJwtAuthGuard,
    type TenantAuthenticatedRequest,
} from '../auth/guards/tenant-jwt-auth.guard.js';

import { ExtraServicesController } from './extra-services.controller.js';
import type { ExtraServicesService } from './extra-services.service.js';

describe('ExtraServicesController', () => {
    const tenantId = 'tenant-1';
    const extraServiceId = 'extra-service-1';

    const request = {
        tenantAdmin: {
            id: 'admin-1',
            tenantId,
            sessionId: 'session-1',
            email: 'admin@example.com',
        },
    } as TenantAuthenticatedRequest;

    const unauthorizedRequest = {} as TenantAuthenticatedRequest;

    const anotherTenantRequest = {
        tenantAdmin: {
            id: 'admin-2',
            tenantId: 'tenant-2',
            sessionId: 'session-2',
            email: 'another@example.com',
        },
    } as TenantAuthenticatedRequest;

    const createDto = {
        name: 'Baby Seat',
        description: 'Child safety seat',
        pricingType: 'PER_DAY' as const,
        price: '150.00',
        currency: 'TRY' as const,
        maxQuantity: 3,
        isActive: true,
    };

    const updateDto = {
        price: '250.00',
        isActive: false,
    };

    const query = {
        page: 1,
        limit: 20,
        sortBy: 'createdAt' as const,
        sortOrder: 'desc' as const,
    };

    const extraServiceResponse = {
        id: extraServiceId,
        ...createDto,
        createdAt: '2026-12-01T10:00:00.000Z',
        updatedAt: '2026-12-02T10:00:00.000Z',
    };

    const updatedResponse = {
        ...extraServiceResponse,
        ...updateDto,
    };

    const listResponse = {
        items: [extraServiceResponse],
        pagination: {
            page: 1,
            limit: 20,
            total: 1,
            totalPages: 1,
        },
    };

    // Gerçek Service yerine mock metotlar kullanıyoruz.
    const service = {
        createForTenant: vi.fn(),
        findAllForTenant: vi.fn(),
        findOneForTenant: vi.fn(),
        updateForTenant: vi.fn(),
        deleteForTenant: vi.fn(),
    };

    let controller: ExtraServicesController;

    beforeEach(() => {
        vi.resetAllMocks();

        service.createForTenant.mockResolvedValue(
            extraServiceResponse,
        );

        service.findAllForTenant.mockResolvedValue(
            listResponse,
        );

        service.findOneForTenant.mockResolvedValue(
            extraServiceResponse,
        );

        service.updateForTenant.mockResolvedValue(
            updatedResponse,
        );

        service.deleteForTenant.mockResolvedValue(undefined);

        controller = new ExtraServicesController(
            service as unknown as ExtraServicesService,
        );
    });

    // CONTROLLER METADATA
    describe('controller metadata', () => {
        it('should use the correct controller path', () => {
            expect(
                Reflect.getMetadata(
                    PATH_METADATA,
                    ExtraServicesController,
                ),
            ).toBe('tenant/extra-services');
        });

        it('should protect all endpoints with TenantJwtAuthGuard', () => {
            const guards = Reflect.getMetadata(
                GUARDS_METADATA,
                ExtraServicesController,
            );

            expect(guards).toContain(TenantJwtAuthGuard);
        });

        it.each([
            {
                method: 'create',
                path: '/',
                httpMethod: RequestMethod.POST,
            },
            {
                method: 'findAll',
                path: '/',
                httpMethod: RequestMethod.GET,
            },
            {
                method: 'findOne',
                path: ':id',
                httpMethod: RequestMethod.GET,
            },
            {
                method: 'update',
                path: ':id',
                httpMethod: RequestMethod.PATCH,
            },
            {
                method: 'remove',
                path: ':id',
                httpMethod: RequestMethod.DELETE,
            },
        ] as const)(
            'should use the correct route for $method',
            ({ method, path, httpMethod }) => {
                const handler =
                    ExtraServicesController.prototype[method];

                expect(
                    Reflect.getMetadata(
                        PATH_METADATA,
                        handler,
                    ),
                ).toBe(path);

                expect(
                    Reflect.getMetadata(
                        METHOD_METADATA,
                        handler,
                    ),
                ).toBe(httpMethod);
            },
        );

        it('should explicitly return HTTP 204 for deletion', () => {
            const handler = Object.getOwnPropertyDescriptor(
                ExtraServicesController.prototype,
                'remove',
            )?.value;

            expect(handler).toBeDefined();

            expect(
                Reflect.getMetadata(
                    HTTP_CODE_METADATA,
                    handler,
                ),
            ).toBe(HttpStatus.NO_CONTENT);
        });
    });

    // CREATE
    describe('create', () => {
        it('should call createForTenant with the authenticated tenant', async () => {
            await controller.create(request, createDto);

            expect(
                service.createForTenant,
            ).toHaveBeenCalledOnce();

            expect(
                service.createForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                createDto,
            );
        });

        it('should return the service response', async () => {
            const result = await controller.create(
                request,
                createDto,
            );

            expect(result).toEqual(extraServiceResponse);
        });

        it('should use the tenant from another authenticated session', async () => {
            await controller.create(
                anotherTenantRequest,
                createDto,
            );

            expect(
                service.createForTenant,
            ).toHaveBeenCalledWith(
                'tenant-2',
                createDto,
            );
        });

        it('should reject requests without authenticated tenant context', async () => {
            await expect(
                controller.create(
                    unauthorizedRequest,
                    createDto,
                ),
            ).rejects.toBeInstanceOf(
                UnauthorizedException,
            );

            expect(
                service.createForTenant,
            ).not.toHaveBeenCalled();
        });

        it('should preserve an explicit false isActive value', async () => {
            const dto = {
                ...createDto,
                isActive: false,
            };

            await controller.create(request, dto);

            expect(
                service.createForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                dto,
            );
        });

        it('should propagate service validation errors', async () => {
            const error = new BadRequestException(
                'Invalid extra service data.',
            );

            service.createForTenant.mockRejectedValue(error);

            await expect(
                controller.create(request, createDto),
            ).rejects.toBe(error);
        });

        it('should propagate unexpected service errors', async () => {
            const error = new Error('Unexpected error');

            service.createForTenant.mockRejectedValue(error);

            await expect(
                controller.create(request, createDto),
            ).rejects.toBe(error);
        });
    });

    // LIST
    describe('findAll', () => {
        it('should call findAllForTenant with the authenticated tenant', async () => {
            await controller.findAll(request, query);

            expect(
                service.findAllForTenant,
            ).toHaveBeenCalledOnce();

            expect(
                service.findAllForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                query,
            );
        });

        it('should return the paginated service response', async () => {
            const result = await controller.findAll(
                request,
                query,
            );

            expect(result).toEqual(listResponse);
        });

        it('should forward pagination parameters', async () => {
            const customQuery = {
                ...query,
                page: 3,
                limit: 10,
            };

            await controller.findAll(
                request,
                customQuery,
            );

            expect(
                service.findAllForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                customQuery,
            );
        });

        it('should forward all search and filter parameters', async () => {
            const customQuery = {
                ...query,
                search: 'baby',
                pricingType: 'PER_DAY' as const,
                currency: 'TRY' as const,
                isActive: false,
                sortBy: 'price' as const,
                sortOrder: 'asc' as const,
            };

            await controller.findAll(
                request,
                customQuery,
            );

            expect(
                service.findAllForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                customQuery,
            );
        });

        it('should return an empty paginated list', async () => {
            const emptyResponse = {
                items: [],
                pagination: {
                    page: 1,
                    limit: 20,
                    total: 0,
                    totalPages: 0,
                },
            };

            service.findAllForTenant.mockResolvedValue(
                emptyResponse,
            );

            const result = await controller.findAll(
                request,
                query,
            );

            expect(result).toEqual(emptyResponse);
        });

        it('should use the tenant from another authenticated session', async () => {
            await controller.findAll(
                anotherTenantRequest,
                query,
            );

            expect(
                service.findAllForTenant,
            ).toHaveBeenCalledWith(
                'tenant-2',
                query,
            );
        });

        it('should reject requests without authenticated tenant context', async () => {
            await expect(
                controller.findAll(
                    unauthorizedRequest,
                    query,
                ),
            ).rejects.toBeInstanceOf(
                UnauthorizedException,
            );

            expect(
                service.findAllForTenant,
            ).not.toHaveBeenCalled();
        });

        it('should propagate service validation errors', async () => {
            const error = new BadRequestException(
                'Invalid query parameters.',
            );

            service.findAllForTenant.mockRejectedValue(error);

            await expect(
                controller.findAll(request, query),
            ).rejects.toBe(error);
        });

        it('should propagate unexpected service errors', async () => {
            const error = new Error('Unexpected error');

            service.findAllForTenant.mockRejectedValue(error);

            await expect(
                controller.findAll(request, query),
            ).rejects.toBe(error);
        });
    });

    // DETAIL
    describe('findOne', () => {
        it('should call findOneForTenant with tenantId and id', async () => {
            await controller.findOne(
                request,
                extraServiceId,
            );

            expect(
                service.findOneForTenant,
            ).toHaveBeenCalledOnce();

            expect(
                service.findOneForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                extraServiceId,
            );
        });

        it('should return the service response', async () => {
            const result = await controller.findOne(
                request,
                extraServiceId,
            );

            expect(result).toEqual(extraServiceResponse);
        });

        it('should forward the requested extra service id', async () => {
            await controller.findOne(
                request,
                'extra-service-2',
            );

            expect(
                service.findOneForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                'extra-service-2',
            );
        });

        it('should use the tenant from another authenticated session', async () => {
            await controller.findOne(
                anotherTenantRequest,
                extraServiceId,
            );

            expect(
                service.findOneForTenant,
            ).toHaveBeenCalledWith(
                'tenant-2',
                extraServiceId,
            );
        });

        it('should reject requests without authenticated tenant context', async () => {
            await expect(
                controller.findOne(
                    unauthorizedRequest,
                    extraServiceId,
                ),
            ).rejects.toBeInstanceOf(
                UnauthorizedException,
            );

            expect(
                service.findOneForTenant,
            ).not.toHaveBeenCalled();
        });

        it('should propagate a not found error', async () => {
            const error = new NotFoundException(
                'Extra service not found.',
            );

            service.findOneForTenant.mockRejectedValue(error);

            await expect(
                controller.findOne(
                    request,
                    extraServiceId,
                ),
            ).rejects.toBe(error);
        });

        it('should propagate unexpected service errors', async () => {
            const error = new Error('Unexpected error');

            service.findOneForTenant.mockRejectedValue(error);

            await expect(
                controller.findOne(
                    request,
                    extraServiceId,
                ),
            ).rejects.toBe(error);
        });
    });

    // UPDATE
    describe('update', () => {
        it('should call updateForTenant with tenantId, id and dto', async () => {
            await controller.update(
                request,
                extraServiceId,
                updateDto,
            );

            expect(
                service.updateForTenant,
            ).toHaveBeenCalledOnce();

            expect(
                service.updateForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                extraServiceId,
                updateDto,
            );
        });

        it('should return the updated service response', async () => {
            const result = await controller.update(
                request,
                extraServiceId,
                updateDto,
            );

            expect(result).toEqual(updatedResponse);
        });

        it('should forward partial updates without adding defaults', async () => {
            const dto = {
                price: '350.00',
            };

            await controller.update(
                request,
                extraServiceId,
                dto,
            );

            expect(
                service.updateForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                extraServiceId,
                {
                    price: '350.00',
                },
            );
        });

        it('should preserve an explicit false isActive value', async () => {
            const dto = {
                isActive: false,
            };

            await controller.update(
                request,
                extraServiceId,
                dto,
            );

            expect(
                service.updateForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                extraServiceId,
                dto,
            );
        });

        it('should preserve an explicit null description', async () => {
            const dto = {
                description: null,
            };

            await controller.update(
                request,
                extraServiceId,
                dto,
            );

            expect(
                service.updateForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                extraServiceId,
                dto,
            );
        });

        it('should use the tenant from another authenticated session', async () => {
            await controller.update(
                anotherTenantRequest,
                extraServiceId,
                updateDto,
            );

            expect(
                service.updateForTenant,
            ).toHaveBeenCalledWith(
                'tenant-2',
                extraServiceId,
                updateDto,
            );
        });

        it('should forward the requested extra service id', async () => {
            await controller.update(
                request,
                'extra-service-2',
                updateDto,
            );

            expect(
                service.updateForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                'extra-service-2',
                updateDto,
            );
        });

        it('should reject requests without authenticated tenant context', async () => {
            await expect(
                controller.update(
                    unauthorizedRequest,
                    extraServiceId,
                    updateDto,
                ),
            ).rejects.toBeInstanceOf(
                UnauthorizedException,
            );

            expect(
                service.updateForTenant,
            ).not.toHaveBeenCalled();
        });

        it('should propagate empty update errors', async () => {
            const error = new BadRequestException(
                'At least one extra service field must be provided.',
            );

            service.updateForTenant.mockRejectedValue(error);

            await expect(
                controller.update(
                    request,
                    extraServiceId,
                    {},
                ),
            ).rejects.toBe(error);
        });

        it('should propagate a not found error', async () => {
            const error = new NotFoundException(
                'Extra service not found.',
            );

            service.updateForTenant.mockRejectedValue(error);

            await expect(
                controller.update(
                    request,
                    extraServiceId,
                    updateDto,
                ),
            ).rejects.toBe(error);
        });

        it('should propagate unexpected service errors', async () => {
            const error = new Error('Unexpected error');

            service.updateForTenant.mockRejectedValue(error);

            await expect(
                controller.update(
                    request,
                    extraServiceId,
                    updateDto,
                ),
            ).rejects.toBe(error);
        });
    });

    // DELETE
    describe('remove', () => {
        it('should call deleteForTenant with tenantId and id', async () => {
            await controller.remove(
                request,
                extraServiceId,
            );

            expect(
                service.deleteForTenant,
            ).toHaveBeenCalledOnce();

            expect(
                service.deleteForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                extraServiceId,
            );
        });

        it('should return undefined after successful deletion', async () => {
            const result = await controller.remove(
                request,
                extraServiceId,
            );

            expect(result).toBeUndefined();
        });

        it('should forward the requested extra service id', async () => {
            await controller.remove(
                request,
                'extra-service-2',
            );

            expect(
                service.deleteForTenant,
            ).toHaveBeenCalledWith(
                tenantId,
                'extra-service-2',
            );
        });

        it('should use the tenant from another authenticated session', async () => {
            await controller.remove(
                anotherTenantRequest,
                extraServiceId,
            );

            expect(
                service.deleteForTenant,
            ).toHaveBeenCalledWith(
                'tenant-2',
                extraServiceId,
            );
        });

        it('should reject requests without authenticated tenant context', async () => {
            await expect(
                controller.remove(
                    unauthorizedRequest,
                    extraServiceId,
                ),
            ).rejects.toBeInstanceOf(
                UnauthorizedException,
            );

            expect(
                service.deleteForTenant,
            ).not.toHaveBeenCalled();
        });

        it('should propagate a not found error', async () => {
            const error = new NotFoundException(
                'Extra service not found.',
            );

            service.deleteForTenant.mockRejectedValue(error);

            await expect(
                controller.remove(
                    request,
                    extraServiceId,
                ),
            ).rejects.toBe(error);
        });

        it('should propagate a conflict error', async () => {
            const error = new ConflictException(
                'Extra service cannot be deleted because it is referenced by another record.',
            );

            service.deleteForTenant.mockRejectedValue(error);

            await expect(
                controller.remove(
                    request,
                    extraServiceId,
                ),
            ).rejects.toBe(error);
        });

        it('should propagate unexpected service errors', async () => {
            const error = new Error('Unexpected error');

            service.deleteForTenant.mockRejectedValue(error);

            await expect(
                controller.remove(
                    request,
                    extraServiceId,
                ),
            ).rejects.toBe(error);
        });

        it('should wait for the deletion operation to complete', async () => {
            let completeDeletion!: () => void;

            service.deleteForTenant.mockImplementation(
                () =>
                    new Promise<void>((resolve) => {
                        completeDeletion = resolve;
                    }),
            );

            let completed = false;

            const result = controller
                .remove(request, extraServiceId)
                .then(() => {
                    completed = true;
                });

            await Promise.resolve();

            expect(completed).toBe(false);

            completeDeletion();

            await result;

            expect(completed).toBe(true);
        });
    });
});
