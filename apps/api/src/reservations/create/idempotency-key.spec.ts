import { describe, expect, it } from 'vitest';

import {
    normalizeIdempotencyKey,
    hashIdempotencyKey,
} from './idempotency-key.js';

import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

const validKey =
    '550e8400-e29b-41d4-a716-446655440000';

function expectPublicError(
    action: () => string,
    expectedCode: PublicErrorCode,
) {
    let thrown: unknown;

    try {
        action();
    } catch (error) {
        thrown = error;
    }

    expect(thrown).toBeInstanceOf(
        PublicApiException,
    );

    expect(thrown).toMatchObject({
        code: expectedCode,
    });
}

describe('normalizeIdempotencyKey', () => {

    it('accepts a valid UUID v4', () => {
        expect(
            normalizeIdempotencyKey(validKey),
        ).toBe(validKey);
    });

    it('normalizes uppercase UUID values', () => {
        expect(
            normalizeIdempotencyKey(
                validKey.toUpperCase(),
            ),
        ).toBe(validKey);
    });

    it('trims surrounding whitespace', () => {
        expect(
            normalizeIdempotencyKey(
                `  ${validKey}  `,
            ),
        ).toBe(validKey);
    });

    it.each([
        null,
        undefined,
        123,
        {},
        [],
        '',
        '   ',
        'invalid-key',
        '550e8400-e29b-11d4-a716-446655440000',
        '550e8400-e29b-41d4-1716-446655440000',
        '550e8400-e29b-41d4-a716',
        `${validKey}, ${validKey}`,
    ])('rejects invalid idempotency key: %o', (value) => {

        expectPublicError(
            () => normalizeIdempotencyKey(value),
            PublicErrorCode.VALIDATION_ERROR,
        );
    });
});

describe('hashIdempotencyKey', () => {

    it('returns a SHA-256 hexadecimal hash', () => {
        expect(
            hashIdempotencyKey('tenant-1', validKey),
        ).toMatch(/^[0-9a-f]{64}$/);
    });

    it('returns the same hash for the same tenant and key', () => {
        const firstHash = hashIdempotencyKey(
            'tenant-1',
            validKey,
        );

        const secondHash = hashIdempotencyKey(
            'tenant-1',
            validKey,
        );

        expect(firstHash).toBe(secondHash);
    });

    it('returns the same hash for equivalent keys', () => {
        expect(
            hashIdempotencyKey(
                'tenant-1',
                validKey,
            ),
        ).toBe(
            hashIdempotencyKey(
                'tenant-1',
                validKey.toUpperCase(),
            ),
        );
    });

    it('isolates the same key across different tenants', () => {
        expect(
            hashIdempotencyKey(
                'tenant-1',
                validKey,
            ),
        ).not.toBe(
            hashIdempotencyKey(
                'tenant-2',
                validKey,
            ),
        );
    });

    it('returns different hashes for different keys', () => {
        expect(
            hashIdempotencyKey(
                'tenant-1',
                validKey,
            ),
        ).not.toBe(
            hashIdempotencyKey(
                'tenant-1',
                '550e8400-e29b-41d4-a716-446655440001',
            ),
        );
    });

    it.each([
        '',
        '   ',
    ])('rejects invalid tenant ID', (tenantId) => {

        expectPublicError(
            () => hashIdempotencyKey(
                tenantId,
                validKey,
            ),
            PublicErrorCode.INTERNAL_ERROR,
        );
    });

    it('rejects an invalid idempotency key', () => {

        expectPublicError(
            () => hashIdempotencyKey(
                'tenant-1',
                'invalid-key',
            ),
            PublicErrorCode.VALIDATION_ERROR,
        );
    });
});