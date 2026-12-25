import { useEffect, useState } from "react";

import {
    getPublicErrorMessage,
    type PublicApiError,
} from "@/lib/public-site/error-utils";

type AvailabilityErrorStateProps = {
    error: PublicApiError; //PI tarafından döndürülen güvenli hata nesnesi
    onRetry: () => void; //Kullanıcı tekrar denemek istediğinde çağrılacak fonksiyon
    heading?: string;
    invalidRequestHint?: string;
};

type RetryButtonProps = {
    waitSeconds: number; //ekrar deneme butonunun kaç saniye bekleyecek
    onRetry: () => void; //Kullanıcı tekrar denemek istediğinde çağrılacak fonksiyon
};

const DEFAULT_RATE_LIMIT_WAIT_SECONDS = 30;

//API hata nesnesindeki bilgilere göre tekrar denemeden önce beklenecek saniye miktarını hesaplar
function getRetryWaitSeconds(
    error: PublicApiError,
): number {
    if (error.status !== 429) {
        return 0;
    }

    if (
        error.retryAfter === null ||
        !/^\d+$/.test(error.retryAfter)
    ) {
        return DEFAULT_RATE_LIMIT_WAIT_SECONDS;
    }

    const seconds = Number(error.retryAfter);

    return Number.isSafeInteger(seconds)
        ? seconds
        : DEFAULT_RATE_LIMIT_WAIT_SECONDS;
}

//Bekleme süresi boyunca saniyeleri geriye doğru sayıyor. Süre dolana kadar tekrar deneme butonunu devre dışı bırakır
function RetryButton({
    waitSeconds,
    onRetry,
}: RetryButtonProps) {
    const [remainingSeconds, setRemainingSeconds] =
        useState(waitSeconds);

    useEffect(() => {
        if (waitSeconds === 0) {
            return;
        }

        const deadline =
            Date.now() + waitSeconds * 1000;

        const timer = window.setInterval(() => {
            //Kalan saniyenin hesaplar
            const remaining = Math.max(
                0,
                Math.ceil(
                    (deadline - Date.now()) / 1000,
                ),
            );

            setRemainingSeconds(remaining);

            if (remaining === 0) {
                window.clearInterval(timer);
            }
        }, 1000);

        return () => {
            window.clearInterval(timer);
        };
    }, [waitSeconds]);

    return (
        <button
            type="button"
            disabled={remainingSeconds > 0}
            onClick={onRetry}
            className="rounded-lg bg-emerald-700 px-4 py-2
                text-sm font-semibold text-white
                hover:bg-emerald-800
                disabled:cursor-not-allowed
                disabled:opacity-50
                focus-visible:outline-2
                focus-visible:outline-offset-2
                focus-visible:outline-emerald-700"
        >
            {remainingSeconds > 0
                ? `Tekrar dene (${remainingSeconds} sn)`
                : "Tekrar dene"}
        </button>
    );
}

//Asıl hata bileşeni
export default function AvailabilityErrorState({
    error,
    onRetry,
    heading = "Araçlar getirilemedi",
    invalidRequestHint =
    "Lokasyon ve tarih seçimlerinizi kontrol ediniz.",
}: AvailabilityErrorStateProps) {
    const waitSeconds =
        getRetryWaitSeconds(error);

    const canRetry =
        error.status === 429 ||
        error.status >= 500;

    return (
        <section className="rounded-xl border border-red-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-slate-900">
                {heading}
            </h2>

            <p
                role="alert"
                className="mt-2 text-sm text-red-700"
            >
                {getPublicErrorMessage(error.code)}
            </p>

            {canRetry && (
                <div className="mt-4">
                    <RetryButton
                        key={waitSeconds}
                        waitSeconds={waitSeconds}
                        onRetry={onRetry}
                    />
                </div>
            )}

            {error.status === 400 && (
                <p className="mt-3 text-sm text-slate-600">
                    {invalidRequestHint}
                </p>
            )}
        </section>
    );
}