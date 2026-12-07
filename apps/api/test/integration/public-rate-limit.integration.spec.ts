import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { PublicTenantModule } from '../../src/public-tenant/public-tenant.module.js';
import { PublicTenantResolverService } from '../../src/public-tenant/public-tenant-resolver.service.js';
import { PublicCatalogService } from '../../src/public-tenant/public-catalog.service.js';
import type { PublicTenantContext } from '../../src/public-tenant/public-tenant-context.js';
import { getOptionsToken } from '@nestjs/throttler';
import { PrismaModule } from '../../src/prisma/prisma.module.js';
import {
    Module,
    NotFoundException,
    Controller,
    Get,
} from '@nestjs/common';

@Module({})
class TestPrismaModule { }

@Controller('test-non-public')
class TestNonPublicController {
    @Get()
    getStatus() {
        return {
            status: 'ok',
        };
    }
}

describe('Public Rate Limiting Integration', () => {
    let app: INestApplication;

    const context: PublicTenantContext = {
        tenantId: 'tenant-123',
        slug: 'atlas-rent-a-car',
        name: 'Atlas Rent A Car',
        timeZone: 'Europe/Istanbul',
    };

    const resolver = {
        resolveBySlug: vi.fn(),
    };

    const catalog = {
        getTenant: vi.fn(),
        findLocations: vi.fn(),
        findExtraServices: vi.fn(),
    };

    async function createTestApp(ttl = 60_000) {
        vi.resetAllMocks();

        resolver.resolveBySlug.mockResolvedValue(context);

        catalog.getTenant.mockReturnValue({
            slug: context.slug,
            name: context.name,
            timeZone: context.timeZone,
        });

        catalog.findLocations.mockResolvedValue([]);
        catalog.findExtraServices.mockResolvedValue([]);

        const testingModule = await Test.createTestingModule({
            imports: [PublicTenantModule],
            controllers: [TestNonPublicController],
        })
            .overrideModule(PrismaModule)
            .useModule(TestPrismaModule)
            .overrideProvider(PublicTenantResolverService)
            .useValue(resolver)
            .overrideProvider(PublicCatalogService)
            .useValue(catalog)
            .overrideProvider(getOptionsToken())
            .useValue([
                {
                    name: 'public',
                    ttl: ttl,
                    blockDuration: ttl,
                    limit: 3,
                },
            ])
            .compile();

        app = testingModule.createNestApplication();

        await app.init();
    }

    beforeEach(async () => {
        await createTestApp();
    });

    afterEach(async () => {
        if (app) {
            await app.close();
        }
    });

    it('should allow a request within the rate limit', async () => {
        const response = await request(app.getHttpServer())
            .get('/public/atlas-rent-a-car/tenant')
            .expect(200);

        expect(response.body).toEqual({
            slug: context.slug,
            name: context.name,
            timeZone: context.timeZone,
        });

        expect(resolver.resolveBySlug)
            .toHaveBeenCalledTimes(1);
    });

    it('should reject requests exceeding the rate limit', async () => {
        for (let i = 0; i < 3; i++) {
            await request(app.getHttpServer())
                .get('/public/atlas-rent-a-car/tenant')
                .expect(200);
        }

        const response = await request(app.getHttpServer())
            .get('/public/atlas-rent-a-car/tenant')
            .expect(429);

        expect(response.body).toEqual({
            error: {
                code: 'RATE_LIMITED',
                message: 'Too many requests.',
            },
        });

        expect(resolver.resolveBySlug)
            .toHaveBeenCalledTimes(3);
    });

    it('should share the rate limit across different public endpoints', async () => {
        await request(app.getHttpServer())
            .get('/public/atlas-rent-a-car/tenant')
            .expect(200);

        await request(app.getHttpServer())
            .get('/public/atlas-rent-a-car/locations')
            .expect(200);

        await request(app.getHttpServer())
            .get('/public/atlas-rent-a-car/extra-services')
            .expect(200);

        await request(app.getHttpServer())
            .get('/public/atlas-rent-a-car/locations')
            .expect(429);

        expect(resolver.resolveBySlug)
            .toHaveBeenCalledTimes(3);

        expect(catalog.getTenant)
            .toHaveBeenCalledTimes(1);

        expect(catalog.findLocations)
            .toHaveBeenCalledTimes(1);

        expect(catalog.findExtraServices)
            .toHaveBeenCalledTimes(1);
    });

    it('should share the rate limit across different tenant slugs', async () => {
        await request(app.getHttpServer())
            .get('/public/atlas-rent-a-car/tenant')
            .expect(200);

        await request(app.getHttpServer())
            .get('/public/eda-rent-a-car/tenant')
            .expect(200);

        await request(app.getHttpServer())
            .get('/public/elif-rent-a-car/tenant')
            .expect(200);

        await request(app.getHttpServer())
            .get('/public/another-rent-a-car/tenant')
            .expect(429);

        expect(resolver.resolveBySlug)
            .toHaveBeenCalledTimes(3);

        expect(resolver.resolveBySlug)
            .not.toHaveBeenCalledWith('another-rent-a-car');
    });

    it('should count tenant not found requests towards the rate limit', async () => {
        resolver.resolveBySlug.mockRejectedValue(
            new NotFoundException('Tenant not found.'),
        );

        for (let i = 0; i < 3; i++) {
            const response = await request(app.getHttpServer())
                .get(`/public/unknown-tenant-${i}/tenant`)
                .expect(404);

            expect(response.body).toEqual({
                error: {
                    code: 'RESOURCE_NOT_FOUND',
                    message: 'Resource not found.',
                },
            });
        }

        const response = await request(app.getHttpServer())
            .get('/public/atlas-rent-a-car/tenant')
            .expect(429);

        expect(response.body).toEqual({
            error: {
                code: 'RATE_LIMITED',
                message: 'Too many requests.',
            },
        });

        expect(resolver.resolveBySlug)
            .toHaveBeenCalledTimes(3);

        expect(resolver.resolveBySlug)
            .not.toHaveBeenCalledWith('atlas-rent-a-car');

        expect(catalog.getTenant)
            .not.toHaveBeenCalled();
    });

    it('should return a retry delay when the rate limit is exceeded', async () => {
        for (let i = 0; i < 3; i++) {
            await request(app.getHttpServer())
                .get('/public/atlas-rent-a-car/tenant')
                .expect(200);
        }

        const response = await request(app.getHttpServer())
            .get('/public/atlas-rent-a-car/tenant')
            .expect(429);

        const retryAfter = response.headers['retry-after-public'];

        expect(retryAfter).toBeDefined();

        expect(retryAfter).toMatch(/^\d+$/);

        expect(Number(retryAfter)).toBeGreaterThan(0);

        expect(Number(retryAfter)).toBeLessThanOrEqual(60);

        // Standart Retry-After header kontrolü
        expect(response.headers['retry-after']).toBeDefined();

        expect(response.headers['retry-after']).toBe(retryAfter);
    });
    it('should allow requests again after the blocking period expires', async () => {
        await app.close();

        await createTestApp(3000);

        for (let i = 0; i < 3; i++) {
            await request(app.getHttpServer())
                .get('/public/atlas-rent-a-car/tenant')
                .expect(200);
        }

        await request(app.getHttpServer())
            .get('/public/atlas-rent-a-car/tenant')
            .expect(429);

        await new Promise<void>((resolve) => {
            setTimeout(resolve, 3200);
        });

        await request(app.getHttpServer())
            .get('/public/atlas-rent-a-car/tenant')
            .expect(200);

        expect(resolver.resolveBySlug)
            .toHaveBeenCalledTimes(4);
    }, 10_000);

    it('should not apply the public rate limit to non-public endpoints', async () => {
        for (let i = 0; i < 3; i++) {
            await request(app.getHttpServer())
                .get('/public/atlas-rent-a-car/tenant')
                .expect(200);
        }

        await request(app.getHttpServer())
            .get('/public/atlas-rent-a-car/tenant')
            .expect(429);

        const response = await request(app.getHttpServer())
            .get('/test-non-public')
            .expect(200);

        expect(response.body).toEqual({
            status: 'ok',
        });

        expect(resolver.resolveBySlug)
            .toHaveBeenCalledTimes(3);
    });
});