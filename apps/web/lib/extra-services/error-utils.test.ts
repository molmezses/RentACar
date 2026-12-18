import { describe, expect, it } from "vitest";

import {
    ExtraServiceApiError,
    getExtraServiceErrorMessage,
} from "./error-utils";

describe("ExtraServiceApiError", () => {
    it("Error sınıfından türetilir", () => {
        const error = new ExtraServiceApiError(
            "Test hatası",
            400,
        );

        expect(error)
            .toBeInstanceOf(Error);

        expect(error)
            .toBeInstanceOf(ExtraServiceApiError);
    });

    it("hata sınıfının ismini korur", () => {
        const error = new ExtraServiceApiError(
            "Test hatası",
            400,
        );

        expect(error.name)
            .toBe("ExtraServiceApiError");
    });

    it("hata mesajını korur", () => {
        const error = new ExtraServiceApiError(
            "Geçersiz ek hizmet",
            400,
        );

        expect(error.message)
            .toBe("Geçersiz ek hizmet");
    });

    it.each([
        0,
        400,
        401,
        403,
        404,
        409,
        413,
        415,
        500,
        502,
        503,
    ])(
        "%s durum kodunu korur",
        (status) => {
            const error = new ExtraServiceApiError(
                "Test hatası",
                status,
            );

            expect(error.status)
                .toBe(status);
        },
    );
});

describe("getExtraServiceErrorMessage", () => {
    it.each([
        0,
        400,
        401,
        403,
        404,
        409,
        413,
        415,
        502,
    ])(
        "%s durumu için güvenli hata mesajı döndürür",
        (status) => {
            const message =
                getExtraServiceErrorMessage(status);

            expect(typeof message)
                .toBe("string");

            expect(message.trim().length)
                .toBeGreaterThan(0);
        },
    );

    it.each([
        0,
        400,
        401,
        403,
        404,
        409,
        413,
        415,
        502,
    ])(
        "bilinen %s durumunda fallback yerine özel mesajı kullanır",
        (status) => {
            const fallback = "Özel fallback mesajı";

            expect(
                getExtraServiceErrorMessage(
                    status,
                    fallback,
                ),
            ).not.toBe(fallback);
        },
    );

    it("bilinmeyen durum kodunda varsayılan mesaj döndürür", () => {
        const message =
            getExtraServiceErrorMessage(418);

        expect(message.trim().length)
            .toBeGreaterThan(0);
    });

    it("bilinmeyen durum kodunda özel fallback mesajını kullanır", () => {
        expect(
            getExtraServiceErrorMessage(
                418,
                "Özel hata mesajı",
            ),
        ).toBe("Özel hata mesajı");
    });
});