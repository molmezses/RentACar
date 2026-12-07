
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import dotenv from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.js";
import { PrismaService } from "../../src/prisma/prisma.service.js";
import { AvailabilityService } from "../../src/reservations/availability/availability.service.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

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

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

describe("H2 - Real database location isolation", () => {
  beforeAll(async () => {
    await prisma.$connect();

    const result = await prisma.$queryRaw<
      Array<{ database: string }>
    >`SELECT current_database() AS database`;

    expect(result[0]?.database).toBe("rentacar_test");
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("enforces tenant, active, deleted and capability filters", async () => {
    const tenantA = randomUUID();
    const tenantB = randomUUID();

    const pickupId = randomUUID();
    const returnId = randomUUID();
    const otherTenantId = randomUUID();
    const inactiveId = randomUUID();
    const deletedId = randomUUID();
    const pickupDisabledId = randomUUID();
    const returnDisabledId = randomUUID();

    // Transaction sonunda bilerek rollback yapacağız.
    // Böylece test verileri kalıcı olmayacak.
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.$executeRaw`
          INSERT INTO "Tenant"
            ("id", "name", "slug", "updatedAt")
          VALUES
            (${tenantA}, 'Tenant A', ${`h2-${tenantA}`}, NOW()),
            (${tenantB}, 'Tenant B', ${`h2-${tenantB}`}, NOW())
        `;

        for (const location of [
          {
            id: pickupId,
            tenantId: tenantA,
            name: "Pickup",
            active: true,
            deleted: false,
            pickup: true,
            returns: true,
          },
          {
            id: returnId,
            tenantId: tenantA,
            name: "Return",
            active: true,
            deleted: false,
            pickup: true,
            returns: true,
          },
          {
            id: otherTenantId,
            tenantId: tenantB,
            name: "Other Tenant",
            active: true,
            deleted: false,
            pickup: true,
            returns: true,
          },
          {
            id: inactiveId,
            tenantId: tenantA,
            name: "Inactive",
            active: false,
            deleted: false,
            pickup: true,
            returns: true,
          },
          {
            id: deletedId,
            tenantId: tenantA,
            name: "Deleted",
            active: true,
            deleted: true,
            pickup: true,
            returns: true,
          },
          {
            id: pickupDisabledId,
            tenantId: tenantA,
            name: "No Pickup",
            active: true,
            deleted: false,
            pickup: false,
            returns: true,
          },
          {
            id: returnDisabledId,
            tenantId: tenantA,
            name: "No Return",
            active: true,
            deleted: false,
            pickup: true,
            returns: false,
          },
        ]) {
          await tx.$executeRaw`
            INSERT INTO "Location" (
              "id", "tenantId", "name", "type",
              "isActive", "deletedAt",
              "allowsPickup", "allowsReturn", "updatedAt"
            )
            VALUES (
              ${location.id},
              ${location.tenantId},
              ${location.name},
              'BRANCH',
              ${location.active},
              ${location.deleted ? new Date() : null},
              ${location.pickup},
              ${location.returns},
              NOW()
            )
          `;
        }

        // Servis sorgularını aynı transaction üzerinde çalıştır.
        const service = new AvailabilityService(
          tx as unknown as PrismaService,
        );

        // Geçerli lokasyonlar bulunmalı.
        const pickup = await service.findValidPickupLocation(
          tenantA,
          pickupId,
        );

        const returns = await service.findValidReturnLocation(
          tenantA,
          returnId,
        );

        expect(pickup?.id).toBe(pickupId);
        expect(returns?.id).toBe(returnId);

        // Başka tenant'ın lokasyonu görünmemeli.
        expect(
          await service.findValidPickupLocation(
            tenantA,
            otherTenantId,
          ),
        ).toBeNull();

        // Pasif veya silinmiş lokasyon görünmemeli.
        expect(
          await service.findValidPickupLocation(
            tenantA,
            inactiveId,
          ),
        ).toBeNull();

        expect(
          await service.findValidPickupLocation(
            tenantA,
            deletedId,
          ),
        ).toBeNull();

        // Pickup veya return izni olmayan lokasyon reddedilmeli.
        expect(
          await service.findValidPickupLocation(
            tenantA,
            pickupDisabledId,
          ),
        ).toBeNull();

        expect(
          await service.findValidReturnLocation(
            tenantA,
            returnDisabledId,
          ),
        ).toBeNull();

        // Fixture'ları kalıcı olarak kaydetme.
        throw new Error("H2_TEST_ROLLBACK");
      }),
    ).rejects.toThrow("H2_TEST_ROLLBACK");
  });
});
