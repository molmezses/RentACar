"use client";

import {
    PublicApiError,
    type PublicErrorCode,
} from "@/lib/public-site/error-utils";

import AvailabilityErrorState from "./AvailabilityErrorState";

type PublicLocationsLoadErrorProps = {
    status: number;
    code: PublicErrorCode;
    retryAfter: string | null;
};

//Server Component içerisinde oluşan lokasyon yükleme hatasını müşteriye gösterir ve uygun durumlarda tekrar deneme imkânı sağlar
export default function PublicLocationsLoadError({
    status,
    code,
    retryAfter,
}: PublicLocationsLoadErrorProps) {
    const error = new PublicApiError(
        status,
        code,
        retryAfter,
    );

    return (
        <AvailabilityErrorState
            error={error}
            heading="Lokasyonlar getirilemedi"
            invalidRequestHint="Sayfanın adresini kontrol ediniz."
            onRetry={() => window.location.reload()}
        />
    );
}