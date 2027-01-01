"use client";

import {
    useState,
    useEffect,
    useMemo,
    useRef,
} from "react";

import type {
    BookingQuote,
} from "@/types/booking";

import {
    fetchPublicQuoteClient,
} from "./client-api";

import {
    PublicApiError,
} from "./error-utils";

import type {
    PublicQuoteRequest,
    PublicQuoteResponse,
} from "@/types/public-quote";

export const QUOTE_LIFETIME_MS = 10 * 60 * 1000;

export const QUOTE_EXPIRY_SAFETY_MS = 5_000;

// Fiyat teklifinin bulunabileceği durumlar.
export type QuoteState =
    | { status: "idle" }  //henüz fiyat teklifi istenmdei
    | { status: "loading" } //backend fiyatı hesaplıyor
    | {
        status: "success";  //geçerli bir fiyat teklifi alındı
        quote: BookingQuote;
    }
    | {
        status: "error";  //fiyat teklifi alınamadı
        error: PublicApiError;
    }
    | { status: "expired" };  //fiyat teklifinin geçerlilik süresi doldu

// Teklifin hangi tenant ve rezervasyon seçimlerine ait olduğunu belirler.
type QuoteScope = {
    slug: string;
    quoteVersion: number;
    requestKey: string | null;
};

// Teklif sonucunu ait olduğu rezervasyon kapsamıyla birlikte saklar.
type QuoteResult = {
    scope: QuoteScope;
    state: QuoteState;
    priceChanged?: boolean;
};

// Devam eden fiyat teklifi isteğini temsil eder.
type ActiveQuoteRequest = {
    scope: QuoteScope;
    controller: AbortController;
};

type PreviousQuote = {
    scope: QuoteScope;
    response: PublicQuoteResponse;
};

// Yeni fiyat teklifini önceki teklif ile karşılaştırır.
function hasQuotePriceChanged(
    previous: PublicQuoteResponse,
    next: PublicQuoteResponse,
): boolean {

    const fields = [
        "rentalDays",
        "dailyPrice",
        "vehicleTotal",
        "extrasTotal",
        "rentalTotal",
        "depositAmount",
        "currency",
    ] as const;

    return fields.some(
        (field) => previous[field] !== next[field],
    );
}

// Rezervasyon seçimlerinden karşılaştırılabilir bir anahtar oluşturur.
function createQuoteRequestKey(
    request: PublicQuoteRequest | null,
): string | null {

    if (request === null) {
        return null;
    }

    return JSON.stringify([
        request.vehicleId,
        request.pickupLocationId,
        request.returnLocationId,
        request.pickupAt,
        request.returnAt,
        (request.extras ?? []).map((extra) => [
            extra.extraServiceId,
            extra.quantity,
        ]),
    ]);
}

