import { describe, expect, it } from "vitest";

import type {
    PublicExtraService,
} from "@/types/public-catalog";

import {
    getCompatibleExtraServices,
    getMaxSelectableExtraQuantity,
    validateExtraSelections,
    MAX_PUBLIC_EXTRA_SELECTIONS,
} from "./extra-service-utils";

const services: PublicExtraService[] = [
    {
        id: "baby-seat",
        name: "Bebek Koltuğu",
        description: null,
        pricingType: "PER_DAY",
        price: "200.00",
        currency: "TRY",
        maxQuantity: 3,
    },
    {
        id: "gps",
        name: "Navigasyon",
        description: null,
        pricingType: "FIXED",
        price: "300.00",
        currency: "TRY",
        maxQuantity: 5,
    },
    {
        id: "extra-driver",
        name: "Ek Sürücü",
        description: null,
        pricingType: "PER_DAY",
        price: "15.00",
        currency: "EUR",
        maxQuantity: 2,
    },
];

describe("getCompatibleExtraServices", () => {

    it("yalnızca TRY para birimine sahip hizmetleri döndürür", () => {
        const result = getCompatibleExtraServices(services, "TRY");

        expect(result.map((service) => service.id)).toEqual([
            "baby-seat",
            "gps",
        ]);
    });

    it("EUR para birimine sahip hizmetleri döndürür", () => {
        const result = getCompatibleExtraServices(services, "EUR");

        expect(result.map((service) => service.id)).toEqual([
            "extra-driver",
        ]);
    });

    it("uyumlu hizmet yoksa boş dizi döndürür", () => {
        expect(
            getCompatibleExtraServices(services, "USD"),
        ).toEqual([]);
    });

    it("boş katalog için boş dizi döndürür", () => {
        expect(
            getCompatibleExtraServices([], "TRY"),
        ).toEqual([]);
    });

    it("orijinal katalog dizisini değiştirmez", () => {
        const original = [...services];

        const result = getCompatibleExtraServices(services, "TRY");

        expect(services).toEqual(original);
        expect(result).not.toBe(services);
    });
});

describe("getMaxSelectableExtraQuantity", () => {

    it.each([
        [1, 1],
        [3, 3],
        [999, 999],
        [1000, 1000],
        [1500, 1000],
        [2147483647, 1000],
    ])(
        "maxQuantity %i için %i döndürür",
        (maxQuantity, expected) => {

            const service = {
                ...services[0],
                maxQuantity,
            };

            expect(
                getMaxSelectableExtraQuantity(service),
            ).toBe(expected);
        },
    );
});

describe("validateExtraSelections", () => {

    it("boş ek hizmet seçimini kabul eder", () => {
        expect(
            validateExtraSelections([], services, "TRY"),
        ).toBeNull();
    });

    it("geçerli ek hizmet seçimini kabul eder", () => {
        expect(
            validateExtraSelections(
                [
                    {
                        extraServiceId: "baby-seat",
                        quantity: 1,
                    },
                ],
                services,
                "TRY",
            ),
        ).toBeNull();
    });

    it("birden fazla geçerli ek hizmeti kabul eder", () => {
        expect(
            validateExtraSelections(
                [
                    {
                        extraServiceId: "baby-seat",
                        quantity: 2,
                    },
                    {
                        extraServiceId: "gps",
                        quantity: 3,
                    },
                ],
                services,
                "TRY",
            ),
        ).toBeNull();
    });

    it("maksimum hizmet adedini kabul eder", () => {
        expect(
            validateExtraSelections(
                [
                    {
                        extraServiceId: "baby-seat",
                        quantity: 3,
                    },
                ],
                services,
                "TRY",
            ),
        ).toBeNull();
    });

    it.each([
        0,
        -1,
        1.5,
        NaN,
        Infinity,
        4,
        Number.MAX_SAFE_INTEGER + 1,
    ])(
        "geçersiz hizmet adedini reddeder: %s",
        (quantity) => {
            expect(
                validateExtraSelections(
                    [
                        {
                            extraServiceId: "baby-seat",
                            quantity,
                        },
                    ],
                    services,
                    "TRY",
                ),
            ).not.toBeNull();
        },
    );

    it("katalogda bulunmayan ek hizmeti reddeder", () => {
        expect(
            validateExtraSelections(
                [
                    {
                        extraServiceId: "deleted-service",
                        quantity: 1,
                    },
                ],
                services,
                "TRY",
            ),
        ).not.toBeNull();
    });

    it("farklı para birimine sahip ek hizmeti reddeder", () => {
        expect(
            validateExtraSelections(
                [
                    {
                        extraServiceId: "extra-driver",
                        quantity: 1,
                    },
                ],
                services,
                "TRY",
            ),
        ).not.toBeNull();
    });

    it("tekrarlanan ek hizmet kimliklerini reddeder", () => {
        expect(
            validateExtraSelections(
                [
                    {
                        extraServiceId: "gps",
                        quantity: 1,
                    },
                    {
                        extraServiceId: "gps",
                        quantity: 2,
                    },
                ],
                services,
                "TRY",
            ),
        ).not.toBeNull();
    });

    it("20 farklı ek hizmet seçimini kabul eder", () => {

        const catalog = Array.from(
            { length: MAX_PUBLIC_EXTRA_SELECTIONS },
            (_, index) => ({
                ...services[0],
                id: `service-${index}`,
            }),
        );

        const selections = catalog.map((service) => ({
            extraServiceId: service.id,
            quantity: 1,
        }));

        expect(
            validateExtraSelections(selections, catalog, "TRY"),
        ).toBeNull();
    });

    it("20 üzerindeki farklı ek hizmet seçimini reddeder", () => {

        const catalog = Array.from(
            { length: MAX_PUBLIC_EXTRA_SELECTIONS + 1 },
            (_, index) => ({
                ...services[0],
                id: `service-${index}`,
            }),
        );

        const selections = catalog.map((service) => ({
            extraServiceId: service.id,
            quantity: 1,
        }));

        expect(
            validateExtraSelections(selections, catalog, "TRY"),
        ).not.toBeNull();
    });

    it("API maksimum adedi olan 1000 değerini kabul eder", () => {

        const catalog = [
            {
                ...services[0],
                maxQuantity: 1500,
            },
        ];

        expect(
            validateExtraSelections(
                [
                    {
                        extraServiceId: "baby-seat",
                        quantity: 1000,
                    },
                ],
                catalog,
                "TRY",
            ),
        ).toBeNull();
    });

    it("katalog izin verse bile 1000 üzerindeki adedi reddeder", () => {

        const catalog = [
            {
                ...services[0],
                maxQuantity: 1500,
            },
        ];

        expect(
            validateExtraSelections(
                [
                    {
                        extraServiceId: "baby-seat",
                        quantity: 1001,
                    },
                ],
                catalog,
                "TRY",
            ),
        ).not.toBeNull();
    });

    it("orijinal ek hizmet seçimlerini değiştirmez", () => {

        const selections = [
            {
                extraServiceId: "gps",
                quantity: 2,
            },
        ];

        validateExtraSelections(selections, services, "TRY");

        expect(selections).toEqual([
            {
                extraServiceId: "gps",
                quantity: 2,
            },
        ]);
    });
});