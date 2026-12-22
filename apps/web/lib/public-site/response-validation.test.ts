import { describe, expect, it } from "vitest";

import {
    isPublicTenant,
    isPublicLocation,
    isPublicExtraService,
    isPublicLocationList,
    isPublicExtraServiceList,
} from "./response-validation";

const validTenant = {
    slug: "atlas-rent-a-car",
    name: "Atlas Rent A Car",
    timeZone: "Europe/Istanbul",
};

describe("isPublicTenant", () => {
    it("geçerli şirket bilgilerini kabul eder", () => {
        expect(isPublicTenant(validTenant)).toBe(true);
    });

    it.each([
        "Europe/Istanbul",
        "Europe/London",
        "America/New_York",
        "UTC",
    ])("geçerli saat dilimini kabul eder: %s", (timeZone) => {
        expect(
            isPublicTenant({
                ...validTenant,
                timeZone,
            }),
        ).toBe(true);
    });

    it.each([
        null,
        undefined,
        [],
        {},
        "tenant",
        123,
        { ...validTenant, slug: "" },
        { ...validTenant, slug: "../admin" },
        { ...validTenant, slug: "Atlas" },
        { ...validTenant, slug: null },
        { ...validTenant, name: "" },
        { ...validTenant, name: "   " },
        { ...validTenant, name: null },
        { ...validTenant, name: 123 },
        { ...validTenant, timeZone: "" },
        { ...validTenant, timeZone: null },
        { ...validTenant, timeZone: 123 },
        { ...validTenant, timeZone: "Invalid/Zone" },
    ])("geçersiz şirket bilgilerini reddeder: %j", (value) => {
        expect(isPublicTenant(value)).toBe(false);
    });
});

const validLocation = {
    id: "location-123",
    name: "Merkez Şube",
    type: "BRANCH",
    address: "Kırşehir",
    allowsPickup: true,
    allowsReturn: true,
    timeZone: "Europe/Istanbul",
};

const validExtraService = {
    id: "service-123",
    name: "GPS",
    description: "Navigasyon cihazı",
    pricingType: "PER_DAY",
    price: "150.00",
    currency: "TRY",
    maxQuantity: 2,
};

describe("isPublicLocation", () => {
    it("geçerli lokasyonu kabul eder", () => {
        expect(
            isPublicLocation(validLocation),
        ).toBe(true);
    });

    it("null adresi ve saat dilimini kabul eder", () => {
        expect(
            isPublicLocation({
                ...validLocation,
                address: null,
                timeZone: null,
            }),
        ).toBe(true);
    });

    it("yalnızca teslim alma yapılabilen lokasyonu kabul eder", () => {
        expect(
            isPublicLocation({
                ...validLocation,
                allowsReturn: false,
            }),
        ).toBe(true);
    });

    it("yalnızca iade yapılabilen lokasyonu kabul eder", () => {
        expect(
            isPublicLocation({
                ...validLocation,
                allowsPickup: false,
            }),
        ).toBe(true);
    });

    it.each([
        null,
        {},
        { ...validLocation, id: "" },
        { ...validLocation, id: "../admin" },
        { ...validLocation, name: " " },
        { ...validLocation, type: "INVALID" },
        { ...validLocation, address: 123 },
        { ...validLocation, allowsPickup: "true" },
        { ...validLocation, allowsReturn: null },
        { ...validLocation, timeZone: "Invalid/Zone" },
        {
            ...validLocation,
            allowsPickup: false,
            allowsReturn: false,
        },
    ])("geçersiz lokasyonu reddeder: %j", (value) => {
        expect(
            isPublicLocation(value),
        ).toBe(false);
    });
});

describe("isPublicExtraService", () => {
    it("geçerli ek hizmeti kabul eder", () => {
        expect(
            isPublicExtraService(validExtraService),
        ).toBe(true);
    });

    it("null açıklamayı kabul eder", () => {
        expect(
            isPublicExtraService({
                ...validExtraService,
                description: null,
            }),
        ).toBe(true);
    });

    it.each([
        "0.00",
        "150.00",
        "150.75",
        "9999999999.99",
    ])("geçerli fiyatı kabul eder: %s", (price) => {
        expect(
            isPublicExtraService({
                ...validExtraService,
                price,
            }),
        ).toBe(true);
    });

    it.each([
        null,
        {},
        { ...validExtraService, id: "" },
        { ...validExtraService, name: "" },
        { ...validExtraService, description: 123 },
        { ...validExtraService, pricingType: "INVALID" },
        { ...validExtraService, currency: "GBP" },
        { ...validExtraService, price: 150 },
        { ...validExtraService, price: "-150.00" },
        { ...validExtraService, price: "150" },
        { ...validExtraService, price: "150.5" },
        { ...validExtraService, price: "150.123" },
        { ...validExtraService, price: "10000000000.00" },
        { ...validExtraService, maxQuantity: 0 },
        { ...validExtraService, maxQuantity: -1 },
        { ...validExtraService, maxQuantity: 1.5 },
        { ...validExtraService, maxQuantity: "2" },
        { ...validExtraService, maxQuantity: 2147483648 },
    ])("geçersiz ek hizmeti reddeder: %j", (value) => {
        expect(
            isPublicExtraService(value),
        ).toBe(false);
    });
});

describe("Public catalog lists", () => {
    it("geçerli lokasyon listesini kabul eder", () => {
        expect(
            isPublicLocationList([validLocation]),
        ).toBe(true);
    });

    it("boş lokasyon listesini kabul eder", () => {
        expect(isPublicLocationList([])).toBe(true);
    });

    it("geçersiz lokasyon içeren listeyi reddeder", () => {
        expect(
            isPublicLocationList([validLocation, {}]),
        ).toBe(false);
    });

    it("dizi olmayan lokasyon yanıtını reddeder", () => {
        expect(
            isPublicLocationList({ items: [] }),
        ).toBe(false);
    });

    it("geçerli ek hizmet listesini kabul eder", () => {
        expect(
            isPublicExtraServiceList([validExtraService]),
        ).toBe(true);
    });

    it("boş ek hizmet listesini kabul eder", () => {
        expect(
            isPublicExtraServiceList([]),
        ).toBe(true);
    });

    it("geçersiz ek hizmet içeren listeyi reddeder", () => {
        expect(
            isPublicExtraServiceList([
                validExtraService,
                {},
            ]),
        ).toBe(false);
    });

    it("dizi olmayan ek hizmet yanıtını reddeder", () => {
        expect(
            isPublicExtraServiceList(null),
        ).toBe(false);
    });
});