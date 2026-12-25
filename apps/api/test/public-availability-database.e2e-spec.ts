
import { randomUUID } from "node:crypto";

import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/prisma/prisma.service.js";

describe("H2 - Public Availability PostgreSQL E2E", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = randomUUID();
  const tenantIds: string[] = [];
  const vehicleIds: string[] = [];
  const locationIds: string[] = [];

  let slugA: string;
  let slugB: string;
  let locationAId: string;
  let locationBId: string;
  let vehicleAId: string;
  let vehicleBId: string;

  const pickupAt = "2027-01-10T13:00:00+03:00";
  const returnAt = "2027-01-15T13:00:00+03:00";

  async function createTenant(label: string) {
    const tenant = await prisma.tenant.create({
      data: {
        name: `H2 ${label}`,
        slug: `h2-${label}-${suffix}`,
        status: "APPROVED",
        timeZone: "Europe/Istanbul",
      },
    });

    tenantIds.push(tenant.id);

    await prisma.tenantAdmin.create({
      data: {
        tenantId: tenant.id,
        email: `h2-${label}-${suffix}@example.test`,
        passwordHash: "test-hash",
        activatedAt: new Date(),
        emailVerifiedAt: new Date(),
      },
    });

    const location = await prisma.location.create({
      data: {
        tenantId: tenant.id,
        name: `${label} Branch`,
        type: "BRANCH",
        timeZone: "Europe/Istanbul",
      },
    });

    locationIds.push(location.id);

    const vehicle = await prisma.vehicle.create({
      data: {
        tenantId: tenant.id,
        plate: `H2-${label}-${suffix}`,
        make: "Toyota",
        model: "Corolla",
        modelYear: 2024,
        category: "SEDAN",
        transmission: "AUTOMATIC",
        fuelType: "PETROL",
        seatCount: 5,
        odometerKm: 10000,
        dailyPrice: label === "mustafa" ? "1500.00" : "89.50",
        currency: label === "mustafa" ? "TRY" : "EUR",
        fleetStatus: "ACTIVE",
      },
    });

    vehicleIds.push(vehicle.id);

    return {
      slug: tenant.slug,
      locationId: location.id,
      vehicleId: vehicle.id,
    };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = app.get(PrismaService);

    const result = await prisma.$queryRaw<
      Array<{ name: string }>
    >`SELECT current_database() AS name`;

    if (result[0]?.name !== "rentacar_test") {
      throw new Error("Only rentacar_test is allowed.");
    }

    const tenantA = await createTenant("mustafa");
    const tenantB = await createTenant("eda");

    slugA = tenantA.slug;
    slugB = tenantB.slug;

    locationAId = tenantA.locationId;
    locationBId = tenantB.locationId;

    vehicleAId = tenantA.vehicleId;
    vehicleBId = tenantB.vehicleId;
  }, 20000);

  afterAll(async () => {
    try {
      if (prisma) {
        const result = await prisma.$queryRaw<
          Array<{ name: string }>
        >`SELECT current_database() AS name`;

        if (result[0]?.name === "rentacar_test") {
          await prisma.vehicle.deleteMany({
            where: { id: { in: vehicleIds } },
          });

          await prisma.location.deleteMany({
            where: { id: { in: locationIds } },
          });

          await prisma.tenantAdmin.deleteMany({
            where: { tenantId: { in: tenantIds } },
          });

          await prisma.tenant.deleteMany({
            where: { id: { in: tenantIds } },
          });
        }
      }
    } finally {
      await app?.close();
    }
  });

  function availabilityPath(slug: string, locationId: string) {
    const query = new URLSearchParams({
      pickupLocationId: locationId,
      returnLocationId: locationId,
      pickupAt,
      returnAt,
    });

    return `/public/${slug}/vehicles/availability?${query}`;
  }

  it("returns only Mustafa tenant vehicles", async () => {
    const response = await request(app.getHttpServer())
      .get(availabilityPath(slugA, locationAId))
      .expect(200);

    const ids = response.body.items.map(
      (vehicle: { id: string }) => vehicle.id,
    );

    expect(ids).toContain(vehicleAId);
    expect(ids).not.toContain(vehicleBId);

    expect(response.body.items).toEqual([
      {
        id: vehicleAId,
        make: "Toyota",
        model: "Corolla",
        modelYear: 2024,
        category: "SEDAN",
        transmission: "AUTOMATIC",
        fuelType: "PETROL",
        seatCount: 5,
        hasAirConditioning: null,
        dailyPrice: "1500.00",
        currency: "TRY",
      },
    ]);
  });

  it("returns only Eda tenant vehicles", async () => {
    const response = await request(app.getHttpServer())
      .get(availabilityPath(slugB, locationBId))
      .expect(200);

    const ids = response.body.items.map(
      (vehicle: { id: string }) => vehicle.id,
    );

    expect(ids).toContain(vehicleBId);
    expect(ids).not.toContain(vehicleAId);

    expect(response.body.items).toEqual([
      {
        id: vehicleBId,
        make: "Toyota",
        model: "Corolla",
        modelYear: 2024,
        category: "SEDAN",
        transmission: "AUTOMATIC",
        fuelType: "PETROL",
        seatCount: 5,
        hasAirConditioning: null,
        dailyPrice: "89.50",
        currency: "EUR",
      },
    ]);
  });

  it("rejects another tenant's location", async () => {
    await request(app.getHttpServer())
      .get(availabilityPath(slugA, locationBId))
      .expect(400);
  });
});