import { describe, expect, it } from "vitest";

import type {
    ExtraService,
    ExtraServiceListResponse,
} from "@/types/extra-service";

import {
    isExtraService,
    isExtraServiceListResponse,
} from "./response-validation";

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

describe("isExtraService", () => {
    it("geçerli ek hizmet response'unu kabul eder", () => {
        expect(
            isExtraService(validExtraService),
        ).toBe(true);
    });

    it.each([
        null,
        undefined,
        "",
        123,
        true,
        [],
        {},
    ].map((value) => [value]))(
        "geçersiz response nesnesini reddeder: %j",
        (value) => {
            expect(
                isExtraService(value),
            ).toBe(false);
        },
    );

    describe("required fields", () => {
        it.each(
            Object.keys(validExtraService),
        )(
            "%s alanı bulunmadığında response'u reddeder",
            (field) => {
                const data: Record<string, unknown> = {
                    ...validExtraService,
                };

                delete data[field];

                expect(
                    isExtraService(data),
                ).toBe(false);
            },
        );
    });

    describe("id validation", () => {
        it.each([
            null,
            undefined,
            "",
            123,
            true,
        ])(
            "geçersiz ID değerini reddeder: %j",
            (id) => {
                expect(
                    isExtraService({
                        ...validExtraService,
                        id,
                    }),
                ).toBe(false);
            },
        );
    });

    describe("name validation", () => {
        it.each([
            undefined,
            null,
            123,
            true,
            {},
        ])(
            "geçersiz name tipini reddeder: %j",
            (name) => {
                expect(
                    isExtraService({
                        ...validExtraService,
                        name,
                    }),
                ).toBe(false);
            },
        );
    });

    describe("description validation", () => {
        it.each([
            null,
            "",
            "Açıklama",
        ])(
            "geçerli açıklamayı kabul eder: %j",
            (description) => {
                expect(
                    isExtraService({
                        ...validExtraService,
                        description,
                    }),
                ).toBe(true);
            },
        );

        it.each([
            undefined,
            123,
            true,
            {},
            [],
        ].map((value) => [value]))(
            "geçersiz açıklamayı reddeder: %j",
            (description) => {
                expect(
                    isExtraService({
                        ...validExtraService,
                        description,
                    }),
                ).toBe(false);
            },
        );
    });

    describe("pricingType validation", () => {
        it.each([
            "PER_DAY",
            "FIXED",
        ])(
            "geçerli ücretlendirme türünü kabul eder: %s",
            (pricingType) => {
                expect(
                    isExtraService({
                        ...validExtraService,
                        pricingType,
                    }),
                ).toBe(true);
            },
        );

        it.each([
            "",
            "INVALID",
            "DAILY",
            null,
            undefined,
            123,
            true,
        ])(
            "geçersiz ücretlendirme türünü reddeder: %j",
            (pricingType) => {
                expect(
                    isExtraService({
                        ...validExtraService,
                        pricingType,
                    }),
                ).toBe(false);
            },
        );
    });

    describe("price validation", () => {
        it.each([
            "0.00",
            "0.01",
            "1.00",
            "250.50",
            "9999999999.99",
        ])(
            "geçerli Decimal response değerini kabul eder: %s",
            (price) => {
                expect(
                    isExtraService({
                        ...validExtraService,
                        price,
                    }),
                ).toBe(true);
            },
        );

        it.each([
            undefined,
            null,
            true,
            250,
            250.5,
            "",
            "250",
            "250.5",
            "250.500",
            "-1.00",
            "01.00",
            "10000000000.00",
            "1e3",
            "NaN",
            "Infinity",
            "250,50",
        ])(
            "geçersiz Decimal response değerini reddeder: %j",
            (price) => {
                expect(
                    isExtraService({
                        ...validExtraService,
                        price,
                    }),
                ).toBe(false);
            },
        );
    });

    describe("currency validation", () => {
        it.each([
            "TRY",
            "USD",
            "EUR",
        ])(
            "geçerli para birimini kabul eder: %s",
            (currency) => {
                expect(
                    isExtraService({
                        ...validExtraService,
                        currency,
                    }),
                ).toBe(true);
            },
        );

        it.each([
            "",
            "GBP",
            "try",
            null,
            undefined,
            123,
            true,
        ])(
            "geçersiz para birimini reddeder: %j",
            (currency) => {
                expect(
                    isExtraService({
                        ...validExtraService,
                        currency,
                    }),
                ).toBe(false);
            },
        );
    });

    describe("maxQuantity validation", () => {
        it.each([
            1,
            2,
            100,
            2147483647,
        ])(
            "geçerli maksimum miktarı kabul eder: %s",
            (maxQuantity) => {
                expect(
                    isExtraService({
                        ...validExtraService,
                        maxQuantity,
                    }),
                ).toBe(true);
            },
        );

        it.each([
            undefined,
            null,
            0,
            -1,
            1.5,
            "2",
            true,
            NaN,
            Infinity,
            2147483648,
        ])(
            "geçersiz maksimum miktarı reddeder: %j",
            (maxQuantity) => {
                expect(
                    isExtraService({
                        ...validExtraService,
                        maxQuantity,
                    }),
                ).toBe(false);
            },
        );
    });

    describe("isActive validation", () => {
        it.each([
            true,
            false,
        ])(
            "geçerli aktiflik durumunu kabul eder: %s",
            (isActive) => {
                expect(
                    isExtraService({
                        ...validExtraService,
                        isActive,
                    }),
                ).toBe(true);
            },
        );

        it.each([
            undefined,
            null,
            "true",
            "false",
            0,
            1,
        ])(
            "geçersiz aktiflik durumunu reddeder: %j",
            (isActive) => {
                expect(
                    isExtraService({
                        ...validExtraService,
                        isActive,
                    }),
                ).toBe(false);
            },
        );
    });

    describe("date fields", () => {
        it.each([
            "createdAt",
            "updatedAt",
        ])(
            "%s alanının string dışındaki değerlerini reddeder",
            (field) => {
                for (const value of [
                    undefined,
                    null,
                    123,
                    true,
                    {},
                ]) {
                    expect(
                        isExtraService({
                            ...validExtraService,
                            [field]: value,
                        }),
                    ).toBe(false);
                }
            },
        );
    });

    it("fazladan alan içeren geçerli response'u kabul eder", () => {
        expect(
            isExtraService({
                ...validExtraService,
                tenantId: "tenant-123",
                unknownField: "extra-value",
            }),
        ).toBe(true);
    });
});

