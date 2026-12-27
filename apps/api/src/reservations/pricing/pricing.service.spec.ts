import { BadRequestException, ConflictException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  FleetStatus,
  Prisma,
  VehicleCurrency,
  ExtraServicePricingType,
} from '../../../generated/prisma/client.js';

import { PrismaService } from '../../prisma/prisma.service.js';
import { PricingService } from './pricing.service.js';

import { AvailabilityService } from '../availability/availability.service.js';

describe('PricingService', () => {
  const findFirst = vi.fn();
  const findMany = vi.fn();
  const assertVehicleAvailable = vi.fn();
  const validateLocations = vi.fn();

  let service: PricingService;

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('QUOTE_TOKEN_SECRET', '0123456789abcdef'.repeat(4));
    validateLocations.mockResolvedValue({
      pickupLocation: {
        id: 'pickup-1',
        timeZone: 'Europe/Istanbul',
      },
      returnLocation: {
        id: 'return-1',
        timeZone: 'Europe/Istanbul',
      },
    });

    service = new PricingService(
      {
        vehicle: { findFirst },
        extraService: { findMany },
      } as unknown as PrismaService,
      {
        assertVehicleAvailable,
        validateLocations,
      } as unknown as AvailabilityService,
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('finds an active vehicle belonging to the tenant', async () => {
    const vehicle = {
      id: 'vehicle-a',
      dailyPrice: new Prisma.Decimal('1500.00'),
      currency: 'TRY',
      depositAmount: new Prisma.Decimal('3000.00'),
    };

    findFirst.mockResolvedValue(vehicle);

    const result = await service.findValidVehicle('tenant-a', 'vehicle-a');

    expect(result).toEqual(vehicle);

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: 'vehicle-a',
        tenantId: 'tenant-a',
        fleetStatus: FleetStatus.ACTIVE,
      },
      select: {
        id: true,
        dailyPrice: true,
        currency: true,
        depositAmount: true,
      },
    });
  });

  it('rejects a vehicle that cannot be found', async () => {
    findFirst.mockResolvedValue(null);

    await expect(
      service.findValidVehicle('tenant-a', 'unknown-vehicle'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a vehicle belonging to another tenant', async () => {
    findFirst.mockResolvedValue(null);

    await expect(
      service.findValidVehicle('tenant-a', 'tenant-b-vehicle'),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'tenant-b-vehicle',
          tenantId: 'tenant-a',
          fleetStatus: FleetStatus.ACTIVE,
        },
      }),
    );
  });

  it('requires ACTIVE fleet status', async () => {
    findFirst.mockResolvedValue(null);

    await expect(
      service.findValidVehicle('tenant-a', 'inactive-vehicle'),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          fleetStatus: FleetStatus.ACTIVE,
        }),
      }),
    );
  });

  it('finds active extra services belonging to the tenant', async () => {
    const services = [
      {
        id: 'extra-1',
        name: 'Baby Seat',
        pricingType: 'PER_DAY',
        price: new Prisma.Decimal('150.00'),
        currency: 'TRY',
        maxQuantity: 2,
      },
    ];

    findMany.mockResolvedValue(services);

    const result = await service.findValidExtraServices('tenant-a', [
      'extra-1',
    ]);

    expect(result).toEqual(services);

    expect(findMany).toHaveBeenCalledWith({
      where: {
        id: { in: ['extra-1'] },
        tenantId: 'tenant-a',
        isActive: true,
        deletedAt: null,
      },
      select: {
        id: true,
        name: true,
        pricingType: true,
        price: true,
        currency: true,
        maxQuantity: true,
      },
    });
  });

  it('rejects duplicate extra service IDs', async () => {
    await expect(
      service.findValidExtraServices('tenant-a', ['extra-1', 'extra-1']),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findMany).not.toHaveBeenCalled();
  });

  it('rejects unavailable or cross-tenant extra services', async () => {
    findMany.mockResolvedValue([{ id: 'extra-1' }]);

    await expect(
      service.findValidExtraServices('tenant-a', ['extra-1', 'extra-2']),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects more than 20 extra services', async () => {
    const ids = Array.from({ length: 21 }, (_, index) => `extra-${index}`);

    await expect(
      service.findValidExtraServices('tenant-a', ids),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findMany).not.toHaveBeenCalled();
  });

  it('accepts an empty extra services list', async () => {
    findMany.mockResolvedValue([]);

    const result = await service.findValidExtraServices('tenant-a', []);

    expect(result).toEqual([]);
  });

  it('accepts valid extra service selections', () => {
    expect(() =>
      service.validateExtraSelections(
        [{ extraServiceId: 'extra-1', quantity: 2 }],
        [{ id: 'extra-1', maxQuantity: 2, currency: 'TRY' }],
        'TRY',
      ),
    ).not.toThrow();
  });

  it('rejects quantity exceeding maxQuantity', () => {
    expect(() =>
      service.validateExtraSelections(
        [{ extraServiceId: 'extra-1', quantity: 3 }],
        [{ id: 'extra-1', maxQuantity: 2, currency: 'TRY' }],
        'TRY',
      ),
    ).toThrow(BadRequestException);
  });

  it.each([0, -1, 1.5, NaN, Infinity])(
    'rejects invalid extra quantity: %s',
    (quantity) => {
      expect(() =>
        service.validateExtraSelections(
          [{ extraServiceId: 'extra-1', quantity }],
          [{ id: 'extra-1', maxQuantity: 5, currency: 'TRY' }],
          'TRY',
        ),
      ).toThrow(BadRequestException);
    },
  );

  it('rejects mismatched currency', () => {
    expect(() =>
      service.validateExtraSelections(
        [{ extraServiceId: 'extra-1', quantity: 1 }],
        [{ id: 'extra-1', maxQuantity: 2, currency: 'EUR' }],
        'TRY',
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects unknown extra service', () => {
    expect(() =>
      service.validateExtraSelections(
        [{ extraServiceId: 'extra-unknown', quantity: 1 }],
        [{ id: 'extra-1', maxQuantity: 2, currency: 'TRY' }],
        'TRY',
      ),
    ).toThrow(BadRequestException);
  });

  it('loads vehicle and extra services for pricing', async () => {
    const vehicle = {
      id: 'vehicle-a',
      dailyPrice: new Prisma.Decimal('1500.00'),
      currency: VehicleCurrency.TRY,
      depositAmount: new Prisma.Decimal('3000.00'),
    };

    const extras = [
      {
        id: 'extra-1',
        name: 'Baby Seat',
        pricingType: 'PER_DAY',
        price: new Prisma.Decimal('150.00'),
        currency: VehicleCurrency.TRY,
        maxQuantity: 2,
      },
    ];

    findFirst.mockResolvedValue(vehicle);
    findMany.mockResolvedValue(extras);

    const selections = [{ extraServiceId: 'extra-1', quantity: 2 }];

    const result = await service.loadPricingCatalog(
      'tenant-a',
      'vehicle-a',
      selections,
    );

    expect(result).toEqual({
      vehicle,
      services: extras,
    });

    expect(findFirst).toHaveBeenCalledTimes(1);
    expect(findMany).toHaveBeenCalledTimes(1);
  });

  it('does not load extras when vehicle is invalid', async () => {
    findFirst.mockResolvedValue(null);

    await expect(
      service.loadPricingCatalog('tenant-a', 'unknown-vehicle', [
        { extraServiceId: 'extra-1', quantity: 1 },
      ]),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findMany).not.toHaveBeenCalled();
  });

  it('rejects catalog when extra currency differs', async () => {
    findFirst.mockResolvedValue({
      id: 'vehicle-a',
      dailyPrice: new Prisma.Decimal('1500.00'),
      currency: VehicleCurrency.TRY,
      depositAmount: null,
    });

    findMany.mockResolvedValue([
      {
        id: 'extra-1',
        name: 'Extra Driver',
        pricingType: 'FIXED',
        price: new Prisma.Decimal('20.00'),
        currency: VehicleCurrency.EUR,
        maxQuantity: 2,
      },
    ]);

    await expect(
      service.loadPricingCatalog('tenant-a', 'vehicle-a', [
        { extraServiceId: 'extra-1', quantity: 1 },
      ]),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('calculates a complete quote for an available vehicle', async () => {
    const pickupAt = new Date('2027-01-10T10:00:00Z');
    const returnAt = new Date('2027-01-13T10:00:00Z');

    findFirst.mockResolvedValue({
      id: 'vehicle-a',
      dailyPrice: new Prisma.Decimal('1500.00'),
      currency: VehicleCurrency.TRY,
      depositAmount: new Prisma.Decimal('3000.00'),
    });

    findMany.mockResolvedValue([
      {
        id: 'extra-1',
        name: 'Baby Seat',
        pricingType: ExtraServicePricingType.PER_DAY,
        price: new Prisma.Decimal('150.00'),
        currency: VehicleCurrency.TRY,
        maxQuantity: 2,
      },
      {
        id: 'extra-2',
        name: 'Extra Driver',
        pricingType: ExtraServicePricingType.FIXED,
        price: new Prisma.Decimal('250.00'),
        currency: VehicleCurrency.TRY,
        maxQuantity: 1,
      },
    ]);

    const result = await service.calculateQuote(
      'tenant-a',
      'vehicle-a',
      pickupAt,
      returnAt,
      [
        { extraServiceId: 'extra-1', quantity: 2 },
        { extraServiceId: 'extra-2', quantity: 1 },
      ],
    );

    expect(result).toEqual({
      rentalDays: 3,
      dailyPrice: '1500.00',
      vehicleTotal: '4500.00',
      extrasTotal: '1150.00',
      rentalTotal: '5650.00',
      currency: VehicleCurrency.TRY,
      depositAmount: '3000.00',
    });

    expect(assertVehicleAvailable).toHaveBeenCalledWith(
      'tenant-a',
      'vehicle-a',
      pickupAt,
      returnAt,
    );
  });

  it('does not calculate a quote for an unavailable vehicle', async () => {
    const pickupAt = new Date('2027-01-10T10:00:00Z');
    const returnAt = new Date('2027-01-13T10:00:00Z');

    assertVehicleAvailable.mockRejectedValue(
      new ConflictException('Vehicle is unavailable'),
    );

    await expect(
      service.calculateQuote('tenant-a', 'vehicle-a', pickupAt, returnAt, []),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(findFirst).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });

  it('calculates a quote using location time zones', async () => {
    validateLocations.mockResolvedValue({
      pickupLocation: {
        id: 'pickup-1',
        timeZone: 'Europe/Istanbul',
      },
      returnLocation: {
        id: 'return-1',
        timeZone: 'Europe/Berlin',
      },
    });

    findFirst.mockResolvedValue({
      id: 'vehicle-a',
      dailyPrice: new Prisma.Decimal('1500.00'),
      currency: VehicleCurrency.TRY,
      depositAmount: null,
    });

    findMany.mockResolvedValue([]);

    const result = await service.calculateQuoteFromInputs(
      'tenant-a',
      'vehicle-a',
      'pickup-1',
      'return-1',
      '2027-01-10T13:00:00+03:00',
      '2027-01-11T11:00:00+01:00',
      'UTC',
      [],
    );

    expect(result.rentalDays).toBe(1);
    expect(result.rentalTotal).toBe('1500.00');

    expect(validateLocations).toHaveBeenCalledWith(
      'tenant-a',
      'pickup-1',
      'return-1',
    );

    expect(assertVehicleAvailable).toHaveBeenCalledWith(
      'tenant-a',
      'vehicle-a',
      new Date('2027-01-10T10:00:00Z'),
      new Date('2027-01-11T10:00:00Z'),
    );
  });

  it('rejects a date with an incorrect UTC offset', async () => {
    await expect(
      service.calculateQuoteFromInputs(
        'tenant-a',
        'vehicle-a',
        'pickup-1',
        'return-1',
        '2027-01-10T13:00:00+01:00',
        '2027-01-15T13:00:00+03:00',
        'Europe/Istanbul',
        [],
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(assertVehicleAvailable).not.toHaveBeenCalled();
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('rejects a location belonging to another tenant', async () => {
    validateLocations.mockRejectedValue(
      new BadRequestException('Invalid pickup or return location'),
    );

    await expect(
      service.calculateQuoteFromInputs(
        'tenant-a',
        'vehicle-a',
        'tenant-b-location',
        'return-1',
        '2027-01-10T13:00:00+03:00',
        '2027-01-15T13:00:00+03:00',
        'Europe/Istanbul',
        [],
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(validateLocations).toHaveBeenCalledWith(
      'tenant-a',
      'tenant-b-location',
      'return-1',
    );

    expect(assertVehicleAvailable).not.toHaveBeenCalled();
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('rejects a reversed date range', async () => {
    await expect(
      service.calculateQuoteFromInputs(
        'tenant-a',
        'vehicle-a',
        'pickup-1',
        'return-1',
        '2027-01-15T13:00:00+03:00',
        '2027-01-10T13:00:00+03:00',
        'Europe/Istanbul',
        [],
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(assertVehicleAvailable).not.toHaveBeenCalled();
    expect(findFirst).not.toHaveBeenCalled();
  });

  describe('Transaction-aware pricing', () => {

    const txFindVehicle = vi.fn();

    const txFindExtras = vi.fn();

    const tx = {
      vehicle: {
        findFirst: txFindVehicle,
      },

      extraService: {
        findMany: txFindExtras,
      },

    } as unknown as Prisma.TransactionClient;

    const pickupAt = new Date(
      '2027-02-01T10:00:00Z',
    );

    const returnAt = new Date(
      '2027-02-03T10:00:00Z',
    );

    const selections = [
      {
        extraServiceId: 'extra-1',
        quantity: 2,
      },
      {
        extraServiceId: 'extra-2',
        quantity: 1,
      },
    ];


    beforeEach(() => {

      txFindVehicle.mockReset();

      txFindExtras.mockReset();

      assertVehicleAvailable.mockResolvedValue(
        undefined,
      );

      txFindVehicle.mockResolvedValue({
        id: 'vehicle-1',

        dailyPrice:
          new Prisma.Decimal('1000.00'),

        currency:
          VehicleCurrency.TRY,

        depositAmount:
          new Prisma.Decimal('3000.00'),
      });

      txFindExtras.mockResolvedValue([
        {
          id: 'extra-1',
          name: 'Child seat',

          pricingType:
            ExtraServicePricingType.PER_DAY,

          price:
            new Prisma.Decimal('100.00'),

          currency:
            VehicleCurrency.TRY,

          maxQuantity: 5,
        },
        {
          id: 'extra-2',
          name: 'Navigation',

          pricingType:
            ExtraServicePricingType.FIXED,

          price:
            new Prisma.Decimal('75.00'),

          currency:
            VehicleCurrency.TRY,

          maxQuantity: 1,
        },
      ]);
    });


    it('calculates quote and extra snapshots using the transaction', async () => {

      const result =
        await service.calculateQuoteDetails(
          'tenant-1',
          'vehicle-1',
          pickupAt,
          returnAt,
          selections,
          tx,
        );

      expect(result.quote).toEqual({
        rentalDays: 2,
        dailyPrice: '1000.00',
        vehicleTotal: '2000.00',
        extrasTotal: '475.00',
        rentalTotal: '2475.00',
        currency: VehicleCurrency.TRY,
        depositAmount: '3000.00',
      });

      expect(result.extraLines).toEqual([
        {
          extraServiceId: 'extra-1',
          nameSnapshot: 'Child seat',

          pricingTypeSnapshot:
            ExtraServicePricingType.PER_DAY,

          unitPriceSnapshot:
            new Prisma.Decimal('100.00'),

          currencySnapshot:
            VehicleCurrency.TRY,

          quantity: 2,

          totalPrice:
            new Prisma.Decimal('400.00'),
        },
        {
          extraServiceId: 'extra-2',
          nameSnapshot: 'Navigation',

          pricingTypeSnapshot:
            ExtraServicePricingType.FIXED,

          unitPriceSnapshot:
            new Prisma.Decimal('75.00'),

          currencySnapshot:
            VehicleCurrency.TRY,

          quantity: 1,

          totalPrice:
            new Prisma.Decimal('75.00'),
        },
      ]);

      expect(assertVehicleAvailable)
        .toHaveBeenCalledWith(
          'tenant-1',
          'vehicle-1',
          pickupAt,
          returnAt,
          tx,
        );

      expect(txFindVehicle)
        .toHaveBeenCalledTimes(1);

      expect(txFindExtras)
        .toHaveBeenCalledTimes(1);

      expect(findFirst)
        .not.toHaveBeenCalled();

      expect(findMany)
        .not.toHaveBeenCalled();
    });


    it('returns only the quote from calculateQuote', async () => {

      const quote = await service.calculateQuote(
        'tenant-1',
        'vehicle-1',
        pickupAt,
        returnAt,
        selections,
        tx,
      );

      expect(quote).toEqual({
        rentalDays: 2,
        dailyPrice: '1000.00',
        vehicleTotal: '2000.00',
        extrasTotal: '475.00',
        rentalTotal: '2475.00',
        currency: VehicleCurrency.TRY,
        depositAmount: '3000.00',
      });

      expect(quote)
        .not.toHaveProperty('extraLines');
    });


    it('returns an empty snapshot list when no extras are selected', async () => {

      txFindExtras.mockResolvedValue([]);

      const result =
        await service.calculateQuoteDetails(
          'tenant-1',
          'vehicle-1',
          pickupAt,
          returnAt,
          [],
          tx,
        );

      expect(result.extraLines).toEqual([]);

      expect(result.quote.extrasTotal)
        .toBe('0.00');

      expect(result.quote.rentalTotal)
        .toBe('2000.00');
    });


    it('does not load pricing catalog for an unavailable vehicle', async () => {

      assertVehicleAvailable.mockRejectedValue(
        new ConflictException(
          'Vehicle is unavailable',
        ),
      );

      await expect(
        service.calculateQuoteDetails(
          'tenant-1',
          'vehicle-1',
          pickupAt,
          returnAt,
          selections,
          tx,
        ),
      ).rejects.toBeInstanceOf(
        ConflictException,
      );

      expect(txFindVehicle)
        .not.toHaveBeenCalled();

      expect(txFindExtras)
        .not.toHaveBeenCalled();
    });


    it('rejects a mismatched extra service currency', async () => {

      txFindExtras.mockResolvedValue([
        {
          id: 'extra-1',
          name: 'Child seat',

          pricingType:
            ExtraServicePricingType.PER_DAY,

          price:
            new Prisma.Decimal('100.00'),

          currency:
            VehicleCurrency.EUR,

          maxQuantity: 5,
        },
      ]);

      await expect(
        service.calculateQuoteDetails(
          'tenant-1',
          'vehicle-1',
          pickupAt,
          returnAt,
          [
            {
              extraServiceId: 'extra-1',
              quantity: 1,
            },
          ],
          tx,
        ),
      ).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects extra quantity exceeding the current catalog limit', async () => {

      await expect(
        service.calculateQuoteDetails(
          'tenant-1',
          'vehicle-1',
          pickupAt,
          returnAt,
          [
            {
              extraServiceId: 'extra-1',
              quantity: 6,
            },
            {
              extraServiceId: 'extra-2',
              quantity: 1,
            },
          ],
          tx,
        ),
      ).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });
});
