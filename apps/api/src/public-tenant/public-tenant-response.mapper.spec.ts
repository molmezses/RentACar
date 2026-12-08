import { describe, expect, it } from 'vitest';

import type { PublicTenantContext } from './public-tenant-context.js';
import { toPublicTenantResponse } from './public-tenant-response.mapper.js';

describe('toPublicTenantResponse', () => {
    const context: PublicTenantContext = {
        tenantId: 'tenant-123',
        slug: 'atlas-rent-a-car',
        name: 'Atlas Rent A Car',
        timeZone: 'Europe/Istanbul',
    };

    it('maps all public tenant fields correctly', () => {
        expect(toPublicTenantResponse(context)).toEqual({
            slug: 'atlas-rent-a-car',
            name: 'Atlas Rent A Car',
            timeZone: 'Europe/Istanbul',
        });
    });

    it('does not expose tenantId', () => {
        expect(
            toPublicTenantResponse(context),
        ).not.toHaveProperty('tenantId');
    });

    it('returns exactly three public fields', () => {
        expect(
            Object.keys(toPublicTenantResponse(context)).sort(),
        ).toEqual(['name', 'slug', 'timeZone']);
    });

    it('does not expose additional private fields', () => {
        const extendedContext = {
            ...context,
            passwordHash: 'test-hash',
            email: 'test@example.com',
            status: 'APPROVED',
            internalSecret: 'test-value',
        };

        expect(toPublicTenantResponse(extendedContext)).toEqual({
            slug: context.slug,
            name: context.name,
            timeZone: context.timeZone,
        });
    });

    it('preserves the tenant slug', () => {
        const result = toPublicTenantResponse({
            ...context,
            slug: 'ankara-car-123',
        });

        expect(result.slug).toBe('ankara-car-123');
    });

    it('preserves Unicode tenant names', () => {
        const result = toPublicTenantResponse({
            ...context,
            name: 'Çınar Araç Kiralama',
        });

        expect(result.name).toBe('Çınar Araç Kiralama');
    });

    it('preserves the tenant time zone', () => {
        const result = toPublicTenantResponse({
            ...context,
            timeZone: 'Europe/London',
        });

        expect(result.timeZone).toBe('Europe/London');
    });

    it('does not mutate the original context', () => {
        const original = Object.freeze({ ...context });

        toPublicTenantResponse(original);

        expect(original).toEqual(context);
    });
});