import { describe, expect, it } from "vitest";

import type {
    Location,
    LocationListResponse,
} from "@/types/location";

import { LOCATION_TYPES } from "./constants";

import {
    isLocation,
    isLocationListResponse,
} from "./response-validation";

const location: Location = {
    id: "location-1",
    name: "Merkez Ofis",
    type: "BRANCH",
    address: "Kırşehir, Türkiye",
    isActive: true,
    allowsPickup: true,
    allowsReturn: true,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
};

const listResponse: LocationListResponse = {
    items: [location],
    pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
    },
};

describe("isLocation", () => {
    it("geçerli lokasyon nesnesini kabul eder", () => {
        expect(isLocation(location)).toBe(true);
    });

    it.each([null, undefined, [], "location", 123, true])(
        "nesne olmayan değeri reddeder: %j",
        (value) => {
            expect(isLocation(value)).toBe(false);
        },
    );

    it.each(LOCATION_TYPES)(
        "geçerli lokasyon türünü kabul eder: %s",
        (type) => {
            expect(
                isLocation({ ...location, type }),
            ).toBe(true);
        },
    );

    it("boş ID değerini reddeder", () => {
        expect(
            isLocation({ ...location, id: "" }),
        ).toBe(false);
    });

    it("null adresi kabul eder", () => {
        expect(
            isLocation({ ...location, address: null }),
        ).toBe(true);
    });

    it("false boolean değerlerini kabul eder", () => {
        expect(
            isLocation({
                ...location,
                isActive: false,
                allowsPickup: false,
                allowsReturn: false,
            }),
        ).toBe(true);
    });

    it.each([
        ["id", 123],
        ["name", null],
        ["type", "OFFICE"],
        ["address", 123],
        ["isActive", "true"],
        ["allowsPickup", 1],
        ["allowsReturn", null],
        ["createdAt", 123],
        ["updatedAt", null],
    ])(
        "geçersiz %s alanını reddeder",
        (field, value) => {
            expect(
                isLocation({
                    ...location,
                    [field]: value,
                }),
            ).toBe(false);
        },
    );

    it.each(Object.keys(location))(
        "eksik %s alanını reddeder",
        (field) => {
            const invalidLocation: Record<string, unknown> = {
                ...location,
            };

            delete invalidLocation[field];

            expect(isLocation(invalidLocation)).toBe(false);
        },
    );

    it("fazladan alanların yapısal doğrulamayı bozmadığını gösterir", () => {
        expect(
            isLocation({
                ...location,
                tenantId: "tenant-1",
            }),
        ).toBe(true);
    });
});

describe("isLocationListResponse", () => {
    it("geçerli listeleme response'unu kabul eder", () => {
        expect(
            isLocationListResponse(listResponse),
        ).toBe(true);
    });

    it("birden fazla geçerli lokasyonu kabul eder", () => {
        expect(
            isLocationListResponse({
                items: [
                    location,
                    { ...location, id: "location-2" },
                ],
                pagination: {
                    page: 1,
                    limit: 20,
                    total: 2,
                    totalPages: 1,
                },
            }),
        ).toBe(true);
    });

    it("boş lokasyon listesini kabul eder", () => {
        expect(
            isLocationListResponse({
                items: [],
                pagination: {
                    page: 1,
                    limit: 20,
                    total: 0,
                    totalPages: 0,
                },
            }),
        ).toBe(true);
    });

    it.each([null, undefined, [], "response", 123, true])(
        "geçersiz response nesnesini reddeder: %j",
        (value) => {
            expect(
                isLocationListResponse(value),
            ).toBe(false);
        },
    );

    it.each([null, undefined, {}, "items", 123])(
        "dizi olmayan items değerini reddeder: %j",
        (items) => {
            expect(
                isLocationListResponse({
                    ...listResponse,
                    items,
                }),
            ).toBe(false);
        },
    );

    it("geçersiz lokasyon içeren listeyi reddeder", () => {
        expect(
            isLocationListResponse({
                ...listResponse,
                items: [
                    location,
                    { ...location, type: "INVALID" },
                ],
            }),
        ).toBe(false);
    });

    it.each([null, undefined, [], "pagination", {}])(
        "geçersiz pagination nesnesini reddeder: %j",
        (pagination) => {
            expect(
                isLocationListResponse({
                    ...listResponse,
                    pagination,
                }),
            ).toBe(false);
        },
    );

    it.each([
        ["page", 0],
        ["page", -1],
        ["page", 1.5],
        ["page", "1"],
        ["limit", 0],
        ["limit", -1],
        ["limit", 2.5],
        ["limit", "20"],
        ["total", -1],
        ["total", 1.5],
        ["total", "1"],
        ["totalPages", -1],
        ["totalPages", 1.5],
        ["totalPages", "1"],
    ])(
        "geçersiz pagination alanını reddeder: %s = %j",
        (field, value) => {
            expect(
                isLocationListResponse({
                    ...listResponse,
                    pagination: {
                        ...listResponse.pagination,
                        [field]: value,
                    },
                }),
            ).toBe(false);
        },
    );

    it.each(Object.keys(listResponse.pagination))(
        "eksik pagination alanını reddeder: %s",
        (field) => {
            const pagination: Record<string, unknown> = {
                ...listResponse.pagination,
            };

            delete pagination[field];

            expect(
                isLocationListResponse({
                    ...listResponse,
                    pagination,
                }),
            ).toBe(false);
        },
    );
});