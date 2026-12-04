import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { CreateExtraServiceDto } from './create-extra-service.dto.js';

describe('CreateExtraServiceDto', () => {
    const validBody = () => ({
        name: 'Baby Seat',
        description: 'Child safety seat',
        pricingType: 'PER_DAY',
        price: '150.00',
        currency: 'TRY',
        maxQuantity: 2,
        isActive: true,
    });

    async function getErrors(body: Record<string, unknown>) {
        const dto = plainToInstance(CreateExtraServiceDto, body);

        return validate(dto, {
            whitelist: true,
            forbidNonWhitelisted: true,
        });
    }

    // Valid requests

    it('accepts a valid request', async () => {
        expect(await getErrors(validBody())).toHaveLength(0);
    });

    it('accepts only required fields', async () => {
        expect(await getErrors({
            name: 'Baby Seat',
            pricingType: 'PER_DAY',
            price: '150.00',
            currency: 'TRY',
        })).toHaveLength(0);
    });

    it('accepts FIXED pricing type', async () => {
        expect(await getErrors({
            ...validBody(),
            pricingType: 'FIXED',
        })).toHaveLength(0);
    });

    it('trims the name', async () => {
        const dto = plainToInstance(CreateExtraServiceDto, {
            ...validBody(),
            name: '  Baby Seat  ',
        });

        expect(dto.name).toBe('Baby Seat');
        expect(await validate(dto)).toHaveLength(0);
    });

    it('trims the description', async () => {
        const dto = plainToInstance(CreateExtraServiceDto, {
            ...validBody(),
            description: '  Child safety seat  ',
        });

        expect(dto.description).toBe('Child safety seat');
        expect(await validate(dto)).toHaveLength(0);
    });

    it('accepts a null description', async () => {
        expect(await getErrors({
            ...validBody(),
            description: null,
        })).toHaveLength(0);
    });

    it('accepts an empty description', async () => {
        expect(await getErrors({
            ...validBody(),
            description: '',
        })).toHaveLength(0);
    });

    it('accepts inactive extra services', async () => {
        expect(await getErrors({
            ...validBody(),
            isActive: false,
        })).toHaveLength(0);
    });

    // Required fields

    it.each([
        'name',
        'pricingType',
        'price',
        'currency',
    ])('rejects missing required field: %s', async (field) => {
        const body: Record<string, unknown> = validBody();

        delete body[field];

        const errors = await getErrors(body);

        expect(errors.some(
            error => error.property === field,
        )).toBe(true);
    });

    // Name validation

    it.each([
        '',
        '   ',
        null,
        123,
        true,
        'a'.repeat(121),
    ])('rejects invalid name: %s', async (name) => {
        const errors = await getErrors({
            ...validBody(),
            name,
        });

        expect(errors.some(
            error => error.property === 'name',
        )).toBe(true);
    });

    it.each([1, 120])(
        'accepts name length of %s',
        async (length) => {
            expect(await getErrors({
                ...validBody(),
                name: 'a'.repeat(length),
            })).toHaveLength(0);
        },
    );

    // Description validation

    it.each([
        123,
        true,
        {},
        [],
        'a'.repeat(501),
    ])('rejects invalid description: %s', async (description) => {
        const errors = await getErrors({
            ...validBody(),
            description,
        });

        expect(errors.some(
            error => error.property === 'description',
        )).toBe(true);
    });

    it('accepts description with 500 characters', async () => {
        expect(await getErrors({
            ...validBody(),
            description: 'a'.repeat(500),
        })).toHaveLength(0);
    });

    // Valid decimal prices

    it.each([
        '0',
        '0.0',
        '0.00',
        '0.01',
        '1',
        '150',
        '150.5',
        '150.00',
        '9999999999',
        '9999999999.99',
    ])('accepts valid decimal price: %s', async (price) => {
        expect(await getErrors({
            ...validBody(),
            price,
        })).toHaveLength(0);
    });

    // Invalid decimal prices

    it.each([
        '-1',
        '-150.00',
        '-0.01',
        '150.123',
        '0.001',
        '10000000000',
        '10000000000.00',
        '9999999999.999',
        '1e3',
        '1E3',
        'NaN',
        'Infinity',
        'abc',
        '',
        ' ',
        ' 150.00 ',
        '150,00',
        '150.',
        '.50',
        '+150',
        '00150.00',
        150,
        0,
        null,
        true,
        {},
        [],
    ])('rejects invalid decimal price: %s', async (price) => {
        const errors = await getErrors({
            ...validBody(),
            price,
        });

        expect(errors.some(
            error => error.property === 'price',
        )).toBe(true);
    });

    // Pricing type validation

    it.each([
        'INVALID',
        'per_day',
        '',
        null,
        123,
    ])('rejects invalid pricing type: %s', async (pricingType) => {
        const errors = await getErrors({
            ...validBody(),
            pricingType,
        });

        expect(errors.some(
            error => error.property === 'pricingType',
        )).toBe(true);
    });

    // Currency validation

    it.each([
        'INVALID',
        'try',
        '',
        null,
        123,
    ])('rejects invalid currency: %s', async (currency) => {
        const errors = await getErrors({
            ...validBody(),
            currency,
        });

        expect(errors.some(
            error => error.property === 'currency',
        )).toBe(true);
    });

    // Quantity validation

    it.each([
        1,
        2,
        100,
        2147483647,
    ])('accepts valid quantity: %s', async (maxQuantity) => {
        expect(await getErrors({
            ...validBody(),
            maxQuantity,
        })).toHaveLength(0);
    });

    it.each([
        0,
        -1,
        2.5,
        2147483648,
        '2',
        null,
        true,
        {},
        [],
    ])('rejects invalid quantity: %s', async (maxQuantity) => {
        const errors = await getErrors({
            ...validBody(),
            maxQuantity,
        });

        expect(errors.some(
            error => error.property === 'maxQuantity',
        )).toBe(true);
    });

    // Active status validation

    it.each([
        true,
        false,
    ])('accepts boolean active status: %s', async (isActive) => {
        expect(await getErrors({
            ...validBody(),
            isActive,
        })).toHaveLength(0);
    });

    it.each([
        'true',
        'false',
        'hello',
        0,
        1,
        null,
        {},
        [],
    ])('rejects invalid active status: %s', async (isActive) => {
        const errors = await getErrors({
            ...validBody(),
            isActive,
        });

        expect(errors.some(
            error => error.property === 'isActive',
        )).toBe(true);
    });

    // Immutable and unsupported fields

    it.each([
        ['tenantId', 'another-tenant'],
        ['id', 'fake-id'],
        ['deletedAt', null],
        ['createdAt', '2026-12-04T10:00:00.000Z'],
        ['updatedAt', '2026-12-04T10:00:00.000Z'],
        ['reservationExtras', []],
        ['unknownField', 'invalid'],
    ])('rejects unsupported field: %s', async (field, value) => {
        const errors = await getErrors({
            ...validBody(),
            [field]: value,
        });

        expect(errors.some(
            error => error.property === field,
        )).toBe(true);
    });
});