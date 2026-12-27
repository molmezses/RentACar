import { describe, expect, it, vi } from 'vitest';

import { ConfigService } from '@nestjs/config';

import {
    ReservationIdempotencyCryptoService,
} from './reservation-idempotency-crypto.service.js';

import type {
    IdempotencyResponseContext,
} from './reservation-idempotency-crypto.service.js';

import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

describe('ReservationIdempotencyCryptoService', () => {

    const validContext: IdempotencyResponseContext = {
        tenantId: 'tenant-1',
        reservationId: 'reservation-1',
        keyHash: 'a'.repeat(64),
        requestFingerprint: 'b'.repeat(64),
        fingerprintKeyVersion: 1,
        responseExpiresAt: new Date(
            '2027-01-10T10:30:00Z',
        ),
    };

    const plaintext = JSON.stringify({
        reservationId: 'reservation-1',
        trackingCode:
            'RC-A3F8-9D21-7B6C-E490-2F8A-9C3E-5D71-B420',
        status: 'PENDING',
    });

    function createService(
        key = 'a'.repeat(64),
    ) {

        const config = new ConfigService({
            RESERVATION_IDEMPOTENCY_RESPONSE_ENCRYPTION_KEY_V1:
                key,
        });

        return new ReservationIdempotencyCryptoService(
            config,
        );
    }

    function expectInternalError(
        action: () => unknown,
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
            code: PublicErrorCode.INTERNAL_ERROR,
        });
    }

    function modifyEncryptedPart(
        encrypted: string,
        index: number,
        transform: (value: string) => string,
    ): string {

        const parts = encrypted.split('.');

        const part = parts[index];

        if (part === undefined) {
            throw new Error('Missing encrypted part.');
        }

        parts[index] = transform(part);

        return parts.join('.');
    }

    function changeFirstCharacter(value: string): string {
        return (
            value.startsWith('A') ? 'B' : 'A'
        ) + value.slice(1);
    }

    it('encrypts and decrypts the original response', () => {

        const service = createService();

        const encrypted = service.encrypt(
            plaintext,
            validContext,
        );

        expect(
            service.decrypt(
                encrypted,
                validContext,
            ),
        ).toBe(plaintext);
    });

    it('does not expose plaintext in encrypted response', () => {

        const service = createService();

        const encrypted = service.encrypt(
            plaintext,
            validContext,
        );

        expect(encrypted).not.toContain(plaintext);

        expect(encrypted).not.toContain(
            'RC-A3F8-9D21',
        );
    });

    it('returns a versioned encryption envelope', () => {

        const service = createService();

        const encrypted = service.encrypt(
            plaintext,
            validContext,
        );

        const parts = encrypted.split('.');

        expect(parts).toHaveLength(4);
        expect(parts[0]).toBe('v1');
    });

    it('generates different encrypted responses for the same plaintext', () => {

        const service = createService();

        const first = service.encrypt(
            plaintext,
            validContext,
        );

        const second = service.encrypt(
            plaintext,
            validContext,
        );

        expect(first).not.toBe(second);

        expect(
            service.decrypt(first, validContext),
        ).toBe(plaintext);

        expect(
            service.decrypt(second, validContext),
        ).toBe(plaintext);
    });

    it('rejects decryption with a different key', () => {

        const firstService = createService(
            'a'.repeat(64),
        );

        const secondService = createService(
            'b'.repeat(64),
        );

        const encrypted = firstService.encrypt(
            plaintext,
            validContext,
        );

        expectInternalError(
            () => secondService.decrypt(
                encrypted,
                validContext,
            ),
        );
    });

    it.each([
        { tenantId: 'tenant-2' },
        { reservationId: 'reservation-2' },
        { keyHash: 'c'.repeat(64) },
        { requestFingerprint: 'd'.repeat(64) },
        { fingerprintKeyVersion: 2 },
        {
            responseExpiresAt: new Date(
                '2027-01-10T11:30:00Z',
            ),
        },
    ])('rejects modified encryption context: %o', (patch) => {

        const service = createService();

        const encrypted = service.encrypt(
            plaintext,
            validContext,
        );

        expectInternalError(
            () => service.decrypt(
                encrypted,
                {
                    ...validContext,
                    ...patch,
                },
            ),
        );
    });

    it.each([
        [1, 'IV'],
        [2, 'authentication tag'],
        [3, 'ciphertext'],
    ] as const)(
        'rejects tampered encrypted part %s (%s)',
        (index, _name) => {

            const service = createService();

            const encrypted = service.encrypt(
                plaintext,
                validContext,
            );

            const modified = modifyEncryptedPart(
                encrypted,
                index,
                changeFirstCharacter,
            );

            expectInternalError(
                () => service.decrypt(
                    modified,
                    validContext,
                ),
            );
        },
    );

    it('rejects an unsupported encryption version', () => {

        const service = createService();

        const encrypted = service.encrypt(
            plaintext,
            validContext,
        );

        const modified = modifyEncryptedPart(
            encrypted,
            0,
            () => 'v2',
        );

        expectInternalError(
            () => service.decrypt(
                modified,
                validContext,
            ),
        );
    });

    it.each([
        '',
        'invalid-response',
        'v1.a.b',
        'v1.a.b.c.d',
        'v1...ciphertext',
        'v1.!!.invalid.invalid',
    ])('rejects malformed encrypted response: %s', (value) => {

        const service = createService();

        expectInternalError(
            () => service.decrypt(
                value,
                validContext,
            ),
        );
    });

    it('rejects an invalid IV length', () => {

        const service = createService();

        const encrypted = service.encrypt(
            plaintext,
            validContext,
        );

        const modified = modifyEncryptedPart(
            encrypted,
            1,
            () => 'AA',
        );

        expectInternalError(
            () => service.decrypt(
                modified,
                validContext,
            ),
        );
    });

    it('rejects an invalid authentication tag length', () => {

        const service = createService();

        const encrypted = service.encrypt(
            plaintext,
            validContext,
        );

        const modified = modifyEncryptedPart(
            encrypted,
            2,
            () => 'AA',
        );

        expectInternalError(
            () => service.decrypt(
                modified,
                validContext,
            ),
        );
    });

    it('rejects an empty plaintext', () => {

        const service = createService();

        expectInternalError(
            () => service.encrypt(
                '',
                validContext,
            ),
        );
    });

    it('accepts plaintext at the maximum byte limit', () => {

        const service = createService();

        const value = 'a'.repeat(64 * 1024);

        const encrypted = service.encrypt(
            value,
            validContext,
        );

        expect(
            service.decrypt(
                encrypted,
                validContext,
            ),
        ).toBe(value);
    });

    it('rejects plaintext exceeding maximum size', () => {

        const service = createService();

        expectInternalError(
            () => service.encrypt(
                'a'.repeat(64 * 1024 + 1),
                validContext,
            ),
        );
    });

    it('measures plaintext size in UTF-8 bytes', () => {

        const service = createService();

        expectInternalError(
            () => service.encrypt(
                'ğ'.repeat(32769),
                validContext,
            ),
        );
    });

    it.each([
        { tenantId: '' },
        { reservationId: '' },
        { keyHash: 'invalid-hash' },
        { requestFingerprint: 'invalid-fingerprint' },
        { fingerprintKeyVersion: 0 },
        {
            responseExpiresAt: new Date('invalid-date'),
        },
    ])('rejects invalid context: %o', (patch) => {

        const service = createService();

        expectInternalError(
            () => service.encrypt(
                plaintext,
                {
                    ...validContext,
                    ...patch,
                },
            ),
        );
    });

    it.each([
        '',
        'invalid-key',
        'a'.repeat(63),
        'a'.repeat(65),
        'z'.repeat(64),
    ])('rejects invalid encryption configuration', (key) => {

        expect(
            () => createService(key),
        ).toThrow(
            'Invalid idempotency response encryption key.',
        );
    });

    it('rejects missing encryption configuration', () => {

        vi.stubEnv(
            'RESERVATION_IDEMPOTENCY_RESPONSE_ENCRYPTION_KEY_V1',
            undefined,
        );

        try {

            const config = new ConfigService();

            expect(
                () =>
                    new ReservationIdempotencyCryptoService(
                        config,
                    ),
            ).toThrow();

        } finally {
            vi.unstubAllEnvs();
        }
    });
});