
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import dotenv from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.js";
import { describe, expect, it } from "vitest";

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
    "Bu test yalnızca yerel rentacar_test veritabanında çalışabilir.",
  );
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: databaseUrl,
  }),
});

describe("H2 - Vehicle row locking", () => {
  it("prevents two connections from locking the same vehicle simultaneously", async () => {
    const tenantId = randomUUID();
    const vehicleId = randomUUID();

    const clientA = new Client({
      connectionString: databaseUrl,
    });

    const clientB = new Client({
      connectionString: databaseUrl,
    });

    let tenantCreated = false;

    try {
      await prisma.$connect();

      const database = await prisma.$queryRaw<
        Array<{ name: string }>
      >`SELECT current_database() AS name`;

      expect(database[0]?.name).toBe("rentacar_test");

      // Test verilerini oluştur.
      await prisma.tenant.create({
        data: {
          id: tenantId,
          name: "H2 Lock Test Tenant",
          slug: `h2-lock-${tenantId}`,
        },
      });

      tenantCreated = true;

      await prisma.vehicle.create({
        data: {
          id: vehicleId,
          tenantId,
          plate: `H2-${vehicleId}`,
          make: "Toyota",
          model: "Corolla",
          modelYear: 2024,
          category: "SEDAN",
          transmission: "AUTOMATIC",
          fuelType: "HYBRID",
          seatCount: 5,
          odometerKm: 10000,
          dailyPrice: "1500.00",
          currency: "TRY",
          fleetStatus: "ACTIVE",
        },
      });

      await clientA.connect();
      await clientB.connect();

      // BAĞLANTI A: Transaction başlat.
      await clientA.query("BEGIN");

      const firstLock = await clientA.query(
        `
        SELECT "id"
        FROM "Vehicle"
        WHERE "id" = $1
          AND "tenantId" = $2
        FOR UPDATE
        `,
        [vehicleId, tenantId],
      );

      expect(firstLock.rows).toHaveLength(1);

      // BAĞLANTI B: Aynı aracı kilitlemeyi dene.
      await clientB.query("BEGIN");

      let lockError: unknown;

      try {
        await clientB.query(
          `
          SELECT "id"
          FROM "Vehicle"
          WHERE "id" = $1
            AND "tenantId" = $2
          FOR UPDATE NOWAIT
          `,
          [vehicleId, tenantId],
        );
      } catch (error) {
        lockError = error;
      }

      // PostgreSQL: lock_not_available (55P03)
      expect(lockError).toMatchObject({
        code: "55P03",
      });

      // Başarısız transaction'ı kapat.
      await clientB.query("ROLLBACK");

      // A bağlantısı kilidini bırakır.
      await clientA.query("COMMIT");

      // B artık aynı aracı kilitleyebilmelidir.
      await clientB.query("BEGIN");

      const secondLock = await clientB.query(
        `
        SELECT "id"
        FROM "Vehicle"
        WHERE "id" = $1
          AND "tenantId" = $2
        FOR UPDATE NOWAIT
        `,
        [vehicleId, tenantId],
      );

      expect(secondLock.rows).toHaveLength(1);
      expect(secondLock.rows[0]?.id).toBe(vehicleId);

      await clientB.query("COMMIT");
    } finally {
      // Herhangi bir test hatasında açık transaction'ları kapat.
      try {
        await clientB.query("ROLLBACK");
      } catch {
        // Bağlantı kurulmamış veya kapanmış olabilir.
      }

      try {
        await clientA.query("ROLLBACK");
      } catch {
        // Bağlantı kurulmamış veya kapanmış olabilir.
      }

      await Promise.allSettled([
        clientA.end(),
        clientB.end(),
      ]);

      // Test verilerini temizle.
      try {
        await prisma.vehicle.deleteMany({
          where: { id: vehicleId, tenantId },
        });

        if (tenantCreated) {
          await prisma.tenant.deleteMany({
            where: { id: tenantId },
          });
        }
      } finally {
        await prisma.$disconnect();
      }
    }
  });
});
