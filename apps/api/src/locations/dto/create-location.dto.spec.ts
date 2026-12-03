import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateLocationDto } from './create-location.dto.js';
import { LocationType } from '../../../generated/prisma/client.js';

describe('CreateLocationDto', () => {
    const validPayload = {
        name: 'Merkez Ofis',
        type: LocationType.BRANCH,
    };

    async function validatePayload(payload: Record<string, unknown>) {
        const dto = plainToInstance(CreateLocationDto, payload);

        const errors = await validate(dto, {
            whitelist: true,
            forbidNonWhitelisted: true,
        });

        return { dto, errors };
    }

    it('should accept a valid location payload', async () => {
        const { errors } = await validatePayload({
            ...validPayload,
            address: 'Ankara, Türkiye',
            isActive: true,
            allowsPickup: true,
            allowsReturn: true,
        });

        expect(errors).toHaveLength(0);
    });

    it('should accept only required fields', async () => {
        const { errors } = await validatePayload(validPayload);

        expect(errors).toHaveLength(0);
    });

    it('should trim the location name', async () => {
        const { dto, errors } = await validatePayload({
            ...validPayload,
            name: '   Merkez Ofis   ',
        });

        expect(errors).toHaveLength(0);
        expect(dto.name).toBe('Merkez Ofis');
    });

    it('should trim the location address', async () => {
        const { dto, errors } = await validatePayload({
            ...validPayload,
            address: '   Ankara, Türkiye   ',
        });

        expect(errors).toHaveLength(0);
        expect(dto.address).toBe('Ankara, Türkiye');
    });

    it('should reject a missing name', async () => {
        const { errors } = await validatePayload({
            type: LocationType.BRANCH,
        });

        expect(errors.some(error => error.property === 'name')).toBe(true);
    });

    it.each(['', '   ', null, 123])(
        'should reject invalid name: %s',
        async (name) => {
            const { errors } = await validatePayload({
                ...validPayload,
                name,
            });

            expect(errors.some(error => error.property === 'name')).toBe(true);
        },
    );

    it('should reject a name longer than 120 characters', async () => {
        const { errors } = await validatePayload({
            ...validPayload,
            name: 'a'.repeat(121),
        });

        expect(errors.some(error => error.property === 'name')).toBe(true);
    });

    it('should accept a name with exactly 120 characters', async () => {
        const { errors } = await validatePayload({
            ...validPayload,
            name: 'a'.repeat(120),
        });

        expect(errors).toHaveLength(0);
    });

    it.each(Object.values(LocationType))(
        'should accept location type: %s',
        async (type) => {
            const { errors } = await validatePayload({
                ...validPayload,
                type,
            });

            expect(errors).toHaveLength(0);
        },
    );

    it.each(['OFFICE', 'airport', '', null, 123])(
        'should reject invalid location type: %s',
        async (type) => {
            const { errors } = await validatePayload({
                ...validPayload,
                type,
            });

            expect(errors.some(error => error.property === 'type')).toBe(true);
        },
    );

    it('should reject a missing location type', async () => {
        const { errors } = await validatePayload({
            name: 'Merkez Ofis',
        });

        expect(errors.some(error => error.property === 'type')).toBe(true);
    });

    it('should accept a null address', async () => {
        const { dto, errors } = await validatePayload({
            ...validPayload,
            address: null,
        });

        expect(errors).toHaveLength(0);
        expect(dto.address).toBeNull();
    });

    it('should reject a non-string address', async () => {
        const { errors } = await validatePayload({
            ...validPayload,
            address: 123,
        });

        expect(errors.some(error => error.property === 'address')).toBe(true);
    });

    it('should reject an address longer than 500 characters', async () => {
        const { errors } = await validatePayload({
            ...validPayload,
            address: 'a'.repeat(501),
        });

        expect(errors.some(error => error.property === 'address')).toBe(true);
    });

    it('should accept an address with exactly 500 characters', async () => {
        const { errors } = await validatePayload({
            ...validPayload,
            address: 'a'.repeat(500),
        });

        expect(errors).toHaveLength(0);
    });

    it.each(['isActive', 'allowsPickup', 'allowsReturn'])(
        'should reject invalid boolean values for %s',
        async (field) => {
            for (const value of [null, 'true', 'false', 0, 1, '']) {
                const { errors } = await validatePayload({
                    ...validPayload,
                    [field]: value,
                });

                expect(
                    errors.some(error => error.property === field),
                ).toBe(true);
            }
        },
    );

    it('should accept an inactive location', async () => {
        const { dto, errors } = await validatePayload({
            ...validPayload,
            isActive: false,
        });

        expect(errors).toHaveLength(0);
        expect(dto.isActive).toBe(false);
    });

    it('should allow both capabilities to be false', async () => {
        const { dto, errors } = await validatePayload({
            ...validPayload,
            allowsPickup: false,
            allowsReturn: false,
        });

        expect(errors).toHaveLength(0);
        expect(dto.allowsPickup).toBe(false);
        expect(dto.allowsReturn).toBe(false);
    });

    it.each([
        'tenantId',
        'id',
        'deletedAt',
        'createdAt',
        'updatedAt',
        'timeZone',
        'unknownField',
    ])(
        'should reject forbidden field: %s',
        async (field) => {
            const { errors } = await validatePayload({
                ...validPayload,
                [field]: 'unauthorized-value',
            });

            expect(
                errors.some(
                    error =>
                        error.property === field &&
                        error.constraints?.whitelistValidation !== undefined,
                ),
            ).toBe(true);
        },
    );
});