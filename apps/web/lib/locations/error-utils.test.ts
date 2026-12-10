import { describe, expect, it } from "vitest";

import {
    LocationApiError,
    getLocationErrorMessage,
} from "./error-utils";

describe("LocationApiError", () => {
    it("standart Error sınıfından türetilir", () => {
        const error = new LocationApiError(
            "Lokasyon bulunamadı.",
            404,
        );

        expect(error).toBeInstanceOf(Error);
        expect(error).toBeInstanceOf(LocationApiError);
    });

    it("hata mesajını korur", () => {
        const error = new LocationApiError(
            "Lokasyon bulunamadı.",
            404,
        );

        expect(error.message).toBe("Lokasyon bulunamadı.");
    });

    it("HTTP durum kodunu korur", () => {
        const error = new LocationApiError(
            "Yetkisiz işlem.",
            403,
        );

        expect(error.status).toBe(403);
    });

    it("özel hata sınıfının ismini korur", () => {
        const error = new LocationApiError(
            "Bir hata oluştu.",
            500,
        );

        expect(error.name).toBe("LocationApiError");
    });

    it("ağ bağlantısı için kullanılan sıfır kodunu destekler", () => {
        const error = new LocationApiError(
            "Bağlantı hatası.",
            0,
        );

        expect(error.status).toBe(0);
    });

    it("standart Error nesnesini LocationApiError olarak değerlendirmez", () => {
        const error = new Error("Beklenmeyen hata.");

        expect(error).not.toBeInstanceOf(LocationApiError);
    });

    it("throw ve catch içerisinde hata tipini korur", () => {
        expect(() => {
            throw new LocationApiError(
                "Oturum süresi dolmuş.",
                401,
            );
        }).toThrow(LocationApiError);
    });
});

describe("getLocationErrorMessage", () => {
    it.each([
        [
            0,
            "Lokasyon servisine bağlanılamadı. Lütfen tekrar deneyin.",
        ],
        [
            400,
            "Gönderilen lokasyon bilgileri geçersiz.",
        ],
        [
            401,
            "Oturum süresi dolmuş. Lütfen tekrar giriş yapın.",
        ],
        [
            403,
            "Bu işlemi gerçekleştirme yetkiniz bulunmuyor.",
        ],
        [
            404,
            "Lokasyon bulunamadı.",
        ],
        [
            409,
            "Lokasyon işlemi mevcut kayıtlarla çakışıyor.",
        ],
        [
            413,
            "Gönderilen lokasyon bilgileri izin verilen boyutu aşıyor.",
        ],
        [
            415,
            "Desteklenmeyen veri formatı.",
        ],
        [
            502,
            "Lokasyon servisine ulaşılamadı. Lütfen tekrar deneyin.",
        ],
    ])(
        "%i durum kodu için güvenli hata mesajını döndürür",
        (status, expectedMessage) => {
            expect(
                getLocationErrorMessage(status),
            ).toBe(expectedMessage);
        },
    );

    it.each([418, 422, 429, 500, 503, 504])(
        "tanımlanmayan %i durum kodu için varsayılan mesajı döndürür",
        (status) => {
            expect(
                getLocationErrorMessage(status),
            ).toBe(
                "Lokasyon işlemi sırasında bir hata oluştu.",
            );
        },
    );

    it("özel fallback mesajını destekler", () => {
        expect(
            getLocationErrorMessage(
                500,
                "Lokasyon silinirken bir hata oluştu.",
            ),
        ).toBe(
            "Lokasyon silinirken bir hata oluştu.",
        );
    });

    it("bilinen durum kodlarında fallback yerine güvenli mesajı kullanır", () => {
        expect(
            getLocationErrorMessage(
                404,
                "Özel hata mesajı.",
            ),
        ).toBe("Lokasyon bulunamadı.");
    });
});