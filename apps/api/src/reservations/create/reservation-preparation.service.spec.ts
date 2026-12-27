import {
    BadRequestException,
    ConflictException,
} from '@nestjs/common';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type {
    Prisma,
} from '../../../generated/prisma/client.js';

import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

import type {
    AvailabilityService,
} from '../availability/availability.service.js';

import type {
    PricingService,
} from '../pricing/pricing.service.js';

import {
    createQuoteToken,
} from '../pricing/quote-token.js';

import type {
    CreateReservationDto,
} from './dto/create-reservation.dto.js';

import type {
    ReservationCatalogLockService,
    LockedReservationTenant,
} from './reservation-catalog-lock.service.js';

import {
    ReservationPreparationService,
} from './reservation-preparation.service.js';


describe('ReservationPreparationService', () => {

    const tenant: LockedReservationTenant = {
        tenantId: 'tenant-1',
        name: 'RentACar',
        slug: 'rentacar',
        timeZone: 'Europe/Istanbul',
        adminEmail: 'admin@example.test',
    };

    const pickupAt = new Date(
        '2027-02-01T07:00:00.000Z',
    );

    const returnAt = new Date(
        '2027-02-03T07:00:00.000Z',
    );

    const quote = {
        rentalDays: 2,
        dailyPrice: '1000.00',
        vehicleTotal: '2000.00',
        extrasTotal: '0.00',
        rentalTotal: '2000.00',
        depositAmount: '3000.00',
        currency: 'TRY',
    };

    const pickupLocation = {
        id: 'location-1',
        name: 'Pickup Branch',
        address: null,
        timeZone: 'Europe/Istanbul',
        allowsPickup: true,
    };

    const returnLocation = {
        id: 'location-2',
        name: 'Return Branch',
        address: null,
        timeZone: 'Europe/Istanbul',
        allowsReturn: true,
    };

    const vehicle = {
        id: 'vehicle-1',
        make: 'Renault',
        model: 'Clio',
        plate: '38 TEST 38',
        category: 'SEDAN',
    };

    const validInput = {

        vehicleId: 'vehicle-1',

        pickupLocationId: 'location-1',

        returnLocationId: 'location-2',

        pickupAt: '2027-02-01T10:00:00+03:00',

        returnAt: '2027-02-03T10:00:00+03:00',

        quoteToken: '',

        customer: {
            firstName: 'Test',
            lastName: 'Customer',
            phone: '+905000000000',
            email: 'customer@example.test',
            dateOfBirth: '1998-05-10',
        },

    } satisfies CreateReservationDto;


    function createInput() {

        return {
            ...validInput,

            customer: {
                ...validInput.customer,
            },

            quoteToken: createQuoteToken({
                tenantId: tenant.tenantId,

                vehicleId: validInput.vehicleId,

                pickupLocationId:
                    validInput.pickupLocationId,

                returnLocationId:
                    validInput.returnLocationId,

                pickupAt: pickupAt.toISOString(),

                returnAt: returnAt.toISOString(),

                extras: [],

                ...quote,
            }),
        };
    }


    const lockCatalog = vi.fn();

    const validateLocations = vi.fn();

    const calculateQuoteDetails = vi.fn();

    const findFirst = vi.fn();

    const tx = {
        vehicle: {
            findFirst,
        },
    } as unknown as Prisma.TransactionClient;

    const catalogLock = {
        lockCatalog,
    } as unknown as ReservationCatalogLockService;

    const availability = {
        validateLocations,
    } as unknown as AvailabilityService;

    const pricing = {
        calculateQuoteDetails,
    } as unknown as PricingService;


    let service: ReservationPreparationService;


    beforeEach(() => {

        vi.resetAllMocks();

        vi.useFakeTimers();

        vi.setSystemTime(
            new Date('2027-01-10T10:00:00.000Z'),
        );

        vi.stubEnv(
            'QUOTE_TOKEN_SECRET',
            '0123456789abcdef'.repeat(4),
        );

        lockCatalog.mockResolvedValue(undefined);

        validateLocations.mockResolvedValue({
            pickupLocation,
            returnLocation,
        });

        calculateQuoteDetails.mockResolvedValue({
            quote,
            extraLines: [],
        });

        findFirst.mockResolvedValue(vehicle);

        service = new ReservationPreparationService(
            catalogLock,
            availability,
            pricing,
        );
    });


    afterEach(() => {

        vi.useRealTimers();

        vi.unstubAllEnvs();
    });


    it('prepares validated reservation data using the same transaction', async () => {

        const input = createInput();

        const result = await service.prepare(
            tx,
            tenant,
            input,
        );

        expect(result).toEqual({
            pickupAt,
            returnAt,
            pickupLocation,
            returnLocation,
            vehicle,
            quote,
            extraLines: [],
        });

        expect(lockCatalog).toHaveBeenCalledWith(
            tx,
            tenant.tenantId,
            input,
        );

        expect(validateLocations)
            .toHaveBeenCalledWith(
                tenant.tenantId,
                'location-1',
                'location-2',
                tx,
            );

        expect(calculateQuoteDetails)
            .toHaveBeenCalledWith(
                tenant.tenantId,
                'vehicle-1',
                pickupAt,
                returnAt,
                [],
                tx,
            );

        expect(
            lockCatalog.mock.invocationCallOrder[0],
        ).toBeLessThan(
            validateLocations.mock.invocationCallOrder[0],
        );
    });


    it('uses tenant timezone when location timezone is null', async () => {

        validateLocations.mockResolvedValue({
            pickupLocation: {
                ...pickupLocation,
                timeZone: null,
            },

            returnLocation: {
                ...returnLocation,
                timeZone: null,
            },
        });

        const result = await service.prepare(
            tx,
            tenant,
            createInput(),
        );

        expect(result.pickupAt).toEqual(pickupAt);

        expect(result.returnAt).toEqual(returnAt);
    });


    it('supports different pickup and return time zones', async () => {

        validateLocations.mockResolvedValue({
            pickupLocation,

            returnLocation: {
                ...returnLocation,
                timeZone: 'Europe/Berlin',
            },
        });

        const result = await service.prepare(
            tx,
            tenant,
            {
                ...createInput(),

                returnAt:
                    '2027-02-03T08:00:00+01:00',
            },
        );

        expect(result.pickupAt).toEqual(pickupAt);

        expect(result.returnAt).toEqual(returnAt);
    });


    it('stops preparation when catalog locking fails', async () => {

        lockCatalog.mockRejectedValue(
            new PublicApiException(
                PublicErrorCode.RESERVATION_CONFLICT,
            ),
        );

        await expect(
            service.prepare(
                tx,
                tenant,
                createInput(),
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.RESERVATION_CONFLICT,
        });

        expect(validateLocations)
            .not.toHaveBeenCalled();

        expect(calculateQuoteDetails)
            .not.toHaveBeenCalled();
    });


    it('rejects invalid pickup or return locations', async () => {

        validateLocations.mockRejectedValue(
            new BadRequestException(),
        );

        await expect(
            service.prepare(
                tx,
                tenant,
                createInput(),
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.VALIDATION_ERROR,
        });

        expect(calculateQuoteDetails)
            .not.toHaveBeenCalled();
    });


    it('rejects an incorrect UTC offset', async () => {

        await expect(
            service.prepare(
                tx,
                tenant,
                {
                    ...createInput(),

                    pickupAt:
                        '2027-02-01T10:00:00+02:00',
                },
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.INVALID_DATE_RANGE,
        });

        expect(calculateQuoteDetails)
            .not.toHaveBeenCalled();
    });


    it('rejects a pickup date in the past', async () => {

        await expect(
            service.prepare(
                tx,
                tenant,
                {
                    ...createInput(),

                    pickupAt:
                        '2027-01-01T10:00:00+03:00',

                    returnAt:
                        '2027-01-03T10:00:00+03:00',
                },
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.INVALID_DATE_RANGE,
        });

        expect(calculateQuoteDetails)
            .not.toHaveBeenCalled();
    });


    it('rejects a rental duration exceeding 90 days', async () => {

        await expect(
            service.prepare(
                tx,
                tenant,
                {
                    ...createInput(),

                    returnAt:
                        '2027-06-01T10:00:00+03:00',
                },
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.INVALID_DATE_RANGE,
        });

        expect(calculateQuoteDetails)
            .not.toHaveBeenCalled();
    });


    it('rejects an underage customer', async () => {

        const input = createInput();

        input.customer.dateOfBirth = '2015-01-01';

        await expect(
            service.prepare(
                tx,
                tenant,
                input,
            ),
        ).rejects.toMatchObject({
            code:
                PublicErrorCode.AGE_REQUIREMENT_NOT_MET,
        });

        expect(calculateQuoteDetails)
            .not.toHaveBeenCalled();
    });


    it('rejects an invalid quote token before calculating pricing', async () => {

        await expect(
            service.prepare(
                tx,
                tenant,
                {
                    ...createInput(),
                    quoteToken: 'invalid-token',
                },
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.VALIDATION_ERROR,
        });

        expect(calculateQuoteDetails)
            .not.toHaveBeenCalled();
    });


    it('rejects an unavailable vehicle', async () => {

        calculateQuoteDetails.mockRejectedValue(
            new ConflictException(),
        );

        await expect(
            service.prepare(
                tx,
                tenant,
                createInput(),
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.RESERVATION_CONFLICT,
        });

        expect(findFirst)
            .not.toHaveBeenCalled();
    });


    it('rejects invalid pricing catalog data', async () => {

        calculateQuoteDetails.mockRejectedValue(
            new BadRequestException(),
        );

        await expect(
            service.prepare(
                tx,
                tenant,
                createInput(),
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.VALIDATION_ERROR,
        });
    });


    it('rejects a changed reservation price', async () => {

        calculateQuoteDetails.mockResolvedValue({
            quote: {
                ...quote,

                dailyPrice: '1500.00',

                vehicleTotal: '3000.00',

                rentalTotal: '3000.00',
            },

            extraLines: [],
        });

        await expect(
            service.prepare(
                tx,
                tenant,
                createInput(),
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.PRICE_CHANGED,
        });

        expect(findFirst)
            .not.toHaveBeenCalled();
    });


    it('rejects a missing vehicle snapshot', async () => {

        findFirst.mockResolvedValue(null);

        await expect(
            service.prepare(
                tx,
                tenant,
                createInput(),
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.RESERVATION_CONFLICT,
        });
    });


    it('preserves unexpected server errors', async () => {

        calculateQuoteDetails.mockRejectedValue(
            new Error('Database failure'),
        );

        await expect(
            service.prepare(
                tx,
                tenant,
                createInput(),
            ),
        ).rejects.toThrow('Database failure');
    });
});