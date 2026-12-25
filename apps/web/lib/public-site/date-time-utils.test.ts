import { describe, expect, it } from "vitest";

import type { PublicLocation } from "@/types/public-catalog";

import {
    getLocationTimeZone,
    toIsoDateTimeWithOffset,
} from "./date-time-utils";

const location: PublicLocation = {
    id: "location-1",
    name: "Merkez Ofis",
    type: "BRANCH",
    address: null,
    allowsPickup: true,
    allowsReturn: true,
    timeZone: "Europe/Berlin",
};

describe("getLocationTimeZone", () => {
    it("lokasyonun kendi timezone bilgisini döndürür", () => {
        const result = getLocationTimeZone(
            location,
            "Europe/Istanbul",
        );

        expect(result).toBe("Europe/Berlin");
    });

    it("lokasyon timezone null ise tenant timezone döndürür", () => {
        const result = getLocationTimeZone(
            {
                ...location,
                timeZone: null,
            },
            "Europe/Istanbul",
        );

        expect(result).toBe("Europe/Istanbul");
    });
});

describe("toIsoDateTimeWithOffset", () => {

    it("İstanbul timezone için doğru offset döndürür", () => {
        expect(
            toIsoDateTimeWithOffset(
                "2026-12-25T10:00",
                "Europe/Istanbul",
            ),
        ).toBe("2026-12-25T10:00:00+03:00");
    });

    it("Berlin kış saati için doğru offset döndürür", () => {
        expect(
            toIsoDateTimeWithOffset(
                "2026-12-25T10:00",
                "Europe/Berlin",
            ),
        ).toBe("2026-12-25T10:00:00+01:00");
    });

    it("Berlin yaz saati için doğru offset döndürür", () => {
        expect(
            toIsoDateTimeWithOffset(
                "2026-07-25T10:00",
                "Europe/Berlin",
            ),
        ).toBe("2026-07-25T10:00:00+02:00");
    });

    it("DST gap durumunda hata fırlatır", () => {
        expect(() =>
            toIsoDateTimeWithOffset(
                "2026-03-29T02:30",
                "Europe/Berlin",
            ),
        ).toThrow(RangeError);
    });

    it("DST fold durumunda hata fırlatır", () => {
        expect(() =>
            toIsoDateTimeWithOffset(
                "2026-10-25T02:30",
                "Europe/Berlin",
            ),
        ).toThrow(RangeError);
    });

    it("geçersiz takvim tarihini reddeder", () => {
        expect(() =>
            toIsoDateTimeWithOffset(
                "2026-02-30T10:00",
                "Europe/Istanbul",
            ),
        ).toThrow(RangeError);
    });

    it("geçersiz tarih formatını reddeder", () => {
        expect(() =>
            toIsoDateTimeWithOffset(
                "25.12.2026 10:00",
                "Europe/Istanbul",
            ),
        ).toThrow(RangeError);
    });

    it("geçersiz timezone değerini reddeder", () => {
        expect(() =>
            toIsoDateTimeWithOffset(
                "2026-12-25T10:00",
                "Invalid/TimeZone",
            ),
        ).toThrow(RangeError);
    });

    it("kesirli saat offset değerlerini destekler", () => {
        expect(
            toIsoDateTimeWithOffset(
                "2026-12-25T10:00",
                "Asia/Kathmandu",
            ),
        ).toBe("2026-12-25T10:00:00+05:45");
    });
});