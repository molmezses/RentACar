export class LocationApiError extends Error {
    constructor(
        message: string,
        public readonly status: number,
    ) {
        super(message);
        this.name = "LocationApiError";
    }
}

export function getLocationErrorMessage(
    status: number,
    fallbackMessage = "Lokasyon işlemi sırasında bir hata oluştu.",
): string {
    switch (status) {
        case 0:
            return "Lokasyon servisine bağlanılamadı. Lütfen tekrar deneyin.";

        case 400:
            return "Gönderilen lokasyon bilgileri geçersiz.";

        case 401:
            return "Oturum süresi dolmuş. Lütfen tekrar giriş yapın.";

        case 403:
            return "Bu işlemi gerçekleştirme yetkiniz bulunmuyor.";

        case 404:
            return "Lokasyon bulunamadı.";

        case 409:
            return "Lokasyon işlemi mevcut kayıtlarla çakışıyor.";

        case 413:
            return "Gönderilen lokasyon bilgileri izin verilen boyutu aşıyor.";

        case 415:
            return "Desteklenmeyen veri formatı.";

        case 502:
            return "Lokasyon servisine ulaşılamadı. Lütfen tekrar deneyin.";

        default:
            return fallbackMessage;
    }
}