import { NotFoundException }from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    ExtraServicePricingType,
    LocationType,
    VehicleCurrency,
} from '../../generated/prisma/enums.js';

import { PublicCatalogController } from './public-catalog.controller.js';
import type { PublicCatalogService } from './public-catalog.service.js';
import type { PublicTenantResolverService } from './public-tenant-resolver.service.js';
import type { PublicTenantContext } from './public-tenant-context.js';
import type { PublicTenantRateLimitService } from './rate-limit/public-tenant-rate-limit.service.js';
import { PublicApiException } from './errors/public-api.exception.js';
import { PublicErrorCode } from './errors/public-error-code.js';

describe('PublicCatalogController', () => {
    const resolver = {
        resolveBySlug: vi.fn(),
    };

    const catalog = {
        getTenant: vi.fn(),
        findLocations: vi.fn(),
        findExtraServices: vi.fn(),
    };

    const tenantRateLimit = {
        checkLimit: vi.fn(),
    };

    let controller: PublicCatalogController;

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

    const tenantResponse = {
        slug: context.slug,
        name: context.name,
        timeZone: context.timeZone,
    };

    const locationResponse = {
        id: 'location-123',
        name: 'Ankara Airport',
        type: LocationType.AIRPORT,
        address: 'Ankara, Türkiye',
        allowsPickup: true,
        allowsReturn: true,
        timeZone: 'Europe/Istanbul',
    };

    const extraServiceResponse = {
        id: 'extra-123',
        name: 'Baby Seat',
        description: 'Child safety seat.',
        pricingType: ExtraServicePricingType.PER_DAY,
        price: '150.00',
        currency: VehicleCurrency.TRY,
        maxQuantity: 2,
    };

    beforeEach(() => {
        vi.resetAllMocks();

        controller = new PublicCatalogController(
            resolver as unknown as PublicTenantResolverService,
            catalog as unknown as PublicCatalogService,
            tenantRateLimit as unknown as PublicTenantRateLimitService,
        );

        tenantRateLimit.checkLimit.mockResolvedValue(undefined);
        resolver.resolveBySlug.mockResolvedValue(context);

        catalog.getTenant.mockReturnValue(tenantResponse);

        catalog.findLocations.mockResolvedValue([
            locationResponse,
        ]);

        catalog.findExtraServices.mockResolvedValue([
            extraServiceResponse,
        ]);
    });

    describe('getTenant', () => {
        it('resolves the supplied tenant slug', async () => {
            await controller.getTenant(context.slug);

            expect(resolver.resolveBySlug)
                .toHaveBeenCalledWith(context.slug);
        });

        it('passes the resolved context to the catalog', async () => {
            await controller.getTenant(context.slug);

            expect(catalog.getTenant)
                .toHaveBeenCalledWith(context);
        });

        it('returns the public tenant response', async () => {
            await expect(
                controller.getTenant(context.slug),
            ).resolves.toEqual(tenantResponse);
        });

        it('calls the resolver exactly once', async () => {
            await controller.getTenant(context.slug);

            expect(resolver.resolveBySlug)
                .toHaveBeenCalledTimes(1);
        });

        it('calls the catalog exactly once', async () => {
            await controller.getTenant(context.slug);

            expect(catalog.getTenant)
                .toHaveBeenCalledTimes(1);
        });

        it('resolves another tenant using its own slug', async () => {
            resolver.resolveBySlug.mockResolvedValue(
                anotherContext,
            );

            await controller.getTenant(anotherContext.slug);

            expect(resolver.resolveBySlug)
                .toHaveBeenCalledWith(anotherContext.slug);

            expect(catalog.getTenant)
                .toHaveBeenCalledWith(anotherContext);
        });

        it('does not expose tenantId in the expected response', async () => {
            const result = await controller.getTenant(context.slug);

            expect(result).not.toHaveProperty('tenantId');
        });

        it('propagates tenant not found errors', async () => {
            resolver.resolveBySlug.mockRejectedValue(
                new NotFoundException('Tenant not found.'),
            );

            await expect(
                controller.getTenant('unknown-tenant'),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('does not call the catalog when tenant resolution fails', async () => {
            resolver.resolveBySlug.mockRejectedValue(
                new NotFoundException('Tenant not found.'),
            );

            await expect(
                controller.getTenant('unknown-tenant'),
            ).rejects.toThrow('Tenant not found.');

            expect(catalog.getTenant)
                .not.toHaveBeenCalled();
        });

        it('propagates unexpected resolver errors', async () => {
            const error = new Error('Database unavailable');

            resolver.resolveBySlug.mockRejectedValue(error);

            await expect(
                controller.getTenant(context.slug),
            ).rejects.toBe(error);

            expect(catalog.getTenant)
                .not.toHaveBeenCalled();
        });

        it('propagates catalog errors', async () => {
            const error = new Error('Catalog failure');

            catalog.getTenant.mockImplementation(() => {
                throw error;
            });

            await expect(
                controller.getTenant(context.slug),
            ).rejects.toBe(error);
        });

        it('does not call unrelated catalog methods', async () => {
            await controller.getTenant(context.slug);

            expect(catalog.findLocations)
                .not.toHaveBeenCalled();

            expect(catalog.findExtraServices)
                .not.toHaveBeenCalled();
        });

        it('resolves the tenant before calling the catalog', async () => {
            await controller.getTenant(context.slug);

            expect(
                resolver.resolveBySlug.mock.invocationCallOrder[0],
            ).toBeLessThan(
                catalog.getTenant.mock.invocationCallOrder[0],
            );
        });
    });

    describe('findLocations', () => {
        it('resolves the supplied tenant slug', async () => {
            await controller.findLocations(context.slug);

            expect(resolver.resolveBySlug)
                .toHaveBeenCalledWith(context.slug);
        });

        it('passes the resolved context to the catalog', async () => {
            await controller.findLocations(context.slug);

            expect(catalog.findLocations)
                .toHaveBeenCalledWith(context);
        });

        it('returns the public location list', async () => {
            await expect(
                controller.findLocations(context.slug),
            ).resolves.toEqual([locationResponse]);
        });

        it('returns an empty array when no locations exist', async () => {
            catalog.findLocations.mockResolvedValue([]);

            await expect(
                controller.findLocations(context.slug),
            ).resolves.toEqual([]);
        });

        it('returns multiple locations', async () => {
            const secondLocation = {
                ...locationResponse,
                id: 'location-456',
                name: 'Istanbul Office',
                type: LocationType.BRANCH,
            };

            catalog.findLocations.mockResolvedValue([
                locationResponse,
                secondLocation,
            ]);

            await expect(
                controller.findLocations(context.slug),
            ).resolves.toEqual([
                locationResponse,
                secondLocation,
            ]);
        });

        it('calls the resolver exactly once', async () => {
            await controller.findLocations(context.slug);

            expect(resolver.resolveBySlug)
                .toHaveBeenCalledTimes(1);
        });

        it('calls the catalog exactly once', async () => {
            await controller.findLocations(context.slug);

            expect(catalog.findLocations)
                .toHaveBeenCalledTimes(1);
        });

        it('resolves another tenant using its own slug', async () => {
            resolver.resolveBySlug.mockResolvedValue(
                anotherContext,
            );

            await controller.findLocations(anotherContext.slug);

            expect(resolver.resolveBySlug)
                .toHaveBeenCalledWith(anotherContext.slug);

            expect(catalog.findLocations)
                .toHaveBeenCalledWith(anotherContext);
        });

        it('does not reuse tenant context between requests', async () => {
            resolver.resolveBySlug
                .mockResolvedValueOnce(context)
                .mockResolvedValueOnce(anotherContext);

            await controller.findLocations(context.slug);
            await controller.findLocations(anotherContext.slug);

            expect(catalog.findLocations)
                .toHaveBeenNthCalledWith(1, context);

            expect(catalog.findLocations)
                .toHaveBeenNthCalledWith(2, anotherContext);
        });

        it('propagates tenant not found errors', async () => {
            resolver.resolveBySlug.mockRejectedValue(
                new NotFoundException('Tenant not found.'),
            );

            await expect(
                controller.findLocations('unknown-tenant'),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('does not call the catalog when tenant resolution fails', async () => {
            resolver.resolveBySlug.mockRejectedValue(
                new NotFoundException('Tenant not found.'),
            );

            await expect(
                controller.findLocations('unknown-tenant'),
            ).rejects.toThrow('Tenant not found.');

            expect(catalog.findLocations)
                .not.toHaveBeenCalled();
        });

        it('propagates unexpected resolver errors', async () => {
            const error = new Error('Database unavailable');

            resolver.resolveBySlug.mockRejectedValue(error);

            await expect(
                controller.findLocations(context.slug),
            ).rejects.toBe(error);

            expect(catalog.findLocations)
                .not.toHaveBeenCalled();
        });

        it('propagates catalog errors', async () => {
            const error = new Error('Catalog failure');

            catalog.findLocations.mockRejectedValue(error);

            await expect(
                controller.findLocations(context.slug),
            ).rejects.toBe(error);
        });

        it('does not call unrelated catalog methods', async () => {
            await controller.findLocations(context.slug);

            expect(catalog.getTenant)
                .not.toHaveBeenCalled();

            expect(catalog.findExtraServices)
                .not.toHaveBeenCalled();
        });

        it('resolves the tenant before calling the catalog', async () => {
            await controller.findLocations(context.slug);

            expect(
                resolver.resolveBySlug.mock.invocationCallOrder[0],
            ).toBeLessThan(
                catalog.findLocations.mock.invocationCallOrder[0],
            );
        });
    });

    describe('findExtraServices', () => {
        it('resolves the supplied tenant slug', async () => {
            await controller.findExtraServices(context.slug);

            expect(resolver.resolveBySlug)
                .toHaveBeenCalledWith(context.slug);
        });

        it('passes the resolved context to the catalog', async () => {
            await controller.findExtraServices(context.slug);

            expect(catalog.findExtraServices)
                .toHaveBeenCalledWith(context);
        });

        it('returns the public extra service list', async () => {
            await expect(
                controller.findExtraServices(context.slug),
            ).resolves.toEqual([extraServiceResponse]);
        });

        it('returns an empty array when no extra services exist', async () => {
            catalog.findExtraServices.mockResolvedValue([]);

            await expect(
                controller.findExtraServices(context.slug),
            ).resolves.toEqual([]);
        });

        it('returns multiple extra services', async () => {
            const secondService = {
                ...extraServiceResponse,
                id: 'extra-456',
                name: 'Additional Driver',
                price: '250.00',
            };

            catalog.findExtraServices.mockResolvedValue([
                extraServiceResponse,
                secondService,
            ]);

            await expect(
                controller.findExtraServices(context.slug),
            ).resolves.toEqual([
                extraServiceResponse,
                secondService,
            ]);
        });

        it('preserves the price as a decimal string', async () => {
            const result =
                await controller.findExtraServices(context.slug);

            expect(result[0].price).toBe('150.00');
            expect(typeof result[0].price).toBe('string');
        });

        it('calls the resolver exactly once', async () => {
            await controller.findExtraServices(context.slug);

            expect(resolver.resolveBySlug)
                .toHaveBeenCalledTimes(1);
        });

        it('calls the catalog exactly once', async () => {
            await controller.findExtraServices(context.slug);

            expect(catalog.findExtraServices)
                .toHaveBeenCalledTimes(1);
        });

        it('resolves another tenant using its own slug', async () => {
            resolver.resolveBySlug.mockResolvedValue(
                anotherContext,
            );

            await controller.findExtraServices(anotherContext.slug);

            expect(resolver.resolveBySlug)
                .toHaveBeenCalledWith(anotherContext.slug);

            expect(catalog.findExtraServices)
                .toHaveBeenCalledWith(anotherContext);
        });

        it('does not reuse tenant context between requests', async () => {
            resolver.resolveBySlug
                .mockResolvedValueOnce(context)
                .mockResolvedValueOnce(anotherContext);

            await controller.findExtraServices(context.slug);

            await controller.findExtraServices(
                anotherContext.slug,
            );

            expect(catalog.findExtraServices)
                .toHaveBeenNthCalledWith(1, context);

            expect(catalog.findExtraServices)
                .toHaveBeenNthCalledWith(2, anotherContext);
        });

        it('propagates tenant not found errors', async () => {
            resolver.resolveBySlug.mockRejectedValue(
                new NotFoundException('Tenant not found.'),
            );

            await expect(
                controller.findExtraServices('unknown-tenant'),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('does not call the catalog when tenant resolution fails', async () => {
            resolver.resolveBySlug.mockRejectedValue(
                new NotFoundException('Tenant not found.'),
            );

            await expect(
                controller.findExtraServices('unknown-tenant'),
            ).rejects.toThrow('Tenant not found.');

            expect(catalog.findExtraServices)
                .not.toHaveBeenCalled();
        });

        it('propagates unexpected resolver errors', async () => {
            const error = new Error('Database unavailable');

            resolver.resolveBySlug.mockRejectedValue(error);

            await expect(
                controller.findExtraServices(context.slug),
            ).rejects.toBe(error);

            expect(catalog.findExtraServices)
                .not.toHaveBeenCalled();
        });

        it('propagates catalog errors', async () => {
            const error = new Error('Catalog failure');

            catalog.findExtraServices.mockRejectedValue(error);

            await expect(
                controller.findExtraServices(context.slug),
            ).rejects.toBe(error);
        });

        it('does not call unrelated catalog methods', async () => {
            await controller.findExtraServices(context.slug);

            expect(catalog.getTenant)
                .not.toHaveBeenCalled();

            expect(catalog.findLocations)
                .not.toHaveBeenCalled();
        });

        it('resolves the tenant before calling the catalog', async () => {
            await controller.findExtraServices(context.slug);

            expect(
                resolver.resolveBySlug.mock.invocationCallOrder[0],
            ).toBeLessThan(
                catalog.findExtraServices.mock.invocationCallOrder[0],
            );
        });
    });
    describe.each(['getTenant', 'findLocations', 'findExtraServices'] as const)(
        '%s tenant rate limiting',
        (method) => {
            it('checks the resolved tenant ID before calling the catalog', async () => {
                resolver.resolveBySlug.mockResolvedValue(anotherContext);

                await controller[method](anotherContext.slug);

                expect(tenantRateLimit.checkLimit)
                    .toHaveBeenCalledExactlyOnceWith(anotherContext.tenantId);
                expect(resolver.resolveBySlug.mock.invocationCallOrder[0])
                    .toBeLessThan(tenantRateLimit.checkLimit.mock.invocationCallOrder[0]);
                expect(tenantRateLimit.checkLimit.mock.invocationCallOrder[0])
                    .toBeLessThan(catalog[method].mock.invocationCallOrder[0]);
            });

            it('does not check the tenant limit when resolution fails', async () => {
                resolver.resolveBySlug.mockRejectedValue(new NotFoundException());

                await expect(controller[method]('unknown-tenant'))
                    .rejects.toBeInstanceOf(NotFoundException);

                expect(tenantRateLimit.checkLimit).not.toHaveBeenCalled();
                expect(catalog[method]).not.toHaveBeenCalled();
            });

            it('does not call the catalog when the tenant is rate limited', async () => {
                const error = new PublicApiException(PublicErrorCode.RATE_LIMITED);
                tenantRateLimit.checkLimit.mockRejectedValue(error);

                await expect(controller[method](context.slug)).rejects.toBe(error);

                expect(tenantRateLimit.checkLimit)
                    .toHaveBeenCalledExactlyOnceWith(context.tenantId);
                expect(catalog.getTenant).not.toHaveBeenCalled();
                expect(catalog.findLocations).not.toHaveBeenCalled();
                expect(catalog.findExtraServices).not.toHaveBeenCalled();
            });
        },
    );
});