import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

import {
    createQuoteToken,
} from '../pricing/quote-token.js';

import type {
    QuoteReservationData,
    QuotePriceData,
} from '../pricing/quote-token.js';

import {
    verifyReservationQuoteIdentity,
    assertReservationQuotePrice,
} from './reservation-quote-validation.js';


describe('Reservation quote validation', () => {

    const identity: QuoteReservationData = {
        tenantId: 'tenant-1',
        vehicleId: 'vehicle-1',
        pickupLocationId: 'location-1',
        returnLocationId: 'location-2',

        pickupAt: '2027-02-01T10:00:00.000Z',
        returnAt: '2027-02-03T10:00:00.000Z',

        extras: [
            {
                extraServiceId: 'extra-1',
                quantity: 2,
            },
            {
                extraServiceId: 'extra-2',
                quantity: 1,
            },
        ],
    };

    const price: QuotePriceData = {
        rentalDays: 2,
        dailyPrice: '1000.00',
        vehicleTotal: '2000.00',
        extrasTotal: '475.00',
        rentalTotal: '2475.00',
        depositAmount: '3000.00',
        currency: 'TRY',
    };


    function createToken(): string {

        return createQuoteToken({
            ...identity,
            ...price,
        });
    }


    beforeEach(() => {

        vi.useFakeTimers();

        vi.setSystemTime(
            new Date('2027-01-10T10:00:00.000Z'),
        );

        vi.stubEnv(
            'QUOTE_TOKEN_SECRET',
            '0123456789abcdef'.repeat(4),
        );
    });


    afterEach(() => {

        vi.useRealTimers();

        vi.unstubAllEnvs();
    });


    describe('verifyReservationQuoteIdentity', () => {

        it('accepts a valid matching quote token', () => {

            const payload =
                verifyReservationQuoteIdentity(
                    createToken(),
                    identity,
                );

            expect(payload.tenantId)
                .toBe(identity.tenantId);

            expect(payload.vehicleId)
                .toBe(identity.vehicleId);

            expect(payload.rentalTotal)
                .toBe(price.rentalTotal);
        });


        it.each([
            { tenantId: 'tenant-2' },

            { vehicleId: 'vehicle-2' },

            { pickupLocationId: 'location-3' },

            { returnLocationId: 'location-4' },

            {
                pickupAt:
                    '2027-02-01T11:00:00.000Z',
            },

            {
                returnAt:
                    '2027-02-04T10:00:00.000Z',
            },

        ] satisfies Array<
            Partial<QuoteReservationData>
        >)(
            'rejects changed reservation fields: %o',
            (patch) => {

                expect(() =>
                    verifyReservationQuoteIdentity(
                        createToken(),
                        {
                            ...identity,
                            ...patch,
                        },
                    ),
                ).toThrow(
                    new PublicApiException(
                        PublicErrorCode.VALIDATION_ERROR,
                    ),
                );
            },
        );


        it('accepts identical extras in a different order', () => {

            expect(() =>
                verifyReservationQuoteIdentity(
                    createToken(),
                    {
                        ...identity,
                        extras: [
                            ...identity.extras,
                        ].reverse(),
                    },
                ),
            ).not.toThrow();
        });


        it('rejects changed extra quantities', () => {

            expect(() =>
                verifyReservationQuoteIdentity(
                    createToken(),
                    {
                        ...identity,
                        extras: [
                            {
                                extraServiceId: 'extra-1',
                                quantity: 3,
                            },
                            {
                                extraServiceId: 'extra-2',
                                quantity: 1,
                            },
                        ],
                    },
                ),
            ).toThrow(
                new PublicApiException(
                    PublicErrorCode.VALIDATION_ERROR,
                ),
            );
        });


        it('rejects removed extra services', () => {

            expect(() =>
                verifyReservationQuoteIdentity(
                    createToken(),
                    {
                        ...identity,
                        extras: [],
                    },
                ),
            ).toThrow(
                new PublicApiException(
                    PublicErrorCode.VALIDATION_ERROR,
                ),
            );
        });


        it('rejects duplicate extras', () => {

            expect(() =>
                verifyReservationQuoteIdentity(
                    createToken(),
                    {
                        ...identity,
                        extras: [
                            {
                                extraServiceId: 'extra-1',
                                quantity: 2,
                            },
                            {
                                extraServiceId: 'extra-1',
                                quantity: 1,
                            },
                        ],
                    },
                ),
            ).toThrow(
                new PublicApiException(
                    PublicErrorCode.VALIDATION_ERROR,
                ),
            );
        });


        it.each([
            '',
            'invalid-token',
            'invalid.payload.signature',
        ])(
            'rejects malformed quote token: %s',
            (token) => {

                expect(() =>
                    verifyReservationQuoteIdentity(
                        token,
                        identity,
                    ),
                ).toThrow(
                    new PublicApiException(
                        PublicErrorCode.VALIDATION_ERROR,
                    ),
                );
            },
        );


        it('rejects a token with a modified signature', () => {

            const [payload, signature] =
                createToken().split('.');

            const replacement =
                signature[0] === 'A' ? 'B' : 'A';

            const modifiedToken =
                `${payload}.${replacement}${signature.slice(1)}`;

            expect(() =>
                verifyReservationQuoteIdentity(
                    modifiedToken,
                    identity,
                ),
            ).toThrow(
                new PublicApiException(
                    PublicErrorCode.VALIDATION_ERROR,
                ),
            );
        });


        it('rejects a token at its exact expiration time', () => {

            const token = createToken();

            vi.advanceTimersByTime(
                10 * 60 * 1000,
            );

            expect(() =>
                verifyReservationQuoteIdentity(
                    token,
                    identity,
                ),
            ).toThrow(
                new PublicApiException(
                    PublicErrorCode.VALIDATION_ERROR,
                ),
            );
        });


        it('does not convert missing server configuration into a validation error', () => {

            const token = createToken();

            vi.stubEnv(
                'QUOTE_TOKEN_SECRET',
                undefined,
            );

            expect(() =>
                verifyReservationQuoteIdentity(
                    token,
                    identity,
                ),
            ).toThrow(
                'QUOTE_TOKEN_SECRET must contain at least 32 bytes',
            );
        });
    });


    describe('assertReservationQuotePrice', () => {

        it('accepts unchanged quote prices', () => {

            const payload =
                verifyReservationQuoteIdentity(
                    createToken(),
                    identity,
                );

            expect(() =>
                assertReservationQuotePrice(
                    payload,
                    price,
                ),
            ).not.toThrow();
        });


        it.each([
            { rentalDays: 3 },

            { dailyPrice: '1100.00' },

            { vehicleTotal: '2200.00' },

            { extrasTotal: '500.00' },

            { rentalTotal: '2500.00' },

            { depositAmount: '3500.00' },

            { depositAmount: null },

            { currency: 'EUR' },

        ] satisfies Array<
            Partial<QuotePriceData>
        >)(
            'rejects changed pricing fields: %o',
            (patch) => {

                const payload =
                    verifyReservationQuoteIdentity(
                        createToken(),
                        identity,
                    );

                expect(() =>
                    assertReservationQuotePrice(
                        payload,
                        {
                            ...price,
                            ...patch,
                        },
                    ),
                ).toThrow(
                    new PublicApiException(
                        PublicErrorCode.PRICE_CHANGED,
                    ),
                );
            },
        );
    });
});