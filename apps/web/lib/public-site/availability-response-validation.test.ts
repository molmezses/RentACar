import { describe, expect, it } from "vitest";

import type {
    PublicAvailableVehicle,
} from "@/types/public-availability";

import {
    isPublicAvailableVehicle,
    isPublicAvailabilityPagination,
    isPublicAvailabilityResponse,
} from "./response-validation";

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

describe("isPublicAvailableVehicle", () => {

    it.each([
        ["0.00", "TRY"],
        ["9999999999.99", "EUR"],
        ["50.50", "USD"],
    ] as const)(
        "geçerli günlük fiyat ve para birimini kabul eder: %s %s",
        (dailyPrice, currency) => {
            expect(
                isPublicAvailableVehicle({
                    ...vehicle,
                    dailyPrice,
                    currency,
                }),
            ).toBe(true);
        },
    );

    it("geçerli araç nesnesini kabul eder", () => {
        expect(isPublicAvailableVehicle(vehicle)).toBe(true);
    });

    it.each([null, false])(
        "klima bilgisi %s olduğunda kabul eder",
        (hasAirConditioning) => {
            expect(
                isPublicAvailableVehicle({
                    ...vehicle,
                    hasAirConditioning,
                }),
            ).toBe(true);
        },
    );

    it.each([
        null,
        undefined,
        "vehicle",
        123,
        [],
        {},
    ])("geçersiz araç nesnesini reddeder: %s", (value) => {
        expect(isPublicAvailableVehicle(value)).toBe(false);
    });

    it.each([
        ["id", ""],
        ["make", "   "],
        ["model", null],
        ["modelYear", "2025"],
        ["modelYear", 2025.5],
        ["modelYear", 0],
        ["category", "INVALID"],
        ["transmission", "INVALID"],
        ["fuelType", "INVALID"],
        ["seatCount", "5"],
        ["seatCount", 0],
        ["seatCount", -1],
        ["seatCount", 2.5],
        ["hasAirConditioning", "true"],
        ["hasAirConditioning", undefined],
        ["dailyPrice", undefined],
        ["dailyPrice", null],
        ["dailyPrice", 1500],
        ["dailyPrice", "1500"],
        ["dailyPrice", "1500.0"],
        ["dailyPrice", "1500.000"],
        ["dailyPrice", "-50.00"],
        ["dailyPrice", "01.00"],
        ["dailyPrice", "10000000000.00"],
        ["dailyPrice", "1e3"],
        ["dailyPrice", " 1500.00"],
        ["currency", undefined],
        ["currency", null],
        ["currency", "GBP"],
        ["currency", "try"],
    ])("geçersiz %s alanını reddeder", (field, value) => {

        expect(
            isPublicAvailableVehicle({
                ...vehicle,
                [field as string]: value,
            }),
        ).toBe(false);
    });

    it("fazladan alan içeren geçerli aracı kabul eder", () => {
        expect(
            isPublicAvailableVehicle({
                ...vehicle,
                plate: "34 ABC 123",
                notes: "Internal information",
            }),
        ).toBe(true);
    });
});

const pagination = {
    page: 1,
    limit: 20,
    hasNextPage: false,
};

describe("isPublicAvailabilityPagination", () => {

    it("geçerli pagination bilgisini kabul eder", () => {
        expect(
            isPublicAvailabilityPagination(pagination),
        ).toBe(true);
    });

    it.each([
        { page: 0 },
        { page: -1 },
        { page: 1.5 },
        { page: "1" },
        { limit: 0 },
        { limit: 51 },
        { limit: 2.5 },
        { limit: "20" },
        { hasNextPage: "false" },
        { hasNextPage: null },
    ])("geçersiz pagination alanını reddeder: %o", (patch) => {
        expect(
            isPublicAvailabilityPagination({
                ...pagination,
                ...patch,
            }),
        ).toBe(false);
    });

    it("maksimum offset sınırını kabul eder", () => {
        expect(
            isPublicAvailabilityPagination({
                page: 51,
                limit: 20,
                hasNextPage: false,
            }),
        ).toBe(true);
    });

    it("maksimum offset sınırının üzerini reddeder", () => {
        expect(
            isPublicAvailabilityPagination({
                page: 52,
                limit: 20,
                hasNextPage: false,
            }),
        ).toBe(false);
    });
});

describe("isPublicAvailabilityResponse", () => {

    it("geçersiz günlük fiyat içeren response nesnesini reddeder", () => {
        expect(
            isPublicAvailabilityResponse({
                items: [vehicle, { ...vehicle, dailyPrice: 1500 }],
                pagination,
            }),
        ).toBe(false);
    });

    it("geçerli availability response kabul eder", () => {
        expect(
            isPublicAvailabilityResponse({
                items: [vehicle],
                pagination,
            }),
        ).toBe(true);
    });

    it("boş araç listesini kabul eder", () => {
        expect(
            isPublicAvailabilityResponse({
                items: [],
                pagination,
            }),
        ).toBe(true);
    });

    it("geçersiz response nesnesini reddeder", () => {
        expect(
            isPublicAvailabilityResponse(null),
        ).toBe(false);
    });

    it("items dizi değilse reddeder", () => {
        expect(
            isPublicAvailabilityResponse({
                items: vehicle,
                pagination,
            }),
        ).toBe(false);
    });

    it("dizideki bir araç geçersizse response reddedilir", () => {
        expect(
            isPublicAvailabilityResponse({
                items: [
                    vehicle,
                    { ...vehicle, seatCount: -1 },
                ],
                pagination,
            }),
        ).toBe(false);
    });

    it("geçersiz pagination bilgisini reddeder", () => {
        expect(
            isPublicAvailabilityResponse({
                items: [vehicle],
                pagination: { ...pagination, page: 0 },
            }),
        ).toBe(false);
    });

    it("limit üzerindeki araç sayısını reddeder", () => {
        expect(
            isPublicAvailabilityResponse({
                items: [vehicle, { ...vehicle, id: "vehicle-2" }],
                pagination: { ...pagination, limit: 1 },
            }),
        ).toBe(false);
    });

    it("sonraki sayfa varken dolu sayfayı kabul eder", () => {
        expect(
            isPublicAvailabilityResponse({
                items: [vehicle],
                pagination: {
                    page: 1,
                    limit: 1,
                    hasNextPage: true,
                },
            }),
        ).toBe(true);
    });

    it("sonraki sayfa varken eksik sayfayı reddeder", () => {
        expect(
            isPublicAvailabilityResponse({
                items: [vehicle],
                pagination: {
                    page: 1,
                    limit: 2,
                    hasNextPage: true,
                },
            }),
        ).toBe(false);
    });
});
