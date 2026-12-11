import { randomUUID } from 'node:crypto';

import { PrismaPg } from '@prisma/adapter-pg';
import { BadRequestException, ConflictException } from '@nestjs/common';

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  PrismaClient,
  Prisma,
  VehicleCurrency,
  ExtraServicePricingType,
  ReservationStatus,
} from '../../generated/prisma/client.js';

import type { PrismaService } from '../../src/prisma/prisma.service.js';

import { AvailabilityService } from '../../src/reservations/availability/availability.service.js';
import { PricingService } from '../../src/reservations/pricing/pricing.service.js';

// Test veritabanı dışında çalışmayı engelle.
const databaseUrl = process.env['TEST_DATABASE_URL'];

if (!databaseUrl) {
  throw new Error('TEST_DATABASE_URL is required');
}

const url = new URL(databaseUrl);

if (
  !['postgres:', 'postgresql:'].includes(url.protocol) ||
  !['localhost', '127.0.0.1'].includes(url.hostname) ||
  url.port !== '5432' ||
  url.pathname !== '/rentacar_test'
) {
  throw new Error('Only local rentacar_test database is allowed');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: databaseUrl,
  }),
});

const availability = new AvailabilityService(
  prisma as unknown as PrismaService,
);

const pricing = new PricingService(
  prisma as unknown as PrismaService,
  availability,
);

