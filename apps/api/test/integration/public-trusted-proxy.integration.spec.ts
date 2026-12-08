import {
    beforeEach,
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import {
    Controller,
    Get,
    Req,
    UseGuards,
    UseFilters,
} from '@nestjs/common';

import type { Request } from 'express';

import type { NestExpressApplication } from '@nestjs/platform-express';

import { Test } from '@nestjs/testing';
import { getOptionsToken } from '@nestjs/throttler';

import request from 'supertest';

import { configureTrustedProxy } from '../../src/public-tenant/security/configure-trusted-proxy.js';
import { PublicRateLimitModule } from '../../src/public-tenant/rate-limit/public-rate-limit.module.js';
import { PublicRateLimitGuard } from '../../src/public-tenant/rate-limit/public-rate-limit.guard.js';
import { PublicExceptionFilter } from '../../src/public-tenant/errors/public-exception.filter.js';

const controllerSpy = vi.fn();

@Controller('public/test-ip')
@UseGuards(PublicRateLimitGuard)
@UseFilters(PublicExceptionFilter)
class TestPublicIpController {

    @Get()
    getIp(@Req() req: Request) {

        controllerSpy();

        return {
            ip: req.ip,
            ips: req.ips,
            remoteAddress: req.socket.remoteAddress,
        };
    }
}

describe('Public Trusted Proxy Integration', () => {

    let app: NestExpressApplication;

    const endpoint = '/public/test-ip';

    const rateLimitedResponse = {
        error: {
            code: 'RATE_LIMITED',
            message: 'Too many requests.',
        },
    };

    beforeEach(async () => {

        vi.clearAllMocks();

        const testingModule = await Test.createTestingModule({
            imports: [
                PublicRateLimitModule,
            ],
            controllers: [
                TestPublicIpController,
            ],
        })
            .overrideProvider(getOptionsToken())
            .useValue([
                {
                    name: 'public',
                    ttl: 60_000,
                    limit: 3,
                },
            ])
            .compile();

        app = testingModule
            .createNestApplication<NestExpressApplication>();

        configureTrustedProxy(app);

        await app.init();
    });

    afterEach(async () => {
        if (app) {
            await app.close();
        }
    });

    it('should disable trust proxy in the Express application', () => {

        const expressApp = app
            .getHttpAdapter()
            .getInstance();

        expect(expressApp.get('trust proxy')).toBe(false);
    });

    it('should use the direct connection IP address', async () => {

        const response = await request(app.getHttpServer())
            .get(endpoint)
            .expect(200);

        expect(typeof response.body.ip).toBe('string');

        expect(response.body.ip)
            .toBe(response.body.remoteAddress);

        expect(response.body.ips).toEqual([]);
    });

    it('should ignore a spoofed X-Forwarded-For header', async () => {

        const response = await request(app.getHttpServer())
            .get(endpoint)
            .set('X-Forwarded-For', '203.0.113.10')
            .expect(200);

        expect(response.body.ip)
            .toBe(response.body.remoteAddress);

        expect(response.body.ip)
            .not.toBe('203.0.113.10');

        expect(response.body.ips).toEqual([]);
    });

    it('should ignore multiple forwarded IP addresses', async () => {

        const response = await request(app.getHttpServer())
            .get(endpoint)
            .set(
                'X-Forwarded-For',
                '203.0.113.10, 198.51.100.20, 192.0.2.30',
            )
            .expect(200);

        expect(response.body.ip)
            .toBe(response.body.remoteAddress);

        expect(response.body.ips).toEqual([]);
    });

    it.each([
        ['X-Real-IP', '203.0.113.10'],
        ['CF-Connecting-IP', '198.51.100.20'],
        ['True-Client-IP', '192.0.2.30'],
        ['Forwarded', 'for=203.0.113.10'],
    ])('should ignore the %s header', async (
        header,
        value,
    ) => {

        const response = await request(app.getHttpServer())
            .get(endpoint)
            .set(header, value)
            .expect(200);

        expect(response.body.ip)
            .toBe(response.body.remoteAddress);

        expect(response.body.ips).toEqual([]);
    });

    it('should not allow rate limit bypass by changing X-Forwarded-For', async () => {

        const spoofedIps = [
            '203.0.113.10',
            '203.0.113.11',
            '203.0.113.12',
        ];

        for (const ip of spoofedIps) {

            await request(app.getHttpServer())
                .get(endpoint)
                .set('X-Forwarded-For', ip)
                .expect(200);
        }

        const response = await request(app.getHttpServer())
            .get(endpoint)
            .set('X-Forwarded-For', '203.0.113.13')
            .expect(429);

        expect(response.body)
            .toEqual(rateLimitedResponse);

        expect(controllerSpy)
            .toHaveBeenCalledTimes(3);
    });

    it('should share the rate limit between requests with and without forwarded headers', async () => {

        await request(app.getHttpServer())
            .get(endpoint)
            .expect(200);

        await request(app.getHttpServer())
            .get(endpoint)
            .set('X-Forwarded-For', '203.0.113.10')
            .expect(200);

        await request(app.getHttpServer())
            .get(endpoint)
            .set('X-Real-IP', '198.51.100.20')
            .expect(200);

        const response = await request(app.getHttpServer())
            .get(endpoint)
            .expect(429);

        expect(response.body)
            .toEqual(rateLimitedResponse);

        expect(controllerSpy)
            .toHaveBeenCalledTimes(3);
    });

    it('should not allow rate limit bypass using different IP header types', async () => {

        await request(app.getHttpServer())
            .get(endpoint)
            .set('X-Forwarded-For', '203.0.113.10')
            .expect(200);

        await request(app.getHttpServer())
            .get(endpoint)
            .set('X-Real-IP', '198.51.100.20')
            .expect(200);

        await request(app.getHttpServer())
            .get(endpoint)
            .set('CF-Connecting-IP', '192.0.2.30')
            .expect(200);

        const response = await request(app.getHttpServer())
            .get(endpoint)
            .set('True-Client-IP', '203.0.113.40')
            .expect(429);

        expect(response.body)
            .toEqual(rateLimitedResponse);

        expect(controllerSpy)
            .toHaveBeenCalledTimes(3);
    });

    it('should not allow forwarded IPv6 addresses to bypass the rate limit', async () => {

        const spoofedIps = [
            '2001:db8::1',
            '2001:db8::2',
            '2001:db8::3',
        ];

        for (const ip of spoofedIps) {

            await request(app.getHttpServer())
                .get(endpoint)
                .set('X-Forwarded-For', ip)
                .expect(200);
        }

        const response = await request(app.getHttpServer())
            .get(endpoint)
            .set('X-Forwarded-For', '2001:db8::4')
            .expect(429);

        expect(response.body)
            .toEqual(rateLimitedResponse);

        expect(controllerSpy)
            .toHaveBeenCalledTimes(3);
    });
});