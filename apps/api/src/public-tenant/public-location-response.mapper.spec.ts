import { describe, expect, it } from 'vitest';

import type { Location } from '../../generated/prisma/client.js';
import { LocationType } from '../../generated/prisma/enums.js';
import { toPublicLocationResponse } from './public-location-response.mapper.js';

describe('toPublicLocationResponse', () => {
    const location: Location = {
        id: 'location-123',
        tenantId: 'tenant-123',
        name: 'Ankara Airport',
        type: LocationType.AIRPORT,
        address: 'Ankara, Türkiye',
        isActive: true,
        allowsPickup: true,
        allowsReturn: true,
        deletedAt: null,
        timeZone: 'Europe/Istanbul',
        createdAt: new Date('2026-12-01T10:00:00Z'),
        updatedAt: new Date('2026-12-02T10:00:00Z'),
    };

    it('maps all public location fields correctly', () => {
        expect(toPublicLocationResponse(location)).toEqual({
            id: 'location-123',
            name: 'Ankara Airport',
            type: LocationType.AIRPORT,
            address: 'Ankara, Türkiye',
            allowsPickup: true,
            allowsReturn: true,
            timeZone: 'Europe/Istanbul',
        });
    });

    it('returns exactly seven public fields', () => {
        expect(
            Object.keys(toPublicLocationResponse(location)).sort(),
        ).toEqual([
            'address',
            'allowsPickup',
            'allowsReturn',
            'id',
            'name',
            'timeZone',
            'type',
        ]);
    });

    it('does not expose private or internal fields', () => {
        const result = toPublicLocationResponse(location);

        expect(result).not.toHaveProperty('tenantId');
        expect(result).not.toHaveProperty('isActive');
        expect(result).not.toHaveProperty('deletedAt');
        expect(result).not.toHaveProperty('createdAt');
        expect(result).not.toHaveProperty('updatedAt');
    });

    it('preserves a null address', () => {
        const result = toPublicLocationResponse({
            ...location,
            address: null,
        });

        expect(result.address).toBeNull();
        expect(result).toHaveProperty('address');
    });

    it('preserves a null time zone', () => {
        const result = toPublicLocationResponse({
            ...location,
            timeZone: null,
        });

        expect(result.timeZone).toBeNull();
        expect(result).toHaveProperty('timeZone');
    });

    it('preserves pickup-only capabilities', () => {
        const result = toPublicLocationResponse({
            ...location,
            allowsPickup: true,
            allowsReturn: false,
        });

        expect(result.allowsPickup).toBe(true);
        expect(result.allowsReturn).toBe(false);
    });

    it('preserves return-only capabilities', () => {
        const result = toPublicLocationResponse({
            ...location,
            allowsPickup: false,
            allowsReturn: true,
        });

        expect(result.allowsPickup).toBe(false);
        expect(result.allowsReturn).toBe(true);
    });

    it.each([
        LocationType.AIRPORT,
        LocationType.BRANCH,
        LocationType.HOTEL,
        LocationType.OTHER,
    ])('preserves location type %s', (type) => {
        const result = toPublicLocationResponse({
            ...location,
            type,
        });

        expect(result.type).toBe(type);
    });

    it('does not mutate the original location', () => {
        const original = Object.freeze({ ...location });

        toPublicLocationResponse(original);

        expect(original).toEqual(location);
    });
});