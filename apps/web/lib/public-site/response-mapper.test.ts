import { describe, expect, it } from "vitest";

import {
    mapPublicTenantResponse,
    mapPublicLocationResponse,
    mapPublicExtraServiceResponse,
    mapPublicLocationListResponse,
    mapPublicExtraServiceListResponse,
} from "./response-mapper";

import type {
    PublicTenant,
    PublicLocation,
    PublicExtraService,
} from "@/types/public-catalog";

const tenant: PublicTenant = {
    slug: "atlas-rent-a-car",
    name: "Atlas Rent A Car",
    timeZone: "Europe/Istanbul",
};

const location: PublicLocation = {
    id: "location-123",
    name: "Merkez Şube",
    type: "BRANCH",
    address: "Kırşehir",
    allowsPickup: true,
    allowsReturn: true,
    timeZone: null,
};

const extraService: PublicExtraService = {
    id: "service-123",
    name: "GPS",
    description: null,
    pricingType: "PER_DAY",
    price: "150.00",
    currency: "TRY",
    maxQuantity: 2,
};

describe("mapPublicTenantResponse", () => {
    it("şirket bilgilerini doğru aktarır", () => {
        expect(
            mapPublicTenantResponse(tenant),
        ).toEqual(tenant);
    });

    it("fazladan alanları temizler", () => {
        const input = {
            ...tenant,
            tenantId: "tenant-123",
            adminEmail: "admin@example.com",
        };

        expect(
            mapPublicTenantResponse(input),
        ).toEqual(tenant);
    });

    it("yeni bir nesne oluşturur", () => {
        expect(
            mapPublicTenantResponse(tenant),
        ).not.toBe(tenant);
    });
});

describe("mapPublicLocationResponse", () => {
    it("lokasyon bilgilerini doğru aktarır", () => {
        expect(
            mapPublicLocationResponse(location),
        ).toEqual(location);
    });

    it("fazladan alanları temizler", () => {
        const input = {
            ...location,
            tenantId: "tenant-123",
            isActive: true,
            createdAt: "2026-12-18",
        };

        expect(
            mapPublicLocationResponse(input),
        ).toEqual(location);
    });

    it("null ve false değerleri korur", () => {
        const input = {
            ...location,
            address: null,
            allowsPickup: false,
        };

        expect(
            mapPublicLocationResponse(input),
        ).toEqual(input);
    });
});

describe("mapPublicExtraServiceResponse", () => {
    it("ek hizmet bilgilerini doğru aktarır", () => {
        expect(
            mapPublicExtraServiceResponse(extraService),
        ).toEqual(extraService);
    });

    it("fazladan alanları temizler", () => {
        const input = {
            ...extraService,
            tenantId: "tenant-123",
            isActive: true,
            deletedAt: null,
        };

        expect(
            mapPublicExtraServiceResponse(input),
        ).toEqual(extraService);
    });

    it("sıfır fiyatı ve null açıklamayı korur", () => {
        const input = {
            ...extraService,
            price: "0.00",
            description: null,
        };

        expect(
            mapPublicExtraServiceResponse(input),
        ).toEqual(input);
    });
});

describe("Public catalog list mappers", () => {
    it("boş lokasyon listesini destekler", () => {
        expect(
            mapPublicLocationListResponse([]),
        ).toEqual([]);
    });

    it("bütün lokasyonları dönüştürür", () => {
        const secondLocation = {
            ...location,
            id: "location-456",
        };

        const input = [
            { ...location, tenantId: "tenant-123" },
            { ...secondLocation, isActive: true },
        ];

        expect(
            mapPublicLocationListResponse(input),
        ).toEqual([location, secondLocation]);
    });

    it("boş ek hizmet listesini destekler", () => {
        expect(
            mapPublicExtraServiceListResponse([]),
        ).toEqual([]);
    });

    it("bütün ek hizmetleri dönüştürür", () => {
        const secondService = {
            ...extraService,
            id: "service-456",
        };

        const input = [
            { ...extraService, tenantId: "tenant-123" },
            { ...secondService, isActive: true },
        ];

        expect(
            mapPublicExtraServiceListResponse(input),
        ).toEqual([extraService, secondService]);
    });
});