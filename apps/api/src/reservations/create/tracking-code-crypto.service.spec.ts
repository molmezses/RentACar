import { describe, expect, it, vi } from 'vitest';

import { ConfigService } from '@nestjs/config';

import {
    TrackingCodeCryptoService,
} from './tracking-code-crypto.service.js';

import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

describe('TrackingCodeCryptoService', () => {

    const validKey = 'a'.repeat(64);

    const trackingCode =
        'RC-A3F8-9D21-7B6C-E490-2F8A-9C3E-5D71-B420';

    function createService(
        key: string = validKey,
    ): TrackingCodeCryptoService {

        const config = new ConfigService({
            RESERVATION_TRACKING_HMAC_KEY_V1: key,
        });

        return new TrackingCodeCryptoService(config);
    }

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

    it('generates the expected HMAC-SHA256 hash', () => {
        const service = createService();

        const result = service.hashForVersion(
            trackingCode,
            1,
        );

        expect(result).toBe(
            'ff18610610e8bb5530ffd4ebb5827cd0361a765be1f74c2bd7c73f3f78122a0c',
        );
    });

    it('generates the same hash for equivalent tracking codes', () => {
        const service = createService();

        const originalHash = service.hashForVersion(
            trackingCode,
            1,
        );

        const normalizedHash = service.hashForVersion(
            trackingCode
                .replace(/-/g, '')
                .toLowerCase(),
            1,
        );

        expect(normalizedHash).toBe(originalHash);
    });

    it('generates different hashes for different tracking codes', () => {
        const service = createService();

        const firstHash = service.hashForVersion(
            trackingCode,
            1,
        );

        const secondHash = service.hashForVersion(
            'RC' + 'B'.repeat(32),
            1,
        );

        expect(firstHash).not.toBe(secondHash);
    });

    it('generates different hashes for different secret keys', () => {

        const firstService = createService(
            'a'.repeat(64),
        );

        const secondService = createService(
            'b'.repeat(64),
        );

        expect(
            firstService.hashForVersion(
                trackingCode,
                1,
            ),
        ).not.toBe(
            secondService.hashForVersion(
                trackingCode,
                1,
            ),
        );
    });

    it('returns hash and current key version', () => {
        const service = createService();

        const result =
            service.createTrackingCodeHash(trackingCode);

        expect(result).toEqual({
            trackingCodeHash: service.hashForVersion(
                trackingCode,
                1,
            ),
            trackingKeyVersion: 1,
        });
    });

    it('returns supported key versions', () => {
        const service = createService();

        expect(
            service.getSupportedKeyVersions(),
        ).toEqual([1]);
    });

    it('protects internal key versions from external mutation', () => {
        const service = createService();

        const versions =
            service.getSupportedKeyVersions();

        versions.push(2);

        expect(
            service.getSupportedKeyVersions(),
        ).toEqual([1]);
    });

    it.each([
        '',
        null,
        123,
        'RC-INVALID',
    ])('rejects invalid tracking code: %o', (value) => {
        const service = createService();

        expectPublicError(
            () => service.hashForVersion(value, 1),
            PublicErrorCode.VALIDATION_ERROR,
        );
    });

    it.each([
        0,
        2,
        -1,
    ])('rejects unsupported key version: %s', (version) => {
        const service = createService();

        expectPublicError(
            () => service.hashForVersion(
                trackingCode,
                version,
            ),
            PublicErrorCode.INTERNAL_ERROR,
        );
    });

    it.each([
        '',
        'invalid-key',
        'a'.repeat(63),
        'a'.repeat(65),
        'z'.repeat(64),
    ])('rejects invalid HMAC configuration', (key) => {

        expect(
            () => createService(key),
        ).toThrow(
            'Invalid reservation tracking HMAC key.',
        );
    });

    it('rejects missing HMAC configuration', () => {

        vi.stubEnv(
            'RESERVATION_TRACKING_HMAC_KEY_V1',
            undefined,
        );

        try {
            const config = new ConfigService();

            expect(
                () => new TrackingCodeCryptoService(config),
            ).toThrow();
        } finally {
            vi.unstubAllEnvs();
        }
    });
});