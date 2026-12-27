import {
    NotFoundException,
} from '@nestjs/common';

import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type {
    PublicTenantResolverService,
} from '../../public-tenant/public-tenant-resolver.service.js';

import type {
    PublicTenantRateLimitService,
} from '../../public-tenant/rate-limit/public-tenant-rate-limit.service.js';

import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

import type {
    CreateReservationDto,
} from './dto/create-reservation.dto.js';

import type {
    ReservationCreateService,
    ReservationCreateResponse,
} from './reservation-create.service.js';

import {
    PublicReservationController,
} from './public-reservation.controller.js';

import type {
    ReservationRateLimitService,
} from './reservation-rate-limit.service.js';

describe('PublicReservationController', () => {

    const resolveBySlug = vi.fn();
    const checkLimit = vi.fn();
    const create = vi.fn();
    const reservationCheckLimit = vi.fn();
    let controller: PublicReservationController;

    const slug = 'test-rentacar';

    const idempotencyKey =
        '550e8400-e29b-41d4-a716-446655440000';

    const input: CreateReservationDto = {
        vehicleId: 'vehicle-1',
        pickupLocationId: 'location-1',
        returnLocationId: 'location-2',
        pickupAt: '2027-02-01T10:00:00+03:00',
        returnAt: '2027-02-03T10:00:00+03:00',
        quoteToken: 'example-quote-token',
        customer: {
            firstName: 'Test',
            lastName: 'Customer',
            email: 'customer@example.test',
            phone: '+905000000000',
            dateOfBirth: '1998-05-10',
        },
        extras: [],
    };

    const response: ReservationCreateResponse = {
        reservation: {
            id: 'reservation-1',
            trackingCode:
                'RC-A1B2-C3D4-E5F6-7890-1234-5678-9ABC-DEF0',
            status: 'PENDING',
            vehicle: {
                make: 'Renault',
                model: 'Clio',
            },
            pickup: {
                locationName: 'Ankara Ofis',
                at: '2027-02-01T07:00:00.000Z',
            },
            return: {
                locationName: 'Ankara Havalimanı',
                at: '2027-02-03T07:00:00.000Z',
            },
            pricing: {
                rentalDays: 2,
                vehicleTotal: '2000.00',
                extrasTotal: '0.00',
                rentalTotal: '2000.00',
                depositAmount: '3000.00',
                currency: 'TRY',
            },
        },
        emailNotification: {
            status: 'QUEUED',
        },
    };

    beforeEach(() => {

        vi.resetAllMocks();

        resolveBySlug.mockResolvedValue({
            tenantId: 'tenant-1',
            slug,
            name: 'Test RentACar',
            timeZone: 'Europe/Istanbul',
        });

        checkLimit.mockResolvedValue(undefined);

        reservationCheckLimit.mockResolvedValue(undefined);

        create.mockResolvedValue(response);

        controller = new PublicReservationController(
            {
                resolveBySlug,
            } as unknown as PublicTenantResolverService,
            {
                checkLimit,
            } as unknown as PublicTenantRateLimitService,
            {
                create,
            } as unknown as ReservationCreateService,
            {
                checkLimit: reservationCheckLimit,
            } as unknown as ReservationRateLimitService,
        );
    });


    it('resolves the tenant using the public slug', async () => {

        await controller.createReservation(
            slug,
            idempotencyKey,
            input,
        );

        expect(resolveBySlug)
            .toHaveBeenCalledWith(slug);

        expect(checkLimit)
            .toHaveBeenCalledWith('tenant-1');

        expect(create)
            .toHaveBeenCalledWith(
                'tenant-1',
                idempotencyKey,
                input,
            );
    });


    it('returns the original reservation service response', async () => {

        const result =
            await controller.createReservation(
                slug,
                idempotencyKey,
                input,
            );

        expect(result)
            .toEqual(response);

        expect(result.reservation.status)
            .toBe('PENDING');

        expect(result.emailNotification.status)
            .toBe('QUEUED');
    });


    it('checks the tenant rate limit before creating a reservation', async () => {

        await controller.createReservation(
            slug,
            idempotencyKey,
            input,
        );

        expect(
            resolveBySlug.mock.invocationCallOrder[0],
        ).toBeLessThan(
            checkLimit.mock.invocationCallOrder[0],
        );

        expect(
            checkLimit.mock.invocationCallOrder[0],
        ).toBeLessThan(
            create.mock.invocationCallOrder[0],
        );
    });


    it('isolates reservation creation between different tenants', async () => {

        resolveBySlug.mockResolvedValueOnce({
            tenantId: 'tenant-1',
        });

        resolveBySlug.mockResolvedValueOnce({
            tenantId: 'tenant-2',
        });

        await controller.createReservation(
            'first-rentacar',
            idempotencyKey,
            input,
        );

        await controller.createReservation(
            'second-rentacar',
            idempotencyKey,
            input,
        );

        expect(create)
            .toHaveBeenNthCalledWith(
                1,
                'tenant-1',
                idempotencyKey,
                input,
            );

        expect(create)
            .toHaveBeenNthCalledWith(
                2,
                'tenant-2',
                idempotencyKey,
                input,
            );
    });


    it('does not create a reservation for an unavailable tenant', async () => {

        resolveBySlug.mockRejectedValue(
            new NotFoundException(
                'Tenant not found.',
            ),
        );

        await expect(
            controller.createReservation(
                slug,
                idempotencyKey,
                input,
            ),
        ).rejects.toBeInstanceOf(
            NotFoundException,
        );

        expect(checkLimit)
            .not.toHaveBeenCalled();

        expect(create)
            .not.toHaveBeenCalled();
    });


    it('does not create a reservation when the tenant rate limit is exceeded', async () => {

        checkLimit.mockRejectedValue(
            new PublicApiException(
                PublicErrorCode.RATE_LIMITED,
                60,
            ),
        );

        await expect(
            controller.createReservation(
                slug,
                idempotencyKey,
                input,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.RATE_LIMITED,
            retryAfter: 60,
        });

        expect(create)
            .not.toHaveBeenCalled();
    });


    it('delegates a missing idempotency header to service validation', async () => {

        create.mockRejectedValue(
            new PublicApiException(
                PublicErrorCode.VALIDATION_ERROR,
            ),
        );

        await expect(
            controller.createReservation(
                slug,
                undefined,
                input,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.VALIDATION_ERROR,
        });

        expect(create)
            .toHaveBeenCalledWith(
                'tenant-1',
                undefined,
                input,
            );
    });


    it.each([
        PublicErrorCode.RESERVATION_CONFLICT,
        PublicErrorCode.PRICE_CHANGED,
        PublicErrorCode.IDEMPOTENCY_CONFLICT,
        PublicErrorCode.IDEMPOTENCY_REPLAY_EXPIRED,
    ])(
        'preserves the public domain error: %s',
        async (code) => {

            create.mockRejectedValue(
                new PublicApiException(code),
            );

            await expect(
                controller.createReservation(
                    slug,
                    idempotencyKey,
                    input,
                ),
            ).rejects.toMatchObject({
                code,
            });
        },
    );
    it('checks the reservation-specific tenant and email limits', async () => {

        await controller.createReservation(
            slug,
            idempotencyKey,
            input,
        );

        expect(reservationCheckLimit)
            .toHaveBeenCalledWith(
                'tenant-1',
                input.customer.email,
            );
    });


    it('checks reservation limits before creating records', async () => {

        await controller.createReservation(
            slug,
            idempotencyKey,
            input,
        );

        expect(
            checkLimit.mock.invocationCallOrder[0],
        ).toBeLessThan(
            reservationCheckLimit.mock.invocationCallOrder[0],
        );

        expect(
            reservationCheckLimit.mock.invocationCallOrder[0],
        ).toBeLessThan(
            create.mock.invocationCallOrder[0],
        );
    });


    it('does not create a reservation when the reservation rate limit is exceeded', async () => {

        reservationCheckLimit.mockRejectedValue(
            new PublicApiException(
                PublicErrorCode.RATE_LIMITED,
                600,
            ),
        );

        await expect(
            controller.createReservation(
                slug,
                idempotencyKey,
                input,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.RATE_LIMITED,
            retryAfter: 600,
        });

        expect(create)
            .not.toHaveBeenCalled();
    });


    it('does not check email limits when the general tenant limit is exceeded', async () => {

        checkLimit.mockRejectedValue(
            new PublicApiException(
                PublicErrorCode.RATE_LIMITED,
                60,
            ),
        );

        await expect(
            controller.createReservation(
                slug,
                idempotencyKey,
                input,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.RATE_LIMITED,
        });

        expect(reservationCheckLimit)
            .not.toHaveBeenCalled();

        expect(create)
            .not.toHaveBeenCalled();
    });
});