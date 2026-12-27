import { describe, expect, it } from 'vitest';

import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import {
    CreateReservationDto,
} from './create-reservation.dto.js';

import {
    ReservationCustomerDto,
} from './reservation-customer.dto.js';

import {
    QuoteExtraSelectionDto,
} from '../../pricing/dto/quote-extra-selection.dto.js';

describe('CreateReservationDto', () => {

    const validInput = {
        vehicleId: 'vehicle-123',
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
    };

    const validExtra = {
        extraServiceId: 'extra-1',
        quantity: 2,
    };

    function validateInput(
        input: Record<string, unknown>,
    ) {
        const dto = plainToInstance(
            CreateReservationDto,
            input,
        );

        return validateSync(dto, {
            whitelist: true,
            forbidNonWhitelisted: true,
        });
    }

    it('accepts a valid reservation request', () => {
        expect(
            validateInput(validInput),
        ).toHaveLength(0);
    });

    it('accepts valid optional fields', () => {
        expect(
            validateInput({
                ...validInput,
                flightNumber: 'TK1234',
                extras: [validExtra],
            }),
        ).toHaveLength(0);
    });

    it('accepts an empty extras array', () => {
        expect(
            validateInput({
                ...validInput,
                extras: [],
            }),
        ).toHaveLength(0);
    });

    it('transforms customer into ReservationCustomerDto', () => {
        const dto = plainToInstance(
            CreateReservationDto,
            validInput,
        );

        expect(dto.customer).toBeInstanceOf(
            ReservationCustomerDto,
        );
    });

    it('transforms extras into QuoteExtraSelectionDto', () => {
        const dto = plainToInstance(
            CreateReservationDto,
            {
                ...validInput,
                extras: [validExtra],
            },
        );

        expect(dto.extras?.[0]).toBeInstanceOf(
            QuoteExtraSelectionDto,
        );
    });

    it('normalizes nested customer information', () => {
        const dto = plainToInstance(
            CreateReservationDto,
            {
                ...validInput,
                customer: {
                    ...validInput.customer,
                    firstName: '  Ahmet  ',
                    email: '  AHMET@EXAMPLE.COM  ',
                    phone: '+90 (555) 111-22-33',
                },
            },
        );

        expect(dto.customer.firstName).toBe('Ahmet');
        expect(dto.customer.email).toBe('ahmet@example.com');
        expect(dto.customer.phone).toBe('+905551112233');

        expect(validateSync(dto)).toHaveLength(0);
    });

    it('trims flight number', () => {
        const dto = plainToInstance(
            CreateReservationDto,
            {
                ...validInput,
                flightNumber: '  TK1234  ',
            },
        );

        expect(dto.flightNumber).toBe('TK1234');
        expect(validateSync(dto)).toHaveLength(0);
    });

    it.each([
        'vehicleId',
        'pickupLocationId',
        'returnLocationId',
        'pickupAt',
        'returnAt',
        'customer',
        'quoteToken',
    ])('rejects missing %s', (field) => {

        const input: Record<string, unknown> = {
            ...validInput,
        };

        delete input[field];

        expect(
            validateInput(input).map(
                (error) => error.property,
            ),
        ).toContain(field);
    });

    it.each([
        ['vehicleId', ''],
        ['vehicleId', '   '],
        ['vehicleId', 123],
        ['vehicleId', 'a'.repeat(129)],
        ['pickupLocationId', ''],
        ['pickupLocationId', null],
        ['pickupLocationId', 'a'.repeat(129)],
        ['returnLocationId', ''],
        ['returnLocationId', '   '],
        ['returnLocationId', 'a'.repeat(129)],
        ['pickupAt', ''],
        ['pickupAt', '   '],
        ['pickupAt', 'a'.repeat(65)],
        ['returnAt', null],
        ['returnAt', ''],
        ['returnAt', 'a'.repeat(65)],
        ['quoteToken', ''],
        ['quoteToken', '   '],
        ['quoteToken', null],
        ['quoteToken', 123],
        ['quoteToken', 'a'.repeat(8193)],
        ['flightNumber', ''],
        ['flightNumber', '   '],
        ['flightNumber', null],
        ['flightNumber', 123],
        ['flightNumber', 'a'.repeat(33)],
    ] as const)(
        'rejects invalid %s',
        (field, value) => {

            expect(
                validateInput({
                    ...validInput,
                    [field]: value,
                }).map((error) => error.property),
            ).toContain(field);
        },
    );

    it.each([
        null,
        'customer',
        123,
        [],
        {},
    ])('rejects invalid customer object: %o', (customer) => {
        expect(
            validateInput({
                ...validInput,
                customer,
            }).map((error) => error.property),
        ).toContain('customer');
    });

    it('rejects invalid nested email', () => {
        expect(
            validateInput({
                ...validInput,
                customer: {
                    ...validInput.customer,
                    email: 'invalid-email',
                },
            }).map((error) => error.property),
        ).toContain('customer');
    });

    it('rejects unknown customer fields', () => {
        expect(
            validateInput({
                ...validInput,
                customer: {
                    ...validInput.customer,
                    tenantId: 'another-tenant',
                },
            }).map((error) => error.property),
        ).toContain('customer');
    });

    it.each([
        null,
        {},
        'extras',
        123,
        [null],
        [123],
        ['extra'],
        [[]],
    ])('rejects invalid extras: %o', (extras) => {
        expect(
            validateInput({
                ...validInput,
                extras,
            }).map((error) => error.property),
        ).toContain('extras');
    });

    it.each([
        0,
        -1,
        1.5,
        1001,
        '2',
        null,
    ])('rejects invalid extra quantity: %o', (quantity) => {
        expect(
            validateInput({
                ...validInput,
                extras: [
                    {
                        ...validExtra,
                        quantity,
                    },
                ],
            }).map((error) => error.property),
        ).toContain('extras');
    });

    it('rejects more than 20 extra selections', () => {

        const extras = Array.from(
            { length: 21 },
            (_, index) => ({
                extraServiceId: `extra-${index}`,
                quantity: 1,
            }),
        );

        expect(
            validateInput({
                ...validInput,
                extras,
            }).map((error) => error.property),
        ).toContain('extras');
    });

    it('accepts exactly 20 extra selections', () => {

        const extras = Array.from(
            { length: 20 },
            (_, index) => ({
                extraServiceId: `extra-${index}`,
                quantity: 1,
            }),
        );

        expect(
            validateInput({
                ...validInput,
                extras,
            }),
        ).toHaveLength(0);
    });

    it('rejects duplicate extra service IDs', () => {
        expect(
            validateInput({
                ...validInput,
                extras: [
                    {
                        extraServiceId: 'extra-1',
                        quantity: 1,
                    },
                    {
                        extraServiceId: 'extra-1',
                        quantity: 2,
                    },
                ],
            }).map((error) => error.property),
        ).toContain('extras');
    });

    it('accepts different extra service IDs', () => {
        expect(
            validateInput({
                ...validInput,
                extras: [
                    {
                        extraServiceId: 'extra-1',
                        quantity: 1,
                    },
                    {
                        extraServiceId: 'extra-2',
                        quantity: 1,
                    },
                ],
            }),
        ).toHaveLength(0);
    });

    it('rejects unknown fields inside extras', () => {
        expect(
            validateInput({
                ...validInput,
                extras: [
                    {
                        ...validExtra,
                        price: '0.01',
                    },
                ],
            }).map((error) => error.property),
        ).toContain('extras');
    });

    it.each([
        'tenantId',
        'dailyPrice',
        'rentalTotal',
        'status',
        'trackingCode',
        'customerId',
        'idempotencyKey',
    ])('rejects client-provided %s', (field) => {

        expect(
            validateInput({
                ...validInput,
                [field]: 'unauthorized-value',
            }).map((error) => error.property),
        ).toContain(field);
    });
});