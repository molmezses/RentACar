import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import {
    Prisma,
} from '../../../generated/prisma/client.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

import type {
    CreateReservationDto,
} from './dto/create-reservation.dto.js';

import {
    ReservationCatalogLockService,
} from './reservation-catalog-lock.service.js';


describe('ReservationCatalogLockService', () => {

    const tenantId = 'tenant-1';

    const validInput = {
        vehicleId: 'vehicle-1',
        pickupLocationId: 'location-2',
        returnLocationId: 'location-1',

        pickupAt: '2027-02-01T10:00:00+03:00',
        returnAt: '2027-02-03T10:00:00+03:00',

        quoteToken: 'test-quote-token',

        customer: {
            firstName: 'Test',
            lastName: 'Customer',
            phone: '+905000000000',
            email: 'customer@example.test',
            dateOfBirth: '1998-05-10',
        },

        extras: [
            {
                extraServiceId: 'extra-2',
                quantity: 1,
            },
            {
                extraServiceId: 'extra-1',
                quantity: 2,
            },
        ],
    } satisfies CreateReservationDto;


    const queryRaw = vi.fn();

    const tx = {
        $queryRaw: queryRaw,
    } as unknown as Prisma.TransactionClient;

    let service: ReservationCatalogLockService;


    beforeEach(() => {

        vi.resetAllMocks();

        service = new ReservationCatalogLockService();
    });


    describe('lockTenant', () => {

        it('locks and returns the approved tenant with an active admin', async () => {

            queryRaw
                .mockResolvedValueOnce([
                    {
                        id: tenantId,
                        name: 'RentACar',
                        slug: 'rentacar',
                        timeZone: 'Europe/Istanbul',
                    },
                ])
                .mockResolvedValueOnce([
                    {
                        email: 'admin@example.test',
                    },
                ]);

            const result = await service.lockTenant(
                tx,
                tenantId,
            );

            expect(result).toEqual({
                tenantId,
                name: 'RentACar',
                slug: 'rentacar',
                timeZone: 'Europe/Istanbul',
                adminEmail: 'admin@example.test',
            });

            expect(queryRaw).toHaveBeenCalledTimes(2);

            expect(queryRaw).toHaveBeenNthCalledWith(
                1,
                expect.arrayContaining([
                    expect.stringContaining(
                        'FROM "Tenant"',
                    ),
                    expect.stringContaining(
                        'FOR SHARE',
                    ),
                ]),
                tenantId,
            );

            expect(queryRaw).toHaveBeenNthCalledWith(
                2,
                expect.arrayContaining([
                    expect.stringContaining(
                        'FROM "TenantAdmin"',
                    ),
                    expect.stringContaining(
                        '"disabledAt" IS NULL',
                    ),
                ]),
                tenantId,
            );
        });


        it('rejects a missing or unapproved tenant', async () => {

            queryRaw.mockResolvedValueOnce([]);

            await expect(
                service.lockTenant(tx, tenantId),
            ).rejects.toMatchObject({
                code: PublicErrorCode.RESOURCE_NOT_FOUND,
            });

            expect(queryRaw).toHaveBeenCalledTimes(1);
        });


        it('rejects a tenant without an eligible admin', async () => {

            queryRaw
                .mockResolvedValueOnce([
                    {
                        id: tenantId,
                        name: 'RentACar',
                        slug: 'rentacar',
                        timeZone: 'Europe/Istanbul',
                    },
                ])
                .mockResolvedValueOnce([]);

            await expect(
                service.lockTenant(tx, tenantId),
            ).rejects.toMatchObject({
                code: PublicErrorCode.RESOURCE_NOT_FOUND,
            });

            expect(queryRaw).toHaveBeenCalledTimes(2);
        });
    });


    describe('lockCatalog', () => {

        it('locks vehicle, locations and extra services in order', async () => {

            queryRaw
                .mockResolvedValueOnce([
                    { id: 'vehicle-1' },
                ])
                .mockResolvedValueOnce([
                    { id: 'location-1' },
                    { id: 'location-2' },
                ])
                .mockResolvedValueOnce([
                    { id: 'extra-1' },
                    { id: 'extra-2' },
                ]);

            await expect(
                service.lockCatalog(
                    tx,
                    tenantId,
                    validInput,
                ),
            ).resolves.toBeUndefined();

            expect(queryRaw).toHaveBeenCalledTimes(3);

            expect(queryRaw).toHaveBeenNthCalledWith(
                1,
                expect.arrayContaining([
                    expect.stringContaining(
                        'FROM "Vehicle"',
                    ),
                    expect.stringContaining(
                        'FOR UPDATE',
                    ),
                ]),
                'vehicle-1',
                tenantId,
            );

            expect(queryRaw).toHaveBeenNthCalledWith(
                2,
                expect.arrayContaining([
                    expect.stringContaining(
                        'FROM "Location"',
                    ),
                    expect.stringContaining(
                        'FOR SHARE',
                    ),
                ]),
                tenantId,
                Prisma.join([
                    'location-1',
                    'location-2',
                ]),
            );

            expect(queryRaw).toHaveBeenNthCalledWith(
                3,
                expect.arrayContaining([
                    expect.stringContaining(
                        'FROM "ExtraService"',
                    ),
                    expect.stringContaining(
                        'FOR SHARE',
                    ),
                ]),
                tenantId,
                Prisma.join([
                    'extra-1',
                    'extra-2',
                ]),
            );
        });


        it('locks the same pickup and return location only once', async () => {

            queryRaw
                .mockResolvedValueOnce([
                    { id: 'vehicle-1' },
                ])
                .mockResolvedValueOnce([
                    { id: 'location-1' },
                ]);

            await expect(
                service.lockCatalog(
                    tx,
                    tenantId,
                    {
                        ...validInput,
                        pickupLocationId: 'location-1',
                        returnLocationId: 'location-1',
                        extras: [],
                    },
                ),
            ).resolves.toBeUndefined();

            expect(queryRaw).toHaveBeenCalledTimes(2);

            expect(queryRaw).toHaveBeenNthCalledWith(
                2,
                expect.any(Array),
                tenantId,
                Prisma.join(['location-1']),
            );
        });


        it('rejects a missing inactive or foreign vehicle', async () => {

            queryRaw.mockResolvedValueOnce([]);

            await expect(
                service.lockCatalog(
                    tx,
                    tenantId,
                    validInput,
                ),
            ).rejects.toMatchObject({
                code: PublicErrorCode.RESERVATION_CONFLICT,
            });

            expect(queryRaw).toHaveBeenCalledTimes(1);
        });


        it('rejects missing inactive deleted or foreign locations', async () => {

            queryRaw
                .mockResolvedValueOnce([
                    { id: 'vehicle-1' },
                ])
                .mockResolvedValueOnce([
                    { id: 'location-1' },
                ]);

            await expect(
                service.lockCatalog(
                    tx,
                    tenantId,
                    validInput,
                ),
            ).rejects.toMatchObject({
                code: PublicErrorCode.VALIDATION_ERROR,
            });

            expect(queryRaw).toHaveBeenCalledTimes(2);
        });


        it('rejects missing inactive deleted or foreign extra services', async () => {

            queryRaw
                .mockResolvedValueOnce([
                    { id: 'vehicle-1' },
                ])
                .mockResolvedValueOnce([
                    { id: 'location-1' },
                    { id: 'location-2' },
                ])
                .mockResolvedValueOnce([
                    { id: 'extra-1' },
                ]);

            await expect(
                service.lockCatalog(
                    tx,
                    tenantId,
                    validInput,
                ),
            ).rejects.toMatchObject({
                code: PublicErrorCode.VALIDATION_ERROR,
            });

            expect(queryRaw).toHaveBeenCalledTimes(3);
        });


        it('rejects duplicate extra service selections before locking', async () => {

            await expect(
                service.lockCatalog(
                    tx,
                    tenantId,
                    {
                        ...validInput,
                        extras: [
                            {
                                extraServiceId: 'extra-1',
                                quantity: 1,
                            },
                            {
                                extraServiceId: 'extra-1',
                                quantity: 2,
                            },
                        ],
                    },
                ),
            ).rejects.toMatchObject({
                code: PublicErrorCode.VALIDATION_ERROR,
            });

            expect(queryRaw).not.toHaveBeenCalled();
        });
    });
});