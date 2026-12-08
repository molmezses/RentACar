import { describe, expect, it } from 'vitest';

import {
    Prisma,
    type ExtraService,
} from '../../generated/prisma/client.js';

import {
    ExtraServicePricingType,
    VehicleCurrency,
} from '../../generated/prisma/enums.js';

import {
    toPublicExtraServiceResponse,
} from './public-extra-service-response.mapper.js';

describe('toPublicExtraServiceResponse', () => {
    const extraService: ExtraService = {
        id: 'extra-123',
        tenantId: 'tenant-123',
        name: 'Baby Seat',
        description: 'Child safety seat.',
        pricingType: ExtraServicePricingType.PER_DAY,
        price: new Prisma.Decimal('150.00'),
        currency: VehicleCurrency.TRY,
        maxQuantity: 2,
        isActive: true,
        deletedAt: null,
        createdAt: new Date('2026-12-01T10:00:00Z'),
        updatedAt: new Date('2026-12-02T10:00:00Z'),
    };

    it('maps all public extra service fields correctly', () => {
        expect(
            toPublicExtraServiceResponse(extraService),
        ).toEqual({
            id: 'extra-123',
            name: 'Baby Seat',
            description: 'Child safety seat.',
            pricingType: ExtraServicePricingType.PER_DAY,
            price: '150.00',
            currency: VehicleCurrency.TRY,
            maxQuantity: 2,
        });
    });

    it('returns exactly seven public fields', () => {
        expect(
            Object.keys(
                toPublicExtraServiceResponse(extraService),
            ).sort(),
        ).toEqual([
            'currency',
            'description',
            'id',
            'maxQuantity',
            'name',
            'price',
            'pricingType',
        ]);
    });

    it('does not expose private or internal fields', () => {
        const result = toPublicExtraServiceResponse(extraService);

        expect(result).not.toHaveProperty('tenantId');
        expect(result).not.toHaveProperty('isActive');
        expect(result).not.toHaveProperty('deletedAt');
        expect(result).not.toHaveProperty('createdAt');
        expect(result).not.toHaveProperty('updatedAt');
    });

    it('preserves a null description', () => {
        const result = toPublicExtraServiceResponse({
            ...extraService,
            description: null,
        });

        expect(result.description).toBeNull();
        expect(result).toHaveProperty('description');
    });

    it.each([
        ['0', '0.00'],
        ['0.01', '0.01'],
        ['0.10', '0.10'],
        ['1', '1.00'],
        ['150', '150.00'],
        ['150.5', '150.50'],
        ['150.99', '150.99'],
        ['9999999999.99', '9999999999.99'],
    ])('formats Decimal price %s as %s', (input, expected) => {
        const result = toPublicExtraServiceResponse({
            ...extraService,
            price: new Prisma.Decimal(input),
        });

        expect(result.price).toBe(expected);
        expect(typeof result.price).toBe('string');
    });

    it.each([
        ExtraServicePricingType.PER_DAY,
        ExtraServicePricingType.FIXED,
    ])('preserves pricing type %s', (pricingType) => {
        const result = toPublicExtraServiceResponse({
            ...extraService,
            pricingType,
        });

        expect(result.pricingType).toBe(pricingType);
    });

    it('preserves the currency', () => {
        for (const currency of Object.values(VehicleCurrency)) {
            const result = toPublicExtraServiceResponse({
                ...extraService,
                currency,
            });

            expect(result.currency).toBe(currency);
        }
    });

    it('preserves the minimum selectable quantity', () => {
        const result = toPublicExtraServiceResponse({
            ...extraService,
            maxQuantity: 1,
        });

        expect(result.maxQuantity).toBe(1);
    });

    it('preserves the maximum supported integer quantity', () => {
        const result = toPublicExtraServiceResponse({
            ...extraService,
            maxQuantity: 2147483647,
        });

        expect(result.maxQuantity).toBe(2147483647);
    });

    it('does not mutate the original extra service', () => {
        const original = Object.freeze({ ...extraService });

        toPublicExtraServiceResponse(original);

        expect(original).toEqual(extraService);
        expect(original.price.toString()).toBe('150');
    });
});