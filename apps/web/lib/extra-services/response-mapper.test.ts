import { describe, expect, it } from "vitest";

import type {
    ExtraService,
    ExtraServiceListResponse,
} from "@/types/extra-service";

import {
    mapExtraServiceResponse,
    mapExtraServiceListResponse,
} from "./response-mapper";

const validExtraService: ExtraService = {
    id: "service-123",
    name: "GPS",
    description: "Navigasyon cihazı",
    pricingType: "PER_DAY",
    price: "250.00",
    currency: "TRY",
    maxQuantity: 2,
    isActive: true,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
};

const validListResponse: ExtraServiceListResponse = {
    items: [validExtraService],
    pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
    },
};

describe("mapExtraServiceResponse", () => {
    it("izin verilen bütün alanları korur", () => {
        expect(
            mapExtraServiceResponse(validExtraService),
        ).toEqual(validExtraService);
    });

    it("null açıklamayı korur", () => {
        expect(
            mapExtraServiceResponse({
                ...validExtraService,
                description: null,
            }).description,
        ).toBeNull();
    });

    it("false aktiflik değerini korur", () => {
        expect(
            mapExtraServiceResponse({
                ...validExtraService,
                isActive: false,
            }).isActive,
        ).toBe(false);
    });

    it.each([
        "0.00",
        "0.01",
        "250.50",
        "9999999999.99",
    ])(
        "Decimal string fiyatını değiştirmez: %s",
        (price) => {
            expect(
                mapExtraServiceResponse({
                    ...validExtraService,
                    price,
                }).price,
            ).toBe(price);
        },
    );

    it.each([
        "tenantId",
        "deletedAt",
        "accessToken",
        "refreshToken",
        "unknownField",
    ])(
        "izin verilmeyen %s alanını temizler",
        (field) => {
            const input = {
                ...validExtraService,
                [field]: "sensitive-value",
            };

            const result =
                mapExtraServiceResponse(input);

            expect(result)
                .not.toHaveProperty(field);
        },
    );

    it("orijinal nesneyi değiştirmez", () => {
        const original = {
            ...validExtraService,
        };

        mapExtraServiceResponse(validExtraService);

        expect(validExtraService).toEqual(original);
    });
});

describe("mapExtraServiceListResponse", () => {
    it("geçerli liste response'unu korur", () => {
        expect(
            mapExtraServiceListResponse(
                validListResponse,
            ),
        ).toEqual(validListResponse);
    });

    it("boş listeyi destekler", () => {
        const input = {
            items: [],
            pagination: {
                page: 1,
                limit: 20,
                total: 0,
                totalPages: 0,
            },
        };

        expect(
            mapExtraServiceListResponse(input),
        ).toEqual(input);
    });

    it("response seviyesindeki fazladan alanları temizler", () => {
        const input = {
            ...validListResponse,
            tenantId: "tenant-123",
            accessToken: "secret-token",
        };

        const result =
            mapExtraServiceListResponse(input);

        expect(result).not.toHaveProperty("tenantId");
        expect(result).not.toHaveProperty("accessToken");
    });

    it("pagination seviyesindeki fazladan alanları temizler", () => {
        const input = {
            ...validListResponse,
            pagination: {
                ...validListResponse.pagination,
                unknownField: true,
                tenantId: "tenant-123",
            },
        };

        const result =
            mapExtraServiceListResponse(input);

        expect(result.pagination).toEqual(
            validListResponse.pagination,
        );
    });

    it("ek hizmet seviyesindeki fazladan alanları temizler", () => {
        const input = {
            ...validListResponse,
            items: [
                {
                    ...validExtraService,
                    tenantId: "tenant-123",
                    deletedAt: null,
                },
            ],
        };

        expect(
            mapExtraServiceListResponse(input),
        ).toEqual(validListResponse);
    });

    it("bütün ek hizmetleri ayrı ayrı güvenli hale getirir", () => {
        const input = {
            items: [
                {
                    ...validExtraService,
                    tenantId: "tenant-123",
                },
                {
                    ...validExtraService,
                    id: "service-456",
                    price: "350.00",
                    accessToken: "secret",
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
            mapExtraServiceListResponse(input);

        expect(result.items).toHaveLength(2);

        expect(result.items[0])
            .not.toHaveProperty("tenantId");

        expect(result.items[1])
            .not.toHaveProperty("accessToken");

        expect(result.items[1].price)
            .toBe("350.00");
    });

    it("ek hizmetlerin sırasını korur", () => {
        const input = {
            ...validListResponse,
            items: [
                {
                    ...validExtraService,
                    id: "service-2",
                },
                {
                    ...validExtraService,
                    id: "service-1",
                },
            ],
        };

        expect(
            mapExtraServiceListResponse(input)
                .items.map((item) => item.id),
        ).toEqual([
            "service-2",
            "service-1",
        ]);
    });

    it("orijinal response'u değiştirmez", () => {
        const original =
            structuredClone(validListResponse);

        mapExtraServiceListResponse(
            validListResponse,
        );

        expect(validListResponse)
            .toEqual(original);
    });
});