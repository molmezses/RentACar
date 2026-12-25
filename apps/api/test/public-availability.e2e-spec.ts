
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";

import { PublicAvailabilityController } from "../src/reservations/availability/public-availability.controller.js";
import { AvailabilityService } from "../src/reservations/availability/availability.service.js";
import { PublicTenantResolverService } from "../src/public-tenant/public-tenant-resolver.service.js";
import { PublicTenantRateLimitService } from "../src/public-tenant/rate-limit/public-tenant-rate-limit.service.js";
import { PublicRateLimitGuard } from "../src/public-tenant/rate-limit/public-rate-limit.guard.js";

describe("Public Availability HTTP", () => {
  let app: INestApplication;

  const resolveBySlug = vi.fn();
  const checkLimit = vi.fn();
  const findAvailableVehiclesFromInputs = vi.fn();

  const validQuery = {
    pickupLocationId: "pickup-1",
    returnLocationId: "return-1",
    pickupAt: "2027-01-10T13:00:00+03:00",
    returnAt: "2027-01-15T13:00:00+03:00",
  };

  const pricedVehicle = {
    id: "vehicle-1",
    make: "Renault",
    model: "Clio",
    modelYear: 2024,
    category: "ECONOMY",
    transmission: "AUTOMATIC",
    fuelType: "PETROL",
    seatCount: 5,
    hasAirConditioning: true,
    dailyPrice: "1500.00",
    currency: "TRY",
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PublicAvailabilityController],
      providers: [
        {
          provide: PublicTenantResolverService,
          useValue: { resolveBySlug },
        },
        {
          provide: PublicTenantRateLimitService,
          useValue: { checkLimit },
        },
        {
          provide: AvailabilityService,
          useValue: { findAvailableVehiclesFromInputs },
        },
      ],
    })
      .overrideGuard(PublicRateLimitGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  beforeEach(() => {
    vi.resetAllMocks();

    resolveBySlug.mockImplementation(async (slug: string) => ({
      tenantId: slug === "mustafa-rent" ? "tenant-a" : "tenant-b",
      slug,
      name: slug,
      timeZone: "Europe/Istanbul",
    }));

    checkLimit.mockResolvedValue(undefined);

    findAvailableVehiclesFromInputs.mockResolvedValue({
      items: [],
      pagination: {
        page: 1,
        limit: 20,
        hasNextPage: false,
      },
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  it("returns available vehicles via HTTP", async () => {
    const response = await request(app.getHttpServer())
      .get("/public/mustafa-rent/vehicles/availability")
      .query(validQuery)
      .expect(200);

    expect(response.body).toEqual({
      items: [],
      pagination: {
        page: 1,
        limit: 20,
        hasNextPage: false,
      },
    });

    expect(checkLimit).toHaveBeenCalledWith("tenant-a");

    expect(findAvailableVehiclesFromInputs).toHaveBeenCalledWith(
      "tenant-a",
      "pickup-1",
      "return-1",
      validQuery.pickupAt,
      validQuery.returnAt,
      "Europe/Istanbul",
      1,
      20,
    );
  });

  it("returns the daily price as a fixed decimal string over HTTP", async () => {
    const expectedResponse = {
      items: [pricedVehicle],
      pagination: {
        page: 1,
        limit: 20,
        hasNextPage: false,
      },
    };
    findAvailableVehiclesFromInputs.mockResolvedValueOnce(expectedResponse);

    const response = await request(app.getHttpServer())
      .get("/public/mustafa-rent/vehicles/availability")
      .query(validQuery)
      .expect(200);

    expect(response.body).toEqual(expectedResponse);
    expect(typeof response.body.items[0].dailyPrice).toBe("string");
    expect(response.body.items[0].currency).toBe("TRY");
  });

  it("rejects missing pickupAt with HTTP 400", async () => {
    const { pickupAt, ...queryWithoutPickupAt } = validQuery;
    void pickupAt;

    await request(app.getHttpServer())
      .get("/public/mustafa-rent/vehicles/availability")
      .query(queryWithoutPickupAt)
      .expect(400);

    expect(findAvailableVehiclesFromInputs).not.toHaveBeenCalled();
  });

  it("resolves two companies to different tenants", async () => {
    await request(app.getHttpServer())
      .get("/public/mustafa-rent/vehicles/availability")
      .query(validQuery)
      .expect(200);

    await request(app.getHttpServer())
      .get("/public/eda-rent/vehicles/availability")
      .query(validQuery)
      .expect(200);

    expect(
      findAvailableVehiclesFromInputs.mock.calls[0]?.[0],
    ).toBe("tenant-a");

    expect(
      findAvailableVehiclesFromInputs.mock.calls[1]?.[0],
    ).toBe("tenant-b");
  });
});