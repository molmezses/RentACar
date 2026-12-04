import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import {
    ListExtraServicesQueryDto,
} from './list-extra-services-query.dto.js';

describe('ListExtraServicesQueryDto', () => {

    async function getErrors(query: Record<string, unknown>) {
        const dto = plainToInstance(
            ListExtraServicesQueryDto,
            query,
        );

        return validate(dto, {
            whitelist: true,
            forbidNonWhitelisted: true,
        });
    }

    // Default values

    it('accepts an empty query', async () => {
        expect(await getErrors({})).toHaveLength(0);
    });

    it('assigns default pagination values', () => {
        const dto = plainToInstance(
            ListExtraServicesQueryDto,
            {},
        );

        expect(dto.page).toBe(1);
        expect(dto.limit).toBe(20);
    });

    it('assigns default sorting values', () => {
        const dto = plainToInstance(
            ListExtraServicesQueryDto,
            {},
        );

        expect(dto.sortBy).toBe('createdAt');
        expect(dto.sortOrder).toBe('desc');
    });

    it('leaves optional filters undefined', () => {
        const dto = plainToInstance(
            ListExtraServicesQueryDto,
            {},
        );

        expect(dto.search).toBeUndefined();
        expect(dto.pricingType).toBeUndefined();
        expect(dto.currency).toBeUndefined();
        expect(dto.isActive).toBeUndefined();
    });

    // Transformation

    it('converts pagination strings into numbers', async () => {
        const dto = plainToInstance(
            ListExtraServicesQueryDto,
            {
                page: '2',
                limit: '50',
            },
        );

        expect(dto.page).toBe(2);
        expect(dto.limit).toBe(50);
        expect(await validate(dto)).toHaveLength(0);
    });

    it('trims the search value', async () => {
        const dto = plainToInstance(
            ListExtraServicesQueryDto,
            {
                search: '  Baby Seat  ',
            },
        );

        expect(dto.search).toBe('Baby Seat');
        expect(await validate(dto)).toHaveLength(0);
    });

    it.each([
        ['true', true],
        ['false', false],
    ])('transforms %s into boolean %s', async (input, expected) => {
        const dto = plainToInstance(
            ListExtraServicesQueryDto,
            {
                isActive: input,
            },
        );

        expect(dto.isActive).toBe(expected);
        expect(await validate(dto)).toHaveLength(0);
    });

    // Page validation

    it.each([
        '1',
        '2',
        '99999',
        '100000',
    ])('accepts valid page: %s', async (page) => {
        expect(await getErrors({ page })).toHaveLength(0);
    });

    it.each([
        '0',
        '-1',
        '1.5',
        '100001',
        'abc',
        '',
        ' ',
        null,
        'Infinity',
    ])('rejects invalid page: %s', async (page) => {
        const errors = await getErrors({ page });

        expect(errors.some(
            error => error.property === 'page',
        )).toBe(true);
    });

    // Limit validation

    it.each([
        '1',
        '20',
        '50',
        '100',
    ])('accepts valid limit: %s', async (limit) => {
        expect(await getErrors({ limit })).toHaveLength(0);
    });

    it.each([
        '0',
        '-1',
        '2.5',
        '101',
        '1000',
        'abc',
        '',
        ' ',
        null,
        'Infinity',
    ])('rejects invalid limit: %s', async (limit) => {
        const errors = await getErrors({ limit });

        expect(errors.some(
            error => error.property === 'limit',
        )).toBe(true);
    });

    // Search validation

    it.each([
        '',
        'Baby Seat',
        'Navigation',
        'a'.repeat(100),
    ])('accepts valid search: %s', async (search) => {
        expect(await getErrors({ search })).toHaveLength(0);
    });

    it.each([
        123,
        true,
        {},
        ['Baby Seat'],
        'a'.repeat(101),
    ])('rejects invalid search: %s', async (search) => {
        const errors = await getErrors({ search });

        expect(errors.some(
            error => error.property === 'search',
        )).toBe(true);
    });

    // Pricing type validation

    it.each([
        'PER_DAY',
        'FIXED',
    ])('accepts pricing type: %s', async (pricingType) => {
        expect(await getErrors({
            pricingType,
        })).toHaveLength(0);
    });

    it.each([
        'INVALID',
        'per_day',
        'fixed',
        '',
        123,
    ])('rejects invalid pricing type: %s', async (pricingType) => {
        const errors = await getErrors({ pricingType });

        expect(errors.some(
            error => error.property === 'pricingType',
        )).toBe(true);
    });

    // Currency validation

    it('accepts TRY currency', async () => {
        expect(await getErrors({
            currency: 'TRY',
        })).toHaveLength(0);
    });

    it.each([
        'INVALID',
        'try',
        '',
        123,
    ])('rejects invalid currency: %s', async (currency) => {
        const errors = await getErrors({ currency });

        expect(errors.some(
            error => error.property === 'currency',
        )).toBe(true);
    });

    // Active status validation

    it.each([
        true,
        false,
        'true',
        'false',
    ])('accepts valid active status: %s', async (isActive) => {
        expect(await getErrors({ isActive })).toHaveLength(0);
    });

    it.each([
        'TRUE',
        'FALSE',
        'hello',
        '0',
        '1',
        '',
        0,
        1,
        null,
        {},
        ['true'],
    ])('rejects invalid active status: %s', async (isActive) => {
        const errors = await getErrors({ isActive });

        expect(errors.some(
            error => error.property === 'isActive',
        )).toBe(true);
    });

    // Sorting field validation

    it.each([
        'name',
        'price',
        'createdAt',
    ])('accepts sortBy: %s', async (sortBy) => {
        expect(await getErrors({ sortBy })).toHaveLength(0);
    });

    it.each([
        'id',
        'tenantId',
        'deletedAt',
        'updatedAt',
        'INVALID',
        '',
        null,
    ])('rejects invalid sortBy: %s', async (sortBy) => {
        const errors = await getErrors({ sortBy });

        expect(errors.some(
            error => error.property === 'sortBy',
        )).toBe(true);
    });

    // Sorting order validation

    it.each([
        'asc',
        'desc',
    ])('accepts sortOrder: %s', async (sortOrder) => {
        expect(await getErrors({
            sortOrder,
        })).toHaveLength(0);
    });

    it.each([
        'ASC',
        'DESC',
        'INVALID',
        '',
        null,
    ])('rejects invalid sortOrder: %s', async (sortOrder) => {
        const errors = await getErrors({ sortOrder });

        expect(errors.some(
            error => error.property === 'sortOrder',
        )).toBe(true);
    });

    // Combined filters

    it('accepts all supported query parameters together', async () => {
        expect(await getErrors({
            page: '2',
            limit: '50',
            search: 'Baby Seat',
            pricingType: 'PER_DAY',
            currency: 'TRY',
            isActive: 'false',
            sortBy: 'price',
            sortOrder: 'asc',
        })).toHaveLength(0);
    });

    // Security

    it.each([
        ['tenantId', 'another-tenant'],
        ['id', 'fake-id'],
        ['deletedAt', null],
        ['includeDeleted', true],
        ['unknownField', 'invalid'],
    ])('rejects unsupported query parameter: %s', async (field, value) => {
        const errors = await getErrors({
            [field]: value,
        });

        expect(errors.some(
            error => error.property === field,
        )).toBe(true);
    });
});