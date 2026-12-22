
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  Prisma,
  PrismaClient,
  ReservationOutboxEventType,
  VehicleCurrency,
} from '../../generated/prisma/client.js';

import { ReservationOutboxProducer } from '../../src/reservations/outbox/reservation-outbox.producer.js';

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
  throw new Error('Only local rentacar_test is allowed');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: databaseUrl,
  }),
});

const producer = new ReservationOutboxProducer();

describe('H4 - Transactional Outbox PostgreSQL', () => {
  beforeAll(async () => {
    await prisma.$connect();

    const rows = await prisma.$queryRaw<Array<{ name: string }>>`
      SELECT current_database() AS name
    `;

    if (rows[0]?.name !== 'rentacar_test') {
      throw new Error('Unexpected database');
    }
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rolls back the reservation and outbox event together', async () => {
    const tenantId = randomUUID();
    const vehicleId = randomUUID();
    const locationId = randomUUID();
    const customerId = randomUUID();
    const reservationId = randomUUID();

    await expect(
      prisma.$transaction(async (tx) => {
        await tx.tenant.create({
          data: {
            id: tenantId,
            name: 'H4 Rollback Test',
            slug: `h4-${tenantId}`,
            status: 'APPROVED',
          },
        });

        await tx.vehicle.create({
          data: {
            id: vehicleId,
            tenantId,
            plate: `H4-${vehicleId.slice(0, 8)}`,
            make: 'Toyota',
            model: 'Corolla',
            modelYear: 2025,
            category: 'SEDAN',
            transmission: 'AUTOMATIC',
            fuelType: 'PETROL',
            seatCount: 5,
            odometerKm: 1000,
            dailyPrice: new Prisma.Decimal('1000.00'),
            currency: VehicleCurrency.TRY,
          },
        });

        await tx.location.create({
          data: {
            id: locationId,
            tenantId,
            name: 'H4 Test Branch',
            type: 'BRANCH',
          },
        });

        await tx.customer.create({
          data: {
            id: customerId,
            tenantId,
            firstName: 'Test',
            lastName: 'Customer',
            phone: '+905000000000',
            email: 'customer@example.test',
            dateOfBirth: new Date('2000-01-01T00:00:00Z'),
          },
        });

        await tx.reservation.create({
          data: {
            id: reservationId,
            tenantId,
            customerId,
            vehicleId,
            pickupLocationId: locationId,
            returnLocationId: locationId,
            pickupAt: new Date('2027-03-01T10:00:00Z'),
            returnAt: new Date('2027-03-03T10:00:00Z'),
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

            pickupLocationNameSnapshot: 'H4 Test Branch',
            returnLocationNameSnapshot: 'H4 Test Branch',

            rentalDays: 2,
            dailyPriceSnapshot: new Prisma.Decimal('1000.00'),
            vehicleTotal: new Prisma.Decimal('2000.00'),
            extrasTotal: new Prisma.Decimal('0.00'),
            rentalTotal: new Prisma.Decimal('2000.00'),
            currency: VehicleCurrency.TRY,
          },
        });

        await producer.enqueue(tx, {
          tenantId,
          reservationId,
          eventType: ReservationOutboxEventType.CREATED_TENANT,
          recipientEmail: 'admin@example.test',
        });

        const insideTransaction =
          await tx.reservationOutbox.count({
            where: { reservationId, tenantId },
          });

        expect(insideTransaction).toBe(1);

        // Bilerek hata: bütün transaction geri alınmalı.
        throw new Error('ROLLBACK_TEST');
      }),
    ).rejects.toThrow('ROLLBACK_TEST');

    const reservationCount = await prisma.reservation.count({
      where: { id: reservationId },
    });

    const outboxCount = await prisma.reservationOutbox.count({
      where: { reservationId, tenantId },
    });

    const tenantCount = await prisma.tenant.count({
      where: { id: tenantId },
    });

    expect(reservationCount).toBe(0);
    expect(outboxCount).toBe(0);
    expect(tenantCount).toBe(0);
  });
});