describe("isExtraServiceListResponse", () => {
    it("geçerli liste response'unu kabul eder", () => {
        expect(
            isExtraServiceListResponse(
                validListResponse,
            ),
        ).toBe(true);
    });

    it("boş liste response'unu kabul eder", () => {
        expect(
            isExtraServiceListResponse({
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

    it("birden fazla ek hizmeti kabul eder", () => {
        expect(
            isExtraServiceListResponse({
                items: [
                    validExtraService,
                    {
                        ...validExtraService,
                        id: "service-456",
                        isActive: false,
                    },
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

    it.each([
        null,
        undefined,
        "",
        123,
        {},
        [],
        { items: [] },
        { items: null },
        { items: [], pagination: null },
        { items: [], pagination: {} },
    ].map((value) => [value]))(
        "geçersiz liste response'unu reddeder: %j",
        (data) => {
            expect(
                isExtraServiceListResponse(data),
            ).toBe(false);
        },
    );

    it("geçersiz ek hizmet içeren listeyi reddeder", () => {
        expect(
            isExtraServiceListResponse({
                ...validListResponse,
                items: [
                    validExtraService,
                    {
                        ...validExtraService,
                        price: "invalid-price",
                    },
                ],
            }),
        ).toBe(false);
    });

    it.each([
        "page",
        "limit",
        "total",
        "totalPages",
    ])(
        "eksik pagination alanını reddeder: %s",
        (field) => {
            const pagination: Record<string, unknown> = {
                ...validListResponse.pagination,
            };

            delete pagination[field];

            expect(
                isExtraServiceListResponse({
                    ...validListResponse,
                    pagination,
                }),
            ).toBe(false);
        },
    );

    it.each([
        { page: 0 },
        { page: -1 },
        { page: 1.5 },
        { page: "1" },
        { limit: 0 },
        { limit: -1 },
        { limit: 1.5 },
        { limit: "20" },
        { total: -1 },
        { total: 1.5 },
        { total: "1" },
        { totalPages: -1 },
        { totalPages: 1.5 },
        { totalPages: "1" },
    ])(
        "geçersiz pagination değerini reddeder: %j",
        (pagination) => {
            expect(
                isExtraServiceListResponse({
                    ...validListResponse,
                    pagination: {
                        ...validListResponse.pagination,
                        ...pagination,
                    },
                }),
            ).toBe(false);
        },
    );

    it("fazladan alan içeren geçerli listeyi kabul eder", () => {
        expect(
            isExtraServiceListResponse({
                ...validListResponse,
                tenantId: "tenant-123",
                pagination: {
                    ...validListResponse.pagination,
                    unknownField: true,
                },
            }),
        ).toBe(true);
    });
});