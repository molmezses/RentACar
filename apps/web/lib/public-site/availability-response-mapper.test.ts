import { describe, expect, it } from "vitest";

import type {
    PublicAvailableVehicle,
    PublicAvailabilityResponse,
} from "@/types/public-availability";

import {
    mapPublicAvailableVehicleResponse,
    mapPublicAvailabilityResponse,
} from "./response-mapper";

const vehicle: PublicAvailableVehicle = {
    id: "vehicle-1",
    make: "Renault",
    model: "Clio",
    modelYear: 2025,
    category: "ECONOMY",
    transmission: "AUTOMATIC",
    fuelType: "PETROL",
    seatCount: 5,
    hasAirConditioning: true,
    dailyPrice: "1500.00",
    currency: "TRY",
};

const response: PublicAvailabilityResponse = {
    items: [vehicle],
    pagination: {
        page: 1,
        limit: 20,
        hasNextPage: false,
    },
};

describe("mapPublicAvailableVehicleResponse", () => {

    it("günlük fiyatı ve para birimini değiştirmeden korur", () => {
        const result = mapPublicAvailableVehicleResponse({
            ...vehicle,
            dailyPrice: "50.50",
            currency: "EUR",
        });

        expect(result.dailyPrice).toBe("50.50");
        expect(result.currency).toBe("EUR");
    });

    it("müşteriye açık araç alanlarını korur", () => {
        expect(
            mapPublicAvailableVehicleResponse(vehicle),
        ).toEqual(vehicle);
    });

    it("hassas ve fazladan araç alanlarını kaldırır", () => {
        const unsafeVehicle = {
            ...vehicle,
            plate: "34 ABC 123",
            tenantId: "tenant-1",
            vin: "VIN123",
            notes: "Internal information",
        };

        const result =
            mapPublicAvailableVehicleResponse(unsafeVehicle);

        expect(result).toEqual(vehicle);
        expect(result).not.toHaveProperty("plate");
        expect(result).not.toHaveProperty("tenantId");
        expect(result).not.toHaveProperty("vin");
        expect(result).not.toHaveProperty("notes");
    });

    it("yeni bir araç nesnesi oluşturur", () => {
        const result =
            mapPublicAvailableVehicleResponse(vehicle);

        expect(result).not.toBe(vehicle);
    });
});

describe("mapPublicAvailabilityResponse", () => {

    it("araçları ve pagination bilgilerini korur", () => {
        expect(
            mapPublicAvailabilityResponse(response),
        ).toEqual(response);
    });

    it("boş araç listesini doğru şekilde döndürür", () => {
        const emptyResponse = {
            ...response,
            items: [],
        };

        expect(
            mapPublicAvailabilityResponse(emptyResponse),
        ).toEqual(emptyResponse);
    });

    it("response ve iç nesnelerdeki fazladan alanları kaldırır", () => {
        const unsafeResponse = {
            items: [
                {
                    ...vehicle,
                    plate: "34 ABC 123",
                    notes: "Internal information",
                },
            ],
            pagination: {
                ...response.pagination,
                internalOffset: 0,
            },
            internalMetadata: "Sensitive information",
        };

        expect(
            mapPublicAvailabilityResponse(unsafeResponse),
        ).toEqual(response);
    });

    it("araçların sırasını korur", () => {
        const secondVehicle = {
            ...vehicle,
            id: "vehicle-2",
            make: "Toyota",
        };

        const multipleResponse = {
            ...response,
            items: [vehicle, secondVehicle],
        };

        const result =
            mapPublicAvailabilityResponse(multipleResponse);

        expect(result.items.map((item) => item.id))
            .toEqual(["vehicle-1", "vehicle-2"]);
    });

    it("yeni response, items ve pagination oluşturur", () => {
        const result =
            mapPublicAvailabilityResponse(response);

        expect(result).not.toBe(response);
        expect(result.items).not.toBe(response.items);
        expect(result.pagination).not.toBe(response.pagination);
    });
});
