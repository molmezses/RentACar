import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Client } from 'pg';
import dotenv from 'dotenv';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

const env = dotenv.parse(readFileSync('../../.env.test'));
const databaseUrl = env['DATABASE_URL'];

if (!databaseUrl) {
  throw new Error('Test DATABASE_URL bulunamadı.');
}

const url = new URL(databaseUrl);

if (
  !['postgres:', 'postgresql:'].includes(url.protocol) ||
  !['localhost', '127.0.0.1'].includes(url.hostname) ||
  url.pathname !== '/rentacar_test' ||
  url.port !== '5432'
) {
  throw new Error('Yalnızca yerel rentacar_test kullanılabilir.');
}

const db = new Client({ connectionString: databaseUrl });

describe('H1 - Reservation Domain PostgreSQL Constraints', () => {
  let tenantA: string;
  let tenantB: string;

  beforeAll(async () => {
    await db.connect();

    const result = await db.query(
      'SELECT current_database() AS name',
    );

    expect(result.rows[0].name).toBe('rentacar_test');
  });

  beforeEach(async () => {
    await db.query('BEGIN');

    tenantA = randomUUID();
    tenantB = randomUUID();

    for (const [id, name] of [
      [tenantA, 'Test Tenant A'],
      [tenantB, 'Test Tenant B'],
    ]) {
      await db.query(
        `INSERT INTO "Tenant"
         ("id", "name", "slug", "updatedAt")
         VALUES ($1, $2, $3, NOW())`,
        [id, name, `h1-${id}`],
      );
    }
  });

  afterEach(async () => {
    await db.query('ROLLBACK');
  });

  afterAll(async () => {
    await db.end();
  });

  async function expectConstraintError(
    sql: string,
    params: unknown[],
    expectedCode: string,
    expectedConstraint: string,
  ) {
    await db.query('SAVEPOINT constraint_test');

    let actualError: unknown;

    try {
      await db.query(sql, params);
    } catch (error) {
      actualError = error;
    } finally {
      await db.query('ROLLBACK TO SAVEPOINT constraint_test');
      await db.query('RELEASE SAVEPOINT constraint_test');
    }

    expect(actualError).toMatchObject({
      code: expectedCode,
      constraint: expectedConstraint,
    });
  }

  it('allows two customers with the same email', async () => {
    for (let i = 0; i < 2; i++) {
      await db.query(
        `INSERT INTO "Customer"
         (
           "id", "tenantId", "firstName", "lastName",
           "phone", "email", "dateOfBirth", "updatedAt"
         )
         VALUES (
           $1, $2, 'Test', 'Customer',
           '+905000000000', 'same@example.test',
           '2000-01-01', NOW()
         )`,
        [randomUUID(), tenantA],
      );
    }

    const result = await db.query(
      `SELECT COUNT(*)::int AS count
       FROM "Customer"
       WHERE "tenantId" = $1
         AND "email" = 'same@example.test'`,
      [tenantA],
    );

    expect(result.rows[0].count).toBe(2);
  });

  it('rejects negative extra service prices', async () => {
    await expectConstraintError(
      `INSERT INTO "ExtraService"
       (
         "id", "tenantId", "name", "pricingType",
         "price", "currency", "maxQuantity", "updatedAt"
       )
       VALUES ($1, $2, 'Test Service', 'FIXED', -100, 'TRY', 1, NOW())`,
      [randomUUID(), tenantA],
      '23514',
      'ExtraService_price_nonnegative_check',
    );
  });

  it('rejects zero maxQuantity', async () => {
    await expectConstraintError(
      `INSERT INTO "ExtraService"
       (
         "id", "tenantId", "name", "pricingType",
         "price", "currency", "maxQuantity", "updatedAt"
       )
       VALUES ($1, $2, 'Test Service', 'FIXED', 150, 'TRY', 0, NOW())`,
      [randomUUID(), tenantA],
      '23514',
      'ExtraService_maxQuantity_positive_check',
    );
  });

  it('accepts valid extra service data', async () => {
    const serviceId = randomUUID();

    await db.query(
      `INSERT INTO "ExtraService"
       (
         "id", "tenantId", "name", "pricingType",
         "price", "currency", "maxQuantity", "updatedAt"
       )
       VALUES ($1, $2, 'Baby Seat', 'FIXED', 150, 'TRY', 2, NOW())`,
      [serviceId, tenantA],
    );

    const result = await db.query(
      `SELECT "tenantId", "price", "maxQuantity"
       FROM "ExtraService"
       WHERE "id" = $1`,
      [serviceId],
    );

    expect(result.rows[0].tenantId).toBe(tenantA);
    expect(result.rows[0].price).toBe('150.00');
    expect(result.rows[0].maxQuantity).toBe(2);
  });

  async function createReservationFixture() {
  const customerId = randomUUID();
  const vehicleId = randomUUID();
  const pickupId = randomUUID();
  const returnId = randomUUID();
  const reservationId = randomUUID();

  await db.query(
    `INSERT INTO "Customer"
     ("id", "tenantId", "firstName", "lastName",
      "phone", "email", "dateOfBirth", "updatedAt")
     VALUES ($1, $2, 'Test', 'Customer',
             '+905000000000', 'customer@example.test',
             '2000-01-01', NOW())`,
    [customerId, tenantA],
  );

  for (const [id, name] of [
    [pickupId, 'Airport'],
    [returnId, 'City Center'],
  ]) {
    await db.query(
      `INSERT INTO "Location"
       ("id", "tenantId", "name", "type", "updatedAt")
       VALUES ($1, $2, $3, 'BRANCH', NOW())`,
      [id, tenantA, name],
    );
  }

  await db.query(
    `INSERT INTO "Vehicle"
     ("id", "tenantId", "plate", "make", "model",
      "modelYear", "category", "transmission",
      "fuelType", "seatCount", "odometerKm",
      "dailyPrice", "currency", "updatedAt")
     VALUES ($1, $2, $3, 'Toyota', 'Corolla',
             2025, 'SEDAN', 'AUTOMATIC',
             'HYBRID', 5, 1000, 1800, 'TRY', NOW())`,
    [vehicleId, tenantA, `H1-${randomUUID()}`],
  );

  await db.query(
    `INSERT INTO "Reservation" (
      "id", "tenantId", "customerId", "vehicleId",
      "pickupLocationId", "returnLocationId",
      "pickupAt", "returnAt",
      "trackingCodeHash", "trackingKeyVersion",
      "customerFirstNameSnapshot", "customerLastNameSnapshot",
      "customerPhoneSnapshot", "customerEmailSnapshot",
      "vehicleMakeSnapshot", "vehicleModelSnapshot",
      "vehiclePlateSnapshot", "vehicleCategorySnapshot",
      "pickupLocationNameSnapshot",
      "returnLocationNameSnapshot",
      "rentalDays", "dailyPriceSnapshot",
      "vehicleTotal", "extrasTotal", "rentalTotal",
      "currency", "updatedAt"
    ) VALUES (
      $1, $2, $3, $4, $5, $6,
      '2027-01-10T09:00:00Z',
      '2027-01-12T09:00:00Z',
      $7, 1,
      'Test', 'Customer',
      '+905000000000', 'customer@example.test',
      'Toyota', 'Corolla', 'TEST-PLATE', 'SEDAN',
      'Airport', 'City Center',
      2, 1800, 3600, 300, 3900, 'TRY', NOW()
    )`,
    [
      reservationId,
      tenantA,
      customerId,
      vehicleId,
      pickupId,
      returnId,
      randomUUID(),
    ],
  );

  return { reservationId, vehicleId, customerId };
}

it('rejects cross-tenant extra services', async () => {
  const { reservationId } = await createReservationFixture();

  const serviceB = randomUUID();

  await db.query(
    `INSERT INTO "ExtraService"
     ("id", "tenantId", "name", "pricingType",
      "price", "currency", "maxQuantity", "updatedAt")
     VALUES ($1, $2, 'Navigation', 'FIXED',
             200, 'TRY', 1, NOW())`,
    [serviceB, tenantB],
  );

  await expectConstraintError(
    `INSERT INTO "ReservationExtra"
     ("id", "tenantId", "reservationId", "extraServiceId",
      "nameSnapshot", "pricingTypeSnapshot",
      "unitPriceSnapshot", "currencySnapshot",
      "quantity", "totalPrice")
     VALUES ($1, $2, $3, $4,
             'Navigation', 'FIXED', 200, 'TRY', 1, 200)`,
    [randomUUID(), tenantA, reservationId, serviceB],
    '23503',
    'ReservationExtra_extraServiceId_tenantId_fkey',
  );
});

it('preserves snapshots and rejects duplicate services', async () => {
  const { reservationId } = await createReservationFixture();

  const serviceId = randomUUID();

  await db.query(
    `INSERT INTO "ExtraService"
     ("id", "tenantId", "name", "pricingType",
      "price", "currency", "maxQuantity", "updatedAt")
     VALUES ($1, $2, 'Baby Seat', 'FIXED',
             150, 'TRY', 3, NOW())`,
    [serviceId, tenantA],
  );

  const extraId = randomUUID();

  const insertExtra = `
    INSERT INTO "ReservationExtra"
    ("id", "tenantId", "reservationId", "extraServiceId",
     "nameSnapshot", "pricingTypeSnapshot",
     "unitPriceSnapshot", "currencySnapshot",
     "quantity", "totalPrice")
    VALUES ($1, $2, $3, $4, 'Baby Seat',
            'FIXED', 150, 'TRY', 2, 300)
  `;

  await db.query(insertExtra, [
    extraId,
    tenantA,
    reservationId,
    serviceId,
  ]);

  // Aynı hizmet ikinci kez eklenememeli.
  await expectConstraintError(
    insertExtra,
    [randomUUID(), tenantA, reservationId, serviceId],
    '23505',
    'ReservationExtra_tenantId_reservationId_extraServiceId_key',
  );

  // Güncel katalog bilgilerini değiştir.
  await db.query(
    `UPDATE "ExtraService"
     SET "name" = 'New Baby Seat',
         "price" = 250,
         "updatedAt" = NOW()
     WHERE "id" = $1`,
    [serviceId],
  );

  const result = await db.query(
    `SELECT
       re."nameSnapshot",
       re."unitPriceSnapshot",
       re."totalPrice",
       es."name" AS "currentName",
       es."price" AS "currentPrice"
     FROM "ReservationExtra" re
     JOIN "ExtraService" es
       ON re."extraServiceId" = es."id"
      AND re."tenantId" = es."tenantId"
     WHERE re."id" = $1`,
    [extraId],
  );

  const row = result.rows[0];

  expect(row.nameSnapshot).toBe('Baby Seat');
  expect(row.unitPriceSnapshot).toBe('150.00');
  expect(row.totalPrice).toBe('300.00');

  expect(row.currentName).toBe('New Baby Seat');
  expect(row.currentPrice).toBe('250.00');
});

it('rejects cross-tenant customers', async () => {
  const { reservationId } = await createReservationFixture();

  const customerB = randomUUID();

  await db.query(
    `INSERT INTO "Customer"
     ("id", "tenantId", "firstName", "lastName",
      "phone", "email", "dateOfBirth", "updatedAt")
     VALUES ($1, $2, 'Other', 'Customer',
             '+905000000001', 'other@example.test',
             '2000-01-01', NOW())`,
    [customerB, tenantB],
  );

  await expectConstraintError(
    `UPDATE "Reservation"
     SET "customerId" = $1
     WHERE "id" = $2`,
    [customerB, reservationId],
    '23503',
    'Reservation_customerId_tenantId_fkey',
  );
});

it('rejects cross-tenant pickup locations', async () => {
  const { reservationId } = await createReservationFixture();

  const locationB = randomUUID();

  await db.query(
    `INSERT INTO "Location"
     ("id", "tenantId", "name", "type", "updatedAt")
     VALUES ($1, $2, 'Other Airport', 'AIRPORT', NOW())`,
    [locationB, tenantB],
  );

  await expectConstraintError(
    `UPDATE "Reservation"
     SET "pickupLocationId" = $1
     WHERE "id" = $2`,
    [locationB, reservationId],
    '23503',
    'Reservation_pickupLocationId_tenantId_fkey',
  );
});

it('rejects a return date earlier than pickup', async () => {
  const { reservationId } = await createReservationFixture();

  await db.query('SAVEPOINT invalid_period');

  let actualError: unknown;

  try {
    await db.query(
      `UPDATE "Reservation"
       SET "returnAt" = "pickupAt" - INTERVAL '1 hour'
       WHERE "id" = $1`,
      [reservationId],
    );
  } catch (error) {
    actualError = error;
  } finally {
    await db.query('ROLLBACK TO SAVEPOINT invalid_period');
    await db.query('RELEASE SAVEPOINT invalid_period');
  }

  expect(actualError).toMatchObject({
    code: '23514',
  });

  const constraint = (actualError as { constraint?: string })
    ?.constraint;

  expect([
    'Reservation_valid_period_check',
    'Reservation_rentalDays_consistency_check',
  ]).toContain(constraint);
});

it('rejects inconsistent rental days', async () => {
  const { reservationId } = await createReservationFixture();

  await expectConstraintError(
    `UPDATE "Reservation"
     SET "rentalDays" = 1
     WHERE "id" = $1`,
    [reservationId],
    '23514',
    'Reservation_rentalDays_consistency_check',
  );
});

it('rejects negative reservation prices', async () => {
  const { reservationId } = await createReservationFixture();

  await expectConstraintError(
    `UPDATE "Reservation"
     SET "dailyPriceSnapshot" = -100
     WHERE "id" = $1`,
    [reservationId],
    '23514',
    'Reservation_prices_nonnegative_check',
  );
});

it('rejects inconsistent rental totals', async () => {
  const { reservationId } = await createReservationFixture();

  await expectConstraintError(
    `UPDATE "Reservation"
     SET "rentalTotal" = 1
     WHERE "id" = $1`,
    [reservationId],
    '23514',
    'Reservation_total_consistency_check',
  );
});


});