
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

import dotenv from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { Client } from "pg";
import { describe, expect, it } from "vitest";

import { PrismaClient } from "../../generated/prisma/client.js";
import { PrismaService } from "../../src/prisma/prisma.service.js";
import { VehiclesService } from "../../src/vehicles/vehicles.service.js";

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
  throw new Error("Yalnızca yerel rentacar_test kullanılabilir.");
}

describe("H2 - Vehicle status concurrency", () => {
  it(
    "waits for a vehicle row lock before deactivating",
    async () => {
      const tenantId = randomUUID();
      const vehicleId = randomUUID();

      // Test sırasında servis bağlantısını tanımamızı sağlar.
      const applicationName = `h2-lock-${randomUUID()}`;

      const serviceUrl = new URL(databaseUrl);
      serviceUrl.searchParams.set(
        "application_name",
        applicationName,
      );

      const prisma = new PrismaClient({
        adapter: new PrismaPg({
          connectionString: serviceUrl.toString(),
        }),
      });

      const clientA = new Client({
        connectionString: databaseUrl,
      });

      let clientConnected = false;
      let pendingResult:
        | Promise<
            | { success: true }
            | { success: false; error: unknown }
          >
        | undefined;

      let operationSettled = false;

      try {
        await prisma.$connect();

        const database = await prisma.$queryRaw<
          Array<{ name: string }>
        >`SELECT current_database() AS name`;

        expect(database[0]?.name).toBe("rentacar_test");

        await prisma.tenant.create({
          data: {
            id: tenantId,
            name: "H2 Concurrency Test",
            slug: `h2-concurrency-${tenantId}`,
          },
        });

        await prisma.vehicle.create({
          data: {
            id: vehicleId,
            tenantId,
            plate: `TEST-${vehicleId}`,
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
        clientConnected = true;

        // 1. Bağlantı A araç satırını kilitliyor.
        await clientA.query("BEGIN");

        const lockedVehicle = await clientA.query(
          `
          SELECT "id"
          FROM "Vehicle"
          WHERE "id" = $1
            AND "tenantId" = $2
          FOR UPDATE
          `,
          [vehicleId, tenantId],
        );

        expect(lockedVehicle.rows).toHaveLength(1);

        // 2. Gerçek servis metodunu çağırıyoruz.
        const service = new VehiclesService(
          prisma as unknown as PrismaService,
        );

        pendingResult = service
          .updateStatusForTenant(
            tenantId,
            vehicleId,
            "INACTIVE",
          )
          .then(
            () => {
              operationSettled = true;
              return { success: true as const };
            },
            (error: unknown) => {
              operationSettled = true;
              return {
                success: false as const,
                error,
              };
            },
          );

        // 3. PostgreSQL'den servis bağlantısının
        // gerçekten bir kilitte beklediğini doğruluyoruz.
        let waitingForLock = false;

        for (let attempt = 0; attempt < 40; attempt++) {
          const result = await clientA.query<{
            waiting: boolean;
          }>(
            `
            SELECT EXISTS (
              SELECT 1
              FROM pg_stat_activity
              WHERE application_name = $1
                AND wait_event_type = 'Lock'
                AND pid <> pg_backend_pid()
            ) AS waiting
            `,
            [applicationName],
          );

          if (result.rows[0]?.waiting) {
            waitingForLock = true;
            break;
          }

          if (operationSettled) {
            break;
          }

          await delay(100);
        }

        expect(waitingForLock).toBe(true);
        expect(operationSettled).toBe(false);

        // 4. A transaction'ı bitiriyor.
        await clientA.query("COMMIT");

        // 5. Kilit açılınca servis tamamlanmalı.
        const outcome = await pendingResult;

        if (!outcome.success) {
          throw outcome.error;
        }

        // 6. Gerçek PostgreSQL durumunu doğruluyoruz.
        const savedVehicle = await prisma.vehicle.findFirst({
          where: {
            id: vehicleId,
            tenantId,
          },
        });

        expect(savedVehicle?.fleetStatus).toBe("INACTIVE");
        expect(savedVehicle?.deactivatedAt).toBeInstanceOf(
          Date,
        );
      } finally {
        // Hata oluşsa bile araç kilidi serbest bırakılır.
        if (clientConnected) {
          try {
            await clientA.query("ROLLBACK");
          } catch {
            // Bağlantı kapanmış olabilir.
          }
        }

        // Servis sorgusunun tamamlanmasını bekle.
        // Başarısız sonucu da yakaladığımız için
        // işlenmemiş promise hatası oluşturmayız.
        if (pendingResult) {
          await pendingResult;
        }

        if (clientConnected) {
          await clientA.end();
        }

        try {
          await prisma.vehicle.deleteMany({
            where: { id: vehicleId, tenantId },
          });

          await prisma.tenant.deleteMany({
            where: { id: tenantId },
          });
        } finally {
          await prisma.$disconnect();
        }
      }
    },
    15000,
  );
});
