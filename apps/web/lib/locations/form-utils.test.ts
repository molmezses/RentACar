import { describe, expect, it } from "vitest";

import type { Location } from "@/types/location";

import {
    DEFAULT_LOCATION_FORM_VALUES,
    locationToFormValues,
    formValuesToCreateInput,
    getLocationUpdateInput,
} from "./form-utils";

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

describe("DEFAULT_LOCATION_FORM_VALUES", () => {
    it("yeni form için doğru başlangıç değerlerini sağlar", () => {
        expect(DEFAULT_LOCATION_FORM_VALUES).toEqual({
            name: "",
            type: "BRANCH",
            address: "",
            isActive: true,
            allowsPickup: true,
            allowsReturn: true,
        });
    });
});

describe("locationToFormValues", () => {
    it("lokasyonu düzenleme formuna dönüştürür", () => {
        expect(locationToFormValues(location)).toEqual({
            name: "Merkez Ofis",
            type: "BRANCH",
            address: "Kırşehir, Türkiye",
            isActive: true,
            allowsPickup: true,
            allowsReturn: true,
        });
    });

    it("null adresi boş string olarak dönüştürür", () => {
        expect(
            locationToFormValues({
                ...location,
                address: null,
            }).address,
        ).toBe("");
    });

    it("false boolean değerlerini korur", () => {
        const values = locationToFormValues({
            ...location,
            isActive: false,
            allowsPickup: false,
            allowsReturn: false,
        });

        expect(values.isActive).toBe(false);
        expect(values.allowsPickup).toBe(false);
        expect(values.allowsReturn).toBe(false);
    });
});

describe("formValuesToCreateInput", () => {
    it("form değerlerini create request yapısına dönüştürür", () => {
        const values = locationToFormValues(location);

        expect(formValuesToCreateInput(values)).toEqual({
            name: "Merkez Ofis",
            type: "BRANCH",
            address: "Kırşehir, Türkiye",
            isActive: true,
            allowsPickup: true,
            allowsReturn: true,
        });
    });

    it("isim ve adres alanlarını trim eder", () => {
        const values = {
            ...DEFAULT_LOCATION_FORM_VALUES,
            name: "  Merkez Ofis  ",
            address: "  Ankara  ",
        };

        const input = formValuesToCreateInput(values);

        expect(input.name).toBe("Merkez Ofis");
        expect(input.address).toBe("Ankara");
    });

    it.each(["", " ", "   "])(
        "boş adresi null olarak dönüştürür: %j",
        (address) => {
            const input = formValuesToCreateInput({
                ...DEFAULT_LOCATION_FORM_VALUES,
                address,
            });

            expect(input.address).toBeNull();
        },
    );

    it("false değerlerini request içerisinde korur", () => {
        const input = formValuesToCreateInput({
            ...DEFAULT_LOCATION_FORM_VALUES,
            isActive: false,
            allowsPickup: false,
            allowsReturn: false,
        });

        expect(input.isActive).toBe(false);
        expect(input.allowsPickup).toBe(false);
        expect(input.allowsReturn).toBe(false);
    });
});

describe("getLocationUpdateInput", () => {
    it("değişiklik olmadığında boş nesne döndürür", () => {
        expect(
            getLocationUpdateInput(
                location,
                locationToFormValues(location),
            ),
        ).toEqual({});
    });

    it("yalnızca değiştirilen ismi döndürür", () => {
        expect(
            getLocationUpdateInput(location, {
                ...locationToFormValues(location),
                name: "Yeni Ofis",
            }),
        ).toEqual({
            name: "Yeni Ofis",
        });
    });

    it("lokasyon türü değişikliğini döndürür", () => {
        expect(
            getLocationUpdateInput(location, {
                ...locationToFormValues(location),
                type: "AIRPORT",
            }),
        ).toEqual({
            type: "AIRPORT",
        });
    });

    it("adres değişikliğini döndürür", () => {
        expect(
            getLocationUpdateInput(location, {
                ...locationToFormValues(location),
                address: "Ankara",
            }),
        ).toEqual({
            address: "Ankara",
        });
    });

    it("adres temizlendiğinde null gönderir", () => {
        expect(
            getLocationUpdateInput(location, {
                ...locationToFormValues(location),
                address: "",
            }),
        ).toEqual({
            address: null,
        });
    });

    it("null adres değişmediyse güncelleme oluşturmaz", () => {
        const original = {
            ...location,
            address: null,
        };

        expect(
            getLocationUpdateInput(
                original,
                locationToFormValues(original),
            ),
        ).toEqual({});
    });

    it("lokasyonu pasife almak için false gönderir", () => {
        expect(
            getLocationUpdateInput(location, {
                ...locationToFormValues(location),
                isActive: false,
            }),
        ).toEqual({
            isActive: false,
        });
    });

    it("pasif lokasyonu tekrar aktif hale getirir", () => {
        const original = {
            ...location,
            isActive: false,
        };

        expect(
            getLocationUpdateInput(original, {
                ...locationToFormValues(original),
                isActive: true,
            }),
        ).toEqual({
            isActive: true,
        });
    });

    it("teslim alma özelliğinin kapatılmasını destekler", () => {
        expect(
            getLocationUpdateInput(location, {
                ...locationToFormValues(location),
                allowsPickup: false,
            }),
        ).toEqual({
            allowsPickup: false,
        });
    });

    it("iade özelliğinin kapatılmasını destekler", () => {
        expect(
            getLocationUpdateInput(location, {
                ...locationToFormValues(location),
                allowsReturn: false,
            }),
        ).toEqual({
            allowsReturn: false,
        });
    });

    it("birden fazla değişikliği birlikte döndürür", () => {
        expect(
            getLocationUpdateInput(location, {
                ...locationToFormValues(location),
                name: "Havalimanı Ofisi",
                type: "AIRPORT",
                address: "",
                isActive: false,
                allowsPickup: false,
                allowsReturn: false,
            }),
        ).toEqual({
            name: "Havalimanı Ofisi",
            type: "AIRPORT",
            address: null,
            isActive: false,
            allowsPickup: false,
            allowsReturn: false,
        });
    });

    it("yalnızca çevresindeki boşluklar değiştiğinde güncelleme oluşturmaz", () => {
        expect(
            getLocationUpdateInput(location, {
                ...locationToFormValues(location),
                name: "  Merkez Ofis  ",
                address: "  Kırşehir, Türkiye  ",
            }),
        ).toEqual({});
    });

    it("orijinal nesneyi değiştirmez", () => {
        const original = { ...location };

        getLocationUpdateInput(original, {
            ...locationToFormValues(original),
            name: "Yeni Ofis",
            isActive: false,
        });

        expect(original).toEqual(location);
    });
});