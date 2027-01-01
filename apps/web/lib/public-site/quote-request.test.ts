import { describe, expect, it } from "vitest";

import type {
    PublicQuoteRequest,
} from "@/types/public-quote";

import {
    parsePublicQuoteRequest,
} from "./quote-request";

import { PublicApiError } from "./error-utils";

const now = Date.parse("2027-01-01T00:00:00Z");

const validRequest: PublicQuoteRequest = {
    vehicleId: "vehicle-1",
    pickupLocationId: "location-1",
    returnLocationId: "location-2",
    pickupAt: "2027-01-10T10:00:00+03:00",
    returnAt: "2027-01-13T10:00:00+03:00",
    extras: [
        {
            extraServiceId: "baby-seat",
            quantity: 2,
        },
    ],
};

function parse(value: unknown) {
    return parsePublicQuoteRequest(value, now);
}

describe("parsePublicQuoteRequest", () => {

    it("geçerli quote request değerini kabul eder", () => {
        expect(
            parse(validRequest),
        ).toEqual(validRequest);
    });

    it("yeni ve bağımsız bir request nesnesi oluşturur", () => {
        const result = parse(validRequest);

        expect(result).not.toBe(validRequest);

        expect(result.extras).not.toBe(
            validRequest.extras,
        );

        expect(result.extras?.[0]).not.toBe(
            validRequest.extras?.[0],
        );
    });

    it("ek hizmet alanı gönderilmediğinde kabul eder", () => {

        const request = {
            vehicleId: validRequest.vehicleId,
            pickupLocationId: validRequest.pickupLocationId,
            returnLocationId: validRequest.returnLocationId,
            pickupAt: validRequest.pickupAt,
            returnAt: validRequest.returnAt,
        };

        expect(
            parse(request),
        ).toEqual(request);
    });

    it("boş ek hizmet dizisini kabul eder", () => {
        expect(
            parse({
                ...validRequest,
                extras: [],
            }).extras,
        ).toEqual([]);
    });

    it.each([
        null,
        undefined,
        [],
        "invalid",
        123,
        {},
    ])(
        "geçersiz request nesnesini reddeder: %s",
        (value) => {
            expect(
                () => parse(value),
            ).toThrow(PublicApiError);
        },
    );

    it.each([
        "tenantId",
        "dailyPrice",
        "rentalTotal",
        "currency",
        "customer",
        "quoteToken",
        "email",
    ])(
        "izinsiz request alanını reddeder: %s",
        (field) => {

            expect(
                () => parse({
                    ...validRequest,
                    [field]: "unauthorized-value",
                }),
            ).toThrow(PublicApiError);
        },
    );

    it.each([
        "vehicleId",
        "pickupLocationId",
        "returnLocationId",
        "pickupAt",
        "returnAt",
    ])(
        "zorunlu alan eksik olduğunda reddeder: %s",
        (field) => {

            const request = {
                ...validRequest,
                [field]: undefined,
            };

            expect(
                () => parse(request),
            ).toThrow(PublicApiError);
        },
    );

    it.each([
        "",
        " ",
        "../vehicle",
        "vehicle 1",
        "a".repeat(129),
        null,
        123,
    ])(
        "geçersiz araç kimliğini reddeder: %s",
        (vehicleId) => {
            expect(
                () => parse({
                    ...validRequest,
                    vehicleId,
                }),
            ).toThrow(PublicApiError);
        },
    );

    it("geçersiz alış lokasyonu kimliğini reddeder", () => {
        expect(
            () => parse({
                ...validRequest,
                pickupLocationId: "../location",
            }),
        ).toThrow(PublicApiError);
    });

    it("geçersiz iade lokasyonu kimliğini reddeder", () => {
        expect(
            () => parse({
                ...validRequest,
                returnLocationId: "",
            }),
        ).toThrow(PublicApiError);
    });

    it.each([
        "2027-01-10",
        "2027-01-10T10:00:00",
        "2027-01-10T25:00:00+03:00",
        "2027-01-10T10:00:60+03:00",
        "2027-01-10T10:00:00+25:00",
        "2027-02-30T10:00:00+03:00",
        "invalid-date",
    ])(
        "geçersiz alış tarihini reddeder: %s",
        (pickupAt) => {
            expect(
                () => parse({
                    ...validRequest,
                    pickupAt,
                }),
            ).toThrow(PublicApiError);
        },
    );

    it("geçersiz iade tarihini reddeder", () => {
        expect(
            () => parse({
                ...validRequest,
                returnAt: "invalid-date",
            }),
        ).toThrow(PublicApiError);
    });

    it("geçmiş alış tarihini reddeder", () => {
        expect(
            () => parse({
                ...validRequest,
                pickupAt: "2026-12-31T10:00:00+03:00",
            }),
        ).toThrow(PublicApiError);
    });

    it("alışla aynı olan iade tarihini reddeder", () => {
        expect(
            () => parse({
                ...validRequest,
                returnAt: validRequest.pickupAt,
            }),
        ).toThrow(PublicApiError);
    });

    it("alıştan önceki iade tarihini reddeder", () => {
        expect(
            () => parse({
                ...validRequest,
                returnAt: "2027-01-09T10:00:00+03:00",
            }),
        ).toThrow(PublicApiError);
    });

    it("tam 90 günlük kiralama aralığını kabul eder", () => {
        expect(
            parse({
                ...validRequest,
                returnAt: "2027-04-10T10:00:00+03:00",
            }).returnAt,
        ).toBe("2027-04-10T10:00:00+03:00");
    });

    it("90 günü aşan kiralama aralığını reddeder", () => {
        expect(
            () => parse({
                ...validRequest,
                returnAt: "2027-04-10T10:00:00.001+03:00",
            }),
        ).toThrow(PublicApiError);
    });

    it("offset değerlerini değiştirmeden korur", () => {
        const result = parse({
            ...validRequest,
            pickupAt: "2027-01-10T10:00:00+01:00",
            returnAt: "2027-01-13T10:00:00+03:00",
        });

        expect(result.pickupAt).toBe(
            "2027-01-10T10:00:00+01:00",
        );

        expect(result.returnAt).toBe(
            "2027-01-13T10:00:00+03:00",
        );
    });

    it.each([
        null,
        {},
        "invalid",
        123,
    ])(
        "dizi olmayan ek hizmet değerini reddeder",
        (extras) => {
            expect(
                () => parse({
                    ...validRequest,
                    extras,
                }),
            ).toThrow(PublicApiError);
        },
    );

    it("ek hizmet içindeki fazladan fiyat alanını reddeder", () => {
        expect(
            () => parse({
                ...validRequest,
                extras: [
                    {
                        extraServiceId: "baby-seat",
                        quantity: 1,
                        price: "0.00",
                    },
                ],
            }),
        ).toThrow(PublicApiError);
    });

    it("geçersiz ek hizmet kimliğini reddeder", () => {
        expect(
            () => parse({
                ...validRequest,
                extras: [
                    {
                        extraServiceId: "../service",
                        quantity: 1,
                    },
                ],
            }),
        ).toThrow(PublicApiError);
    });

    it.each([
        0,
        -1,
        1.5,
        1001,
        NaN,
        Infinity,
        "2",
        null,
    ])(
        "geçersiz ek hizmet miktarını reddeder: %s",
        (quantity) => {
            expect(
                () => parse({
                    ...validRequest,
                    extras: [
                        {
                            extraServiceId: "baby-seat",
                            quantity,
                        },
                    ],
                }),
            ).toThrow(PublicApiError);
        },
    );

    it("1000 adetlik ek hizmet miktarını kabul eder", () => {
        expect(
            parse({
                ...validRequest,
                extras: [
                    {
                        extraServiceId: "baby-seat",
                        quantity: 1000,
                    },
                ],
            }).extras,
        ).toEqual([
            {
                extraServiceId: "baby-seat",
                quantity: 1000,
            },
        ]);
    });

    it("aynı ek hizmetin tekrarlanmasını reddeder", () => {
        expect(
            () => parse({
                ...validRequest,
                extras: [
                    {
                        extraServiceId: "baby-seat",
                        quantity: 1,
                    },
                    {
                        extraServiceId: "baby-seat",
                        quantity: 2,
                    },
                ],
            }),
        ).toThrow(PublicApiError);
    });

    it("20 farklı ek hizmeti kabul eder", () => {
        const extras = Array.from(
            { length: 20 },
            (_, index) => ({
                extraServiceId: `service-${index}`,
                quantity: 1,
            }),
        );

        expect(
            parse({
                ...validRequest,
                extras,
            }).extras,
        ).toEqual(extras);
    });

    it("20 üzerindeki farklı ek hizmeti reddeder", () => {
        const extras = Array.from(
            { length: 21 },
            (_, index) => ({
                extraServiceId: `service-${index}`,
                quantity: 1,
            }),
        );

        expect(
            () => parse({
                ...validRequest,
                extras,
            }),
        ).toThrow(PublicApiError);
    });

    it("izinsiz alan için güvenli hata kodu döndürür", () => {
        expect(
            () => parse({
                ...validRequest,
                tenantId: "tenant-2",
            }),
        ).toThrow(
            expect.objectContaining({
                status: 400,
                code: "VALIDATION_ERROR",
            }),
        );
    });

    it("geçersiz tarih aralığı için ilgili hata kodunu döndürür", () => {
        expect(
            () => parse({
                ...validRequest,
                returnAt: validRequest.pickupAt,
            }),
        ).toThrow(
            expect.objectContaining({
                status: 400,
                code: "INVALID_DATE_RANGE",
            }),
        );
    });
});