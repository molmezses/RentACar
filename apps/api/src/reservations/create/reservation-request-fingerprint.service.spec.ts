import { describe, expect, it, vi } from 'vitest';

import { ConfigService } from '@nestjs/config';

import { plainToInstance } from 'class-transformer';

import {
    CreateReservationDto,
} from './dto/create-reservation.dto.js';

import {
    ReservationRequestFingerprintService,
} from './reservation-request-fingerprint.service.js';

import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

describe('ReservationRequestFingerprintService', () => {

    const validInput = {
        vehicleId: 'vehicle-1',
        pickupLocationId: 'location-1',
        returnLocationId: 'location-2',

        pickupAt: '2027-01-10T10:00:00+03:00',
        returnAt: '2027-01-13T10:00:00+03:00',

        customer: {
            firstName: 'Ahmet',
            lastName: 'Yılmaz',
            phone: '+905551112233',
            email: 'ahmet@example.com',
            dateOfBirth: '1998-05-10',
        },

        quoteToken: 'example-signed-token',
    } satisfies CreateReservationDto;

    const validExtras = [
        {
            extraServiceId: 'extra-2',
            quantity: 2,
        },
        {
            extraServiceId: 'extra-1',
            quantity: 1,
        },
    ];

    function createService(
        key = 'a'.repeat(64),
    ) {

        const config = new ConfigService({
            RESERVATION_IDEMPOTENCY_FINGERPRINT_KEY_V1: key,
        });

        return new ReservationRequestFingerprintService(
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

    it('returns a hexadecimal fingerprint and key version', () => {

        const service = createService();

        const result = service.createFingerprint(
            'tenant-1',
            validInput,
        );

        expect(result.requestFingerprint).toMatch(
            /^[0-9a-f]{64}$/,
        );

        expect(result.fingerprintKeyVersion).toBe(1);
    });

    it('returns the same fingerprint for equivalent requests', () => {

        const service = createService();

        expect(
            service.createFingerprint(
                'tenant-1',
                validInput,
            ),
        ).toEqual(
            service.createFingerprint(
                'tenant-1',
                {
                    ...validInput,
                    customer: {
                        ...validInput.customer,
                    },
                },
            ),
        );
    });

    it('returns the same fingerprint regardless of property order', () => {

        const service = createService();

        const reorderedInput = {
            quoteToken: validInput.quoteToken,
            customer: validInput.customer,
            returnAt: validInput.returnAt,
            pickupAt: validInput.pickupAt,
            returnLocationId: validInput.returnLocationId,
            pickupLocationId: validInput.pickupLocationId,
            vehicleId: validInput.vehicleId,
        };

        expect(
            service.createFingerprint(
                'tenant-1',
                validInput,
            ),
        ).toEqual(
            service.createFingerprint(
                'tenant-1',
                reorderedInput,
            ),
        );
    });

    it('returns the same fingerprint regardless of extras order', () => {

        const service = createService();

        expect(
            service.createFingerprint(
                'tenant-1',
                {
                    ...validInput,
                    extras: validExtras,
                },
            ),
        ).toEqual(
            service.createFingerprint(
                'tenant-1',
                {
                    ...validInput,
                    extras: [...validExtras].reverse(),
                },
            ),
        );
    });

    it('does not mutate the original extras array', () => {

        const service = createService();

        const extras = validExtras.map(
            (extra) => ({ ...extra }),
        );

        service.createFingerprint(
            'tenant-1',
            {
                ...validInput,
                extras,
            },
        );

        expect(extras).toEqual(validExtras);
    });

    it('treats omitted and empty extras equally', () => {

        const service = createService();

        expect(
            service.createFingerprint(
                'tenant-1',
                validInput,
            ),
        ).toEqual(
            service.createFingerprint(
                'tenant-1',
                {
                    ...validInput,
                    extras: [],
                },
            ),
        );
    });

    it('uses normalized customer information', () => {

        const service = createService();

        const normalizedDto = plainToInstance(
            CreateReservationDto,
            {
                ...validInput,
                customer: {
                    ...validInput.customer,
                    firstName: '  Ahmet  ',
                    phone: '+90 (555) 111-22-33',
                    email: '  AHMET@EXAMPLE.COM  ',
                },
            },
        );

        expect(
            service.createFingerprint(
                'tenant-1',
                validInput,
            ),
        ).toEqual(
            service.createFingerprint(
                'tenant-1',
                normalizedDto,
            ),
        );
    });

    it.each([
        { vehicleId: 'vehicle-2' },
        { pickupLocationId: 'location-3' },
        { returnLocationId: 'location-4' },
        { pickupAt: '2027-01-11T10:00:00+03:00' },
        { returnAt: '2027-01-14T10:00:00+03:00' },
        { quoteToken: 'another-signed-token' },
        { flightNumber: 'TK1234' },
        { extras: validExtras },
    ])('changes fingerprint when request changes: %o', (patch) => {

        const service = createService();

        expect(
            service.createFingerprint(
                'tenant-1',
                validInput,
            ),
        ).not.toEqual(
            service.createFingerprint(
                'tenant-1',
                {
                    ...validInput,
                    ...patch,
                },
            ),
        );
    });

    it.each([
        { firstName: 'Mehmet' },
        { lastName: 'Demir' },
        { phone: '+905551234567' },
        { email: 'mehmet@example.com' },
        { dateOfBirth: '1999-05-10' },
    ])('changes fingerprint when customer changes: %o', (patch) => {

        const service = createService();

        expect(
            service.createFingerprint(
                'tenant-1',
                validInput,
            ),
        ).not.toEqual(
            service.createFingerprint(
                'tenant-1',
                {
                    ...validInput,
                    customer: {
                        ...validInput.customer,
                        ...patch,
                    },
                },
            ),
        );
    });

    it('changes fingerprint when extra quantity changes', () => {

        const service = createService();

        expect(
            service.createFingerprint(
                'tenant-1',
                {
                    ...validInput,
                    extras: [
                        {
                            extraServiceId: 'extra-1',
                            quantity: 1,
                        },
                    ],
                },
            ),
        ).not.toEqual(
            service.createFingerprint(
                'tenant-1',
                {
                    ...validInput,
                    extras: [
                        {
                            extraServiceId: 'extra-1',
                            quantity: 2,
                        },
                    ],
                },
            ),
        );
    });

    it('isolates fingerprints across tenants', () => {

        const service = createService();

        expect(
            service.createFingerprint(
                'tenant-1',
                validInput,
            ),
        ).not.toEqual(
            service.createFingerprint(
                'tenant-2',
                validInput,
            ),
        );
    });

    it('generates different fingerprints for different keys', () => {

        const firstService = createService(
            'a'.repeat(64),
        );

        const secondService = createService(
            'b'.repeat(64),
        );

        expect(
            firstService.createFingerprint(
                'tenant-1',
                validInput,
            ),
        ).not.toEqual(
            secondService.createFingerprint(
                'tenant-1',
                validInput,
            ),
        );
    });

    it('accepts a matching fingerprint', () => {

        const service = createService();

        const result = service.createFingerprint(
            'tenant-1',
            validInput,
        );

        expect(
            service.matchesFingerprint(
                'tenant-1',
                validInput,
                result.requestFingerprint,
                result.fingerprintKeyVersion,
            ),
        ).toBe(true);
    });

    it('rejects a non-matching fingerprint', () => {

        const service = createService();

        const result = service.createFingerprint(
            'tenant-1',
            validInput,
        );

        expect(
            service.matchesFingerprint(
                'tenant-1',
                {
                    ...validInput,
                    vehicleId: 'vehicle-2',
                },
                result.requestFingerprint,
                result.fingerprintKeyVersion,
            ),
        ).toBe(false);
    });

    it('rejects an invalid stored fingerprint', () => {

        const service = createService();

        expectInternalError(
            () => service.matchesFingerprint(
                'tenant-1',
                validInput,
                'invalid-fingerprint',
                1,
            ),
        );
    });

    it('rejects unsupported key versions', () => {

        const service = createService();

        expectInternalError(
            () => service.fingerprintForVersion(
                'tenant-1',
                validInput,
                2,
            ),
        );
    });

    it('rejects an invalid tenant ID', () => {

        const service = createService();

        expectInternalError(
            () => service.createFingerprint(
                '',
                validInput,
            ),
        );
    });

    it.each([
        '',
        'invalid-key',
        'a'.repeat(63),
        'a'.repeat(65),
        'z'.repeat(64),
    ])('rejects invalid fingerprint configuration', (key) => {

        expect(
            () => createService(key),
        ).toThrow(
            'Invalid reservation fingerprint key.',
        );
    });

    it('rejects missing fingerprint configuration', () => {

        vi.stubEnv(
            'RESERVATION_IDEMPOTENCY_FINGERPRINT_KEY_V1',
            undefined,
        );

        try {
            const config = new ConfigService();

            expect(
                () => new ReservationRequestFingerprintService(
                    config,
                ),
            ).toThrow();

        } finally {
            vi.unstubAllEnvs();
        }
    });
});