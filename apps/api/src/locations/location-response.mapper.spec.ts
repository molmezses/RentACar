import { describe, expect, it } from 'vitest';
import { LocationType } from '../../generated/prisma/enums.js';
import type { Location } from '../../generated/prisma/client.js';

import { toTenantLocationResponse } from './location-response.mapper.js';

describe('toTenantLocationResponse', () => {
    const location: Location = {
        id: 'location-1',
        tenantId: 'tenant-1',
        name: 'Esenboğa Havalimanı',
        type: LocationType.AIRPORT,
        address: 'Ankara, Türkiye',
        isActive: true,
        allowsPickup: true,
        allowsReturn: true,
        deletedAt: null,
        timeZone: 'Europe/Istanbul',
        createdAt: new Date('2026-12-02T10:00:00.000Z'),
        updatedAt: new Date('2026-12-02T12:00:00.000Z'),
    };

    it('should map all response fields correctly', () => {
        const result = toTenantLocationResponse(location);

        expect(result).toEqual({
            id: 'location-1',
            name: 'Esenboğa Havalimanı',
            type: LocationType.AIRPORT,
            address: 'Ankara, Türkiye',
            isActive: true,
            allowsPickup: true,
            allowsReturn: true,
            createdAt: '2026-12-02T10:00:00.000Z',
            updatedAt: '2026-12-02T12:00:00.000Z',
        });
    });

    it('should convert createdAt to an ISO string', () => {
        const result = toTenantLocationResponse(location);

        expect(typeof result.createdAt).toBe('string');
        expect(result.createdAt).toBe(
            '2026-12-02T10:00:00.000Z',
        );
    });

    it('should convert updatedAt to an ISO string', () => {
        const result = toTenantLocationResponse(location);

        expect(typeof result.updatedAt).toBe('string');
        expect(result.updatedAt).toBe(
            '2026-12-02T12:00:00.000Z',
        );
    });

    it('should preserve a null address', () => {
        const result = toTenantLocationResponse({
            ...location,
            address: null,
        });

        expect(result.address).toBeNull();
    });

    it('should preserve inactive status', () => {
        const result = toTenantLocationResponse({
            ...location,
            isActive: false,
        });

        expect(result.isActive).toBe(false);
    });

    it.each([
        { allowsPickup: true, allowsReturn: true },
        { allowsPickup: true, allowsReturn: false },
        { allowsPickup: false, allowsReturn: true },
        { allowsPickup: false, allowsReturn: false },
    ])(
        'should preserve pickup and return capabilities: %j',
        (capabilities) => {
            const result = toTenantLocationResponse({
                ...location,
                ...capabilities,
            });

            expect(result.allowsPickup).toBe(
                capabilities.allowsPickup,
            );

            expect(result.allowsReturn).toBe(
                capabilities.allowsReturn,
            );
        },
    );

    it.each(Object.values(LocationType))(
        'should preserve location type: %s',
        (type) => {
            const result = toTenantLocationResponse({
                ...location,
                type,
            });

            expect(result.type).toBe(type);
        },
    );

    it('should not expose tenantId', () => {
        const result = toTenantLocationResponse(location);

        expect(result).not.toHaveProperty('tenantId');
    });

    it('should not expose deletedAt', () => {
        const result = toTenantLocationResponse(location);

        expect(result).not.toHaveProperty('deletedAt');
    });

    it('should not expose timeZone', () => {
        const result = toTenantLocationResponse(location);

        expect(result).not.toHaveProperty('timeZone');
    });

    it('should return exactly nine response fields', () => {
        const result = toTenantLocationResponse(location);

        expect(Object.keys(result)).toHaveLength(9);
    });

    it('should not modify the original location object', () => {
        const originalLocation = {
            ...location,
            createdAt: new Date(location.createdAt),
            updatedAt: new Date(location.updatedAt),
        };

        toTenantLocationResponse(location);

        expect(location).toEqual(originalLocation);
    });
});