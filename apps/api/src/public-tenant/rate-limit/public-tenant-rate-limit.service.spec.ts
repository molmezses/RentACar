import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type { ThrottlerStorage } from '@nestjs/throttler';

import { PublicTenantRateLimitService } from './public-tenant-rate-limit.service.js';
import { PUBLIC_TENANT_RATE_LIMIT_POLICY } from './public-tenant-rate-limit.policy.js';

import { PublicApiException } from '../errors/public-api.exception.js';
import { PublicErrorCode } from '../errors/public-error-code.js';

describe('PublicTenantRateLimitService', () => {

    const storage = {
        increment: vi.fn(),
    };

    let service: PublicTenantRateLimitService;

    const policy = PUBLIC_TENANT_RATE_LIMIT_POLICY;

    const tenantId = 'tenant-123';

    const allowedResult = {
        totalHits: 1,
        timeToExpire: 60,
        isBlocked: false,
        timeToBlockExpire: 0,
    };

    const blockedResult = {
        totalHits: 5001,
        timeToExpire: 60,
        isBlocked: true,
        timeToBlockExpire: 60,
    };

    beforeEach(() => {

        vi.resetAllMocks();

        storage.increment.mockResolvedValue(
            allowedResult,
        );

        service = new PublicTenantRateLimitService(
            storage as unknown as ThrottlerStorage,
        );
    });

    it('should be defined', () => {

        expect(service).toBeDefined();
    });

    it('should allow requests within the tenant limit', async () => {

        await expect(
            service.checkLimit(tenantId),
        ).resolves.toBeUndefined();
    });

    it('should increment storage using the verified tenant ID', async () => {

        await service.checkLimit(tenantId);

        expect(storage.increment)
            .toHaveBeenCalledExactlyOnceWith(
                'public-api:public-tenant:tenant-123',
                policy.ttl,
                policy.limit,
                policy.blockDuration,
                policy.name,
            );
    });

    it('should use the same key for repeated requests to the same tenant', async () => {

        await service.checkLimit(tenantId);
        await service.checkLimit(tenantId);

        const firstKey =
            storage.increment.mock.calls[0][0];

        const secondKey =
            storage.increment.mock.calls[1][0];

        expect(firstKey).toBe(secondKey);
    });

    it('should use different keys for different tenants', async () => {

        await service.checkLimit('tenant-123');
        await service.checkLimit('tenant-456');

        const firstKey =
            storage.increment.mock.calls[0][0];

        const secondKey =
            storage.increment.mock.calls[1][0];

        expect(firstKey).not.toBe(secondKey);

        expect(firstKey).toBe(
            'public-api:public-tenant:tenant-123',
        );

        expect(secondKey).toBe(
            'public-api:public-tenant:tenant-456',
        );
    });

    it('should keep tenant keys separate from IP rate limit keys', async () => {

        await service.checkLimit(tenantId);

        const tenantKey =
            storage.increment.mock.calls[0][0];

        expect(tenantKey).not.toBe(
            `public-api:public:${tenantId}`,
        );
    });

    it('should allow a request exactly at the tenant limit', async () => {

        storage.increment.mockResolvedValue({
            ...allowedResult,
            totalHits: policy.limit,
        });

        await expect(
            service.checkLimit(tenantId),
        ).resolves.toBeUndefined();
    });

    it('should throw PublicApiException when the tenant is blocked', async () => {

        storage.increment.mockResolvedValue(
            blockedResult,
        );

        await expect(
            service.checkLimit(tenantId),
        ).rejects.toBeInstanceOf(
            PublicApiException,
        );
    });

    it('should return the RATE_LIMITED public error code', async () => {

        storage.increment.mockResolvedValue(
            blockedResult,
        );

        await expect(
            service.checkLimit(tenantId),
        ).rejects.toMatchObject({
            code: PublicErrorCode.RATE_LIMITED,
        });
    });

    it('should return HTTP 429 when the tenant limit is exceeded', async () => {

        storage.increment.mockResolvedValue(
            blockedResult,
        );

        await expect(
            service.checkLimit(tenantId),
        ).rejects.toMatchObject({
            status: 429,
        });
    });

    it('should allow another tenant when one tenant is blocked', async () => {

        storage.increment
            .mockResolvedValueOnce(blockedResult)
            .mockResolvedValueOnce(allowedResult);

        await expect(
            service.checkLimit('tenant-123'),
        ).rejects.toBeInstanceOf(
            PublicApiException,
        );

        await expect(
            service.checkLimit('tenant-456'),
        ).resolves.toBeUndefined();
    });

    it('should propagate storage errors', async () => {

        const error = new Error(
            'Storage unavailable',
        );

        storage.increment.mockRejectedValue(error);

        await expect(
            service.checkLimit(tenantId),
        ).rejects.toBe(error);
    });
});