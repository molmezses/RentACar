
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

import dotenv from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { describe, expect, it } from "vitest";

import { PrismaClient } from "../../generated/prisma/client.js";
import { PrismaService } from "../../src/prisma/prisma.service.js";
import { VehiclesService } from "../../src/vehicles/vehicles.service.js";

import { ConflictException } from "@nestjs/common";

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

describe("H2 - Vehicle status real database", () => {
  it("onaylı rezervasyonu olmayan ACTIVE aracı INACTIVE yapar", async () => {
    const tenantId = randomUUID();
    const vehicleId = randomUUID();

    const prisma = new PrismaClient({
      adapter: new PrismaPg({
        connectionString: databaseUrl,
      }),
    });

    try {
      await prisma.$connect();

      const database = await prisma.$queryRaw<
        Array<{ name: string }>
      >`SELECT current_database() AS name`;

      expect(database[0]?.name).toBe("rentacar_test");

      await prisma.tenant.create({
        data: {
          id: tenantId,
          name: "H2 Vehicle Status Test",
          slug: `h2-status-${tenantId}`,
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

      const service = new VehiclesService(
        prisma as unknown as PrismaService,
      );

      const result = await service.updateStatusForTenant(
        tenantId,
        vehicleId,
        "INACTIVE",
      );

      expect(result.fleetStatus).toBe("INACTIVE");
      expect(result.deactivatedAt).not.toBeNull();
      expect(result).not.toHaveProperty("tenantId");

      // API cevabına güvenmekle yetinmiyoruz.
      // Gerçek PostgreSQL kaydını tekrar okuyoruz.
      const savedVehicle = await prisma.vehicle.findFirst({
        where: {
          id: vehicleId,
          tenantId,
        },
      });

      expect(savedVehicle?.fleetStatus).toBe("INACTIVE");
      expect(savedVehicle?.deactivatedAt).toBeInstanceOf(Date);

      // Aynı isteği tekrar gönderirsek tarih korunmalı.
      const originalDate =
        savedVehicle?.deactivatedAt?.toISOString();

      await service.updateStatusForTenant(
        tenantId,
        vehicleId,
        "INACTIVE",
      );

      const secondVehicle = await prisma.vehicle.findFirst({
        where: {
          id: vehicleId,
          tenantId,
        },
      });

      expect(
        secondVehicle?.deactivatedAt?.toISOString(),
      ).toBe(originalDate);
    } finally {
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
  });

it("CONFIRMED rezervasyon varken aracı pasife almaz", async () => {
  const tenantId = randomUUID();
  const vehicleId = randomUUID();
  const customerId = randomUUID();
  const locationId = randomUUID();
  const reservationId = randomUUID();

  const prisma = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: databaseUrl,
    }),
  });

  try {
    await prisma.$connect();

    const database = await prisma.$queryRaw<
      Array<{ name: string }>
    >`SELECT current_database() AS name`;

    expect(database[0]?.name).toBe("rentacar_test");

    await prisma.tenant.create({
      data: {
        id: tenantId,
        name: "H2 Confirmed Reservation Test",
        slug: `h2-confirmed-${tenantId}`,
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

    await prisma.customer.create({
      data: {
        id: customerId,
        tenantId,
        firstName: "Test",
        lastName: "Customer",
        phone: "5000000000",
        email: "h2-test@example.invalid",
        dateOfBirth: new Date("1990-01-01T00:00:00Z"),
      },
    });

    await prisma.location.create({
      data: {
        id: locationId,
        tenantId,
        name: "H2 Test Branch",
        type: "BRANCH",
        isActive: true,
        allowsPickup: true,
        allowsReturn: true,
      },
    });

    const pickupAt = new Date("2030-01-10T10:00:00Z");
    const returnAt = new Date("2030-01-12T10:00:00Z");

    await prisma.reservation.create({
      data: {
        id: reservationId,
        tenantId,
        customerId,
        vehicleId,
        pickupLocationId: locationId,
        returnLocationId: locationId,
        pickupAt,
        returnAt,
        status: "CONFIRMED",
        confirmedAt: new Date(),
        trackingCodeHash: randomUUID(),
        trackingKeyVersion: 1,
        customerFirstNameSnapshot: "Test",
        customerLastNameSnapshot: "Customer",
        customerPhoneSnapshot: "5000000000",
        customerEmailSnapshot: "h2-test@example.invalid",
        vehicleMakeSnapshot: "Toyota",
        vehicleModelSnapshot: "Corolla",
        vehiclePlateSnapshot: `TEST-${vehicleId}`,
        vehicleCategorySnapshot: "SEDAN",
        pickupLocationNameSnapshot: "H2 Test Branch",
        returnLocationNameSnapshot: "H2 Test Branch",
        rentalDays: 2,
        dailyPriceSnapshot: "1500.00",
        vehicleTotal: "3000.00",
        extrasTotal: "0.00",
        rentalTotal: "3000.00",
        currency: "TRY",
      },
    });

    const service = new VehiclesService(
      prisma as unknown as PrismaService,
    );

    await expect(
      service.updateStatusForTenant(
        tenantId,
        vehicleId,
        "INACTIVE",
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    // Aracın durumu değişmemiş olmalı.
    const savedVehicle = await prisma.vehicle.findFirst({
      where: {
        id: vehicleId,
        tenantId,
      },
    });

    expect(savedVehicle?.fleetStatus).toBe("ACTIVE");
    expect(savedVehicle?.deactivatedAt).toBeNull();

    // Rezervasyon otomatik iptal edilmemiş olmalı.
    const savedReservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        tenantId,
      },
    });

    expect(savedReservation?.status).toBe("CONFIRMED");
  } finally {
    try {
      // Foreign key sırasına dikkat ediyoruz.
      await prisma.reservation.deleteMany({
        where: { id: reservationId, tenantId },
      });

      await prisma.vehicle.deleteMany({
        where: { id: vehicleId, tenantId },
      });

      await prisma.customer.deleteMany({
        where: { id: customerId, tenantId },
      });

      await prisma.location.deleteMany({
        where: { id: locationId, tenantId },
      });

      await prisma.tenant.deleteMany({
        where: { id: tenantId },
      });
    } finally {
      await prisma.$disconnect();
    }
  }
});

});