describe('H3 - Pricing PostgreSQL Integration', () => {
  let tenantA: string;
  let tenantB: string;

  let vehicleA: string;
  let vehicleB: string;

  let pickupLocationId: string;
  let returnLocationId: string;

  let extraA: string;
  let extraB: string;

  let databaseVerified = false;

  const pickupAt = '2027-01-10T13:00:00+03:00';
  const returnAt = '2027-01-13T13:00:00+03:00';

  beforeAll(async () => {
    await prisma.$connect();

    const result = await prisma.$queryRaw<Array<{ name: string }>>`
      SELECT current_database() AS name
    `;

    if (result[0]?.name !== 'rentacar_test') {
      throw new Error('Unexpected database connection');
    }

    databaseVerified = true;
  });

  beforeEach(async () => {
    tenantA = randomUUID();
    tenantB = randomUUID();

    vehicleA = randomUUID();
    vehicleB = randomUUID();

    pickupLocationId = randomUUID();
    returnLocationId = randomUUID();

    extraA = randomUUID();
    extraB = randomUUID();

    vi.stubEnv('QUOTE_TOKEN_SECRET', '0123456789abcdef'.repeat(4));

    await prisma.tenant.createMany({
      data: [
        {
          id: tenantA,
          name: 'H3 Tenant A',
          slug: `h3-${tenantA}`,
          status: 'APPROVED',
        },
        {
          id: tenantB,
          name: 'H3 Tenant B',
          slug: `h3-${tenantB}`,
          status: 'APPROVED',
        },
      ],
    });

    await prisma.vehicle.createMany({
      data: [
        {
          id: vehicleA,
          tenantId: tenantA,
          plate: `H3A-${vehicleA.slice(0, 8)}`,
          make: 'Toyota',
          model: 'Corolla',
          modelYear: 2025,
          category: 'SEDAN',
          transmission: 'AUTOMATIC',
          fuelType: 'HYBRID',
          seatCount: 5,
          odometerKm: 1000,
          dailyPrice: new Prisma.Decimal('1500.00'),
          depositAmount: new Prisma.Decimal('3000.00'),
          currency: VehicleCurrency.TRY,
        },
        {
          id: vehicleB,
          tenantId: tenantB,
          plate: `H3B-${vehicleB.slice(0, 8)}`,
          make: 'Honda',
          model: 'Civic',
          modelYear: 2025,
          category: 'SEDAN',
          transmission: 'AUTOMATIC',
          fuelType: 'PETROL',
          seatCount: 5,
          odometerKm: 1000,
          dailyPrice: new Prisma.Decimal('100.00'),
          currency: VehicleCurrency.TRY,
        },
      ],
    });

    await prisma.location.createMany({
      data: [
        {
          id: pickupLocationId,
          tenantId: tenantA,
          name: 'Pickup Branch',
          type: 'BRANCH',
          timeZone: 'Europe/Istanbul',
          allowsPickup: true,
        },
        {
          id: returnLocationId,
          tenantId: tenantA,
          name: 'Return Branch',
          type: 'BRANCH',
          timeZone: 'Europe/Istanbul',
          allowsReturn: true,
        },
      ],
    });

    await prisma.extraService.createMany({
      data: [
        {
          id: extraA,
          tenantId: tenantA,
          name: 'Baby Seat',
          pricingType: ExtraServicePricingType.PER_DAY,
          price: new Prisma.Decimal('150.00'),
          currency: VehicleCurrency.TRY,
          maxQuantity: 2,
        },
        {
          id: extraB,
          tenantId: tenantB,
          name: 'Other Tenant Extra',
          pricingType: ExtraServicePricingType.FIXED,
          price: new Prisma.Decimal('10.00'),
          currency: VehicleCurrency.TRY,
          maxQuantity: 1,
        },
      ],
    });
  });

  afterEach(async () => {
    vi.unstubAllEnvs();

    if (!databaseVerified || !tenantA || !tenantB) {
      return;
    }

    const tenantIds = [tenantA, tenantB];
    const where = {
      tenantId: { in: tenantIds },
    };

    await prisma.$transaction([
      prisma.reservationExtra.deleteMany({ where }),
      prisma.reservation.deleteMany({ where }),
      prisma.extraService.deleteMany({ where }),
      prisma.customer.deleteMany({ where }),
      prisma.vehicle.deleteMany({ where }),
      prisma.location.deleteMany({ where }),
      prisma.tenant.deleteMany({
        where: {
          id: { in: tenantIds },
        },
      }),
    ]);

  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function createConfirmedReservation(
    reservationPickupAt: Date,
    reservationReturnAt: Date,
  ) {
    const customerId = randomUUID();

    await prisma.customer.create({
      data: {
        id: customerId,
        tenantId: tenantA,
        firstName: 'Test',
        lastName: 'Customer',
        phone: '+905000000000',
        email: 'customer@example.test',
        dateOfBirth: new Date('2000-01-01T00:00:00Z'),
      },
    });

    await prisma.reservation.create({
      data: {
        id: randomUUID(),
        tenantId: tenantA,
        customerId,
        vehicleId: vehicleA,
        pickupLocationId,
        returnLocationId,

        pickupAt: reservationPickupAt,
        returnAt: reservationReturnAt,
        status: ReservationStatus.CONFIRMED,

        trackingCodeHash: randomUUID(),
        trackingKeyVersion: 1,

        customerFirstNameSnapshot: 'Test',
        customerLastNameSnapshot: 'Customer',
        customerPhoneSnapshot: '+905000000000',
        customerEmailSnapshot: 'customer@example.test',

        vehicleMakeSnapshot: 'Toyota',
        vehicleModelSnapshot: 'Corolla',
        vehiclePlateSnapshot: 'TEST-PLATE',
        vehicleCategorySnapshot: 'SEDAN',

        pickupLocationNameSnapshot: 'Pickup Branch',
        returnLocationNameSnapshot: 'Return Branch',

        rentalDays: 1,
        dailyPriceSnapshot: new Prisma.Decimal('1500.00'),
        vehicleTotal: new Prisma.Decimal('1500.00'),
        extrasTotal: new Prisma.Decimal('0.00'),
        rentalTotal: new Prisma.Decimal('1500.00'),
        currency: VehicleCurrency.TRY,
      },
    });
  }

  it('calculates a real quote from PostgreSQL prices', async () => {
    const result = await pricing.calculateQuoteFromInputs(
      tenantA,
      vehicleA,
      pickupLocationId,
      returnLocationId,
      pickupAt,
      returnAt,
      'Europe/Istanbul',
      [
        {
          extraServiceId: extraA,
          quantity: 2,
        },
      ],
    );

    expect(result).toEqual({
      rentalDays: 3,
      dailyPrice: '1500.00',
      vehicleTotal: '4500.00',
      extrasTotal: '900.00',
      rentalTotal: '5400.00',
      currency: VehicleCurrency.TRY,
      depositAmount: '3000.00',
      quoteToken: expect.any(String) as string,
    });
  });

  it('rejects a vehicle owned by another tenant', async () => {
    await expect(
      pricing.calculateQuoteFromInputs(
        tenantA,
        vehicleB,
        pickupLocationId,
        returnLocationId,
        pickupAt,
        returnAt,
        'Europe/Istanbul',
        [],
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects an extra service owned by another tenant', async () => {
    await expect(
      pricing.calculateQuoteFromInputs(
        tenantA,
        vehicleA,
        pickupLocationId,
        returnLocationId,
        pickupAt,
        returnAt,
        'Europe/Istanbul',
        [
          {
            extraServiceId: extraB,
            quantity: 1,
          },
        ],
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a quote when a confirmed reservation overlaps', async () => {
    await createConfirmedReservation(
      new Date('2027-01-11T10:00:00Z'),
      new Date('2027-01-12T10:00:00Z'),
    );

    await expect(
      pricing.calculateQuoteFromInputs(
        tenantA,
        vehicleA,
        pickupLocationId,
        returnLocationId,
        pickupAt,
        returnAt,
        'Europe/Istanbul',
        [],
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('accepts a quote when reservations only touch at the boundary', async () => {
    await createConfirmedReservation(
      new Date('2027-01-13T10:00:00Z'),
      new Date('2027-01-14T10:00:00Z'),
    );

    const result = await pricing.calculateQuoteFromInputs(
      tenantA,
      vehicleA,
      pickupLocationId,
      returnLocationId,
      pickupAt,
      returnAt,
      'Europe/Istanbul',
      [],
    );

    expect(result.rentalDays).toBe(3);
    expect(result.rentalTotal).toBe('4500.00');
  });

  it('uses the latest vehicle price after a price update', async () => {
    const firstQuote = await pricing.calculateQuoteFromInputs(
      tenantA,
      vehicleA,
      pickupLocationId,
      returnLocationId,
      pickupAt,
      returnAt,
      'Europe/Istanbul',
      [],
    );

    expect(firstQuote.rentalTotal).toBe('4500.00');

    await prisma.vehicle.update({
      where: { id: vehicleA },
      data: {
        dailyPrice: new Prisma.Decimal('2000.00'),
      },
    });

    const secondQuote = await pricing.calculateQuoteFromInputs(
      tenantA,
      vehicleA,
      pickupLocationId,
      returnLocationId,
      pickupAt,
      returnAt,
      'Europe/Istanbul',
      [],
    );

    expect(secondQuote.dailyPrice).toBe('2000.00');
    expect(secondQuote.vehicleTotal).toBe('6000.00');
    expect(secondQuote.rentalTotal).toBe('6000.00');
  });

  it('rejects a quote for an inactive vehicle', async () => {
    await prisma.vehicle.update({
      where: { id: vehicleA },
      data: {
        fleetStatus: 'INACTIVE',
      },
    });

    await expect(
      pricing.calculateQuoteFromInputs(
        tenantA,
        vehicleA,
        pickupLocationId,
        returnLocationId,
        pickupAt,
        returnAt,
        'Europe/Istanbul',
        [],
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects an inactive extra service', async () => {
    await prisma.extraService.update({
      where: { id: extraA },
      data: {
        isActive: false,
      },
    });

    await expect(
      pricing.calculateQuoteFromInputs(
        tenantA,
        vehicleA,
        pickupLocationId,
        returnLocationId,
        pickupAt,
        returnAt,
        'Europe/Istanbul',
        [
          {
            extraServiceId: extraA,
            quantity: 1,
          },
        ],
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects an extra service with a different currency', async () => {
    await prisma.extraService.update({
      where: { id: extraA },
      data: {
        currency: VehicleCurrency.EUR,
      },
    });

    await expect(
      pricing.calculateQuoteFromInputs(
        tenantA,
        vehicleA,
        pickupLocationId,
        returnLocationId,
        pickupAt,
        returnAt,
        'Europe/Istanbul',
        [
          {
            extraServiceId: extraA,
            quantity: 1,
          },
        ],
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
