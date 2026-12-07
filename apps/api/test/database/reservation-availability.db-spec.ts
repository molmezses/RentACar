
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import dotenv from "dotenv";
import { Client } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "../../generated/prisma/client.js";
import { isReservationOverlapError } from "../../src/reservations/utils/is-reservation-overlap-error.js";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

// Testler yalnızca rentacar_test üzerinde çalışabilir.
const env = dotenv.parse(readFileSync("../../.env.test"));
const databaseUrl = env["DATABASE_URL"];

if (!databaseUrl) {
  throw new Error("Test DATABASE_URL bulunamadı.");
}

const url = new URL(databaseUrl);

if (
  !["postgres:", "postgresql:"].includes(url.protocol) ||
  !["localhost", "127.0.0.1"].includes(url.hostname) ||
  url.port !== "5432" ||
  url.pathname !== "/rentacar_test"
) {
  throw new Error(
    "Güvenlik hatası: Yalnızca yerel rentacar_test kullanılabilir.",
  );
}

const db = new Client({ connectionString: databaseUrl });

describe("H2 - PostgreSQL reservation overlap constraint", () => {
  let tenantId: string;
  let customerId: string;
  let vehicleId: string;
  let pickupLocationId: string;
  let returnLocationId: string;
  let transactionOpen = false;

  beforeAll(async () => {
    await db.connect();

    const result = await db.query(
      "SELECT current_database() AS name",
    );

    expect(result.rows[0].name).toBe("rentacar_test");
  });

  beforeEach(async () => {
    await db.query("BEGIN");
    transactionOpen = true;

    tenantId = randomUUID();
    customerId = randomUUID();
    vehicleId = randomUUID();
    pickupLocationId = randomUUID();
    returnLocationId = randomUUID();

    await db.query(
      `INSERT INTO "Tenant"
       ("id", "name", "slug", "updatedAt")
       VALUES ($1, 'H2 Test Tenant', $2, NOW())`,
      [tenantId, `h2-${tenantId}`],
    );

    await db.query(
      `INSERT INTO "Customer"
       (
         "id", "tenantId", "firstName", "lastName",
         "phone", "email", "dateOfBirth", "updatedAt"
       )
       VALUES (
         $1, $2, 'Test', 'Customer',
         '+905000000000', 'h2@example.test',
         '2000-01-01', NOW()
       )`,
      [customerId, tenantId],
    );

    await db.query(
      `INSERT INTO "Vehicle"
       (
         "id", "tenantId", "plate", "make", "model",
         "modelYear", "category", "transmission",
         "fuelType", "seatCount", "odometerKm",
         "dailyPrice", "currency", "updatedAt"
       )
       VALUES (
         $1, $2, $3, 'Toyota', 'Corolla',
         2025, 'SEDAN', 'AUTOMATIC',
         'HYBRID', 5, 1000, 1800, 'TRY', NOW()
       )`,
      [vehicleId, tenantId, `H2-${randomUUID()}`],
    );

    for (const [id, name] of [
      [pickupLocationId, "Airport"],
      [returnLocationId, "City Center"],
    ]) {
      await db.query(
        `INSERT INTO "Location"
         ("id", "tenantId", "name", "type", "updatedAt")
         VALUES ($1, $2, $3, 'BRANCH', NOW())`,
        [id, tenantId, name],
      );
    }
  });

  afterEach(async () => {
    if (transactionOpen) {
      await db.query("ROLLBACK");
      transactionOpen = false;
    }
  });

  afterAll(async () => {
    await db.end();
  });

  // Testler için geçerli rezervasyon verisi oluşturur.
  async function createReservation(
    status: "PENDING" | "CONFIRMED",
    pickupAt: string,
    returnAt: string,
  ): Promise<string> {
    const id = randomUUID();

    const rentalDays = Math.ceil(
      (new Date(returnAt).getTime() -
        new Date(pickupAt).getTime()) /
        (24 * 60 * 60 * 1000),
    );

    const dailyPrice = 1800;
    const vehicleTotal = rentalDays * dailyPrice;

    await db.query(
      `INSERT INTO "Reservation" (
        "id", "tenantId", "customerId", "vehicleId",
        "pickupLocationId", "returnLocationId",
        "pickupAt", "returnAt", "status",
        "trackingCodeHash", "trackingKeyVersion",
        "customerFirstNameSnapshot",
        "customerLastNameSnapshot",
        "customerPhoneSnapshot",
        "customerEmailSnapshot",
        "vehicleMakeSnapshot",
        "vehicleModelSnapshot",
        "vehiclePlateSnapshot",
        "vehicleCategorySnapshot",
        "pickupLocationNameSnapshot",
        "returnLocationNameSnapshot",
        "rentalDays", "dailyPriceSnapshot",
        "vehicleTotal", "extrasTotal",
        "rentalTotal", "currency", "updatedAt"
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, 1,
        'Test', 'Customer',
        '+905000000000', 'h2@example.test',
        'Toyota', 'Corolla', 'TEST-PLATE', 'SEDAN',
        'Airport', 'City Center',
        $11, $12, $13, 0, $13, 'TRY', NOW()
      )`,
      [
        id,
        tenantId,
        customerId,
        vehicleId,
        pickupLocationId,
        returnLocationId,
        pickupAt,
        returnAt,
        status,
        randomUUID(),
        rentalDays,
        dailyPrice,
        vehicleTotal,
      ],
    );

    return id;
  }

  // TEST 1: İki CONFIRMED rezervasyon çakışamaz.
  it("rejects overlapping CONFIRMED reservations", async () => {
    await createReservation(
      "CONFIRMED",
      "2027-01-10T10:00:00Z",
      "2027-01-12T10:00:00Z",
    );

    await db.query("SAVEPOINT overlap_test");

    let actualError: unknown;

    try {
      await createReservation(
        "CONFIRMED",
        "2027-01-11T10:00:00Z",
        "2027-01-13T10:00:00Z",
      );
    } catch (error) {
      actualError = error;
    } finally {
      await db.query("ROLLBACK TO SAVEPOINT overlap_test");
      await db.query("RELEASE SAVEPOINT overlap_test");
    }

    expect(actualError).toMatchObject({
      code: "23P01",
      constraint: "Reservation_confirmed_no_overlap",
    });
  });

  // TEST 2: PENDING rezervasyonlar müsaitliği bloke etmez.
  it("allows overlapping PENDING reservations", async () => {
    await createReservation(
      "CONFIRMED",
      "2027-01-10T10:00:00Z",
      "2027-01-12T10:00:00Z",
    );

    await createReservation(
      "PENDING",
      "2027-01-11T10:00:00Z",
      "2027-01-13T10:00:00Z",
    );

    const result = await db.query(
      `SELECT COUNT(*)::int AS count
       FROM "Reservation"
       WHERE "tenantId" = $1`,
      [tenantId],
    );

    expect(result.rows[0].count).toBe(2);
  });

  // TEST 3: Bitiş ve başlangıç eşitse çakışma yoktur.
  it("allows adjacent CONFIRMED reservations", async () => {
    await createReservation(
      "CONFIRMED",
      "2027-01-10T10:00:00Z",
      "2027-01-12T10:00:00Z",
    );

    await createReservation(
      "CONFIRMED",
      "2027-01-12T10:00:00Z",
      "2027-01-14T10:00:00Z",
    );

    const result = await db.query(
      `SELECT COUNT(*)::int AS count
       FROM "Reservation"
       WHERE "tenantId" = $1
         AND "status" = 'CONFIRMED'`,
      [tenantId],
    );

    expect(result.rows[0].count).toBe(2);
  });

  // TEST 4: Çakışan PENDING rezervasyon onaylanamaz.
  it("rejects PENDING to CONFIRMED update when dates overlap", async () => {
    await createReservation(
      "CONFIRMED",
      "2027-01-10T10:00:00Z",
      "2027-01-15T10:00:00Z",
    );

    const pendingId = await createReservation(
      "PENDING",
      "2027-01-12T10:00:00Z",
      "2027-01-17T10:00:00Z",
    );

    await db.query("SAVEPOINT confirm_test");

    let actualError: unknown;

    try {
      await db.query(
        `UPDATE "Reservation"
         SET "status" = 'CONFIRMED'
         WHERE "id" = $1`,
        [pendingId],
      );
    } catch (error) {
      actualError = error;
    } finally {
      await db.query("ROLLBACK TO SAVEPOINT confirm_test");
      await db.query("RELEASE SAVEPOINT confirm_test");
    }

    expect(actualError).toMatchObject({
      code: "23P01",
      constraint: "Reservation_confirmed_no_overlap",
    });

    const result = await db.query(
      `SELECT "status"
       FROM "Reservation"
       WHERE "id" = $1`,
      [pendingId],
    );

    expect(result.rows[0].status).toBe("PENDING");
  });

  // TEST 5: İki bağlantı aynı anda onay yapamaz.
  // Ayrıca gerçek Prisma adapter hata eşlemesini doğrular.
  it("allows only one concurrent confirmation", async () => {
    const firstId = await createReservation(
      "PENDING",
      "2027-02-10T10:00:00Z",
      "2027-02-12T10:00:00Z",
    );

    const secondId = await createReservation(
      "PENDING",
      "2027-02-11T10:00:00Z",
      "2027-02-13T10:00:00Z",
    );

    // Diğer bağlantılar fixture kayıtlarını görebilsin.
    await db.query("COMMIT");
    transactionOpen = false;

    const connectionA = new Client({
      connectionString: databaseUrl,
    });

    const connectionB = new Client({
      connectionString: databaseUrl,
    });

    let prisma: PrismaClient | undefined;

    try {
      await connectionA.connect();
      await connectionB.connect();

      await connectionA.query("BEGIN");
      await connectionB.query("BEGIN");

      // İlk işlem onaylar ancak henüz commit etmez.
      await connectionA.query(
        `UPDATE "Reservation"
         SET "status" = 'CONFIRMED'
         WHERE "id" = $1`,
        [firstId],
      );

      // İkinci işlem aynı aracı onaylamaya çalışır.
      const secondAttempt = connectionB
        .query(
          `UPDATE "Reservation"
           SET "status" = 'CONFIRMED'
           WHERE "id" = $1`,
          [secondId],
        )
        .then(
          () => null,
          (error: unknown) => error,
        );

      // İlk işlemin onayını kalıcı hale getir.
      await connectionA.query("COMMIT");

      // İkinci onay PostgreSQL tarafından reddedilmeli.
      const secondError = await secondAttempt;

      expect(secondError).toMatchObject({
        code: "23P01",
        constraint: "Reservation_confirmed_no_overlap",
      });

      await connectionB.query("ROLLBACK");

      const result = await db.query(
        `SELECT "id", "status"
         FROM "Reservation"
         WHERE "id" IN ($1, $2)`,
        [firstId, secondId],
      );

      const statuses = new Map<string, string>(
        result.rows.map((row) => [row.id, row.status]),
      );

      expect(statuses.get(firstId)).toBe("CONFIRMED");
      expect(statuses.get(secondId)).toBe("PENDING");

      // Gerçek PrismaPg adapter hata kontrolü.
      prisma = new PrismaClient({
        adapter: new PrismaPg({
          connectionString: databaseUrl,
        }),
      });

      let prismaError: unknown;

      try {
        await prisma.reservation.update({
          where: { id: secondId },
          data: { status: "CONFIRMED" },
        });
      } catch (error) {
        prismaError = error;
      }

      expect(prismaError).toBeInstanceOf(
        Prisma.PrismaClientKnownRequestError,
      );

      expect(
        (prismaError as Prisma.PrismaClientKnownRequestError).code,
      ).toBe("P2039");

      expect(isReservationOverlapError(prismaError)).toBe(true);

      const finalResult = await db.query(
        `SELECT "status"
         FROM "Reservation"
         WHERE "id" = $1`,
        [secondId],
      );

      expect(finalResult.rows[0].status).toBe("PENDING");
    } finally {
      if (prisma) {
        await prisma.$disconnect();
      }

      await Promise.allSettled([
        connectionA.query("ROLLBACK"),
        connectionB.query("ROLLBACK"),
      ]);

      await Promise.allSettled([
        connectionA.end(),
        connectionB.end(),
      ]);

      // Bu testte fixture'ları commit ettik.
      // Yalnızca bu testin oluşturduğu kayıtları temizle.
      await db.query(
        `DELETE FROM "Reservation"
         WHERE "tenantId" = $1`,
        [tenantId],
      );

      await db.query(
        `DELETE FROM "Vehicle"
         WHERE "tenantId" = $1`,
        [tenantId],
      );

      await db.query(
        `DELETE FROM "Location"
         WHERE "tenantId" = $1`,
        [tenantId],
      );

      await db.query(
        `DELETE FROM "Customer"
         WHERE "tenantId" = $1`,
        [tenantId],
      );

      await db.query(
        `DELETE FROM "Tenant"
         WHERE "id" = $1`,
        [tenantId],
      );
    }
  });
});
