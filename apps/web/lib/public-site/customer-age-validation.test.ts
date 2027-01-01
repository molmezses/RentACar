import { describe, expect, it } from "vitest";

import {
    validateCustomerAge,
} from "./customer-age-validation";

describe("validateCustomerAge", () => {

    it("18 yaşından büyük müşteriyi kabul eder", () => {
        expect(
            validateCustomerAge(
                "1998-05-10",
                "2027-05-10T10:00:00+03:00",
                "Europe/Istanbul",
            ),
        ).toBeNull();
    });

    it("tam 18 yaşında olan müşteriyi kabul eder", () => {
        expect(
            validateCustomerAge(
                "2009-05-10",
                "2027-05-10T10:00:00+03:00",
                "Europe/Istanbul",
            ),
        ).toBeNull();
    });

    it("18 yaşına girmesine bir gün kalan müşteriyi reddeder", () => {
        expect(
            validateCustomerAge(
                "2009-05-10",
                "2027-05-09T10:00:00+03:00",
                "Europe/Istanbul",
            ),
        ).toBe(
            "Araç alış tarihinde en az 18 yaşında olmalısınız.",
        );
    });

    it("doğum günü ayı henüz gelmemişse müşteriyi reddeder", () => {
        expect(
            validateCustomerAge(
                "2009-06-10",
                "2027-05-10T10:00:00+03:00",
                "Europe/Istanbul",
            ),
        ).not.toBeNull();
    });

    it("müşteriyi 18. doğum gününden sonra kabul eder", () => {
        expect(
            validateCustomerAge(
                "2009-05-10",
                "2027-05-11T10:00:00+03:00",
                "Europe/Istanbul",
            ),
        ).toBeNull();
    });

    it("alış lokasyonunun yerel takvim tarihini kullanır", () => {
        expect(
            validateCustomerAge(
                "2009-01-10",
                "2027-01-09T22:00:00Z",
                "Europe/Istanbul",
            ),
        ).toBeNull();
    });

    it("aynı UTC anını farklı timezone için doğru değerlendirir", () => {
        expect(
            validateCustomerAge(
                "2009-01-10",
                "2027-01-09T22:00:00Z",
                "Europe/Berlin",
            ),
        ).toBe(
            "Araç alış tarihinde en az 18 yaşında olmalısınız.",
        );
    });

    it("yerel tarih UTC tarihinden önceyse doğru yaş hesaplar", () => {
        expect(
            validateCustomerAge(
                "2009-01-10",
                "2027-01-10T01:00:00Z",
                "America/New_York",
            ),
        ).not.toBeNull();
    });

    it("29 Şubat doğumlu müşteriyi 28 Şubat tarihinde reddeder", () => {
        expect(
            validateCustomerAge(
                "2008-02-29",
                "2026-02-28T10:00:00+03:00",
                "Europe/Istanbul",
            ),
        ).not.toBeNull();
    });

    it("29 Şubat doğumlu müşteriyi 1 Mart tarihinde kabul eder", () => {
        expect(
            validateCustomerAge(
                "2008-02-29",
                "2026-03-01T10:00:00+03:00",
                "Europe/Istanbul",
            ),
        ).toBeNull();
    });

    it.each([
        "",
        " ",
        "10-05-1998",
        "1998-5-10",
        "1998-05-10T10:00:00Z",
        "1998-13-01",
        "1998-04-31",
        "2003-02-29",
        "2008-02-30",
        "1900-02-29",
        "0000-01-01",
    ])(
        "geçersiz doğum tarihini reddeder: %s",
        (dateOfBirth) => {
            expect(
                validateCustomerAge(
                    dateOfBirth,
                    "2027-05-10T10:00:00+03:00",
                    "Europe/Istanbul",
                ),
            ).toBe(
                "Geçerli bir doğum tarihi giriniz.",
            );
        },
    );

    it("alış tarihinden sonraki doğum tarihini reddeder", () => {
        expect(
            validateCustomerAge(
                "2028-05-10",
                "2027-05-10T10:00:00+03:00",
                "Europe/Istanbul",
            ),
        ).toBe(
            "Doğum tarihi alış tarihinden sonra olamaz.",
        );
    });

    it.each([
        "",
        "invalid-date",
        "2027-02-30T10:00:00+03:00",
        "2027-05-10T10:00:00",
    ])(
        "geçersiz alış tarihini reddeder: %s",
        (pickupAt) => {
            expect(
                validateCustomerAge(
                    "1998-05-10",
                    pickupAt,
                    "Europe/Istanbul",
                ),
            ).toBe(
                "Alış tarihi veya saat dilimi geçersiz.",
            );
        },
    );

    it.each([
        "",
        "   ",
        "Invalid/Timezone",
    ])(
        "geçersiz timezone değerini reddeder: %s",
        (timeZone) => {
            expect(
                validateCustomerAge(
                    "1998-05-10",
                    "2027-05-10T10:00:00+03:00",
                    timeZone,
                ),
            ).toBe(
                "Alış tarihi veya saat dilimi geçersiz.",
            );
        },
    );
});