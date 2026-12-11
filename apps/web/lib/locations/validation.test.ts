import { describe, expect, it } from "vitest";

import type {
    LocationFormValues,
    LocationType,
} from "@/types/location";

import {
    LOCATION_TYPES,
    LOCATION_NAME_MAX_LENGTH,
    LOCATION_ADDRESS_MAX_LENGTH,
} from "./constants";

import {
    DEFAULT_LOCATION_FORM_VALUES,
} from "./form-utils";

import { validateLocationForm } from "./validation";

const validValues: LocationFormValues = {
    ...DEFAULT_LOCATION_FORM_VALUES,
    name: "Merkez Ofis",
    address: "Kırşehir, Türkiye",
};

describe("validateLocationForm", () => {

    it("geçerli form için boş hata nesnesi döndürür", () => {
        expect(validateLocationForm(validValues)).toEqual({});
    });

    describe("name validation", () => {

        it.each(["", " ", "   ", "\t", "\n"])(
            "boş lokasyon adını reddeder: %j",
            (name) => {
                const errors = validateLocationForm({
                    ...validValues,
                    name,
                });

                expect(errors.name).toBe(
                    "Lokasyon adı zorunludur.",
                );
            },
        );

        it("tek karakterlik lokasyon adını kabul eder", () => {
            expect(
                validateLocationForm({
                    ...validValues,
                    name: "A",
                }),
            ).toEqual({});
        });

        it("maksimum uzunluktaki adı kabul eder", () => {
            expect(
                validateLocationForm({
                    ...validValues,
                    name: "A".repeat(LOCATION_NAME_MAX_LENGTH),
                }),
            ).toEqual({});
        });

        it("maksimum uzunluğu aşan adı reddeder", () => {
            const errors = validateLocationForm({
                ...validValues,
                name: "A".repeat(
                    LOCATION_NAME_MAX_LENGTH + 1,
                ),
            });

            expect(errors.name).toBe(
                "Lokasyon adı en fazla 120 karakter olabilir.",
            );
        });

        it("isim uzunluğunu trim sonrasında kontrol eder", () => {
            expect(
                validateLocationForm({
                    ...validValues,
                    name: `  ${"A".repeat(
                        LOCATION_NAME_MAX_LENGTH,
                    )}  `,
                }),
            ).toEqual({});
        });

        it("Türkçe karakterleri kabul eder", () => {
            expect(
                validateLocationForm({
                    ...validValues,
                    name: "Çeşme Şubesi",
                }),
            ).toEqual({});
        });

        it("Unicode karakterlerini doğru sayar", () => {
            expect(
                validateLocationForm({
                    ...validValues,
                    name: "🚗".repeat(
                        LOCATION_NAME_MAX_LENGTH,
                    ),
                }),
            ).toEqual({});
        });

        it("Unicode karakter sınırı aşıldığında hata döndürür", () => {
            const errors = validateLocationForm({
                ...validValues,
                name: "🚗".repeat(
                    LOCATION_NAME_MAX_LENGTH + 1,
                ),
            });

            expect(errors.name).toBeDefined();
        });
    });

    describe("type validation", () => {

        it.each(LOCATION_TYPES)(
            "geçerli lokasyon türünü kabul eder: %s",
            (type) => {
                expect(
                    validateLocationForm({
                        ...validValues,
                        type,
                    }),
                ).toEqual({});
            },
        );

        it.each(["", "OFFICE", "airport", "INVALID"])(
            "geçersiz lokasyon türünü reddeder: %j",
            (type) => {
                const errors = validateLocationForm({
                    ...validValues,
                    type: type as LocationType,
                });

                expect(errors.type).toBe(
                    "Geçerli bir lokasyon türü seçiniz.",
                );
            },
        );
    });

    describe("address validation", () => {

        it.each(["", " ", "   "])(
            "opsiyonel boş adresi kabul eder: %j",
            (address) => {
                expect(
                    validateLocationForm({
                        ...validValues,
                        address,
                    }),
                ).toEqual({});
            },
        );

        it("maksimum uzunluktaki adresi kabul eder", () => {
            expect(
                validateLocationForm({
                    ...validValues,
                    address: "A".repeat(
                        LOCATION_ADDRESS_MAX_LENGTH,
                    ),
                }),
            ).toEqual({});
        });

        it("maksimum uzunluğu aşan adresi reddeder", () => {
            const errors = validateLocationForm({
                ...validValues,
                address: "A".repeat(
                    LOCATION_ADDRESS_MAX_LENGTH + 1,
                ),
            });

            expect(errors.address).toBe(
                "Adres en fazla 500 karakter olabilir.",
            );
        });

        it("adres uzunluğunu trim sonrasında kontrol eder", () => {
            expect(
                validateLocationForm({
                    ...validValues,
                    address: `  ${"A".repeat(
                        LOCATION_ADDRESS_MAX_LENGTH,
                    )}  `,
                }),
            ).toEqual({});
        });

        it("Unicode adres karakterlerini doğru sayar", () => {
            expect(
                validateLocationForm({
                    ...validValues,
                    address: "🚗".repeat(
                        LOCATION_ADDRESS_MAX_LENGTH,
                    ),
                }),
            ).toEqual({});
        });

        it("Unicode adres sınırı aşıldığında hata döndürür", () => {
            const errors = validateLocationForm({
                ...validValues,
                address: "🚗".repeat(
                    LOCATION_ADDRESS_MAX_LENGTH + 1,
                ),
            });

            expect(errors.address).toBeDefined();
        });
    });

    describe("location capabilities", () => {

        it("pasif lokasyonu kabul eder", () => {
            expect(
                validateLocationForm({
                    ...validValues,
                    isActive: false,
                }),
            ).toEqual({});
        });

        it("yalnızca teslim alma özelliğini kabul eder", () => {
            expect(
                validateLocationForm({
                    ...validValues,
                    allowsPickup: true,
                    allowsReturn: false,
                }),
            ).toEqual({});
        });

        it("yalnızca iade özelliğini kabul eder", () => {
            expect(
                validateLocationForm({
                    ...validValues,
                    allowsPickup: false,
                    allowsReturn: true,
                }),
            ).toEqual({});
        });

        it("iki özelliğin de kapalı olmasını kabul eder", () => {
            expect(
                validateLocationForm({
                    ...validValues,
                    allowsPickup: false,
                    allowsReturn: false,
                }),
            ).toEqual({});
        });
    });

    describe("multiple validation errors", () => {

        it("birden fazla alanın hatasını birlikte döndürür", () => {
            const errors = validateLocationForm({
                ...validValues,
                name: "",
                type: "INVALID" as LocationType,
                address: "A".repeat(
                    LOCATION_ADDRESS_MAX_LENGTH + 1,
                ),
            });

            expect(errors).toEqual({
                name: "Lokasyon adı zorunludur.",
                type: "Geçerli bir lokasyon türü seçiniz.",
                address: "Adres en fazla 500 karakter olabilir.",
            });
        });

        it("orijinal form değerlerini değiştirmez", () => {
            const values = {
                ...validValues,
                name: "  Merkez Ofis  ",
                address: "  Ankara  ",
            };

            const original = { ...values };

            validateLocationForm(values);

            expect(values).toEqual(original);
        });
    });
});