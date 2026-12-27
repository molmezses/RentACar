import { describe, expect, it } from 'vitest';

import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

import {
    assertCustomerAge,
} from './validate-customer-age.js';

describe('assertCustomerAge', () => {

    function expectPublicError(
        action: () => void,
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

    it('accepts a customer older than 18', () => {
        expect(() =>
            assertCustomerAge(
                '1998-05-10',
                new Date('2026-05-10T10:00:00Z'),
                'Europe/Istanbul',
            ),
        ).not.toThrow();
    });

    it('accepts a customer exactly 18 years old', () => {
        expect(() =>
            assertCustomerAge(
                '2008-05-10',
                new Date('2026-05-10T10:00:00Z'),
                'Europe/Istanbul',
            ),
        ).not.toThrow();
    });

    it('rejects a customer one day before turning 18', () => {
        expectPublicError(
            () => assertCustomerAge(
                '2008-05-10',
                new Date('2026-05-09T10:00:00Z'),
                'Europe/Istanbul',
            ),
            PublicErrorCode.AGE_REQUIREMENT_NOT_MET,
        );
    });

    it('rejects a customer before their birthday month', () => {
        expectPublicError(
            () => assertCustomerAge(
                '2008-12-10',
                new Date('2026-11-10T10:00:00Z'),
                'Europe/Istanbul',
            ),
            PublicErrorCode.AGE_REQUIREMENT_NOT_MET,
        );
    });

    it('accepts a customer after their 18th birthday', () => {
        expect(() =>
            assertCustomerAge(
                '2008-05-10',
                new Date('2026-05-11T10:00:00Z'),
                'Europe/Istanbul',
            ),
        ).not.toThrow();
    });

    it('uses pickup location local calendar date', () => {
        expect(() =>
            assertCustomerAge(
                '2008-12-26',
                new Date('2026-12-25T22:30:00Z'),
                'Europe/Istanbul',
            ),
        ).not.toThrow();
    });

    it('rejects the same instant in a different time zone', () => {
        expectPublicError(
            () => assertCustomerAge(
                '2008-12-26',
                new Date('2026-12-25T22:30:00Z'),
                'Europe/Berlin',
            ),
            PublicErrorCode.AGE_REQUIREMENT_NOT_MET,
        );
    });

    it('rejects when local date is earlier than UTC date', () => {
        expectPublicError(
            () => assertCustomerAge(
                '2008-12-26',
                new Date('2026-12-26T01:00:00Z'),
                'America/Los_Angeles',
            ),
            PublicErrorCode.AGE_REQUIREMENT_NOT_MET,
        );
    });

    it('rejects leap day customer on February 28', () => {
        expectPublicError(
            () => assertCustomerAge(
                '2008-02-29',
                new Date('2026-02-28T10:00:00Z'),
                'Europe/Istanbul',
            ),
            PublicErrorCode.AGE_REQUIREMENT_NOT_MET,
        );
    });

    it('accepts leap day customer on March 1', () => {
        expect(() =>
            assertCustomerAge(
                '2008-02-29',
                new Date('2026-03-01T10:00:00Z'),
                'Europe/Istanbul',
            ),
        ).not.toThrow();
    });

    it.each([
        '',
        '10-05-1998',
        '1998-05-10T10:00:00Z',
        '1998-13-01',
        '1998-04-31',
        '2003-02-29',
        '2008-02-30',
        '1900-02-29',
        '0000-01-01',
    ])('rejects invalid date of birth: %s', (dateOfBirth) => {

        expectPublicError(
            () => assertCustomerAge(
                dateOfBirth,
                new Date('2026-12-25T10:00:00Z'),
                'Europe/Istanbul',
            ),
            PublicErrorCode.VALIDATION_ERROR,
        );
    });

    it('rejects a future date of birth', () => {
        expectPublicError(
            () => assertCustomerAge(
                '2027-01-01',
                new Date('2026-12-25T10:00:00Z'),
                'Europe/Istanbul',
            ),
            PublicErrorCode.VALIDATION_ERROR,
        );
    });

    it('rejects an invalid pickup date', () => {
        expectPublicError(
            () => assertCustomerAge(
                '1998-05-10',
                new Date('invalid-date'),
                'Europe/Istanbul',
            ),
            PublicErrorCode.INVALID_DATE_RANGE,
        );
    });

    it.each([
        '',
        '   ',
        'Invalid/Timezone',
    ])('rejects invalid time zone: %s', (timeZone) => {

        expectPublicError(
            () => assertCustomerAge(
                '1998-05-10',
                new Date('2026-12-25T10:00:00Z'),
                timeZone,
            ),
            PublicErrorCode.INTERNAL_ERROR,
        );
    });
});