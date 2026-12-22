import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  Prisma,
  PrismaClient,
  ReservationOutboxEventType,
  VehicleCurrency,
} from '../../generated/prisma/client.js';
import { ReservationOutboxRepository } from '../../src/reservations/outbox/reservation-outbox.repository.js';
import type { PrismaService } from '../../src/prisma/prisma.service.js';

const databaseUrl = process.env['TEST_DATABASE_URL'];
if (!databaseUrl) throw new Error('TEST_DATABASE_URL is required');
const url = new URL(databaseUrl);
if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1'].includes(url.hostname) ||
    url.port !== '5432' || url.pathname !== '/rentacar_test') {
  throw new Error('Only local rentacar_test database is allowed');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
const repository = new ReservationOutboxRepository(prisma as unknown as PrismaService);

const claimDate = new Date('2027-01-05T12:00:00.000Z');
const leaseMs = 120_000;

describe('H4 ReservationOutboxRepository - PostgreSQL', () => {
  let tenantId: string;
  let vehicleId: string;
  let locationId: string;
  let customerId: string;
  let reservationId: string;
  let outboxId: string;

  beforeAll(async () => {
    await prisma.$connect();
    const rows = await prisma.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`;
    if (rows[0]?.name !== 'rentacar_test') throw new Error('Wrong database');
  });

  beforeEach(async () => {
    tenantId = randomUUID();
    vehicleId = randomUUID();
    locationId = randomUUID();
    customerId = randomUUID();
    reservationId = randomUUID();
    outboxId = randomUUID();

    await prisma.tenant.create({ data: {
      id: tenantId, slug: `h4-${tenantId}`, name: 'H4 DB Tenant', status: 'APPROVED',
    } });
    await prisma.vehicle.create({ data: {
      id: vehicleId, tenantId, plate: `H4-${vehicleId.slice(0, 8)}`,
      make: 'Toyota', model: 'Corolla', modelYear: 2025,
      category: 'SEDAN', transmission: 'AUTOMATIC', fuelType: 'PETROL',
      seatCount: 5, odometerKm: 1000,
      dailyPrice: new Prisma.Decimal('1000.00'), currency: VehicleCurrency.TRY,
    } });
    await prisma.location.create({ data: {
      id: locationId, tenantId, name: 'H4 Branch', type: 'BRANCH',
    } });
    await prisma.customer.create({ data: {
      id: customerId, tenantId, firstName: 'Test', lastName: 'Customer',
      phone: '+905000000000', email: 'customer@example.test',
      dateOfBirth: new Date('2000-01-01T00:00:00.000Z'),
    } });
    await prisma.reservation.create({ data: {
      id: reservationId, tenantId, customerId, vehicleId,
      pickupLocationId: locationId, returnLocationId: locationId,
      pickupAt: new Date('2027-02-01T10:00:00Z'),
      returnAt: new Date('2027-02-03T10:00:00Z'),
      trackingCodeHash: randomUUID(), trackingKeyVersion: 1,
      customerFirstNameSnapshot: 'Test', customerLastNameSnapshot: 'Customer',
      customerPhoneSnapshot: '+905000000000',
      customerEmailSnapshot: 'customer@example.test',
      vehicleMakeSnapshot: 'Toyota', vehicleModelSnapshot: 'Corolla',
      vehiclePlateSnapshot: 'H4-TEST', vehicleCategorySnapshot: 'SEDAN',
      pickupLocationNameSnapshot: 'H4 Branch',
      returnLocationNameSnapshot: 'H4 Branch',
      rentalDays: 2, dailyPriceSnapshot: new Prisma.Decimal('1000.00'),
      vehicleTotal: new Prisma.Decimal('2000.00'),
      extrasTotal: new Prisma.Decimal('0.00'),
      rentalTotal: new Prisma.Decimal('2000.00'), currency: VehicleCurrency.TRY,
    } });
    await prisma.reservationOutbox.create({ data: {
      id: outboxId, tenantId, reservationId,
      eventType: ReservationOutboxEventType.CONFIRMED_CUSTOMER,
      recipientEmail: 'customer@example.test',
    } });
  });

  afterEach(async () => {
    if (!tenantId) return;
    await prisma.reservationOutbox.deleteMany({ where: { tenantId } });
    await prisma.reservation.deleteMany({ where: { tenantId } });
    await prisma.customer.deleteMany({ where: { tenantId } });
    await prisma.location.deleteMany({ where: { tenantId } });
    await prisma.vehicle.deleteMany({ where: { tenantId } });
    await prisma.tenant.deleteMany({ where: { id: tenantId } });
  });

  afterAll(async () => { await prisma.$disconnect(); });

  it('only one of two simultaneous workers claims an event', async () => {
    const [a, b] = await Promise.all([
      repository.claimNext(claimDate, leaseMs),
      repository.claimNext(claimDate, leaseMs),
    ]);
    const successes = [a, b].filter((x) => x?.id === outboxId);
    expect(successes).toHaveLength(1);
    const event = await prisma.reservationOutbox.findUniqueOrThrow({ where: { id: outboxId } });
    expect(event.status).toBe('PROCESSING');
    expect(event.attempts).toBe(1);
  });

  it('does not allow an expired claim to mark a new owner as sent', async () => {
    const first = await repository.claimNext(claimDate, leaseMs);
    expect(first?.id).toBe(outboxId);
    const nextTime = new Date(claimDate.getTime() + leaseMs + 1);
    const second = await repository.claimNext(nextTime, leaseMs);
    expect(second?.id).toBe(outboxId);
    expect(second?.claimId).not.toBe(first?.claimId);
    expect(await repository.markSent(outboxId, first!.claimId, nextTime)).toBe(false);
    expect(await repository.markSent(outboxId, second!.claimId, nextTime)).toBe(true);
    const event = await prisma.reservationOutbox.findUniqueOrThrow({ where: { id: outboxId } });
    expect(event.status).toBe('SENT');
    expect(event.attempts).toBe(2);
    expect(event.claimId).toBeNull();
    expect(event.encryptedPayload).toBeNull();
  });

  it('retries failed events only after nextAttemptAt', async () => {
    const first = await repository.claimNext(claimDate, leaseMs);
    expect(first?.id).toBe(outboxId);
    const nextAttemptAt = new Date(claimDate.getTime() + 60_000);
    expect(await repository.markFailed(outboxId, first!.claimId,
      claimDate, nextAttemptAt, 'EMAIL_SEND_FAILED')).toBe(true);
    expect(await repository.claimNext(new Date(claimDate.getTime() + 59_999), leaseMs)).toBeNull();
    const second = await repository.claimNext(nextAttemptAt, leaseMs);
    expect(second?.id).toBe(outboxId);
    expect(second?.claimId).not.toBe(first?.claimId);
  });

  it('terminates exhausted stale leases and rejects new claims', async () => {
    await prisma.reservationOutbox.update({ where: { id: outboxId }, data: {
      status: 'PROCESSING', attempts: 5, claimId: randomUUID(),
      lockedUntil: new Date(claimDate.getTime() - 1), encryptedPayload: 'v1.example',
    } });
    expect(await repository.recoverExhausted(claimDate)).toBe(1);
    const event = await prisma.reservationOutbox.findUniqueOrThrow({ where: { id: outboxId } });
    expect(event.status).toBe('FAILED');
    expect(event.nextAttemptAt).toBeNull();
    expect(event.claimId).toBeNull();
    expect(event.encryptedPayload).toBeNull();
    expect(await repository.claimNext(claimDate, leaseMs)).toBeNull();
  });

  it('redacts old sent email while retaining the dedupe record', async () => {
    const old = new Date('2026-11-01T00:00:00.000Z');
    await prisma.reservationOutbox.update({ where: { id: outboxId }, data: {
      status: 'SENT', sentAt: old, encryptedPayload: 'v1.example',
    } });
    expect(await repository.redactOldTerminal(claimDate)).toBe(1);
    const event = await prisma.reservationOutbox.findUniqueOrThrow({ where: { id: outboxId } });
    expect(event.recipientEmail).toBe('redacted@invalid.example');
    expect(event.encryptedPayload).toBeNull();
    expect(event.eventType).toBe(ReservationOutboxEventType.CONFIRMED_CUSTOMER);
  });

  it('rejects a duplicate reservation event', async () => {
    await expect(prisma.reservationOutbox.create({ data: {
      tenantId, reservationId, eventType: ReservationOutboxEventType.CONFIRMED_CUSTOMER,
      recipientEmail: 'customer@example.test',
    } })).rejects.toMatchObject({ code: 'P2002' });
  });
});
