import {
    beforeEach,
    afterEach,
    describe,
    expect,
    it,
} from 'vitest';

import {
    Controller,
    Get,
    Param,
    UseFilters,
} from '@nestjs/common';

import type { NestExpressApplication } from '@nestjs/platform-express';

import { Test } from '@nestjs/testing';
import request from 'supertest';
import { vi } from 'vitest';

import { PublicRateLimitModule } from '../../src/public-tenant/rate-limit/public-rate-limit.module.js';
import { PublicTenantRateLimitService } from '../../src/public-tenant/rate-limit/public-tenant-rate-limit.service.js';
import { PublicExceptionFilter } from '../../src/public-tenant/errors/public-exception.filter.js';
import { PublicApiException } from '../../src/public-tenant/errors/public-api.exception.js';
import { PublicErrorCode } from '../../src/public-tenant/errors/public-error-code.js';

vi.mock(
    '../../src/public-tenant/rate-limit/public-tenant-rate-limit.policy.js',
    () => ({
        PUBLIC_TENANT_RATE_LIMIT_POLICY: {
            name: 'public-tenant',
            ttl: 3000,
            limit: 3,
            blockDuration: 3000,
        },
    }),
);

@Controller('public/test-tenant-limit')
@UseFilters(PublicExceptionFilter)
class TestTenantRateLimitController {

    constructor(
        private readonly rateLimit: PublicTenantRateLimitService,
    ) {}

    @Get(':tenantId')
    async check(@Param('tenantId') tenantId: string) {

        await this.rateLimit.checkLimit(tenantId);

        return {
            status: 'ok',
        };
    }
}

@Controller('public/test-error')
@UseFilters(PublicExceptionFilter)
class TestPublicErrorController {

    @Get('without-retry')
    withoutRetry() {

        throw new PublicApiException(
            PublicErrorCode.RATE_LIMITED,
        );
    }

    @Get('negative-retry')
    negativeRetry() {

        throw new PublicApiException(
            PublicErrorCode.RATE_LIMITED,
            -10,
        );
    }

    @Get('invalid-retry')
    invalidRetry() {

        throw new PublicApiException(
            PublicErrorCode.RATE_LIMITED,
            Number.NaN,
        );
    }

    @Get('infinite-retry')
    infiniteRetry() {

        throw new PublicApiException(
            PublicErrorCode.RATE_LIMITED,
            Infinity,
        );
    }

    @Get('decimal-retry')
    decimalRetry() {

        throw new PublicApiException(
            PublicErrorCode.RATE_LIMITED,
            2.5,
        );
    }

    @Get('zero-retry')
    zeroRetry() {

        throw new PublicApiException(
            PublicErrorCode.RATE_LIMITED,
            0,
        );
    }

    @Get('not-found')
    notFound() {

        throw new PublicApiException(
            PublicErrorCode.RESOURCE_NOT_FOUND,
            30,
        );
    }
}

describe('Public Tenant Rate Limit Retry Integration', () => {

    let app: NestExpressApplication;

    const endpoint =
        '/public/test-tenant-limit/tenant-123';

    const anotherEndpoint =
        '/public/test-tenant-limit/tenant-456';

    const rateLimitedResponse = {
        error: {
            code: 'RATE_LIMITED',
            message: 'Too many requests.',
        },
    };

    beforeEach(async () => {

        const testingModule =
            await Test.createTestingModule({
                imports: [
                    PublicRateLimitModule,
                ],
                controllers: [
                    TestTenantRateLimitController,
                    TestPublicErrorController,
                ],
            }).compile();

        app = testingModule
            .createNestApplication<NestExpressApplication>();

        await app.listen(0, '127.0.0.1');
    });

    afterEach(async () => {

        if (app) {
            await app.close();
        }
    });

    async function exhaustTenantLimit(): Promise<void> {

        for (let index = 0; index < 3; index++) {

            await request(app.getHttpServer())
                .get(endpoint)
                .expect(200);
        }
    }

    it('should not return Retry-After for successful requests', async () => {

        const response = await request(app.getHttpServer())
            .get(endpoint)
            .expect(200);

        expect(response.headers['retry-after'])
            .toBeUndefined();
    });

    it('should return Retry-After when the tenant is rate limited', async () => {

        await exhaustTenantLimit();

        const response = await request(app.getHttpServer())
            .get(endpoint)
            .expect(429);

        expect(response.headers['retry-after'])
            .toBeDefined();

        expect(response.body)
            .toEqual(rateLimitedResponse);
    });

    it('should return a valid retry delay in seconds', async () => {

        await exhaustTenantLimit();

        const response = await request(app.getHttpServer())
            .get(endpoint)
            .expect(429);

        const retryAfter = Number(
            response.headers['retry-after'],
        );

        expect(Number.isInteger(retryAfter))
            .toBe(true);

        expect(retryAfter)
            .toBeGreaterThan(0);

        expect(retryAfter)
            .toBeLessThanOrEqual(3);
    });

    it('should not expose retry metadata in the response body', async () => {

        await exhaustTenantLimit();

        const response = await request(app.getHttpServer())
            .get(endpoint)
            .expect(429);

        expect(response.body)
            .toEqual(rateLimitedResponse);

        expect(response.body)
            .not.toHaveProperty('retryAfter');

        expect(response.body.error)
            .not.toHaveProperty('retryAfter');
    });

    it('should not block another tenant', async () => {

        await exhaustTenantLimit();

        await request(app.getHttpServer())
            .get(endpoint)
            .expect(429);

        const response = await request(app.getHttpServer())
            .get(anotherEndpoint)
            .expect(200);

        expect(response.headers['retry-after'])
            .toBeUndefined();
    });

    it('should allow requests again after the blocking period expires', async () => {

        await exhaustTenantLimit();

        await request(app.getHttpServer())
            .get(endpoint)
            .expect(429);

        await new Promise<void>((resolve) => {
            setTimeout(resolve, 3200);
        });

        const response = await request(app.getHttpServer())
            .get(endpoint)
            .expect(200);

        expect(response.body).toEqual({
            status: 'ok',
        });

        expect(response.headers['retry-after'])
            .toBeUndefined();

    }, 10_000);

    it.each([
        'without-retry',
        'negative-retry',
        'invalid-retry',
        'infinite-retry',
        'decimal-retry',
    ])('should omit invalid Retry-After metadata: %s', async (
        path,
    ) => {

        const response = await request(app.getHttpServer())
            .get(`/public/test-error/${path}`)
            .expect(429);

        expect(response.headers['retry-after'])
            .toBeUndefined();

        expect(response.body)
            .toEqual(rateLimitedResponse);
    });

    it('should accept zero as a valid Retry-After value', async () => {

        const response = await request(app.getHttpServer())
            .get('/public/test-error/zero-retry')
            .expect(429);

        expect(response.headers['retry-after'])
            .toBe('0');
    });

    it('should not attach Retry-After to unrelated public errors', async () => {

        const response = await request(app.getHttpServer())
            .get('/public/test-error/not-found')
            .expect(404);

        expect(response.headers['retry-after'])
            .toBeUndefined();

        expect(response.body).toEqual({
            error: {
                code: 'RESOURCE_NOT_FOUND',
                message: 'Resource not found.',
            },
        });
    });
});