import { describe, expect, it } from "vitest";

import {
    validateRentalDateRange,
} from "./rental-date-validation";

import {
    toIsoDateTimeWithOffset,
} from "./date-time-utils";

const now = Date.parse("2026-12-24T00:00:00Z");

describe("validateRentalDateRange", () => {

    it("geçerli kiralama aralığında null döndürür", () => {
        expect(
            validateRentalDateRange(
                "2026-12-25T10:00:00+03:00",
                "2026-12-27T10:00:00+03:00",
                now,
            ),
        ).toBeNull();
    });

    it("geçersiz alış tarihini reddeder", () => {
        expect(
            validateRentalDateRange(
                "invalid",
                "2026-12-27T10:00:00+03:00",
                now,
            ),
        ).toBe("INVALID_DATE_TIME");
    });

    it("geçersiz iade tarihini reddeder", () => {
        expect(
            validateRentalDateRange(
                "2026-12-25T10:00:00+03:00",
                "invalid",
                now,
            ),
        ).toBe("INVALID_DATE_TIME");
    });

    it("geçmiş alış tarihini reddeder", () => {
        expect(
            validateRentalDateRange(
                "2026-12-23T10:00:00+03:00",
                "2026-12-27T10:00:00+03:00",
                now,
            ),
        ).toBe("PICKUP_IN_PAST");
    });

    it("alış ve iade tarihi aynıysa reddeder", () => {
        expect(
            validateRentalDateRange(
                "2026-12-25T10:00:00+03:00",
                "2026-12-25T10:00:00+03:00",
                now,
            ),
        ).toBe("RETURN_NOT_AFTER_PICKUP");
    });

    it("iade tarihi alıştan önceyse reddeder", () => {
        expect(
            validateRentalDateRange(
                "2026-12-27T10:00:00+03:00",
                "2026-12-25T10:00:00+03:00",
                now,
            ),
        ).toBe("RETURN_NOT_AFTER_PICKUP");
    });

    it("farklı timezone tarihlerini gerçek zaman üzerinden karşılaştırır", () => {
        const pickupAt = toIsoDateTimeWithOffset(
            "2026-12-25T10:00",
            "Europe/Berlin",
        );

        const returnAt = toIsoDateTimeWithOffset(
            "2026-12-25T11:00",
            "Europe/Istanbul",
        );

        expect(
            validateRentalDateRange(
                pickupAt,
                returnAt,
                now,
            ),
        ).toBe("RETURN_NOT_AFTER_PICKUP");
    });

    it("farklı timezone ile geçerli kiralama aralığını kabul eder", () => {
        const pickupAt = toIsoDateTimeWithOffset(
            "2026-12-25T10:00",
            "Europe/Istanbul",
        );

        const returnAt = toIsoDateTimeWithOffset(
            "2026-12-25T09:00",
            "Europe/Berlin",
        );

        expect(
            validateRentalDateRange(
                pickupAt,
                returnAt,
                now,
            ),
        ).toBeNull();
    });

    it("tam 90 günlük kiralama süresini kabul eder", () => {
        expect(
            validateRentalDateRange(
                "2027-01-01T10:00:00+03:00",
                "2027-04-01T10:00:00+03:00",
                now,
            ),
        ).toBeNull();
    });

    it("90 günü aşan kiralama süresini reddeder", () => {
        expect(
            validateRentalDateRange(
                "2027-01-01T10:00:00+03:00",
                "2027-04-01T10:01:00+03:00",
                now,
            ),
        ).toBe("MAX_DURATION_EXCEEDED");
    });
});