// Manuel fiyat teklifi isteklerini ve geçerlilik süresini yönetir.
export function useQuote(
    slug: string,
    request: PublicQuoteRequest | null,
    quoteVersion: number,
) {
    //useRef bileşenin yeniden render edilmesi sırasında değerini korur
    const [result, setResult] =
        useState<QuoteResult | null>(null);

    const activeRequest =
        useRef<ActiveQuoteRequest | null>(null);

    const activeScope =
        useRef<QuoteScope | null>(null);

    const previousQuote =
        useRef<PreviousQuote | null>(null);

    const requestKey =
        createQuoteRequestKey(request);

    const scope = useMemo<QuoteScope>(() => ({
        slug,
        quoteVersion,
        requestKey,
    }), [
        slug,
        quoteVersion,
        requestKey,
    ]);

    // Tenant veya rezervasyon seçimleri değiştiğinde
    // önceki isteği iptal eder.
    useEffect(() => {

        if (previousQuote.current?.scope === scope) {

            previousQuote.current = null;
        }
        activeScope.current = scope;

        return () => {

            if (
                activeRequest.current?.scope === scope
            ) {

                activeRequest.current.controller.abort();

                activeRequest.current = null;
            }

            if (activeScope.current === scope) {

                activeScope.current = null;
            }
        };

    }, [scope]);

    // Başarılı teklifin geçerlilik süresini takip eder.
    useEffect(() => {

        if (
            result === null ||
            result.scope !== scope ||
            result.state.status !== "success"
        ) {
            return;
        }

        const expiresAt =
            result.state.quote.expiresAt;

        function expireQuote() {

            setResult((previous) => {

                if (previous !== result) {
                    return previous;
                }

                return {
                    scope,
                    state: {
                        status: "expired",
                    },
                };
            });
        }

        const timeoutId = setTimeout(
            expireQuote,
            Math.max(
                0,
                expiresAt - Date.now(),
            ),
        );

        // Arka plandaki sekme tekrar açıldığında süreyi kontrol eder.
        function checkExpiry() {

            if (Date.now() >= expiresAt) {
                expireQuote();
            }
        }

        window.addEventListener(
            "focus",
            checkExpiry,
        );

        document.addEventListener(
            "visibilitychange",
            checkExpiry,
        );

        return () => {

            clearTimeout(timeoutId);

            window.removeEventListener(
                "focus",
                checkExpiry,
            );

            document.removeEventListener(
                "visibilitychange",
                checkExpiry,
            );
        };

    }, [result, scope]);

    // Kullanıcı fiyat teklifi istediğinde çalışır.
    async function requestQuote(): Promise<void> {

        if (
            request === null ||
            activeScope.current !== scope
        ) {
            return;
        }

        // Devam eden eski bir istek varsa iptal edilir.
        activeRequest.current?.controller.abort();

        const controller = new AbortController();

        const currentRequest: ActiveQuoteRequest = {
            scope,
            controller,
        };

        activeRequest.current = currentRequest;

        const expiresAt =
            Math.floor(Date.now() / 1000) * 1000 +
            QUOTE_LIFETIME_MS -
            QUOTE_EXPIRY_SAFETY_MS;

        setResult({
            scope,
            state: {
                status: "loading",
            },
        });

        try {

            const response =
                await fetchPublicQuoteClient(
                    slug,
                    request,
                    controller.signal,
                );

            // Artık güncel olmayan isteğin sonucunu kullanma.
            if (
                controller.signal.aborted ||
                activeRequest.current !== currentRequest ||
                activeScope.current !== scope
            ) {
                return;
            }

            if (Date.now() >= expiresAt) {

                setResult({
                    scope,
                    state: {
                        status: "expired",
                    },
                });

                return;
            }

            const previous =
                previousQuote.current;

            const priceChanged =
                previous !== null &&
                previous.scope === scope &&
                hasQuotePriceChanged(
                    previous.response,
                    response,
                );

            previousQuote.current = {
                scope,
                response,
            };

            setResult({
                scope,
                priceChanged,
                state: {
                    status: "success",
                    quote: {
                        response,
                        expiresAt,
                    },
                },
            });

        } catch (error) {

            if (
                controller.signal.aborted ||
                activeRequest.current !== currentRequest ||
                activeScope.current !== scope
            ) {
                return;
            }

            setResult({
                scope,
                state: {
                    status: "error",
                    error:
                        error instanceof PublicApiError
                            ? error
                            : new PublicApiError(
                                502,
                                "INTERNAL_ERROR",
                            ),
                },
            });

        } finally {

            if (activeRequest.current === currentRequest) {

                activeRequest.current = null;
            }
        }
    }

    // Yalnızca mevcut rezervasyon kapsamına ait sonucu göster.
    const state: QuoteState =
        request === null ||
            result === null ||
            result.scope !== scope
            ? { status: "idle" }
            : result.state;

    return {
        state,
        requestQuote,
        retry: requestQuote,

        priceChanged:
            result?.scope === scope &&
            state.status === "success" &&
            result.priceChanged === true,
    };
}