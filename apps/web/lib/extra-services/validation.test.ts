import {
    describe,
    expect,
    it,
} from "vitest";

import type {
    ExtraServiceFormValues,
} from "@/types/extra-service";

import {
    validateExtraServiceForm,
} from "./validation";

import {
    EXTRA_SERVICE_NAME_MAX_LENGTH,
    EXTRA_SERVICE_DESCRIPTION_MAX_LENGTH,
} from "./constants";

const validValues: ExtraServiceFormValues = {
    name: "Bebek Koltuğu",
    description: "Ek hizmet açıklaması",
    pricingType: "PER_DAY",
    price: "250.00",
    currency: "TRY",
    maxQuantity: "2",
    isActive: true,
};

describe("validateExtraServiceForm", () => {
    it("geçerli formda hata döndürmez", () => {
        expect(
            validateExtraServiceForm(validValues),
        ).toEqual({});
    });

    describe("name validation", () => {
        it.each([
            "",
            " ",
            "   ",
            "\t",
            "\n",
        ])(
            "geçersiz adı reddeder: %j",
            (name) => {
                expect(
                    validateExtraServiceForm({
                        ...validValues,
                        name,
                    }).name,
                ).toBeDefined();
            },
        );

        it("tek karakterlik adı kabul eder", () => {
            expect(
                validateExtraServiceForm({
                    ...validValues,
                    name: "A",
                }).name,
            ).toBeUndefined();
        });

        it("Türkçe karakterleri kabul eder", () => {
            expect(
                validateExtraServiceForm({
                    ...validValues,
                    name: "Çocuk Güvenlik Koltuğu",
                }).name,
            ).toBeUndefined();
        });

        it("maksimum uzunluktaki adı kabul eder", () => {
            expect(
                validateExtraServiceForm({
                    ...validValues,
                    name: "a".repeat(
                        EXTRA_SERVICE_NAME_MAX_LENGTH,
                    ),
                }).name,
            ).toBeUndefined();
        });

        it("maksimum uzunluğu aşan adı reddeder", () => {
            expect(
                validateExtraServiceForm({
                    ...validValues,
                    name: "a".repeat(
                        EXTRA_SERVICE_NAME_MAX_LENGTH + 1,
                    ),
                }).name,
            ).toBeDefined();
        });

        it("isim uzunluğunu trim sonrasında kontrol eder", () => {
            expect(
                validateExtraServiceForm({
                    ...validValues,
                    name: `  ${"a".repeat(
                        EXTRA_SERVICE_NAME_MAX_LENGTH,
                    )}  `,
                }).name,
            ).toBeUndefined();
        });

        it("Unicode karakter sınırını kabul eder", () => {
            expect(
                validateExtraServiceForm({
                    ...validValues,
                    name: "🚗".repeat(
                        EXTRA_SERVICE_NAME_MAX_LENGTH,
                    ),
                }).name,
            ).toBeUndefined();
        });
    });

    describe("description validation", () => {
        it.each([
            "",
            " ",
            "   ",
        ])(
            "boş açıklamayı kabul eder: %j",
            (description) => {
                expect(
                    validateExtraServiceForm({
                        ...validValues,
                        description,
                    }).description,
                ).toBeUndefined();
            },
        );

        it("maksimum açıklama uzunluğunu kabul eder", () => {
            expect(
                validateExtraServiceForm({
                    ...validValues,
                    description: "a".repeat(
                        EXTRA_SERVICE_DESCRIPTION_MAX_LENGTH,
                    ),
                }).description,
            ).toBeUndefined();
        });

        it("maksimum açıklama uzunluğunun aşılmasını reddeder", () => {
            expect(
                validateExtraServiceForm({
                    ...validValues,
                    description: "a".repeat(
                        EXTRA_SERVICE_DESCRIPTION_MAX_LENGTH + 1,
                    ),
                }).description,
            ).toBeDefined();
        });

        it("açıklama uzunluğunu trim sonrasında kontrol eder", () => {
            expect(
                validateExtraServiceForm({
                    ...validValues,
                    description: `  ${"a".repeat(
                        EXTRA_SERVICE_DESCRIPTION_MAX_LENGTH,
                    )}  `,
                }).description,
            ).toBeUndefined();
        });
    });

    describe("pricingType validation", () => {
        it.each([
            "PER_DAY",
            "FIXED",
        ] as const)(
            "geçerli ücretlendirme türünü kabul eder: %s",
            (pricingType) => {
                expect(
                    validateExtraServiceForm({
                        ...validValues,
                        pricingType,
                    }).pricingType,
                ).toBeUndefined();
            },
        );

        it.each([
            "",
            "INVALID",
            "per_day",
            "DAILY",
        ])(
            "geçersiz ücretlendirme türünü reddeder: %s",
            (pricingType) => {
                expect(
                    validateExtraServiceForm({
                        ...validValues,
                        pricingType:
                            pricingType as ExtraServiceFormValues["pricingType"],
                    }).pricingType,
                ).toBeDefined();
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
            "250",
            "250.50",
            "9999999999",
            "9999999999.99",
            " 250.00 ",
        ])(
            "geçerli fiyatı kabul eder: %s",
            (price) => {
                expect(
                    validateExtraServiceForm({
                        ...validValues,
                        price,
                    }).price,
                ).toBeUndefined();
            },
        );

        it.each([
            "",
            " ",
            "-1",
            "-0.01",
            "+5",
            "01.00",
            "1.001",
            "0.001",
            "10000000000",
            "10000000000.00",
            "NaN",
            "Infinity",
            "1e3",
            "0x10",
            "250,50",
            "abc",
            ".5",
            "5.",
        ])(
            "geçersiz fiyatı reddeder: %j",
            (price) => {
                expect(
                    validateExtraServiceForm({
                        ...validValues,
                        price,
                    }).price,
                ).toBeDefined();
            },
        );
    });

    describe("currency validation", () => {
        it.each([
            "TRY",
            "USD",
            "EUR",
        ] as const)(
            "geçerli para birimini kabul eder: %s",
            (currency) => {
                expect(
                    validateExtraServiceForm({
                        ...validValues,
                        currency,
                    }).currency,
                ).toBeUndefined();
            },
        );

        it.each([
            "",
            "GBP",
            "try",
            "INVALID",
        ])(
            "geçersiz para birimini reddeder: %s",
            (currency) => {
                expect(
                    validateExtraServiceForm({
                        ...validValues,
                        currency:
                            currency as ExtraServiceFormValues["currency"],
                    }).currency,
                ).toBeDefined();
            },
        );
    });

    describe("maxQuantity validation", () => {
        it.each([
            "1",
            "2",
            "100",
            "2147483647",
            " 5 ",
        ])(
            "geçerli maksimum miktarı kabul eder: %s",
            (maxQuantity) => {
                expect(
                    validateExtraServiceForm({
                        ...validValues,
                        maxQuantity,
                    }).maxQuantity,
                ).toBeUndefined();
            },
        );

        it.each([
            "",
            " ",
            "0",
            "-1",
            "1.5",
            "1.0",
            "+1",
            "1e3",
            "0x10",
            "2147483648",
            "999999999999999999",
            "NaN",
            "Infinity",
            "abc",
        ])(
            "geçersiz maksimum miktarı reddeder: %j",
            (maxQuantity) => {
                expect(
                    validateExtraServiceForm({
                        ...validValues,
                        maxQuantity,
                    }).maxQuantity,
                ).toBeDefined();
            },
        );
    });

    describe("isActive validation", () => {
        it.each([
            true,
            false,
        ])(
            "geçerli aktiflik değerini kabul eder: %s",
            (isActive) => {
                expect(
                    validateExtraServiceForm({
                        ...validValues,
                        isActive,
                    }).isActive,
                ).toBeUndefined();
            },
        );

        it.each([
            null,
            undefined,
            "true",
            "false",
            0,
            1,
        ])(
            "geçersiz aktiflik değerini reddeder: %j",
            (isActive) => {
                expect(
                    validateExtraServiceForm({
                        ...validValues,
                        isActive:
                            isActive as unknown as boolean,
                    }).isActive,
                ).toBeDefined();
            },
        );
    });

    describe("additional behavior", () => {
        it("birden fazla alan hatasını birlikte döndürür", () => {
            const errors =
                validateExtraServiceForm({
                    ...validValues,
                    name: "",
                    price: "-10",
                    maxQuantity: "0",
                });

            expect(errors.name).toBeDefined();
            expect(errors.price).toBeDefined();
            expect(errors.maxQuantity).toBeDefined();
        });

        it("orijinal form değerlerini değiştirmez", () => {
            const original = {
                ...validValues,
            };

            validateExtraServiceForm(validValues);

            expect(validValues).toEqual(original);
        });
    });
});

describe("Maksimum miktar hata mesajları", () => {
    it.each([
        [
            "",
            "Maksimum seçim adedi zorunludur.",
        ],
        [
            "0",
            "Maksimum seçim adedi en az 1 olmalıdır.",
        ],
        [
            "-1",
            "Maksimum seçim adedi en az 1 olmalıdır.",
        ],
        [
            "1.5",
            "Maksimum seçim adedi tam sayı olmalıdır.",
        ],
        [
            "2147483648",
            "Maksimum seçim adedi izin verilen üst sınırı aşıyor.",
        ],
        [
            "9".repeat(400),
            "Maksimum seçim adedi izin verilen üst sınırı aşıyor.",
        ],
    ])(
        "%s değeri için uygun hata mesajını gösterir",
        (maxQuantity, expectedMessage) => {
            const errors = validateExtraServiceForm({
                name: "GPS Navigasyon",
                description: "",
                pricingType: "PER_DAY",
                price: "250.00",
                currency: "TRY",
                maxQuantity,
                isActive: true,
            });

            expect(errors.maxQuantity).toBe(expectedMessage);
        },
    );
});