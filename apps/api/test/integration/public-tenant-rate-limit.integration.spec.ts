import {
    beforeEach,
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import {
    Module,
    NotFoundException,
    Controller,
    Get,
} from '@nestjs/common';

import type { NestExpressApplication } from '@nestjs/platform-express';

import { Test } from '@nestjs/testing';
import { getOptionsToken } from '@nestjs/throttler';

import request from 'supertest';

import { PrismaModule } from '../../src/prisma/prisma.module.js';

import { PublicTenantModule } from '../../src/public-tenant/public-tenant.module.js';
import { PublicTenantResolverService } from '../../src/public-tenant/public-tenant-resolver.service.js';
import { PublicCatalogService } from '../../src/public-tenant/public-catalog.service.js';

import type { PublicTenantContext } from '../../src/public-tenant/public-tenant-context.js';

import { configureTrustedProxy } from '../../src/public-tenant/security/configure-trusted-proxy.js';

import { configureRequestBodyParsers } from '../../src/public-tenant/request-size/configure-request-body-parsers.js';

vi.mock(
    '../../src/public-tenant/rate-limit/public-tenant-rate-limit.policy.js',
    () => ({
        PUBLIC_TENANT_RATE_LIMIT_POLICY: {
            name: 'public-tenant',
            ttl: 60_000,
            limit: 3,
            blockDuration: 60_000,
        },
    }),
);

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

describe('Public Tenant Rate Limit Integration', () => {

    let app: NestExpressApplication;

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

    const tenantEndpoint =
        `/public/${context.slug}/tenant`;

    const locationsEndpoint =
        `/public/${context.slug}/locations`;

    const extraServicesEndpoint =
        `/public/${context.slug}/extra-services`;

    const anotherTenantEndpoint =
        `/public/${anotherContext.slug}/tenant`;

    const rateLimitedResponse = {
        error: {
            code: 'RATE_LIMITED',
            message: 'Too many requests.',
        },
    };

    const notFoundResponse = {
        error: {
            code: 'RESOURCE_NOT_FOUND',
            message: 'Resource not found.',
        },
    };

    beforeEach(async () => {

        vi.resetAllMocks();

        resolver.resolveBySlug.mockImplementation(
            async (slug: string) => {

                if (slug === context.slug) {
                    return context;
                }

                if (slug === anotherContext.slug) {
                    return anotherContext;
                }

                throw new NotFoundException(
                    'Tenant not found.',
                );
            },
        );

        catalog.getTenant.mockImplementation(
            (resolvedContext: PublicTenantContext) => ({
                slug: resolvedContext.slug,
                name: resolvedContext.name,
                timeZone: resolvedContext.timeZone,
            }),
        );

        catalog.findLocations.mockResolvedValue([]);

        catalog.findExtraServices.mockResolvedValue([]);

        const testingModule =
            await Test.createTestingModule({
                imports: [
                    PublicTenantModule,
                ],
                controllers: [
                    TestNonPublicController,
                ],
            })
                .overrideModule(PrismaModule)
                .useModule(TestPrismaModule)

                .overrideProvider(
                    PublicTenantResolverService,
                )
                .useValue(resolver)

                .overrideProvider(
                    PublicCatalogService,
                )
                .useValue(catalog)

                .overrideProvider(getOptionsToken())
                .useValue([
                    {
                        name: 'public',
                        ttl: 60_000,
                        limit: 100,
                        blockDuration: 60_000,
                    },
                ])

                .compile();

        app = testingModule
            .createNestApplication<NestExpressApplication>({
                bodyParser: false,
            });

        configureTrustedProxy(app);

        configureRequestBodyParsers(app);

        await app.listen(0, '127.0.0.1');
    });

    afterEach(async () => {
        if (app) {
            await app.close();
        }
    });

    it('should allow requests within the tenant rate limit', async () => {

        const response = await request(app.getHttpServer())
            .get(tenantEndpoint)
            .expect(200);

        expect(response.body).toEqual({
            slug: context.slug,
            name: context.name,
            timeZone: context.timeZone,
        });

        expect(catalog.getTenant)
            .toHaveBeenCalledExactlyOnceWith(context);
    });

    it('should allow exactly three requests to the same tenant', async () => {

        for (let index = 0; index < 3; index++) {

            await request(app.getHttpServer())
                .get(tenantEndpoint)
                .expect(200);
        }

        expect(catalog.getTenant)
            .toHaveBeenCalledTimes(3);
    });

    it('should reject the fourth request to the same tenant', async () => {

        for (let index = 0; index < 3; index++) {

            await request(app.getHttpServer())
                .get(tenantEndpoint)
                .expect(200);
        }

        const response = await request(app.getHttpServer())
            .get(tenantEndpoint)
            .expect(429);

        expect(response.body)
            .toEqual(rateLimitedResponse);

        expect(catalog.getTenant)
            .toHaveBeenCalledTimes(3);

        expect(resolver.resolveBySlug)
            .toHaveBeenCalledTimes(4);
    });

    it('should share the tenant rate limit across different public endpoints', async () => {

        await request(app.getHttpServer())
            .get(tenantEndpoint)
            .expect(200);

        await request(app.getHttpServer())
            .get(locationsEndpoint)
            .expect(200);

        await request(app.getHttpServer())
            .get(extraServicesEndpoint)
            .expect(200);

        const response = await request(app.getHttpServer())
            .get(locationsEndpoint)
            .expect(429);

        expect(response.body)
            .toEqual(rateLimitedResponse);

        expect(catalog.getTenant)
            .toHaveBeenCalledTimes(1);

        expect(catalog.findLocations)
            .toHaveBeenCalledTimes(1);

        expect(catalog.findExtraServices)
            .toHaveBeenCalledTimes(1);
    });

    it('should maintain separate rate limits for different tenants', async () => {

        for (let index = 0; index < 3; index++) {

            await request(app.getHttpServer())
                .get(tenantEndpoint)
                .expect(200);
        }

        await request(app.getHttpServer())
            .get(tenantEndpoint)
            .expect(429);

        const response = await request(app.getHttpServer())
            .get(anotherTenantEndpoint)
            .expect(200);

        expect(response.body).toEqual({
            slug: anotherContext.slug,
            name: anotherContext.name,
            timeZone: anotherContext.timeZone,
        });
    });

    it('should allow each tenant to use its own full rate limit', async () => {

        for (let index = 0; index < 3; index++) {

            await request(app.getHttpServer())
                .get(tenantEndpoint)
                .expect(200);

            await request(app.getHttpServer())
                .get(anotherTenantEndpoint)
                .expect(200);
        }

        await request(app.getHttpServer())
            .get(tenantEndpoint)
            .expect(429);

        await request(app.getHttpServer())
            .get(anotherTenantEndpoint)
            .expect(429);

        expect(catalog.getTenant)
            .toHaveBeenCalledTimes(6);
    });

    it('should use the resolved tenant ID instead of the supplied slug as the rate limit identity', async () => {

        const aliasSlug = 'atlas-test-alias';

        resolver.resolveBySlug.mockImplementation(
            async (slug: string) => {

                if (
                    slug === context.slug ||
                    slug === aliasSlug
                ) {
                    return context;
                }

                throw new NotFoundException(
                    'Tenant not found.',
                );
            },
        );

        await request(app.getHttpServer())
            .get(tenantEndpoint)
            .expect(200);

        await request(app.getHttpServer())
            .get(`/public/${aliasSlug}/tenant`)
            .expect(200);

        await request(app.getHttpServer())
            .get(locationsEndpoint)
            .expect(200);

        const response = await request(app.getHttpServer())
            .get(`/public/${aliasSlug}/extra-services`)
            .expect(429);

        expect(response.body)
            .toEqual(rateLimitedResponse);

        expect(catalog.findExtraServices)
            .not.toHaveBeenCalled();
    });

    it('should not consume a valid tenant quota for unknown tenant slugs', async () => {

        for (let index = 0; index < 5; index++) {

            const response = await request(app.getHttpServer())
                .get(`/public/unknown-tenant-${index}/tenant`)
                .expect(404);

            expect(response.body)
                .toEqual(notFoundResponse);
        }

        expect(catalog.getTenant)
            .not.toHaveBeenCalled();

        for (let index = 0; index < 3; index++) {

            await request(app.getHttpServer())
                .get(tenantEndpoint)
                .expect(200);
        }

        await request(app.getHttpServer())
            .get(tenantEndpoint)
            .expect(429);

        expect(catalog.getTenant)
            .toHaveBeenCalledTimes(3);
    });

    it('should return 404 for an unknown tenant even when another tenant is blocked', async () => {

        for (let index = 0; index < 3; index++) {

            await request(app.getHttpServer())
                .get(tenantEndpoint)
                .expect(200);
        }

        await request(app.getHttpServer())
            .get(tenantEndpoint)
            .expect(429);

        const response = await request(app.getHttpServer())
            .get('/public/unknown-tenant/tenant')
            .expect(404);

        expect(response.body)
            .toEqual(notFoundResponse);
    });

    it('should not expose the internal tenant ID in a rate limit response', async () => {

        for (let index = 0; index < 3; index++) {

            await request(app.getHttpServer())
                .get(tenantEndpoint)
                .expect(200);
        }

        const response = await request(app.getHttpServer())
            .get(tenantEndpoint)
            .expect(429);

        expect(response.text)
            .not.toContain(context.tenantId);

        expect(response.text)
            .not.toContain('public-api:public-tenant');

        expect(response.body)
            .toEqual(rateLimitedResponse);
    });

    it('should not bypass the tenant limit by changing forwarded IP headers', async () => {

        for (let index = 1; index <= 3; index++) {

            await request(app.getHttpServer())
                .get(tenantEndpoint)
                .set(
                    'X-Forwarded-For',
                    `203.0.113.${index}`,
                )
                .expect(200);
        }

        const response = await request(app.getHttpServer())
            .get(tenantEndpoint)
            .set(
                'X-Forwarded-For',
                '203.0.113.4',
            )
            .expect(429);

        expect(response.body)
            .toEqual(rateLimitedResponse);

        expect(catalog.getTenant)
            .toHaveBeenCalledTimes(3);
    });

    it('should not apply tenant rate limits to non-public endpoints', async () => {

        for (let index = 0; index < 3; index++) {

            await request(app.getHttpServer())
                .get(tenantEndpoint)
                .expect(200);
        }

        await request(app.getHttpServer())
            .get(tenantEndpoint)
            .expect(429);

        const response = await request(app.getHttpServer())
            .get('/test-non-public')
            .expect(200);

        expect(response.body).toEqual({
            status: 'ok',
        });
    });

    it('should enforce the tenant limit during concurrent requests', async () => {

        const responses = await Promise.all(
            Array.from(
                { length: 10 },
                () => request(app.getHttpServer())
                    .get(tenantEndpoint),
            ),
        );

        const successfulResponses = responses.filter(
            (response) => response.status === 200,
        );

        const blockedResponses = responses.filter(
            (response) => response.status === 429,
        );

        expect(successfulResponses)
            .toHaveLength(3);

        expect(blockedResponses)
            .toHaveLength(7);

        for (const response of blockedResponses) {

            expect(response.body)
                .toEqual(rateLimitedResponse);
        }

        expect(catalog.getTenant)
            .toHaveBeenCalledTimes(3);
    });

    it('should maintain tenant isolation during concurrent requests', async () => {

        const responses = await Promise.all([
            ...Array.from(
                { length: 5 },
                () => request(app.getHttpServer())
                    .get(tenantEndpoint),
            ),
            ...Array.from(
                { length: 5 },
                () => request(app.getHttpServer())
                    .get(anotherTenantEndpoint),
            ),
        ]);

        const firstTenantResponses =
            responses.slice(0, 5);

        const secondTenantResponses =
            responses.slice(5);

        expect(
            firstTenantResponses.filter(
                (response) => response.status === 200,
            ),
        ).toHaveLength(3);

        expect(
            firstTenantResponses.filter(
                (response) => response.status === 429,
            ),
        ).toHaveLength(2);

        expect(
            secondTenantResponses.filter(
                (response) => response.status === 200,
            ),
        ).toHaveLength(3);

        expect(
            secondTenantResponses.filter(
                (response) => response.status === 429,
            ),
        ).toHaveLength(2);

        expect(catalog.getTenant)
            .toHaveBeenCalledTimes(6);
    });

    it('should continue counting tenant-limited requests towards the IP rate limit', async () => {

        for (let index = 0; index < 3; index++) {

            await request(app.getHttpServer())
                .get(tenantEndpoint)
                .expect(200);
        }

        for (let index = 0; index < 97; index++) {

            const response = await request(app.getHttpServer())
                .get(tenantEndpoint)
                .expect(429);

            expect(response.body)
                .toEqual(rateLimitedResponse);
        }

        expect(resolver.resolveBySlug)
            .toHaveBeenCalledTimes(100);

        const response = await request(app.getHttpServer())
            .get(anotherTenantEndpoint)
            .expect(429);

        expect(response.body)
            .toEqual(rateLimitedResponse);

        expect(resolver.resolveBySlug)
            .toHaveBeenCalledTimes(100);

        expect(catalog.getTenant)
            .toHaveBeenCalledTimes(3);
    });
});