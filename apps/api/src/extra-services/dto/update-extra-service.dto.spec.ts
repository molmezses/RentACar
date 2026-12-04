import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BadRequestException } from '@nestjs/common';

import {
    UpdateExtraServiceDto,
    assertNonEmptyExtraServiceUpdate,
} from './update-extra-service.dto.js';

describe('UpdateExtraServiceDto', () => {

    async function getErrors(body: Record<string, unknown>) {
        const dto = plainToInstance(UpdateExtraServiceDto, body);

        return validate(dto, {
            whitelist: true,
            forbidNonWhitelisted: true,
        });
    }

    // Partial updates

    it('accepts an empty DTO at validation level', async () => {
        expect(await getErrors({})).toHaveLength(0);
    });

    it.each([
        { name: 'Updated Baby Seat' },
        { description: 'Updated description' },
        { pricingType: 'FIXED' },
        { price: '250.00' },
        { currency: 'TRY' },
        { maxQuantity: 5 },
        { isActive: false },
    ])('accepts partial update: %j', async (body) => {
        expect(await getErrors(body)).toHaveLength(0);
    });

    it('accepts updating all mutable fields', async () => {
        expect(await getErrors({
            name: 'Navigation',
            description: 'GPS navigation',
            pricingType: 'FIXED',
            price: '200.00',
            currency: 'TRY',
            maxQuantity: 3,
            isActive: false,
        })).toHaveLength(0);
    });

    it('does not assign defaults to omitted fields', () => {
        const dto = plainToInstance(UpdateExtraServiceDto, {
            name: 'Navigation',
        });

        expect(dto.maxQuantity).toBeUndefined();
        expect(dto.isActive).toBeUndefined();
        expect(dto.price).toBeUndefined();
        expect(dto.currency).toBeUndefined();
        expect(dto.pricingType).toBeUndefined();
        expect(dto.description).toBeUndefined();
    });

    // Transformation

    it('trims the updated name', async () => {
        const dto = plainToInstance(UpdateExtraServiceDto, {
            name: '  Navigation  ',
        });

        expect(dto.name).toBe('Navigation');
        expect(await validate(dto)).toHaveLength(0);
    });

    it('trims the updated description', async () => {
        const dto = plainToInstance(UpdateExtraServiceDto, {
            description: '  GPS navigation  ',
        });

        expect(dto.description).toBe('GPS navigation');
        expect(await validate(dto)).toHaveLength(0);
    });

    // Null validation

    it('accepts null description', async () => {
        expect(await getErrors({
            description: null,
        })).toHaveLength(0);
    });

    it.each([
        'name',
        'pricingType',
        'price',
        'currency',
        'maxQuantity',
        'isActive',
    ])('rejects null for %s', async (field) => {
        const errors = await getErrors({
            [field]: null,
        });

        expect(errors.some(
            error => error.property === field,
        )).toBe(true);
    });

    // Decimal validation

    it.each([
        '0',
        '0.00',
        '150',
        '150.5',
        '150.00',
        '9999999999.99',
    ])('accepts valid updated price: %s', async (price) => {
        expect(await getErrors({ price })).toHaveLength(0);
    });

    it.each([
        '-1',
        '-150.00',
        '150.123',
        '10000000000.00',
        '1e3',
        'abc',
        '',
        150,
        true,
    ])('rejects invalid updated price: %s', async (price) => {
        const errors = await getErrors({ price });

        expect(errors.some(
            error => error.property === 'price',
        )).toBe(true);
    });

    // Quantity validation

    it.each([
        1,
        5,
        2147483647,
    ])('accepts valid updated quantity: %s', async (maxQuantity) => {
        expect(await getErrors({
            maxQuantity,
        })).toHaveLength(0);
    });

    it.each([
        0,
        -1,
        2.5,
        2147483648,
        '5',
        true,
    ])('rejects invalid updated quantity: %s', async (maxQuantity) => {
        const errors = await getErrors({ maxQuantity });

        expect(errors.some(
            error => error.property === 'maxQuantity',
        )).toBe(true);
    });

    // Other field validation

    it.each([
        ['name', ''],
        ['name', '   '],
        ['name', 123],
        ['name', 'a'.repeat(121)],
        ['description', 'a'.repeat(501)],
        ['description', 123],
        ['pricingType', 'INVALID'],
        ['currency', 'INVALID'],
        ['isActive', 'false'],
        ['isActive', 'true'],
        ['isActive', 0],
        ['isActive', 1],
    ])('rejects invalid %s: %s', async (field, value) => {
        const errors = await getErrors({
            [field]: value,
        });

        expect(errors.some(
            error => error.property === field,
        )).toBe(true);
    });

    // Immutable fields

    it.each([
        ['id', 'fake-id'],
        ['tenantId', 'another-tenant'],
        ['deletedAt', null],
        ['createdAt', '2026-12-04T10:00:00.000Z'],
        ['updatedAt', '2026-12-04T10:00:00.000Z'],
        ['reservationExtras', []],
        ['unknownField', 'invalid'],
    ])('rejects immutable or unsupported field: %s', async (field, value) => {
        const errors = await getErrors({
            [field]: value,
        });

        expect(errors.some(
            error => error.property === field,
        )).toBe(true);
    });
});

describe('assertNonEmptyExtraServiceUpdate', () => {

    it('rejects an empty update', () => {
        const dto = new UpdateExtraServiceDto();

        expect(() =>
            assertNonEmptyExtraServiceUpdate(dto),
        ).toThrow(BadRequestException);
    });

    it('rejects an empty plain object', () => {
        expect(() =>
            assertNonEmptyExtraServiceUpdate({}),
        ).toThrow(BadRequestException);
    });

    it('rejects fields containing only undefined', () => {
        expect(() =>
            assertNonEmptyExtraServiceUpdate({
                name: undefined,
                price: undefined,
                isActive: undefined,
            }),
        ).toThrow(BadRequestException);
    });

    it('returns the expected error message', () => {
        expect(() =>
            assertNonEmptyExtraServiceUpdate({}),
        ).toThrow(
            'At least one extra service field must be provided.',
        );
    });

    it('accepts a name update', () => {
        expect(() =>
            assertNonEmptyExtraServiceUpdate({
                name: 'Navigation',
            }),
        ).not.toThrow();
    });

    it('accepts a zero price update', () => {
        expect(() =>
            assertNonEmptyExtraServiceUpdate({
                price: '0.00',
            }),
        ).not.toThrow();
    });

    it('accepts false active status', () => {
        expect(() =>
            assertNonEmptyExtraServiceUpdate({
                isActive: false,
            }),
        ).not.toThrow();
    });

    it('accepts clearing the description', () => {
        expect(() =>
            assertNonEmptyExtraServiceUpdate({
                description: null,
            }),
        ).not.toThrow();
    });

    it('accepts an empty description', () => {
        expect(() =>
            assertNonEmptyExtraServiceUpdate({
                description: '',
            }),
        ).not.toThrow();
    });

    it('accepts multiple updated fields', () => {
        expect(() =>
            assertNonEmptyExtraServiceUpdate({
                name: 'Navigation',
                price: '200.00',
                maxQuantity: 2,
                isActive: false,
            }),
        ).not.toThrow();
    });
});