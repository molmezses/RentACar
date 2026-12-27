import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import {
    Prisma,
    VehicleCurrency,
    VehicleCategory,
    ExtraServicePricingType,
    ReservationOutboxEventType,
} from '../../../generated/prisma/client.js';

import type {
    PrismaService,
} from '../../prisma/prisma.service.js';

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
    ReservationIdempotencyService,
} from './reservation-idempotency.service.js';

import type {
    ReservationCatalogLockService,
} from './reservation-catalog-lock.service.js';

import type {
    ReservationPreparationService,
} from './reservation-preparation.service.js';

import type {
    TrackingCodeCryptoService,
} from './tracking-code-crypto.service.js';

import type {
    ReservationOutboxProducer,
} from '../outbox/reservation-outbox.producer.js';

import type {
    ReservationOutboxCryptoService,
} from '../outbox/reservation-outbox-crypto.service.js';

import {
    generateTrackingCode,
    normalizeTrackingCode,
} from './tracking-code.js';

import {
    MAX_TRACKING_CODE_ATTEMPTS,
    ReservationCreateService,
} from './reservation-create.service.js';

import type {
    ReservationCreateResponse,
} from './reservation-create.service.js';


describe('ReservationCreateService', () => {

    const tenantId = 'tenant-1';

    const reservationId = 'reservation-1';

    const customerId = 'customer-1';

    const rawKey =
        '550e8400-e29b-41d4-a716-446655440000';


    const tenant = {
        tenantId,
        name: 'RentACar',
        slug: 'rentacar',
        timeZone: 'Europe/Istanbul',
        adminEmail: 'admin@example.test',
    };


    const input = {
        vehicleId: 'vehicle-1',

        pickupLocationId: 'location-1',

        returnLocationId: 'location-2',

        pickupAt: '2027-02-01T10:00:00+03:00',

        returnAt: '2027-02-03T10:00:00+03:00',

        quoteToken: 'test-quote-token',

        flightNumber: 'TK1234',

        customer: {
            firstName: 'Test',
            lastName: 'Customer',
            phone: '+905000000000',
            email: 'customer@example.test',
            dateOfBirth: '1998-05-10',
        },

        extras: [
            {
                extraServiceId: 'extra-1',
                quantity: 1,
            },
        ],

    } satisfies CreateReservationDto;


    const pendingIdempotency = {
        kind: 'new' as const,

        tenantId,

        keyHash: 'a'.repeat(64),

        requestFingerprint: 'b'.repeat(64),

        fingerprintKeyVersion: 1,
    };


    const prepared = {

        pickupAt: new Date(
            '2027-02-01T07:00:00.000Z',
        ),

        returnAt: new Date(
            '2027-02-03T07:00:00.000Z',
        ),

        pickupLocation: {
            id: 'location-1',
            name: 'Pickup Branch',
            address: 'Pickup Address',
        },

        returnLocation: {
            id: 'location-2',
            name: 'Return Branch',
            address: 'Return Address',
        },

        vehicle: {
            id: 'vehicle-1',
            make: 'Renault',
            model: 'Clio',
            plate: '38 TEST 38',
            category: VehicleCategory.SEDAN,
        },

        quote: {
            rentalDays: 2,
            dailyPrice: '1000.00',
            vehicleTotal: '2000.00',
            extrasTotal: '200.00',
            rentalTotal: '2200.00',
            depositAmount: '3000.00',
            currency: VehicleCurrency.TRY,
        },

        extraLines: [
            {
                extraServiceId: 'extra-1',

                nameSnapshot: 'Child Seat',

                pricingTypeSnapshot:
                    ExtraServicePricingType.PER_DAY,

                unitPriceSnapshot:
                    new Prisma.Decimal('100.00'),

                currencySnapshot:
                    VehicleCurrency.TRY,

                quantity: 1,

                totalPrice:
                    new Prisma.Decimal('200.00'),
            },
        ],
    };


    function createReplayResponse():
        ReservationCreateResponse {

        return {

            reservation: {
                id: reservationId,

                trackingCode:
                    generateTrackingCode(),

                status: 'PENDING',

                vehicle: {
                    make: 'Renault',
                    model: 'Clio',
                },

                pickup: {
                    locationName: 'Pickup Branch',
                    at: prepared.pickupAt.toISOString(),
                },

                return: {
                    locationName: 'Return Branch',
                    at: prepared.returnAt.toISOString(),
                },

                pricing: {
                    rentalDays: 2,
                    vehicleTotal: '2000.00',
                    extrasTotal: '200.00',
                    rentalTotal: '2200.00',
                    depositAmount: '3000.00',
                    currency: VehicleCurrency.TRY,
                },
            },

            emailNotification: {
                status: 'QUEUED',
            },
        };
    }


    const transaction = vi.fn();

    const createCustomer = vi.fn();

    const createReservation = vi.fn();

    const createReservationExtras = vi.fn();

    const lockAndRead = vi.fn();

    const persistCompletedResponse = vi.fn();

    const lockTenant = vi.fn();

    const prepare = vi.fn();

    const createTrackingCodeHash = vi.fn();

    const enqueueCreatedCustomer = vi.fn();

    const enqueue = vi.fn();


    const tx = {
        customer: {
            create: createCustomer,
        },

        reservation: {
            createManyAndReturn: createReservation,
        },

        reservationExtra: {
            createMany: createReservationExtras,
        },

    } as unknown as Prisma.TransactionClient;


    const prisma = {
        $transaction: transaction,
    } as unknown as PrismaService;


    const idempotency = {
        lockAndRead,
        persistCompletedResponse,
    } as unknown as ReservationIdempotencyService;


    const catalogLock = {
        lockTenant,
    } as unknown as ReservationCatalogLockService;


    const preparation = {
        prepare,
    } as unknown as ReservationPreparationService;


    const trackingCrypto = {
        createTrackingCodeHash,
    } as unknown as TrackingCodeCryptoService;


    const outboxProducer = {
        enqueueCreatedCustomer,
        enqueue,
    } as unknown as ReservationOutboxProducer;


    const outboxCrypto = {
    } as unknown as ReservationOutboxCryptoService;


    let service: ReservationCreateService;


    beforeEach(() => {

        vi.resetAllMocks();

        transaction.mockImplementation(
            (
                callback: (
                    client: Prisma.TransactionClient,
                ) => Promise<ReservationCreateResponse>,
            ) => callback(tx),
        );

        lockAndRead.mockResolvedValue(
            pendingIdempotency,
        );

        lockTenant.mockResolvedValue(tenant);

        prepare.mockResolvedValue(prepared);

        createCustomer.mockResolvedValue({
            id: customerId,
        });

        createTrackingCodeHash.mockReturnValue({
            trackingCodeHash: 'c'.repeat(64),
            trackingKeyVersion: 1,
        });

        createReservation.mockResolvedValue([
            {
                id: reservationId,
            },
        ]);

        createReservationExtras.mockResolvedValue({
            count: 1,
        });

        enqueueCreatedCustomer.mockResolvedValue(
            undefined,
        );

        enqueue.mockResolvedValue(undefined);

        persistCompletedResponse.mockResolvedValue(
            undefined,
        );

        service = new ReservationCreateService(
            prisma,
            idempotency,
            catalogLock,
            preparation,
            trackingCrypto,
            outboxProducer,
            outboxCrypto,
        );
    });


    it('creates and returns a pending reservation', async () => {

        const response = await service.create(
            tenantId,
            rawKey,
            input,
        );

        expect(response.reservation.id)
            .toBe(reservationId);

        expect(response.reservation.status)
            .toBe('PENDING');

        expect(
            normalizeTrackingCode(
                response.reservation.trackingCode,
            ),
        ).not.toBeNull();

        expect(response.reservation.pricing)
            .toEqual({
                rentalDays: 2,

                vehicleTotal: '2000.00',

                extrasTotal: '200.00',

                rentalTotal: '2200.00',

                depositAmount: '3000.00',

                currency: VehicleCurrency.TRY,
            });

        expect(response.emailNotification)
            .toEqual({
                status: 'QUEUED',
            });

        expect(transaction)
            .toHaveBeenCalledExactlyOnceWith(
                expect.any(Function),
                {
                    isolationLevel: 'ReadCommitted',
                    maxWait: 5000,
                    timeout: 15000,
                },
            );

        expect(lockAndRead)
            .toHaveBeenCalledWith(
                tx,
                tenantId,
                rawKey,
                input,
            );

        expect(lockTenant)
            .toHaveBeenCalledWith(
                tx,
                tenantId,
            );

        expect(prepare)
            .toHaveBeenCalledWith(
                tx,
                tenant,
                input,
            );
    });


    it('creates the customer with normalized DTO data', async () => {

        await service.create(
            tenantId,
            rawKey,
            input,
        );

        expect(createCustomer)
            .toHaveBeenCalledExactlyOnceWith({
                data: {
                    tenantId,
                    firstName: 'Test',
                    lastName: 'Customer',
                    phone: '+905000000000',
                    email: 'customer@example.test',

                    dateOfBirth: new Date(
                        '1998-05-10T00:00:00.000Z',
                    ),
                },
                select: {
                    id: true,
                },
            });
    });


    it('stores reservation snapshots and the tracking hash', async () => {

        const response = await service.create(
            tenantId,
            rawKey,
            input,
        );

        expect(createTrackingCodeHash)
            .toHaveBeenCalledWith(
                response.reservation.trackingCode,
            );

        expect(createReservation)
            .toHaveBeenCalledExactlyOnceWith({
                data: {
                    tenantId,
                    customerId,

                    vehicleId: 'vehicle-1',

                    pickupLocationId: 'location-1',
                    returnLocationId: 'location-2',

                    pickupAt: prepared.pickupAt,
                    returnAt: prepared.returnAt,

                    status: 'PENDING',

                    trackingCodeHash:
                        'c'.repeat(64),

                    trackingKeyVersion: 1,

                    flightNumber: 'TK1234',

                    customerFirstNameSnapshot: 'Test',
                    customerLastNameSnapshot: 'Customer',
                    customerPhoneSnapshot: '+905000000000',
                    customerEmailSnapshot: 'customer@example.test',

                    vehicleMakeSnapshot: 'Renault',
                    vehicleModelSnapshot: 'Clio',
                    vehiclePlateSnapshot: '38 TEST 38',

                    vehicleCategorySnapshot:
                        VehicleCategory.SEDAN,

                    pickupLocationNameSnapshot:
                        'Pickup Branch',

                    pickupLocationAddressSnapshot:
                        'Pickup Address',

                    returnLocationNameSnapshot:
                        'Return Branch',

                    returnLocationAddressSnapshot:
                        'Return Address',

                    rentalDays: 2,
                    dailyPriceSnapshot: '1000.00',
                    vehicleTotal: '2000.00',
                    extrasTotal: '200.00',
                    rentalTotal: '2200.00',
                    depositAmountSnapshot: '3000.00',

                    currency: VehicleCurrency.TRY,
                },

                skipDuplicates: true,

                select: {
                    id: true,
                },
            });
    });


    it('creates extra service snapshots', async () => {

        await service.create(
            tenantId,
            rawKey,
            input,
        );

        expect(createReservationExtras)
            .toHaveBeenCalledExactlyOnceWith({
                data: [
                    {
                        tenantId,
                        reservationId,
                        ...prepared.extraLines[0],
                    },
                ],
            });
    });


    it('does not create extra records when no extras are selected', async () => {

        prepare.mockResolvedValue({
            ...prepared,

            extraLines: [],

            quote: {
                ...prepared.quote,
                extrasTotal: '0.00',
                rentalTotal: '2000.00',
            },
        });

        await service.create(
            tenantId,
            rawKey,
            {
                ...input,
                extras: [],
            },
        );

        expect(createReservationExtras)
            .not.toHaveBeenCalled();
    });


    it('enqueues customer and tenant notification events', async () => {

        const response = await service.create(
            tenantId,
            rawKey,
            input,
        );

        expect(enqueueCreatedCustomer)
            .toHaveBeenCalledExactlyOnceWith(
                tx,
                {
                    tenantId,
                    reservationId,
                    recipientEmail: input.customer.email,

                    trackingCode:
                        response.reservation.trackingCode,
                },
                outboxCrypto,
            );

        expect(enqueue)
            .toHaveBeenCalledExactlyOnceWith(
                tx,
                {
                    tenantId,
                    reservationId,
                    recipientEmail: tenant.adminEmail,

                    eventType:
                        ReservationOutboxEventType.CREATED_TENANT,
                },
            );
    });


    it('persists the exact successful response for replay', async () => {

        const response = await service.create(
            tenantId,
            rawKey,
            input,
        );

        expect(persistCompletedResponse)
            .toHaveBeenCalledExactlyOnceWith(
                tx,
                pendingIdempotency,
                reservationId,
                JSON.stringify(response),
            );

        expect(
            enqueue.mock.invocationCallOrder[0],
        ).toBeLessThan(
            persistCompletedResponse.mock.invocationCallOrder[0],
        );
    });


    it('does not expose sensitive data in the public response', async () => {

        const response = await service.create(
            tenantId,
            rawKey,
            input,
        );

        const json = JSON.stringify(response);

        expect(json).not.toContain(
            input.customer.email,
        );

        expect(json).not.toContain(
            input.customer.phone,
        );

        expect(json).not.toContain(
            input.customer.dateOfBirth,
        );

        expect(json).not.toContain(
            tenant.adminEmail,
        );

        expect(json).not.toContain(
            prepared.vehicle.plate,
        );

        expect(json).not.toContain(
            'trackingCodeHash',
        );
    });


    it('replays the original response without creating new records', async () => {

        const originalResponse =
            createReplayResponse();

        lockAndRead.mockResolvedValue({
            kind: 'replay',

            responseJson:
                JSON.stringify(originalResponse),
        });

        const response = await service.create(
            tenantId,
            rawKey,
            input,
        );

        expect(response).toEqual(
            originalResponse,
        );

        expect(lockTenant)
            .toHaveBeenCalledTimes(1);

        expect(prepare)
            .not.toHaveBeenCalled();

        expect(createCustomer)
            .not.toHaveBeenCalled();

        expect(createTrackingCodeHash)
            .not.toHaveBeenCalled();

        expect(createReservation)
            .not.toHaveBeenCalled();

        expect(createReservationExtras)
            .not.toHaveBeenCalled();

        expect(enqueueCreatedCustomer)
            .not.toHaveBeenCalled();

        expect(enqueue)
            .not.toHaveBeenCalled();

        expect(persistCompletedResponse)
            .not.toHaveBeenCalled();
    });


    it.each([
        'invalid-json',
        '{}',
        'null',
        '[]',
    ])(
        'rejects an invalid stored response: %s',
        async (responseJson) => {

            lockAndRead.mockResolvedValue({
                kind: 'replay',
                responseJson,
            });

            await expect(
                service.create(
                    tenantId,
                    rawKey,
                    input,
                ),
            ).rejects.toMatchObject({
                code: PublicErrorCode.INTERNAL_ERROR,
            });

            expect(createCustomer)
                .not.toHaveBeenCalled();
        },
    );


    it('removes unexpected fields from a stored response', async () => {

        const originalResponse =
            createReplayResponse();

        lockAndRead.mockResolvedValue({
            kind: 'replay',

            responseJson: JSON.stringify({
                ...originalResponse,

                internalData: 'sensitive-value',

                reservation: {
                    ...originalResponse.reservation,

                    trackingCodeHash:
                        'internal-hash',
                },
            }),
        });

        const response = await service.create(
            tenantId,
            rawKey,
            input,
        );

        expect(response).toEqual(
            originalResponse,
        );
    });


    it('retries when a reservation insert is skipped due to a unique conflict', async () => {

        createReservation
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([
                {
                    id: reservationId,
                },
            ]);

        createTrackingCodeHash
            .mockReturnValueOnce({
                trackingCodeHash: 'c'.repeat(64),
                trackingKeyVersion: 1,
            })
            .mockReturnValueOnce({
                trackingCodeHash: 'd'.repeat(64),
                trackingKeyVersion: 1,
            });

        const response = await service.create(
            tenantId,
            rawKey,
            input,
        );

        expect(response.reservation.id)
            .toBe(reservationId);

        expect(createCustomer)
            .toHaveBeenCalledTimes(1);

        expect(createTrackingCodeHash)
            .toHaveBeenCalledTimes(2);

        expect(createReservation)
            .toHaveBeenCalledTimes(2);

        expect(createReservation)
            .toHaveBeenNthCalledWith(
                2,
                expect.objectContaining({
                    data: expect.objectContaining({
                        trackingCodeHash: 'd'.repeat(64),
                    }),
                }),
            );

        expect(enqueueCreatedCustomer)
            .toHaveBeenCalledTimes(1);
    });


    it('stops after the maximum number of tracking code attempts', async () => {

        createReservation.mockResolvedValue([]);

        await expect(
            service.create(
                tenantId,
                rawKey,
                input,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.INTERNAL_ERROR,
        });

        expect(createReservation)
            .toHaveBeenCalledTimes(
                MAX_TRACKING_CODE_ATTEMPTS,
            );

        expect(MAX_TRACKING_CODE_ATTEMPTS)
            .toBe(3);

        expect(createReservationExtras)
            .not.toHaveBeenCalled();

        expect(enqueueCreatedCustomer)
            .not.toHaveBeenCalled();

        expect(enqueue)
            .not.toHaveBeenCalled();

        expect(persistCompletedResponse)
            .not.toHaveBeenCalled();
    });


    it('does not create records when idempotency validation fails', async () => {

        lockAndRead.mockRejectedValue(
            new PublicApiException(
                PublicErrorCode.IDEMPOTENCY_CONFLICT,
            ),
        );

        await expect(
            service.create(
                tenantId,
                rawKey,
                input,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.IDEMPOTENCY_CONFLICT,
        });

        expect(lockTenant)
            .not.toHaveBeenCalled();

        expect(prepare)
            .not.toHaveBeenCalled();

        expect(createCustomer)
            .not.toHaveBeenCalled();
    });


    it('rejects replay when the tenant is no longer eligible', async () => {

        lockAndRead.mockResolvedValue({
            kind: 'replay',
            responseJson: JSON.stringify(
                createReplayResponse(),
            ),
        });

        lockTenant.mockRejectedValue(
            new PublicApiException(
                PublicErrorCode.RESOURCE_NOT_FOUND,
            ),
        );

        await expect(
            service.create(
                tenantId,
                rawKey,
                input,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.RESOURCE_NOT_FOUND,
        });

        expect(createCustomer)
            .not.toHaveBeenCalled();
    });


    it('does not create a customer when reservation preparation fails', async () => {

        prepare.mockRejectedValue(
            new PublicApiException(
                PublicErrorCode.PRICE_CHANGED,
            ),
        );

        await expect(
            service.create(
                tenantId,
                rawKey,
                input,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.PRICE_CHANGED,
        });

        expect(createCustomer)
            .not.toHaveBeenCalled();

        expect(createReservation)
            .not.toHaveBeenCalled();

        expect(enqueue)
            .not.toHaveBeenCalled();
    });


    it('stops the transaction when extra service creation fails', async () => {

        createReservationExtras.mockRejectedValue(
            new Error('Extra creation failed'),
        );

        await expect(
            service.create(
                tenantId,
                rawKey,
                input,
            ),
        ).rejects.toThrow(
            'Extra creation failed',
        );

        expect(enqueueCreatedCustomer)
            .not.toHaveBeenCalled();

        expect(enqueue)
            .not.toHaveBeenCalled();

        expect(persistCompletedResponse)
            .not.toHaveBeenCalled();
    });


    it('stops the transaction when customer outbox creation fails', async () => {

        enqueueCreatedCustomer.mockRejectedValue(
            new Error('Customer outbox failed'),
        );

        await expect(
            service.create(
                tenantId,
                rawKey,
                input,
            ),
        ).rejects.toThrow(
            'Customer outbox failed',
        );

        expect(enqueue)
            .not.toHaveBeenCalled();

        expect(persistCompletedResponse)
            .not.toHaveBeenCalled();
    });


    it('stops the transaction when tenant outbox creation fails', async () => {

        enqueue.mockRejectedValue(
            new Error('Tenant outbox failed'),
        );

        await expect(
            service.create(
                tenantId,
                rawKey,
                input,
            ),
        ).rejects.toThrow(
            'Tenant outbox failed',
        );

        expect(persistCompletedResponse)
            .not.toHaveBeenCalled();
    });


    it('rejects creation when idempotency response persistence fails', async () => {

        persistCompletedResponse.mockRejectedValue(
            new Error('Idempotency persistence failed'),
        );

        await expect(
            service.create(
                tenantId,
                rawKey,
                input,
            ),
        ).rejects.toThrow(
            'Idempotency persistence failed',
        );
    });
});