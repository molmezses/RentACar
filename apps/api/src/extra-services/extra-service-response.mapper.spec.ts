import { describe, expect, it } from 'vitest';

import {
    Prisma,
    ExtraServicePricingType,
    VehicleCurrency,
    type ExtraService,
} from '../../generated/prisma/client.js';

import {
    toTenantExtraServiceResponse,
} from './extra-service-response.mapper.js';

describe('toTenantExtraServiceResponse', () => {

    const extraService: ExtraService = {
        id: 'extra-123',
        tenantId: 'tenant-123',
        name: 'Baby Seat',
        description: 'Child safety seat',
        pricingType: ExtraServicePricingType.PER_DAY,
        price: new Prisma.Decimal('150.00'),
        currency: VehicleCurrency.TRY,
        maxQuantity: 2,
        isActive: true,
        deletedAt: null,
        createdAt: new Date('2026-12-04T10:00:00.000Z'),
        updatedAt: new Date('2026-12-04T11:00:00.000Z'),
    };

    // Field mapping

    it('maps all expected response fields', () => {
        expect(toTenantExtraServiceResponse(extraService))
            .toEqual({
                id: 'extra-123',
                name: 'Baby Seat',
                description: 'Child safety seat',
                pricingType: 'PER_DAY',
                price: '150.00',
                currency: 'TRY',
                maxQuantity: 2,
                isActive: true,
                createdAt: '2026-12-04T10:00:00.000Z',
                updatedAt: '2026-12-04T11:00:00.000Z',
            });
    });

    // Decimal conversion

    it.each([
        ['150', '150.00'],
        ['150.5', '150.50'],
        ['150.55', '150.55'],
        ['0', '0.00'],
        ['0.01', '0.01'],
        ['0.1', '0.10'],
        ['9999999999.99', '9999999999.99'],
    ])('converts Decimal %s into %s', (input, expected) => {
        const result = toTenantExtraServiceResponse({
            ...extraService,
            price: new Prisma.Decimal(input),
        });

        expect(result.price).toBe(expected);
        expect(typeof result.price).toBe('string');
    });

    // Date conversion

    it('converts createdAt into an ISO string', () => {
        const result = toTenantExtraServiceResponse(extraService);

        expect(result.createdAt).toBe(
            '2026-12-04T10:00:00.000Z',
        );
    });

    it('converts updatedAt into an ISO string', () => {
        const result = toTenantExtraServiceResponse(extraService);

        expect(result.updatedAt).toBe(
            '2026-12-04T11:00:00.000Z',
        );
    });

    // Nullable fields

    it('preserves null description', () => {
        const result = toTenantExtraServiceResponse({
            ...extraService,
            description: null,
        });

        expect(result.description).toBeNull();
    });

    it('preserves empty description', () => {
        const result = toTenantExtraServiceResponse({
            ...extraService,
            description: '',
        });

        expect(result.description).toBe('');
    });

    // Pricing type and active status

    it('preserves FIXED pricing type', () => {
        const result = toTenantExtraServiceResponse({
            ...extraService,
            pricingType: ExtraServicePricingType.FIXED,
        });

        expect(result.pricingType).toBe('FIXED');
    });

    it('preserves inactive status', () => {
        const result = toTenantExtraServiceResponse({
            ...extraService,
            isActive: false,
        });

        expect(result.isActive).toBe(false);
    });

    it('preserves maximum quantity', () => {
        const result = toTenantExtraServiceResponse({
            ...extraService,
            maxQuantity: 5,
        });

        expect(result.maxQuantity).toBe(5);
    });

    // Security

    it('does not expose tenantId', () => {
        const result = toTenantExtraServiceResponse(extraService);

        expect(result).not.toHaveProperty('tenantId');
    });

    it('does not expose deletedAt', () => {
        const result = toTenantExtraServiceResponse(extraService);

        expect(result).not.toHaveProperty('deletedAt');
    });

    it('does not expose a non-null deletedAt', () => {
        const result = toTenantExtraServiceResponse({
            ...extraService,
            deletedAt: new Date('2026-12-04T12:00:00.000Z'),
        });

        expect(result).not.toHaveProperty('deletedAt');
    });

    it('does not expose unexpected internal fields', () => {
        const record = {
            ...extraService,
            internalSecret: 'private-value',
        };

        const result = toTenantExtraServiceResponse(record);

        expect(result).not.toHaveProperty('internalSecret');
    });

    it('returns exactly the expected response keys', () => {
        const result = toTenantExtraServiceResponse(extraService);

        expect(Object.keys(result).sort()).toEqual([
            'id',
            'name',
            'description',
            'pricingType',
            'price',
            'currency',
            'maxQuantity',
            'isActive',
            'createdAt',
            'updatedAt',
        ].sort());
    });

    it('does not mutate the original record', () => {
        const originalPrice = extraService.price;
        const originalDate = extraService.createdAt;

        toTenantExtraServiceResponse(extraService);

        expect(extraService.price).toBe(originalPrice);
        expect(extraService.createdAt).toBe(originalDate);
        expect(extraService.tenantId).toBe('tenant-123');
    });
});