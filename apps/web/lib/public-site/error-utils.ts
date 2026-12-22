const PUBLIC_ERROR_MESSAGES = {
    VALIDATION_ERROR: "Geçersiz istek.",
    INVALID_DATE_RANGE: "Geçersiz tarih aralığı.",
    AGE_REQUIREMENT_NOT_MET: "Minimum yaş koşulu sağlanmıyor.",
    UNAUTHORIZED: "Bu işlem için kimlik doğrulama gerekiyor.",
    FORBIDDEN: "Bu işleme izin verilmiyor.",
    RESOURCE_NOT_FOUND: "İstenen kaynak bulunamadı.",
    CONFLICT: "İşlem mevcut kaynak durumuyla çakışıyor.",
    RESERVATION_CONFLICT: "Rezervasyon çakışması oluştu.",
    PAYLOAD_TOO_LARGE: "İstek boyutu izin verilen sınırı aşıyor.",
    RATE_LIMITED: "Çok fazla istek gönderdiniz. Lütfen daha sonra tekrar deneyiniz.",
    CLIENT_ERROR: "İsteğiniz işlenemedi.",
    INTERNAL_ERROR: "Beklenmeyen bir hata oluştu. Lütfen tekrar deneyiniz.",
} as const;

export type PublicErrorCode =
    keyof typeof PUBLIC_ERROR_MESSAGES;

export function getPublicErrorMessage(
    code: PublicErrorCode,
): string {
    return PUBLIC_ERROR_MESSAGES[code];
}

export function getPublicErrorCode(
    status: number,
    backendCode?: unknown,
): PublicErrorCode {
    switch (status) {
        case 400:
            if (
                backendCode === "INVALID_DATE_RANGE" ||
                backendCode === "AGE_REQUIREMENT_NOT_MET"
            ) {
                return backendCode;
            }

            return "VALIDATION_ERROR";

        case 401:
            return "UNAUTHORIZED";

        case 403:
            return "FORBIDDEN";

        case 404:
            return "RESOURCE_NOT_FOUND";

        case 409:
            return backendCode === "RESERVATION_CONFLICT"
                ? "RESERVATION_CONFLICT"
                : "CONFLICT";

        case 413:
            return "PAYLOAD_TOO_LARGE";

        case 429:
            return "RATE_LIMITED";

        default:
            return status >= 400 && status < 500
                ? "CLIENT_ERROR"
                : "INTERNAL_ERROR";
    }
}

export class PublicApiError extends Error {
    constructor(
        public readonly status: number,
        public readonly code: PublicErrorCode,
        public readonly retryAfter: string | null = null,
    ) {
        super(getPublicErrorMessage(code));

        this.name = "PublicApiError";
    }
}