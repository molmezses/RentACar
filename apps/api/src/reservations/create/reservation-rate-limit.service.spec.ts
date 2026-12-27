import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import {
    createHmac,
} from 'node:crypto';

import type {
    ConfigService,
} from '@nestjs/config';

import type {
    ThrottlerStorage,
} from '@nestjs/throttler';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

import {
    ReservationRateLimitService,
    RESERVATION_TENANT_RATE_LIMIT_POLICY,
    RESERVATION_EMAIL_RATE_LIMIT_POLICY,
} from './reservation-rate-limit.service.js';


describe('ReservationRateLimitService', () => {

    const storage = {
        increment: vi.fn(),
    };

    const secret = 'a'.repeat(64);

    const tenantId = 'tenant-1';

    const email = 'customer@example.test';

    const allowedResult = {
        totalHits: 1,
        timeToExpire: 60,
        isBlocked: false,
        timeToBlockExpire: 0,
    };

    const blockedResult = {
        totalHits: 6,
        timeToExpire: 600,
        isBlocked: true,
        timeToBlockExpire: 600,
    };

    let service: ReservationRateLimitService;


    function createService(
        key: unknown = secret,
    ): ReservationRateLimitService {

        const config = {
            getOrThrow: vi.fn().mockReturnValue(key),
        } as unknown as ConfigService;

        return new ReservationRateLimitService(
            storage as unknown as ThrottlerStorage,
            config,
        );
    }


    beforeEach(() => {

        vi.resetAllMocks();

        storage.increment.mockResolvedValue(
            allowedResult,
        );

        service = createService();
    });


    it('allows requests within both limits', async () => {

        await expect(
            service.checkLimit(
                tenantId,
                email,
            ),
        ).resolves.toBeUndefined();

        expect(storage.increment)
            .toHaveBeenCalledTimes(2);
    });


    it('uses the reservation-specific tenant policy', async () => {

        await service.checkLimit(
            tenantId,
            email,
        );

        const policy =
            RESERVATION_TENANT_RATE_LIMIT_POLICY;

        expect(storage.increment)
            .toHaveBeenNthCalledWith(
                1,
                'public-api:reservation-tenant:tenant-1',
                policy.ttl,
                policy.limit,
                policy.blockDuration,
                policy.name,
            );
    });


    it('uses the email abuse policy and a HMAC key', async () => {

        await service.checkLimit(
            tenantId,
            email,
        );

        const digest = createHmac(
            'sha256',
            Buffer.from(secret, 'hex'),
        )
            .update(
                JSON.stringify([
                    'reservation-email-rate-limit:v1',
                    tenantId,
                    email,
                ]),
            )
            .digest('hex');

        const policy =
            RESERVATION_EMAIL_RATE_LIMIT_POLICY;

        expect(storage.increment)
            .toHaveBeenNthCalledWith(
                2,
                `public-api:reservation-email:${digest}`,
                policy.ttl,
                policy.limit,
                policy.blockDuration,
                policy.name,
            );
    });


    it('does not store the raw customer email in the rate limit key', async () => {

        await service.checkLimit(
            tenantId,
            email,
        );

        const emailKey =
            storage.increment.mock.calls[1][0];

        expect(emailKey)
            .not.toContain(email);

        expect(emailKey)
            .toMatch(
                /^public-api:reservation-email:[a-f0-9]{64}$/,
            );
    });


    it('uses the same key for equivalent email addresses', async () => {

        await service.checkLimit(
            tenantId,
            ' CUSTOMER@example.test ',
        );

        await service.checkLimit(
            tenantId,
            'customer@example.test',
        );

        expect(
            storage.increment.mock.calls[1][0],
        ).toBe(
            storage.increment.mock.calls[3][0],
        );
    });


    it('uses different keys for different email addresses', async () => {

        await service.checkLimit(
            tenantId,
            'first@example.test',
        );

        await service.checkLimit(
            tenantId,
            'second@example.test',
        );

        expect(
            storage.increment.mock.calls[1][0],
        ).not.toBe(
            storage.increment.mock.calls[3][0],
        );
    });


    it('isolates email limits between different tenants', async () => {

        await service.checkLimit(
            'tenant-1',
            email,
        );

        await service.checkLimit(
            'tenant-2',
            email,
        );

        expect(
            storage.increment.mock.calls[0][0],
        ).not.toBe(
            storage.increment.mock.calls[2][0],
        );

        expect(
            storage.increment.mock.calls[1][0],
        ).not.toBe(
            storage.increment.mock.calls[3][0],
        );
    });


    it('generates different email keys with different secrets', async () => {

        await service.checkLimit(
            tenantId,
            email,
        );

        const otherService =
            createService('b'.repeat(64));

        await otherService.checkLimit(
            tenantId,
            email,
        );

        expect(
            storage.increment.mock.calls[1][0],
        ).not.toBe(
            storage.increment.mock.calls[3][0],
        );
    });


    it('rejects a blocked tenant before checking the email limit', async () => {

        storage.increment.mockResolvedValueOnce({
            ...blockedResult,
            timeToBlockExpire: 60,
        });

        await expect(
            service.checkLimit(
                tenantId,
                email,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.RATE_LIMITED,
            retryAfter: 60,
        });

        expect(storage.increment)
            .toHaveBeenCalledTimes(1);
    });


    it('rejects a blocked email and preserves Retry-After', async () => {

        storage.increment
            .mockResolvedValueOnce(allowedResult)
            .mockResolvedValueOnce(blockedResult);

        await expect(
            service.checkLimit(
                tenantId,
                email,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.RATE_LIMITED,
            status: 429,
            retryAfter: 600,
        });

        expect(storage.increment)
            .toHaveBeenCalledTimes(2);
    });


    it('accepts a request exactly at both configured limits', async () => {

        storage.increment
            .mockResolvedValueOnce({
                ...allowedResult,
                totalHits:
                    RESERVATION_TENANT_RATE_LIMIT_POLICY.limit,
            })
            .mockResolvedValueOnce({
                ...allowedResult,
                totalHits:
                    RESERVATION_EMAIL_RATE_LIMIT_POLICY.limit,
            });

        await expect(
            service.checkLimit(
                tenantId,
                email,
            ),
        ).resolves.toBeUndefined();
    });


    it('propagates storage errors instead of bypassing protection', async () => {

        const error = new Error(
            'Rate limit storage unavailable.',
        );

        storage.increment.mockRejectedValue(error);

        await expect(
            service.checkLimit(
                tenantId,
                email,
            ),
        ).rejects.toBe(error);

        expect(storage.increment)
            .toHaveBeenCalledTimes(1);
    });


    it.each([
        '',
        'invalid-secret',
        'a'.repeat(63),
        'a'.repeat(65),
        'z'.repeat(64),
        null,
    ])(
        'rejects invalid email HMAC configuration: %s',
        (invalidSecret) => {

            expect(() => {
                createService(invalidSecret);
            }).toThrow(
                'Invalid reservation email rate limit configuration.',
            );
        },
    );


    it('rejects missing email HMAC configuration', () => {

        const config = {
            getOrThrow: vi.fn().mockImplementation(() => {
                throw new Error(
                    'Missing configuration.',
                );
            }),
        } as unknown as ConfigService;

        expect(() => {
            new ReservationRateLimitService(
                storage as unknown as ThrottlerStorage,
                config,
            );
        }).toThrow(
            'Missing configuration.',
        );
    });
});