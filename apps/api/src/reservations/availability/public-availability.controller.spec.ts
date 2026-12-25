
import { BadRequestException, NotFoundException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PublicTenantResolverService } from "../../public-tenant/public-tenant-resolver.service.js";
import { PublicTenantRateLimitService } from "../../public-tenant/rate-limit/public-tenant-rate-limit.service.js";

import { AvailabilityService } from "./availability.service.js";
import { PublicAvailabilityController } from "./public-availability.controller.js";

describe("PublicAvailabilityController", () => {
  const resolveBySlug = vi.fn();
  const checkLimit = vi.fn();
  const findAvailableVehiclesFromInputs = vi.fn();

  let controller: PublicAvailabilityController;

  const pickupLocationId = "pickup-1";
  const returnLocationId = "return-1";
  const pickupAt = "2027-01-10T13:00:00+03:00";
  const returnAt = "2027-01-15T13:00:00+03:00";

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

  beforeEach(() => {
    vi.resetAllMocks();

    checkLimit.mockResolvedValue(undefined);

    findAvailableVehiclesFromInputs.mockResolvedValue({
      items: [],
      pagination: {
        page: 1,
        limit: 20,
        hasNextPage: false,
      },
    });

    controller = new PublicAvailabilityController(
      {
        resolveBySlug,
      } as unknown as PublicTenantResolverService,
      {
        checkLimit,
      } as unknown as PublicTenantRateLimitService,
      {
        findAvailableVehiclesFromInputs,
      } as unknown as AvailabilityService,
    );
  });

  it("uses the tenant resolved by I3", async () => {
    resolveBySlug.mockResolvedValue({
      tenantId: "tenant-a",
      slug: "mustafa-rent",
      name: "Mustafa Rent",
      timeZone: "Europe/Istanbul",
    });

    await controller.findAvailableVehicles(
      "mustafa-rent",
      pickupLocationId,
      returnLocationId,
      pickupAt,
      returnAt,
    );

    expect(resolveBySlug).toHaveBeenCalledWith(
      "mustafa-rent",
    );

    expect(checkLimit).toHaveBeenCalledWith("tenant-a");

    expect(findAvailableVehiclesFromInputs).toHaveBeenCalledWith(
      "tenant-a",
      pickupLocationId,
      returnLocationId,
      pickupAt,
      returnAt,
      "Europe/Istanbul",
      1,
      20,
    );
  });

  it("preserves the public daily price and currency in its response", async () => {
    resolveBySlug.mockResolvedValue({
      tenantId: "tenant-a",
      slug: "mustafa-rent",
      name: "Mustafa Rent",
      timeZone: "Europe/Istanbul",
    });

    const expectedResponse = {
      items: [pricedVehicle],
      pagination: {
        page: 1,
        limit: 20,
        hasNextPage: false,
      },
    };
    findAvailableVehiclesFromInputs.mockResolvedValue(expectedResponse);

    const response = await controller.findAvailableVehicles(
      "mustafa-rent",
      pickupLocationId,
      returnLocationId,
      pickupAt,
      returnAt,
    );

    expect(response).toEqual(expectedResponse);
    expect(response.items[0]?.dailyPrice).toBe("1500.00");
    expect(response.items[0]?.currency).toBe("TRY");
  });

  it("keeps different tenants isolated", async () => {
    resolveBySlug.mockImplementation(async (slug: string) => ({
      tenantId: slug === "mustafa-rent" ? "tenant-a" : "tenant-b",
      slug,
      name: slug,
      timeZone: "Europe/Istanbul",
    }));

    await controller.findAvailableVehicles(
      "mustafa-rent",
      pickupLocationId,
      returnLocationId,
      pickupAt,
      returnAt,
    );

    await controller.findAvailableVehicles(
      "eda-rent",
      pickupLocationId,
      returnLocationId,
      pickupAt,
      returnAt,
    );

    expect(findAvailableVehiclesFromInputs).toHaveBeenNthCalledWith(
      1,
      "tenant-a",
      pickupLocationId,
      returnLocationId,
      pickupAt,
      returnAt,
      "Europe/Istanbul",
      1,
      20,
    );

    expect(findAvailableVehiclesFromInputs).toHaveBeenNthCalledWith(
      2,
      "tenant-b",
      pickupLocationId,
      returnLocationId,
      pickupAt,
      returnAt,
      "Europe/Istanbul",
      1,
      20,
    );
  });

  it("rejects an unavailable tenant", async () => {
    resolveBySlug.mockRejectedValue(
      new NotFoundException("Tenant not found."),
    );

    await expect(
      controller.findAvailableVehicles(
        "unknown-rent",
        pickupLocationId,
        returnLocationId,
        pickupAt,
        returnAt,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(checkLimit).not.toHaveBeenCalled();
    expect(findAvailableVehiclesFromInputs).not.toHaveBeenCalled();
  });

  it("rejects invalid pagination before searching vehicles", async () => {
    resolveBySlug.mockResolvedValue({
      tenantId: "tenant-a",
      timeZone: "Europe/Istanbul",
    });

    await expect(
      controller.findAvailableVehicles(
        "mustafa-rent",
        pickupLocationId,
        returnLocationId,
        pickupAt,
        returnAt,
        "abc",
        "20",
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findAvailableVehiclesFromInputs).not.toHaveBeenCalled();
  });

  it("does not search vehicles when tenant rate limit is exceeded", async () => {
    resolveBySlug.mockResolvedValue({
      tenantId: "tenant-a",
      timeZone: "Europe/Istanbul",
    });

    checkLimit.mockRejectedValue(
      new Error("Rate limit exceeded"),
    );

    await expect(
      controller.findAvailableVehicles(
        "mustafa-rent",
        pickupLocationId,
        returnLocationId,
        pickupAt,
        returnAt,
      ),
    ).rejects.toThrow("Rate limit exceeded");

    expect(findAvailableVehiclesFromInputs).not.toHaveBeenCalled();
  });

  it("rejects missing required query parameters", async () => {
  resolveBySlug.mockResolvedValue({
    tenantId: "tenant-a",
    timeZone: "Europe/Istanbul",
  });

  await expect(
    controller.findAvailableVehicles(
      "mustafa-rent",
      "",
      returnLocationId,
      pickupAt,
      returnAt,
    ),
  ).rejects.toBeInstanceOf(BadRequestException);

  expect(findAvailableVehiclesFromInputs).not.toHaveBeenCalled();
});
});