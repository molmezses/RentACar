import { BadRequestException, ConflictException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  FleetStatus,
  Prisma,
  ReservationStatus,
  VehicleCurrency,
} from '../../../generated/prisma/client.js';

import { PrismaService } from '../../prisma/prisma.service.js';
import { AvailabilityService } from './availability.service.js';

describe('AvailabilityService', () => {
  const findMany = vi.fn();
  const findFirst = vi.fn();
  const findVehicleFirst = vi.fn();

  let service: AvailabilityService;

  const tenantId = 'tenant-a';
  const pickupLocationId = 'pickup-location';
  const returnLocationId = 'return-location';

  const pickupAt = new Date('2027-01-10T10:00:00Z');
  const returnAt = new Date('2027-01-15T10:00:00Z');

  const expectedPagination = {
    page: 1,
    limit: 20,
    hasNextPage: false,
  };

  const publicVehicleSelect = {
    id: true,
    make: true,
    model: true,
    modelYear: true,
    category: true,
    transmission: true,
    fuelType: true,
    seatCount: true,
    hasAirConditioning: true,
    dailyPrice: true,
    currency: true,
  };

  function createSelectedVehicle(
    id: string,
    dailyPrice = '1500.00',
    currency: VehicleCurrency = VehicleCurrency.TRY,
  ) {
    return {
      id,
      make: 'Renault',
      model: 'Clio',
      modelYear: 2024,
      category: 'ECONOMY',
      transmission: 'AUTOMATIC',
      fuelType: 'PETROL',
      seatCount: 5,
      hasAirConditioning: true,
      dailyPrice: new Prisma.Decimal(dailyPrice),
      currency,
    };
  }

  function mockValidLocations() {
    findFirst.mockImplementation(
      ({
        where,
      }: {
        where: {
          allowsPickup?: boolean;
          allowsReturn?: boolean;
        };
      }) => {
        if (where.allowsPickup === true) {
          return Promise.resolve({
            id: pickupLocationId,
            tenantId,
            allowsPickup: true,
          });
        }

        if (where.allowsReturn === true) {
          return Promise.resolve({
            id: returnLocationId,
            tenantId,
            allowsReturn: true,
          });
        }

        return Promise.resolve(null);
      },
    );
  }

  beforeEach(() => {
    vi.resetAllMocks();

    const prisma = {
      vehicle: {
        findMany,
        findFirst: findVehicleFirst,
      },
      location: {
        findFirst,
      },
    } as unknown as PrismaService;

    service = new AvailabilityService(prisma);

    findMany.mockResolvedValue([]);
  });

  it('filters active vehicles by tenant and confirmed overlap', async () => {
    const result = await service.findAvailableVehicles(
      tenantId,
      pickupAt,
      returnAt,
    );

    expect(result).toEqual({
      items: [],
      pagination: expectedPagination,
    });

    expect(findMany).toHaveBeenCalledWith({
      select: publicVehicleSelect,
      where: {
        tenantId,
        fleetStatus: FleetStatus.ACTIVE,
        reservations: {
          none: {
            status: ReservationStatus.CONFIRMED,
            pickupAt: { lt: returnAt },
            returnAt: { gt: pickupAt },
          },
        },
      },
      orderBy: { id: 'asc' },
      skip: 0,
      take: 21,
    });
  });

  it('validates pickup location capabilities', async () => {
    const location = {
      id: pickupLocationId,
      tenantId,
      isActive: true,
      deletedAt: null,
      allowsPickup: true,
    };

    findFirst.mockResolvedValue(location);

    const result = await service.findValidPickupLocation(
      tenantId,
      pickupLocationId,
    );

    expect(result).toEqual(location);

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: pickupLocationId,
        tenantId,
        isActive: true,
        deletedAt: null,
        allowsPickup: true,
      },
    });
  });

  it('validates return location capabilities', async () => {
    const location = {
      id: returnLocationId,
      tenantId,
      isActive: true,
      deletedAt: null,
      allowsReturn: true,
    };

    findFirst.mockResolvedValue(location);

    const result = await service.findValidReturnLocation(
      tenantId,
      returnLocationId,
    );

    expect(result).toEqual(location);

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: returnLocationId,
        tenantId,
        isActive: true,
        deletedAt: null,
        allowsReturn: true,
      },
    });
  });

  it('accepts valid pickup and return locations', async () => {
    mockValidLocations();

    const result = await service.validateLocations(
      tenantId,
      pickupLocationId,
      returnLocationId,
    );

    expect(result.pickupLocation.id).toBe(pickupLocationId);
    expect(result.returnLocation.id).toBe(returnLocationId);

    expect(findFirst).toHaveBeenCalledTimes(2);
  });

  it('rejects invalid pickup location', async () => {
    findFirst.mockImplementation(
      ({ where }: { where: { allowsReturn?: boolean } }) =>
        Promise.resolve(
          where.allowsReturn === true ? { id: returnLocationId } : null,
        ),
    );

    await expect(
      service.validateLocations(tenantId, pickupLocationId, returnLocationId),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects invalid return location', async () => {
    findFirst.mockImplementation(
      ({ where }: { where: { allowsPickup?: boolean } }) =>
        Promise.resolve(
          where.allowsPickup === true ? { id: pickupLocationId } : null,
        ),
    );

    await expect(
      service.validateLocations(tenantId, pickupLocationId, returnLocationId),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects when both locations are invalid', async () => {
    findFirst.mockResolvedValue(null);

    await expect(
      service.validateLocations(tenantId, pickupLocationId, returnLocationId),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns paginated vehicles after validating locations', async () => {
    const vehicles = [createSelectedVehicle('vehicle-1')];

    mockValidLocations();
    findMany.mockResolvedValue(vehicles);

    const result = await service.findAvailableVehiclesForLocations(
      tenantId,
      pickupLocationId,
      returnLocationId,
      pickupAt,
      returnAt,
    );

    expect(result).toEqual({
      items: vehicles.map((vehicle) => ({
        ...vehicle,
        dailyPrice: '1500.00',
      })),
      pagination: expectedPagination,
    });

    expect(findFirst).toHaveBeenCalledTimes(2);
    expect(findMany).toHaveBeenCalledTimes(1);
  });

  it('does not query vehicles when locations are invalid', async () => {
    findFirst.mockResolvedValue(null);

    await expect(
      service.findAvailableVehiclesForLocations(
        tenantId,
        pickupLocationId,
        returnLocationId,
        pickupAt,
        returnAt,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findMany).not.toHaveBeenCalled();
  });

  it("does not allow another tenant's pickup location", async () => {
    findFirst.mockResolvedValue(null);

    await expect(
      service.validateLocations('tenant-b', pickupLocationId, returnLocationId),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: pickupLocationId,
        tenantId: 'tenant-b',
      }),
    });
  });

  it('rejects reversed dates before querying locations', async () => {
    await expect(
      service.findAvailableVehiclesForLocations(
        tenantId,
        pickupLocationId,
        returnLocationId,
        returnAt,
        pickupAt,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findFirst).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });

  it('rejects equal dates before querying locations', async () => {
    await expect(
      service.findAvailableVehiclesForLocations(
        tenantId,
        pickupLocationId,
        returnLocationId,
        pickupAt,
        pickupAt,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findFirst).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });

  it('rejects invalid dates before querying locations', async () => {
    const invalidDate = new Date('invalid-date');

    await expect(
      service.findAvailableVehiclesForLocations(
        tenantId,
        pickupLocationId,
        returnLocationId,
        invalidDate,
        returnAt,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.findAvailableVehiclesForLocations(
        tenantId,
        pickupLocationId,
        returnLocationId,
        pickupAt,
        invalidDate,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findFirst).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });

  it('rejects reversed dates in direct availability search', async () => {
    await expect(
      service.findAvailableVehicles(tenantId, returnAt, pickupAt),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findMany).not.toHaveBeenCalled();
  });

  it('rejects equal dates in direct availability search', async () => {
    await expect(
      service.findAvailableVehicles(tenantId, pickupAt, pickupAt),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findMany).not.toHaveBeenCalled();
  });

  it('rejects invalid dates in direct availability search', async () => {
    const invalidDate = new Date('invalid-date');

    await expect(
      service.findAvailableVehicles(tenantId, invalidDate, returnAt),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.findAvailableVehicles(tenantId, pickupAt, invalidDate),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findMany).not.toHaveBeenCalled();
  });

  it('accepts an availability range of exactly 90 days', async () => {
    const start = new Date('2027-01-01T10:00:00Z');
    const end = new Date(start.getTime() + 90 * 24 * 60 * 60 * 1000);

    const result = await service.findAvailableVehicles(tenantId, start, end);

    expect(result.items).toEqual([]);
    expect(findMany).toHaveBeenCalledTimes(1);
  });

  it('rejects an availability range exceeding 90 days', async () => {
    const start = new Date('2027-01-01T10:00:00Z');
    const end = new Date(start.getTime() + 90 * 24 * 60 * 60 * 1000 + 1);

    await expect(
      service.findAvailableVehicles(tenantId, start, end),
    ).rejects.toThrow('Reservation date range exceeds maximum duration');

    expect(findMany).not.toHaveBeenCalled();
  });

  it('rejects excessive duration before querying locations', async () => {
    const start = new Date('2027-01-01T10:00:00Z');
    const end = new Date(start.getTime() + 365 * 24 * 60 * 60 * 1000);

    await expect(
      service.findAvailableVehiclesForLocations(
        tenantId,
        pickupLocationId,
        returnLocationId,
        start,
        end,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findFirst).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });

  it('returns hasNextPage true when an extra vehicle exists', async () => {
    const vehicles = Array.from({ length: 21 }, (_, index) =>
      createSelectedVehicle(`vehicle-${String(index + 1).padStart(2, '0')}`),
    );

    findMany.mockResolvedValue(vehicles);

    const result = await service.findAvailableVehicles(
      tenantId,
      pickupAt,
      returnAt,
    );

    expect(result.items).toHaveLength(20);
    expect(result.items[0]?.id).toBe('vehicle-01');
    expect(result.items[19]?.id).toBe('vehicle-20');

    expect(result.pagination).toEqual({
      page: 1,
      limit: 20,
      hasNextPage: true,
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 21,
        orderBy: { id: 'asc' },
      }),
    );
  });

  it('returns the last page without a next page', async () => {
    const vehicles = [
      createSelectedVehicle('vehicle-21'),
      createSelectedVehicle('vehicle-22'),
      createSelectedVehicle('vehicle-23'),
    ];

    findMany.mockResolvedValue(vehicles);

    const result = await service.findAvailableVehicles(
      tenantId,
      pickupAt,
      returnAt,
      2,
      20,
    );

    expect(result.items).toEqual(
      vehicles.map((vehicle) => ({
        ...vehicle,
        dailyPrice: '1500.00',
      })),
    );

    expect(result.pagination).toEqual({
      page: 2,
      limit: 20,
      hasNextPage: false,
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,
        take: 21,
      }),
    );
  });

  it('rejects invalid pagination without querying vehicles', async () => {
    await expect(
      service.findAvailableVehicles(tenantId, pickupAt, returnAt, 1, 51),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findMany).not.toHaveBeenCalled();
  });

  it('passes pagination through the location-aware method', async () => {
    mockValidLocations();

    const vehicles = [createSelectedVehicle('vehicle-11')];
    findMany.mockResolvedValue(vehicles);

    const result = await service.findAvailableVehiclesForLocations(
      tenantId,
      pickupLocationId,
      returnLocationId,
      pickupAt,
      returnAt,
      2,
      10,
    );

    expect(result).toEqual({
      items: vehicles.map((vehicle) => ({
        ...vehicle,
        dailyPrice: '1500.00',
      })),
      pagination: {
        page: 2,
        limit: 10,
        hasNextPage: false,
      },
    });

    expect(findFirst).toHaveBeenCalledTimes(2);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 11,
      }),
    );
  });

  // YENİ TEST 24
  it('selects only public vehicle fields', async () => {
    await service.findAvailableVehicles(tenantId, pickupAt, returnAt);

    const query = findMany.mock.calls[0]?.[0];

    expect(query).toBeDefined();

    expect(query.select).toEqual(publicVehicleSelect);

    const selectedFields = Object.keys(query.select);

    for (const privateField of [
      'tenantId',
      'vin',
      'internalCode',
      'notes',
      'plate',
      'odometerKm',
      'depositAmount',
      'deactivatedAt',
      'createdAt',
      'updatedAt',
    ]) {
      expect(selectedFields).not.toContain(privateField);
    }
  });

  it.each([
    ['1500', VehicleCurrency.TRY, '1500.00'],
    ['50.5', VehicleCurrency.EUR, '50.50'],
    ['99.99', VehicleCurrency.USD, '99.99'],
  ] as const)(
    'returns dailyPrice %s as a decimal string with currency %s',
    async (dailyPrice, currency, expectedPrice) => {
      const vehicle = createSelectedVehicle('vehicle-1', dailyPrice, currency);
      findMany.mockResolvedValue([vehicle]);

      const result = await service.findAvailableVehicles(
        tenantId,
        pickupAt,
        returnAt,
      );

      expect(result.items).toEqual([
        { ...vehicle, dailyPrice: expectedPrice },
      ]);
      expect(result.items[0]?.currency).toBe(currency);
      expect(typeof result.items[0]?.dailyPrice).toBe('string');
    },
  );

  it('returns only allowed public fields including daily price and currency', async () => {
    const vehicle = createSelectedVehicle('vehicle-1');
    findMany.mockResolvedValue([
      {
        ...vehicle,
        tenantId: 'private-tenant',
        plate: '38 ABC 123',
        vin: 'private-vin',
        internalCode: 'private-code',
        notes: 'Private notes',
        depositAmount: new Prisma.Decimal('500.00'),
      },
    ]);

    const result = await service.findAvailableVehicles(
      tenantId,
      pickupAt,
      returnAt,
    );

    expect(result.items).toEqual([
      { ...vehicle, dailyPrice: '1500.00' },
    ]);
  });

  it('rejects invalid limit before querying locations or vehicles', async () => {
    await expect(
      service.findAvailableVehiclesForLocations(
        tenantId,
        pickupLocationId,
        returnLocationId,
        pickupAt,
        returnAt,
        1,
        51,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findFirst).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });

  it('rejects excessive page offset before querying locations or vehicles', async () => {
    await expect(
      service.findAvailableVehiclesForLocations(
        tenantId,
        pickupLocationId,
        returnLocationId,
        pickupAt,
        returnAt,
        52,
        20,
      ),
    ).rejects.toThrow('Availability page is too large');

    expect(findFirst).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });

  it('uses location time zones when searching availability', async () => {
    findFirst
      .mockResolvedValueOnce({
        id: pickupLocationId,
        timeZone: 'Europe/Istanbul',
      })
      .mockResolvedValueOnce({
        id: returnLocationId,
        timeZone: 'Europe/Berlin',
      });

    await service.findAvailableVehiclesFromInputs(
      tenantId,
      pickupLocationId,
      returnLocationId,
      '2027-01-10T13:00:00+03:00',
      '2027-01-15T11:00:00+01:00',
      'UTC',
    );

    expect(findFirst).toHaveBeenCalledTimes(2);
    expect(findMany).toHaveBeenCalledTimes(1);
  });

  it('falls back to tenant time zone when location time zones are null', async () => {
    findFirst.mockResolvedValue({
      timeZone: null,
    });

    await service.findAvailableVehiclesFromInputs(
      tenantId,
      pickupLocationId,
      returnLocationId,
      '2027-01-10T13:00:00+03:00',
      '2027-01-15T13:00:00+03:00',
      'Europe/Istanbul',
    );

    expect(findMany).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid DST time without querying vehicles', async () => {
    findFirst.mockResolvedValue({
      timeZone: 'Europe/Berlin',
    });

    await expect(
      service.findAvailableVehiclesFromInputs(
        tenantId,
        pickupLocationId,
        returnLocationId,
        '2027-03-28T02:30:00+01:00',
        '2027-03-30T12:00:00+02:00',
        'UTC',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findMany).not.toHaveBeenCalled();
  });

  it('accepts an available vehicle', async () => {
    findVehicleFirst.mockResolvedValue({
      id: 'vehicle-a',
    });

    await expect(
      service.assertVehicleAvailable(
        'tenant-a',
        'vehicle-a',
        pickupAt,
        returnAt,
      ),
    ).resolves.toBeUndefined();

    expect(findVehicleFirst).toHaveBeenCalledWith({
      where: {
        id: 'vehicle-a',
        tenantId: 'tenant-a',
        fleetStatus: FleetStatus.ACTIVE,
        reservations: {
          none: {
            status: ReservationStatus.CONFIRMED,
            pickupAt: { lt: returnAt },
            returnAt: { gt: pickupAt },
          },
        },
      },
      select: {
        id: true,
      },
    });
  });

  it('rejects an unavailable vehicle with ConflictException', async () => {
    findVehicleFirst.mockResolvedValue(null);

    await expect(
      service.assertVehicleAvailable(
        'tenant-a',
        'vehicle-a',
        pickupAt,
        returnAt,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('always scopes vehicle availability to the tenant', async () => {
    findVehicleFirst.mockResolvedValue(null);

    await expect(
      service.assertVehicleAvailable(
        'tenant-b',
        'vehicle-a',
        pickupAt,
        returnAt,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(findVehicleFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'vehicle-a',
          tenantId: 'tenant-b',
        }),
      }),
    );
  });

  it('rejects invalid dates before querying the vehicle', async () => {
    await expect(
      service.assertVehicleAvailable(
        'tenant-a',
        'vehicle-a',
        returnAt,
        pickupAt,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findVehicleFirst).not.toHaveBeenCalled();
  });

  describe('Transaction-aware availability', () => {

    const txFindLocation = vi.fn();

    const txFindVehicle = vi.fn();

    const tx = {
      location: {
        findFirst: txFindLocation,
      },
      vehicle: {
        findFirst: txFindVehicle,
      },
    } as unknown as Prisma.TransactionClient;


    beforeEach(() => {
      vi.resetAllMocks();
    });


    it('validates both locations using the provided transaction', async () => {

      txFindLocation
        .mockResolvedValueOnce({
          id: pickupLocationId,
          tenantId,
          allowsPickup: true,
        })
        .mockResolvedValueOnce({
          id: returnLocationId,
          tenantId,
          allowsReturn: true,
        });

      const result =
        await service.validateLocations(
          tenantId,
          pickupLocationId,
          returnLocationId,
          tx,
        );

      expect(result.pickupLocation.id)
        .toBe(pickupLocationId);

      expect(result.returnLocation.id)
        .toBe(returnLocationId);

      expect(txFindLocation)
        .toHaveBeenCalledTimes(2);

      expect(txFindLocation)
        .toHaveBeenNthCalledWith(1, {
          where: {
            id: pickupLocationId,
            tenantId,
            isActive: true,
            deletedAt: null,
            allowsPickup: true,
          },
        });

      expect(txFindLocation)
        .toHaveBeenNthCalledWith(2, {
          where: {
            id: returnLocationId,
            tenantId,
            isActive: true,
            deletedAt: null,
            allowsReturn: true,
          },
        });

      expect(findFirst).not.toHaveBeenCalled();
    });


    it('rejects an invalid location inside the transaction', async () => {

      txFindLocation.mockResolvedValue(null);

      await expect(
        service.validateLocations(
          tenantId,
          pickupLocationId,
          returnLocationId,
          tx,
        ),
      ).rejects.toBeInstanceOf(
        BadRequestException,
      );

      expect(findFirst).not.toHaveBeenCalled();
    });


    it('checks vehicle availability using the provided transaction', async () => {

      txFindVehicle.mockResolvedValue({
        id: 'vehicle-1',
      });

      await expect(
        service.assertVehicleAvailable(
          tenantId,
          'vehicle-1',
          pickupAt,
          returnAt,
          tx,
        ),
      ).resolves.toBeUndefined();

      expect(txFindVehicle)
        .toHaveBeenCalledWith({
          where: {
            id: 'vehicle-1',
            tenantId,
            fleetStatus: FleetStatus.ACTIVE,

            reservations: {
              none: {
                status:
                  ReservationStatus.CONFIRMED,

                pickupAt: {
                  lt: returnAt,
                },

                returnAt: {
                  gt: pickupAt,
                },
              },
            },
          },
          select: {
            id: true,
          },
        });

      expect(findVehicleFirst)
        .not.toHaveBeenCalled();
    });


    it('rejects an unavailable vehicle inside the transaction', async () => {

      txFindVehicle.mockResolvedValue(null);

      await expect(
        service.assertVehicleAvailable(
          tenantId,
          'vehicle-1',
          pickupAt,
          returnAt,
          tx,
        ),
      ).rejects.toBeInstanceOf(
        ConflictException,
      );

      expect(findVehicleFirst)
        .not.toHaveBeenCalled();
    });

    it('rejects invalid dates before querying the transaction', async () => {

      await expect(
        service.assertVehicleAvailable(
          tenantId,
          'vehicle-1',
          returnAt,
          pickupAt,
          tx,
        ),
      ).rejects.toBeInstanceOf(
        BadRequestException,
      );

      expect(txFindVehicle)
        .not.toHaveBeenCalled();

      expect(findVehicleFirst)
        .not.toHaveBeenCalled();
    });
  });
});
