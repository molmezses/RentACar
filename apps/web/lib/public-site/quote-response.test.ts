import { describe, expect, it } from "vitest";

import type {
    PublicQuoteResponse,
} from "@/types/public-quote";

import {
    isPublicQuoteResponse,
} from "./response-validation";

import {
    mapPublicQuoteResponse,
} from "./response-mapper";

const validQuote: PublicQuoteResponse = {
    rentalDays: 3,
    dailyPrice: "1500.00",
    vehicleTotal: "4500.00",
    extrasTotal: "900.00",
    rentalTotal: "5400.00",
    depositAmount: "3000.00",
    currency: "TRY",
    quoteToken: "examplePayload.exampleSignature",
};

describe("isPublicQuoteResponse", () => {

    it("geçerli quote response değerini kabul eder", () => {
        expect(
            isPublicQuoteResponse(validQuote),
        ).toBe(true);
    });

    it("depozito null olduğunda kabul eder", () => {
        expect(
            isPublicQuoteResponse({
                ...validQuote,
                depositAmount: null,
            }),
        ).toBe(true);
    });

    it("sıfır depozito değerini kabul eder", () => {
        expect(
            isPublicQuoteResponse({
                ...validQuote,
                depositAmount: "0.00",
            }),
        ).toBe(true);
    });

    it("ek hizmet toplamı sıfır olduğunda kabul eder", () => {
        expect(
            isPublicQuoteResponse({
                ...validQuote,
                extrasTotal: "0.00",
                rentalTotal: "4500.00",
            }),
        ).toBe(true);
    });

    it("minimum kiralama günü olan 1 değerini kabul eder", () => {
        expect(
            isPublicQuoteResponse({
                ...validQuote,
                rentalDays: 1,
                vehicleTotal: "1500.00",
                rentalTotal: "2400.00",
            }),
        ).toBe(true);
    });

    it("maksimum kiralama günü olan 90 değerini kabul eder", () => {
        expect(
            isPublicQuoteResponse({
                ...validQuote,
                rentalDays: 90,
                vehicleTotal: "135000.00",
                rentalTotal: "135900.00",
            }),
        ).toBe(true);
    });

    it.each([
        null,
        undefined,
        [],
        "invalid",
        123,
        {},
    ])(
        "geçersiz quote nesnesini reddeder: %s",
        (value) => {
            expect(
                isPublicQuoteResponse(value),
            ).toBe(false);
        },
    );

    it.each([
        0,
        -1,
        91,
        1.5,
        NaN,
        Infinity,
        "3",
        null,
    ])(
        "geçersiz kiralama günü değerini reddeder: %s",
        (rentalDays) => {
            expect(
                isPublicQuoteResponse({
                    ...validQuote,
                    rentalDays,
                }),
            ).toBe(false);
        },
    );

    it.each([
        "dailyPrice",
        "vehicleTotal",
        "extrasTotal",
        "rentalTotal",
    ] as const)(
        "%s alanının geçersiz parasal değerlerini reddeder",
        (field) => {
            const invalidValues = [
                null,
                undefined,
                1500,
                "-1500.00",
                "1500",
                "1500.0",
                "1500.000",
                "10000000000.00",
                "01.00",
                "NaN",
                "",
            ];

            for (const value of invalidValues) {
                expect(
                    isPublicQuoteResponse({
                        ...validQuote,
                        [field]: value,
                    }),
                ).toBe(false);
            }
        },
    );

    it.each([
        3000,
        "-3000.00",
        "3000",
        "3000.123",
        undefined,
    ])(
        "geçersiz depozito değerini reddeder: %s",
        (depositAmount) => {
            expect(
                isPublicQuoteResponse({
                    ...validQuote,
                    depositAmount,
                }),
            ).toBe(false);
        },
    );

    it("maksimum parasal değeri kabul eder", () => {
        expect(
            isPublicQuoteResponse({
                ...validQuote,
                rentalDays: 1,
                dailyPrice: "9999999999.99",
                vehicleTotal: "9999999999.99",
                extrasTotal: "0.00",
                rentalTotal: "9999999999.99",
            }),
        ).toBe(true);
    });

    it.each([
        "TRY",
        "USD",
        "EUR",
    ])(
        "geçerli para birimini kabul eder: %s",
        (currency) => {
            expect(
                isPublicQuoteResponse({
                    ...validQuote,
                    currency,
                }),
            ).toBe(true);
        },
    );

    it.each([
        "GBP",
        "try",
        "",
        null,
        123,
    ])(
        "geçersiz para birimini reddeder: %s",
        (currency) => {
            expect(
                isPublicQuoteResponse({
                    ...validQuote,
                    currency,
                }),
            ).toBe(false);
        },
    );

    it.each([
        "",
        " ",
        null,
        undefined,
        123,
        "payload",
        "payload.",
        ".signature",
        "payload.signature.extra",
        "pay load.signature",
        "payload.sig!",
        `${"a".repeat(8192)}.b`,
    ])(
        "geçersiz quote token değerini reddeder",
        (quoteToken) => {
            expect(
                isPublicQuoteResponse({
                    ...validQuote,
                    quoteToken,
                }),
            ).toBe(false);
        },
    );

    it("maksimum token uzunluğu olan 8192 karakteri kabul eder", () => {
        const quoteToken =
            `${"a".repeat(8190)}.b`;

        expect(quoteToken.length).toBe(8192);

        expect(
            isPublicQuoteResponse({
                ...validQuote,
                quoteToken,
            }),
        ).toBe(true);
    });

    it("günlük fiyatla tutarsız araç toplamını reddeder", () => {
        expect(
            isPublicQuoteResponse({
                ...validQuote,
                vehicleTotal: "4501.00",
                rentalTotal: "5401.00",
            }),
        ).toBe(false);
    });

    it("araç ve ek hizmet toplamıyla tutarsız fiyatı reddeder", () => {
        expect(
            isPublicQuoteResponse({
                ...validQuote,
                rentalTotal: "5400.01",
            }),
        ).toBe(false);
    });

    it("depozitoyu kiralama toplamına dahil eden response değerini reddeder", () => {
        expect(
            isPublicQuoteResponse({
                ...validQuote,
                rentalTotal: "8400.00",
            }),
        ).toBe(false);
    });

    it("ondalık hassasiyet kaybı olmadan fiyatları doğrular", () => {
        expect(
            isPublicQuoteResponse({
                ...validQuote,
                rentalDays: 3,
                dailyPrice: "0.10",
                vehicleTotal: "0.30",
                extrasTotal: "0.20",
                rentalTotal: "0.50",
            }),
        ).toBe(true);
    });

    it("fazladan alan içeren geçerli response değerini kabul eder", () => {
        expect(
            isPublicQuoteResponse({
                ...validQuote,
                internalField: "internal-value",
            }),
        ).toBe(true);
    });
});

describe("mapPublicQuoteResponse", () => {

    it("müşteriye açık quote alanlarını korur", () => {
        expect(
            mapPublicQuoteResponse(validQuote),
        ).toEqual(validQuote);
    });

    it("fazladan alanları response içerisinden kaldırır", () => {
        const response = {
            ...validQuote,
            tenantId: "tenant-1",
            internalCost: "1000.00",
            internalField: "private-value",
        };

        const result =
            mapPublicQuoteResponse(response);

        expect(result).toEqual(validQuote);

        expect(result).not.toHaveProperty("tenantId");
        expect(result).not.toHaveProperty("internalCost");
        expect(result).not.toHaveProperty("internalField");
    });

    it("depozito null olduğunda korur", () => {
        const result =
            mapPublicQuoteResponse({
                ...validQuote,
                depositAmount: null,
            });

        expect(result.depositAmount).toBeNull();
    });

    it("yeni ve bağımsız bir response nesnesi oluşturur", () => {
        const response = { ...validQuote };

        const result =
            mapPublicQuoteResponse(response);

        expect(result).not.toBe(response);

        result.rentalTotal = "6000.00";

        expect(response.rentalTotal).toBe("5400.00");
    });
});