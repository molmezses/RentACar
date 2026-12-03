import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { ListLocationsQueryDto } from './list-locations-query.dto.js';
import { LocationType } from '../../../generated/prisma/enums.js';

describe('ListLocationsQueryDto', () => {
    async function validatePayload(payload: Record<string, unknown>) {
        const dto = plainToInstance(ListLocationsQueryDto, payload);

        const errors = await validate(dto, {
            whitelist: true,
            forbidNonWhitelisted: true,
        });

        return { dto, errors };
    }

    // Default values

    it('should accept an empty query and assign default values', async () => {
        const { dto, errors } = await validatePayload({});

        expect(errors).toHaveLength(0);
        expect(dto.page).toBe(1);
        expect(dto.limit).toBe(20);
        expect(dto.sortBy).toBe('createdAt');
        expect(dto.sortOrder).toBe('desc');
        expect(dto.search).toBeUndefined();
        expect(dto.type).toBeUndefined();
        expect(dto.isActive).toBeUndefined();
    });

    // Pagination

    it('should transform pagination strings into numbers', async () => {
        const { dto, errors } = await validatePayload({
            page: '2',
            limit: '50',
        });

        expect(errors).toHaveLength(0);
        expect(dto.page).toBe(2);
        expect(dto.limit).toBe(50);
    });

    it.each(['0', '-1', '1.5', 'abc', '', null])(
        'should reject invalid page: %s',
        async (page) => {
            const { errors } = await validatePayload({ page });

            expect(
                errors.some(error => error.property === 'page'),
            ).toBe(true);
        },
    );

    it.each(['99999', '100000'])(
        'should accept valid page boundary: %s',
        async (page) => {
            const { dto, errors } = await validatePayload({ page });

            expect(errors).toHaveLength(0);
            expect(dto.page).toBe(Number(page));
        },
    );

    it('should reject a page greater than 100000', async () => {
        const { errors } = await validatePayload({
            page: '100001',
        });

        expect(
            errors.some(
                error =>
                    error.property === 'page' &&
                    error.constraints?.max !== undefined,
            ),
        ).toBe(true);
    });

    it.each(['0', '-1', '101', '2.5', 'abc', '', null])(
        'should reject invalid limit: %s',
        async (limit) => {
            const { errors } = await validatePayload({ limit });

            expect(
                errors.some(error => error.property === 'limit'),
            ).toBe(true);
        },
    );

    it.each(['1', '100'])(
        'should accept valid limit boundary: %s',
        async (limit) => {
            const { errors } = await validatePayload({ limit });

            expect(errors).toHaveLength(0);
        },
    );

    // Search

    it('should accept a valid search query', async () => {
        const { dto, errors } = await validatePayload({
            search: 'Ankara',
        });

        expect(errors).toHaveLength(0);
        expect(dto.search).toBe('Ankara');
    });

    it('should trim search whitespace', async () => {
        const { dto, errors } = await validatePayload({
            search: '   Ankara   ',
        });

        expect(errors).toHaveLength(0);
        expect(dto.search).toBe('Ankara');
    });

    it('should accept an empty search string', async () => {
        const { dto, errors } = await validatePayload({
            search: '   ',
        });

        expect(errors).toHaveLength(0);
        expect(dto.search).toBe('');
    });

    it('should accept a search with exactly 100 characters', async () => {
        const { errors } = await validatePayload({
            search: 'a'.repeat(100),
        });

        expect(errors).toHaveLength(0);
    });

    it.each([123, true, 'a'.repeat(101)])(
        'should reject invalid search: %s',
        async (search) => {
            const { errors } = await validatePayload({ search });

            expect(
                errors.some(error => error.property === 'search'),
            ).toBe(true);
        },
    );

    // Location type

    it.each(Object.values(LocationType))(
        'should accept location type: %s',
        async (type) => {
            const { dto, errors } = await validatePayload({ type });

            expect(errors).toHaveLength(0);
            expect(dto.type).toBe(type);
        },
    );

    it.each(['OFFICE', 'airport', '', 123])(
        'should reject invalid location type: %s',
        async (type) => {
            const { errors } = await validatePayload({ type });

            expect(
                errors.some(error => error.property === 'type'),
            ).toBe(true);
        },
    );

    // Active status

    it('should transform "true" into boolean true', async () => {
        const { dto, errors } = await validatePayload({
            isActive: 'true',
        });

        expect(errors).toHaveLength(0);
        expect(dto.isActive).toBe(true);
    });

    it('should transform "false" into boolean false', async () => {
        const { dto, errors } = await validatePayload({
            isActive: 'false',
        });

        expect(errors).toHaveLength(0);
        expect(dto.isActive).toBe(false);
    });

    it.each(['TRUE', 'FALSE', '1', '0', 'hello', '', null, 1, 0])(
        'should reject invalid active status: %s',
        async (isActive) => {
            const { errors } = await validatePayload({ isActive });

            expect(
                errors.some(error => error.property === 'isActive'),
            ).toBe(true);
        },
    );

    // Sorting

    it.each(['name', 'createdAt'])(
        'should accept sort field: %s',
        async (sortBy) => {
            const { dto, errors } = await validatePayload({ sortBy });

            expect(errors).toHaveLength(0);
            expect(dto.sortBy).toBe(sortBy);
        },
    );

    it.each(['tenantId', 'deletedAt', 'id', 'unknown', '', null])(
        'should reject invalid sort field: %s',
        async (sortBy) => {
            const { errors } = await validatePayload({ sortBy });

            expect(
                errors.some(error => error.property === 'sortBy'),
            ).toBe(true);
        },
    );

    it.each(['asc', 'desc'])(
        'should accept sort direction: %s',
        async (sortOrder) => {
            const { dto, errors } = await validatePayload({ sortOrder });

            expect(errors).toHaveLength(0);
            expect(dto.sortOrder).toBe(sortOrder);
        },
    );

    it.each(['ASC', 'DESC', 'random', '', null])(
        'should reject invalid sort direction: %s',
        async (sortOrder) => {
            const { errors } = await validatePayload({ sortOrder });

            expect(
                errors.some(error => error.property === 'sortOrder'),
            ).toBe(true);
        },
    );

    // Security

    it.each(['tenantId', 'deletedAt', 'id', 'unknownField'])(
        'should reject forbidden query field: %s',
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

    // Combined query

    it('should accept pagination, filters and sorting together', async () => {
        const { dto, errors } = await validatePayload({
            page: '2',
            limit: '10',
            search: '   Ankara   ',
            type: LocationType.AIRPORT,
            isActive: 'false',
            sortBy: 'name',
            sortOrder: 'asc',
        });

        expect(errors).toHaveLength(0);

        expect(dto).toMatchObject({
            page: 2,
            limit: 10,
            search: 'Ankara',
            type: LocationType.AIRPORT,
            isActive: false,
            sortBy: 'name',
            sortOrder: 'asc',
        });
    });

    
});