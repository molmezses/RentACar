//Güvenli hata mesajlarını yönetmek

//Error sınıfından kalıtım alarak özel error sınıfı oluşturduk
export class ExtraServiceApiError extends Error {
    constructor(
        message: string,
        public readonly status: number,
    ) {
        super(message);
        this.name = "ExtraServiceApiError";
    }
}

//Status koduna göre kendi güvenli hata mesajları oluşturduk
export function getExtraServiceErrorMessage(
    status: number,
    fallbackMessage = "Ek hizmet işlemi sırasında bir hata oluştu.",
): string {
    switch (status) {
        case 0:
            return "Ek hizmet servisine bağlanılamadı. Lütfen tekrar deneyin.";

        case 400:
            return "Gönderilen ek hizmet bilgileri geçersiz.";

        case 401:
            return "Oturum süresi dolmuş. Lütfen tekrar giriş yapın.";

        case 403:
            return "Bu işlemi gerçekleştirme yetkiniz bulunmuyor.";

        case 404:
            return "Ek hizmet bulunamadı.";

        case 409:
            return "Ek hizmet işlemi mevcut kayıtlarla çakışıyor.";

        case 413:
            return "Gönderilen ek hizmet bilgileri izin verilen boyutu aşıyor.";

        case 415:
            return "Desteklenmeyen veri formatı.";

        case 502:
            return "Ek hizmet servisine ulaşılamadı. Lütfen tekrar deneyin.";

        default:
            return fallbackMessage;
    }
}