import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BadRequestException } from '@nestjs/common';

import {
    UpdateLocationDto,
    assertNonEmptyLocationUpdate,
} from './update-location.dto.js';

import { LocationType } from '../../../generated/prisma/client.js';

describe('UpdateLocationDto', () => {
    async function validatePayload(payload: Record<string, unknown>) {
        const dto = plainToInstance(UpdateLocationDto, payload);

        const errors = await validate(dto, {
            whitelist: true,
            forbidNonWhitelisted: true,
        });

        return { dto, errors };
    }

    it('should accept an update containing only name', async () => {
        const { dto, errors } = await validatePayload({
            name: 'Yeni Ofis',
        });

        expect(errors).toHaveLength(0);
        expect(dto.name).toBe('Yeni Ofis');
    });

    it('should accept an update containing only type', async () => {
        const { errors } = await validatePayload({
            type: LocationType.AIRPORT,
        });

        expect(errors).toHaveLength(0);
    });

    it('should accept updating multiple fields', async () => {
        const { errors } = await validatePayload({
            name: 'Havalimanı Ofisi',
            type: LocationType.AIRPORT,
            address: 'Ankara',
            isActive: true,
            allowsPickup: true,
            allowsReturn: false,
        });

        expect(errors).toHaveLength(0);
    });

    it('should trim the updated name', async () => {
        const { dto, errors } = await validatePayload({
            name: '   Yeni Ofis   ',
        });

        expect(errors).toHaveLength(0);
        expect(dto.name).toBe('Yeni Ofis');
    });

    it.each(['', '   ', null, 123, 'a'.repeat(121)])(
        'should reject invalid name: %s',
        async (name) => {
            const { errors } = await validatePayload({ name });

            expect(
                errors.some(error => error.property === 'name'),
            ).toBe(true);
        },
    );

    it.each(['OFFICE', 'airport', '', null, 123])(
        'should reject invalid location type: %s',
        async (type) => {
            const { errors } = await validatePayload({ type });

            expect(
                errors.some(error => error.property === 'type'),
            ).toBe(true);
        },
    );

    it('should trim the updated address', async () => {
        const { dto, errors } = await validatePayload({
            address: '   Ankara   ',
        });

        expect(errors).toHaveLength(0);
        expect(dto.address).toBe('Ankara');
    });

    it('should allow clearing address with null', async () => {
        const { dto, errors } = await validatePayload({
            address: null,
        });

        expect(errors).toHaveLength(0);
        expect(dto.address).toBeNull();
    });

    it.each([123, true, 'a'.repeat(501)])(
        'should reject invalid address: %s',
        async (address) => {
            const { errors } = await validatePayload({ address });

            expect(
                errors.some(error => error.property === 'address'),
            ).toBe(true);
        },
    );

    it.each(['isActive', 'allowsPickup', 'allowsReturn'])(
        'should reject invalid boolean values for %s',
        async (field) => {
            for (const value of [null, 'true', 'false', 0, 1, '']) {
                const { errors } = await validatePayload({
                    [field]: value,
                });

                expect(
                    errors.some(error => error.property === field),
                ).toBe(true);
            }
        },
    );

    it('should allow deactivating a location', async () => {
        const { dto, errors } = await validatePayload({
            isActive: false,
        });

        expect(errors).toHaveLength(0);
        expect(dto.isActive).toBe(false);
    });

    it('should allow both capabilities to be false', async () => {
        const { dto, errors } = await validatePayload({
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

    it('should not assign default values to omitted fields', async () => {
        const { dto, errors } = await validatePayload({
            name: 'Yeni Ofis',
        });

        expect(errors).toHaveLength(0);
        expect(dto.type).toBeUndefined();
        expect(dto.address).toBeUndefined();
        expect(dto.isActive).toBeUndefined();
        expect(dto.allowsPickup).toBeUndefined();
        expect(dto.allowsReturn).toBeUndefined();
    });
});

describe('assertNonEmptyLocationUpdate', () => {
    it('should reject an empty update object', () => {
        expect(() =>
            assertNonEmptyLocationUpdate({}),
        ).toThrow(BadRequestException);
    });

    it('should reject an empty transformed DTO', () => {
        const dto = plainToInstance(UpdateLocationDto, {});

        expect(() =>
            assertNonEmptyLocationUpdate(dto),
        ).toThrow(BadRequestException);
    });

    it('should reject an update containing only undefined values', () => {
        const dto = plainToInstance(UpdateLocationDto, {
            name: undefined,
            isActive: undefined,
        });

        expect(() =>
            assertNonEmptyLocationUpdate(dto),
        ).toThrow(BadRequestException);
    });

    it('should accept an update containing a valid name', () => {
        expect(() =>
            assertNonEmptyLocationUpdate({
                name: 'Yeni Ofis',
            }),
        ).not.toThrow();
    });

    it('should accept false as an update value', () => {
        expect(() =>
            assertNonEmptyLocationUpdate({
                isActive: false,
            }),
        ).not.toThrow();
    });

    it('should accept null when clearing address', () => {
        expect(() =>
            assertNonEmptyLocationUpdate({
                address: null,
            }),
        ).not.toThrow();
    });
});