import { describe, expect, it } from "vitest";

import type {
    Location,
    LocationListResponse,
} from "@/types/location";

import {
    mapLocationResponse,
    mapLocationListResponse,
} from "./response-mapper";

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

describe("mapLocationResponse", () => {
    it("izin verilen lokasyon alanlarını korur", () => {
        expect(
            mapLocationResponse(location),
        ).toEqual(location);
    });

    it("fazladan gelen alanları response dışında bırakır", () => {
        const backendLocation = {
            ...location,
            tenantId: "tenant-1",
            deletedAt: null,
            timeZone: "Europe/Istanbul",
            internalField: "internal-data",
        };

        const result = mapLocationResponse(backendLocation);

        expect(result).toEqual(location);

        expect(result).not.toHaveProperty("tenantId");
        expect(result).not.toHaveProperty("deletedAt");
        expect(result).not.toHaveProperty("timeZone");
        expect(result).not.toHaveProperty("internalField");
    });

    it("null adres değerini korur", () => {
        const result = mapLocationResponse({
            ...location,
            address: null,
        });

        expect(result.address).toBeNull();
    });

    it("false boolean değerlerini korur", () => {
        const result = mapLocationResponse({
            ...location,
            isActive: false,
            allowsPickup: false,
            allowsReturn: false,
        });

        expect(result.isActive).toBe(false);
        expect(result.allowsPickup).toBe(false);
        expect(result.allowsReturn).toBe(false);
    });

    it("yeni bir lokasyon nesnesi oluşturur", () => {
        const result = mapLocationResponse(location);

        expect(result).not.toBe(location);
        expect(result).toEqual(location);
    });

    it("orijinal lokasyon nesnesini değiştirmez", () => {
        const original = {
            ...location,
            tenantId: "tenant-1",
        };

        const snapshot = { ...original };

        mapLocationResponse(original);

        expect(original).toEqual(snapshot);
    });
});

describe("mapLocationListResponse", () => {
    it("geçerli listeleme response alanlarını korur", () => {
        expect(
            mapLocationListResponse(listResponse),
        ).toEqual(listResponse);
    });

    it("boş lokasyon listesini destekler", () => {
        const emptyResponse: LocationListResponse = {
            items: [],
            pagination: {
                page: 1,
                limit: 20,
                total: 0,
                totalPages: 0,
            },
        };

        expect(
            mapLocationListResponse(emptyResponse),
        ).toEqual(emptyResponse);
    });

    it("listedeki bütün lokasyonların fazladan alanlarını temizler", () => {
        const secondLocation: Location = {
            ...location,
            id: "location-2",
            name: "Havalimanı Ofisi",
            type: "AIRPORT",
        };

        const backendResponse = {
            items: [
                {
                    ...location,
                    tenantId: "tenant-1",
                    deletedAt: null,
                },
                {
                    ...secondLocation,
                    tenantId: "tenant-1",
                    internalField: "internal-data",
                },
            ],
            pagination: {
                page: 1,
                limit: 20,
                total: 2,
                totalPages: 1,
            },
        };

        const result =
            mapLocationListResponse(backendResponse);

        expect(result.items).toEqual([
            location,
            secondLocation,
        ]);
    });

    it("pagination içerisindeki fazladan alanları temizler", () => {
        const backendResponse = {
            ...listResponse,
            pagination: {
                ...listResponse.pagination,
                internalCount: 100,
            },
        };

        const result =
            mapLocationListResponse(backendResponse);

        expect(result.pagination).toEqual(
            listResponse.pagination,
        );

        expect(result.pagination)
            .not.toHaveProperty("internalCount");
    });

    it("response seviyesindeki fazladan alanları temizler", () => {
        const backendResponse = {
            ...listResponse,
            tenantId: "tenant-1",
            debugInfo: "internal-data",
        };

        const result =
            mapLocationListResponse(backendResponse);

        expect(result).toEqual(listResponse);
        expect(result).not.toHaveProperty("tenantId");
        expect(result).not.toHaveProperty("debugInfo");
    });

    it("yeni response, items ve pagination nesneleri oluşturur", () => {
        const result =
            mapLocationListResponse(listResponse);

        expect(result).not.toBe(listResponse);

        expect(result.items)
            .not.toBe(listResponse.items);

        expect(result.items[0])
            .not.toBe(listResponse.items[0]);

        expect(result.pagination)
            .not.toBe(listResponse.pagination);
    });

    it("orijinal response nesnesini değiştirmez", () => {
        const original = {
            items: [
                {
                    ...location,
                    tenantId: "tenant-1",
                },
            ],
            pagination: {
                ...listResponse.pagination,
                internalCount: 100,
            },
            debugInfo: "internal-data",
        };

        const snapshot = structuredClone(original);

        mapLocationListResponse(original);

        expect(original).toEqual(snapshot);
    });
});