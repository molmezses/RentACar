import { describe, expect, it } from "vitest";

import {
    getPublicErrorCode,
    getPublicErrorMessage,
} from "./error-utils";

describe("getPublicErrorCode", () => {
    it.each([
        [400, "VALIDATION_ERROR"],
        [401, "UNAUTHORIZED"],
        [403, "FORBIDDEN"],
        [404, "RESOURCE_NOT_FOUND"],
        [409, "CONFLICT"],
        [413, "PAYLOAD_TOO_LARGE"],
        [415, "CLIENT_ERROR"],
        [429, "RATE_LIMITED"],
        [500, "INTERNAL_ERROR"],
        [502, "INTERNAL_ERROR"],
        [503, "INTERNAL_ERROR"],
    ])("%s için %s döndürür", (status, code) => {
        expect(
            getPublicErrorCode(status),
        ).toBe(code);
    });

    it("tarih hatası kodunu korur", () => {
        expect(
            getPublicErrorCode(400, "INVALID_DATE_RANGE"),
        ).toBe("INVALID_DATE_RANGE");
    });

    it("yaş koşulu hata kodunu korur", () => {
        expect(
            getPublicErrorCode(
                400,
                "AGE_REQUIREMENT_NOT_MET",
            ),
        ).toBe("AGE_REQUIREMENT_NOT_MET");
    });

    it("rezervasyon çakışması kodunu korur", () => {
        expect(
            getPublicErrorCode(
                409,
                "RESERVATION_CONFLICT",
            ),
        ).toBe("RESERVATION_CONFLICT");
    });

    it("status ile uyumsuz hata kodunu kullanmaz", () => {
        expect(
            getPublicErrorCode(404, "RATE_LIMITED"),
        ).toBe("RESOURCE_NOT_FOUND");
    });

    it("bilinmeyen backend hata kodunu kullanmaz", () => {
        expect(
            getPublicErrorCode(400, "UNKNOWN_ERROR"),
        ).toBe("VALIDATION_ERROR");
    });
});

describe("getPublicErrorMessage", () => {
    it("404 için Türkçe mesaj döndürür", () => {
        expect(
            getPublicErrorMessage("RESOURCE_NOT_FOUND"),
        ).toBe("İstenen kaynak bulunamadı.");
    });

    it("rate limit için güvenli mesaj döndürür", () => {
        expect(
            getPublicErrorMessage("RATE_LIMITED"),
        ).toBe(
            "Çok fazla istek gönderdiniz. Lütfen daha sonra tekrar deneyiniz.",
        );
    });
});