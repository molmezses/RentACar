import { describe, expect, it } from "vitest";

import {
    isCreateExtraServiceInput,
    isUpdateExtraServiceInput,
} from "./request-validation";

import {
    EXTRA_SERVICE_NAME_MAX_LENGTH,
    EXTRA_SERVICE_DESCRIPTION_MAX_LENGTH,
} from "./constants";

const validInput = {
    name: "Bebek Koltuğu",
    description: "Ek hizmet açıklaması",
    pricingType: "PER_DAY",
    price: "250.00",
    currency: "TRY",
    maxQuantity: 2,
    isActive: true,
};

describe("isCreateExtraServiceInput", () => {
    it("geçerli request body'yi kabul eder", () => {
        expect(
            isCreateExtraServiceInput(validInput),
        ).toBe(true);
    });

    it("yalnızca zorunlu alanlarla oluşturmayı destekler", () => {
        expect(
            isCreateExtraServiceInput({
                name: "GPS",
                pricingType: "FIXED",
                price: "100.00",
                currency: "TRY",
            }),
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
        "geçersiz request body'yi reddeder: %j",
        (value) => {
            expect(
                isCreateExtraServiceInput(value),
            ).toBe(false);
        },
    );

    describe("allowed fields", () => {
        it.each([
            "id",
            "tenantId",
            "deletedAt",
            "createdAt",
            "updatedAt",
            "accessToken",
            "unknownField",
        ])(
            "izin verilmeyen %s alanını reddeder",
            (field) => {
                expect(
                    isCreateExtraServiceInput({
                        ...validInput,
                        [field]: "unexpected-value",
                    }),
                ).toBe(false);
            },
        );

        it("prototype alanını reddeder", () => {
            const input = JSON.parse(
                JSON.stringify(validInput).replace(
                    /}$/,
                    ',"__proto__":{"isAdmin":true}}',
                ),
            );

            expect(
                isCreateExtraServiceInput(input),
            ).toBe(false);
        });
    });

    describe("name validation", () => {
        it.each([
            undefined,
            null,
            true,
            123,
            "",
            " ",
            "\t",
            "\n",
            "a".repeat(
                EXTRA_SERVICE_NAME_MAX_LENGTH + 1,
            ),
        ])(
            "geçersiz adı reddeder: %j",
            (name) => {
                expect(
                    isCreateExtraServiceInput({
                        ...validInput,
                        name,
                    }),
                ).toBe(false);
            },
        );

        it.each([
            "A",
            "GPS",
            "Çocuk Koltuğu",
            "  GPS  ",
            "a".repeat(
                EXTRA_SERVICE_NAME_MAX_LENGTH,
            ),
            "🚗".repeat(
                EXTRA_SERVICE_NAME_MAX_LENGTH,
            ),
        ])(
            "geçerli adı kabul eder",
            (name) => {
                expect(
                    isCreateExtraServiceInput({
                        ...validInput,
                        name,
                    }),
                ).toBe(true);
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
                    isCreateExtraServiceInput({
                        ...validInput,
                        pricingType,
                    }),
                ).toBe(true);
            },
        );

        it.each([
            undefined,
            null,
            "",
            "DAILY",
            "INVALID",
            "fixed",
            123,
            true,
        ])(
            "geçersiz ücretlendirme türünü reddeder: %j",
            (pricingType) => {
                expect(
                    isCreateExtraServiceInput({
                        ...validInput,
                        pricingType,
                    }),
                ).toBe(false);
            },
        );
    });

    describe("price validation", () => {
        it.each([
            "0",
            "0.00",
            "0.01",
            "1",
            "1.5",
            "250.50",
            "9999999999.99",
        ])(
            "geçerli Decimal fiyatını kabul eder: %s",
            (price) => {
                expect(
                    isCreateExtraServiceInput({
                        ...validInput,
                        price,
                    }),
                ).toBe(true);
            },
        );

        it.each([
            undefined,
            null,
            250,
            true,
            "",
            " ",
            "-1",
            "+1",
            "01",
            "1.001",
            "0.001",
            "10000000000",
            "10000000000.00",
            "1e3",
            "Infinity",
            "NaN",
            "250,50",
            "abc",
            ".25",
            "25.",
        ])(
            "geçersiz Decimal fiyatını reddeder: %j",
            (price) => {
                expect(
                    isCreateExtraServiceInput({
                        ...validInput,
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
                    isCreateExtraServiceInput({
                        ...validInput,
                        currency,
                    }),
                ).toBe(true);
            },
        );

        it.each([
            undefined,
            null,
            "",
            "GBP",
            "try",
            123,
            true,
        ])(
            "geçersiz para birimini reddeder: %j",
            (currency) => {
                expect(
                    isCreateExtraServiceInput({
                        ...validInput,
                        currency,
                    }),
                ).toBe(false);
            },
        );
    });

    describe("description validation", () => {
        it.each([
            undefined,
            null,
            "",
            " ",
            "Açıklama",
            "a".repeat(
                EXTRA_SERVICE_DESCRIPTION_MAX_LENGTH,
            ),
        ])(
            "geçerli açıklama değerini kabul eder",
            (description) => {
                expect(
                    isCreateExtraServiceInput({
                        ...validInput,
                        description,
                    }),
                ).toBe(true);
            },
        );

        it.each([
            123,
            true,
            {},
            [],
            "a".repeat(
                EXTRA_SERVICE_DESCRIPTION_MAX_LENGTH + 1,
            ),
        ].map((value) => [value]))(
            "geçersiz açıklama değerini reddeder",
            (description) => {
                expect(
                    isCreateExtraServiceInput({
                        ...validInput,
                        description,
                    }),
                ).toBe(false);
            },
        );
    });

    describe("maxQuantity validation", () => {
        it.each([
            undefined,
            1,
            10,
            2147483647,
        ])(
            "geçerli miktarı kabul eder: %j",
            (maxQuantity) => {
                expect(
                    isCreateExtraServiceInput({
                        ...validInput,
                        maxQuantity,
                    }),
                ).toBe(true);
            },
        );

        it.each([
            null,
            0,
            -1,
            1.5,
            2147483648,
            "2",
            true,
            NaN,
            Infinity,
        ])(
            "geçersiz miktarı reddeder: %j",
            (maxQuantity) => {
                expect(
                    isCreateExtraServiceInput({
                        ...validInput,
                        maxQuantity,
                    }),
                ).toBe(false);
            },
        );
    });

    describe("isActive validation", () => {
        it.each([
            undefined,
            true,
            false,
        ])(
            "geçerli aktiflik değerini kabul eder: %j",
            (isActive) => {
                expect(
                    isCreateExtraServiceInput({
                        ...validInput,
                        isActive,
                    }),
                ).toBe(true);
            },
        );

        it.each([
            null,
            "true",
            "false",
            0,
            1,
            {},
        ])(
            "geçersiz aktiflik değerini reddeder: %j",
            (isActive) => {
                expect(
                    isCreateExtraServiceInput({
                        ...validInput,
                        isActive,
                    }),
                ).toBe(false);
            },
        );
    });

    it("orijinal request body'yi değiştirmez", () => {
        const original = {
            ...validInput,
        };

        isCreateExtraServiceInput(validInput);

        expect(validInput).toEqual(original);
    });
});

describe("isUpdateExtraServiceInput", () => {
    it("bütün geçerli alanları kabul eder", () => {
        expect(
            isUpdateExtraServiceInput(validInput),
        ).toBe(true);
    });

    it.each([
        { name: "GPS" },
        { description: "Yeni açıklama" },
        { description: null },
        { description: "" },
        { pricingType: "FIXED" },
        { price: "350.00" },
        { price: "0.00" },
        { currency: "EUR" },
        { maxQuantity: 5 },
        { isActive: true },
        { isActive: false },
    ])(
        "tek alan güncellemesini kabul eder: %j",
        (input) => {
            expect(
                isUpdateExtraServiceInput(input),
            ).toBe(true);
        },
    );

    it("birden fazla alan güncellemesini kabul eder", () => {
        expect(
            isUpdateExtraServiceInput({
                name: "GPS",
                price: "150.00",
                currency: "USD",
                isActive: false,
            }),
        ).toBe(true);
    });

    it.each([
        null,
        undefined,
        "",
        true,
        123,
        [],
        {},
        { name: undefined },
        { isActive: undefined },
        {
            name: undefined,
            price: undefined,
        },
    ].map((value) => [value]))(
        "geçersiz veya boş PATCH isteğini reddeder: %j",
        (input) => {
            expect(
                isUpdateExtraServiceInput(input),
            ).toBe(false);
        },
    );

    it.each([
        "id",
        "tenantId",
        "deletedAt",
        "createdAt",
        "updatedAt",
        "accessToken",
        "unknownField",
    ])(
        "izin verilmeyen PATCH alanını reddeder: %s",
        (field) => {
            expect(
                isUpdateExtraServiceInput({
                    name: "GPS",
                    [field]: "invalid",
                }),
            ).toBe(false);
        },
    );

    it.each([
        { name: null },
        { name: "" },
        { name: "   " },
        { name: 123 },
        {
            name: "a".repeat(
                EXTRA_SERVICE_NAME_MAX_LENGTH + 1,
            ),
        },
        { pricingType: "INVALID" },
        { pricingType: null },
        { price: 250 },
        { price: null },
        { price: "-1" },
        { price: "1.001" },
        { price: "10000000000" },
        { currency: "GBP" },
        { currency: null },
        { maxQuantity: 0 },
        { maxQuantity: -1 },
        { maxQuantity: 1.5 },
        { maxQuantity: "2" },
        { maxQuantity: 2147483648 },
        { description: 123 },
        {
            description: "a".repeat(
                EXTRA_SERVICE_DESCRIPTION_MAX_LENGTH + 1,
            ),
        },
        { isActive: null },
        { isActive: "false" },
        { isActive: 0 },
    ])(
        "geçersiz PATCH alanını reddeder: %j",
        (input) => {
            expect(
                isUpdateExtraServiceInput(input),
            ).toBe(false);
        },
    );

    it("geçerli alanlarla birlikte gönderilen geçersiz alanı reddeder", () => {
        expect(
            isUpdateExtraServiceInput({
                name: "GPS",
                price: "-100",
            }),
        ).toBe(false);
    });

    it("prototype alanını reddeder", () => {
        const input = JSON.parse(
            '{"name":"GPS","__proto__":{"isAdmin":true}}',
        );

        expect(
            isUpdateExtraServiceInput(input),
        ).toBe(false);
    });

    it("orijinal request body'yi değiştirmez", () => {
        const input = {
            name: "GPS",
            isActive: false,
        };

        const original = {
            ...input,
        };

        isUpdateExtraServiceInput(input);

        expect(input).toEqual(original);
    });
});