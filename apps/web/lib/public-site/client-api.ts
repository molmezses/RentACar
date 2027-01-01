//Tarayıcıdan Next.js'e istek gönderir
import type {
    PublicAvailabilityQuery,
    PublicAvailabilityResponse,
} from "@/types/public-availability";

import {
    isValidPublicTenantSlug,
} from "./slug";

import {
    createPublicAvailabilitySearchParams,
} from "./availability-query";

import {
    PublicApiError,
    getPublicErrorCode,
} from "./error-utils";

import {
    isPublicAvailabilityResponse,
    isPublicQuoteResponse,
} from "./response-validation";

import {
    mapPublicAvailabilityResponse,
    mapPublicQuoteResponse,
} from "./response-mapper";

import type {
    PublicQuoteRequest,
    PublicQuoteResponse,
} from "@/types/public-quote";

import {
    parsePublicQuoteRequest,
} from "./quote-request";

//Client URL oluşturma
//Tarayıcının Next.js BFF katmanına göndereceği availability istek adresini oluşturur
function buildAvailabilityClientUrl(
    slug: string,  //hangi şirket
    query: PublicAvailabilityQuery, //lokasyon,tarih,pagination bilgilerini içerir
): string {

    //slug validasyonu
    if (!isValidPublicTenantSlug(slug)) {
        throw new PublicApiError(
            404,
            "RESOURCE_NOT_FOUND",
        );
    }

    const searchParams =
        createPublicAvailabilitySearchParams(query);

    return `/api/public/${encodeURIComponent(slug)}/vehicles/availability?${searchParams.toString()}`;
}

//BFF'nin gönderdiği JSON hata cevabının içerisinden hata kodunu çıkarmaya çalışır
function readClientErrorCode(data: unknown): unknown {

    if (
        typeof data !== "object" ||
        data === null ||
        !("error" in data)
    ) {
        return undefined;
    }

    const error = data.error;

    //in, bir nesnenin belirtilen özelliğe sahip olup olmadığını kontrol eder. ilgili alan bulunmazsa undefined döncez
    if (
        typeof error !== "object" ||
        error === null ||
        !("code" in error)
    ) {
        return undefined;
    }

    return error.code;
}


//Rate limit nedeniyle istek reddedilirse ne kadar bekleyeceğimizi belirten Retry-After header değerini okur
//İlerde kullanıcıya tekrar ne zaman istek gönderebileceğini bildirebilcez
function readClientRetryAfter(
    response: Response,
): string | null {

    if (response.status !== 429) {
        return null;
    }

    const value = response.headers.get("Retry-After");

    if (
        value === null ||
        !/^\d+$/.test(value) ||
        !Number.isSafeInteger(Number(value))
    ) {
        return null;
    }

    return String(Number(value));
}

//React bileşenlerinden gelen availability sorgusunu BFF e gönderir, dönen cevabı kontrol eder ve geeçrli müsait araç listesini döndürür
export async function fetchPublicAvailabilityClient(
    slug: string,
    query: PublicAvailabilityQuery,
    signal?: AbortSignal,  //gönderilen http isteğinin gerektiğinde iptal edilebilmesini sağlar
): Promise<PublicAvailabilityResponse> {

    signal?.throwIfAborted();  //signal gönderilmişse isteğin iptal edilip edilmediğini kontrol eder. iptal edilmişse iptal nedenini hata olarak fırlatır

    const url = buildAvailabilityClientUrl(slug, query);

    let response: Response;

    try {
        response = await fetch(url, {
            method: "GET",
            headers: {
                Accept: "application/json", //json cevap beklediğimizi belirtir
            },
            credentials: "omit", //tarayıcıdan cookie gibi kimlik bilgilerini göndemrez
            cache: "no-store", //http cachein kullanılmamasını sağlar
            redirect: "error", //beklenmeyen yönlendirmeleri reddeder
            signal, //isteğin iptal edilebilmesini sağlar
        });

    } catch (error) {

        signal?.throwIfAborted();
        //AbortError kontrolü- iptal hatasını olduğu gibi çağıran yere iletiyoruz
        if (
            error instanceof Error &&
            error.name === "AbortError"
        ) {
            throw error;
        }

        throw new PublicApiError(
            502,
            "INTERNAL_ERROR",
        );
    }

    let data: unknown;

    try {
        data = await response.json();

    } catch (error) {

        signal?.throwIfAborted();

        if (
            error instanceof Error &&
            error.name === "AbortError"
        ) {
            throw error;
        }

        data = undefined;
    }

    signal?.throwIfAborted();
    //http cevabı başarılı olup olmadığını kontrolü
    if (!response.ok) {
        const status =
            response.status >= 400 &&
            response.status <= 599
                ? response.status
                : 502;

        throw new PublicApiError(
            status,
            getPublicErrorCode(
                status,
                readClientErrorCode(data),
            ),
            readClientRetryAfter(response),
        );
    }

    if (
        response.status !== 200 ||
        !isPublicAvailabilityResponse(data) ||
        data.pagination.page !== (query.page ?? 1) ||
        data.pagination.limit !== (query.limit ?? 20)
    ) {
        throw new PublicApiError(
            502,
            "INTERNAL_ERROR",
        );
    }

    return mapPublicAvailabilityResponse(data);
}

// Tarayıcının fiyat teklifi için kullanacağı BFF adresini oluşturur.
function buildQuoteClientUrl(
    slug: string,
): string {

    if (!isValidPublicTenantSlug(slug)) {

        throw new PublicApiError(
            404,
            "RESOURCE_NOT_FOUND",
        );
    }

    return `/api/public/${encodeURIComponent(slug)}/reservations/quote`;
}

// Tarayıcı üzerinden güncel rezervasyon fiyat teklifini getirir.
export async function fetchPublicQuoteClient(
    slug: string,
    request: PublicQuoteRequest,
    signal?: AbortSignal,
): Promise<PublicQuoteResponse> {

    signal?.throwIfAborted();

    const url = buildQuoteClientUrl(slug);

    const validatedRequest =
        parsePublicQuoteRequest(request);

    let response: Response;

    try {

        response = await fetch(url, {
            method: "POST",
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json",
            },
            body: JSON.stringify(validatedRequest),
            credentials: "omit",
            cache: "no-store",
            redirect: "error",
            signal,
        });

    } catch (error) {

        signal?.throwIfAborted();

        if (
            error instanceof Error &&
            error.name === "AbortError"
        ) {
            throw error;
        }

        throw new PublicApiError(
            502,
            "INTERNAL_ERROR",
        );
    }

    signal?.throwIfAborted();

    let data: unknown;

    try {

        data = await response.json();

    } catch (error) {

        signal?.throwIfAborted();

        if (
            error instanceof Error &&
            error.name === "AbortError"
        ) {
            throw error;
        }

        data = undefined;
    }

    signal?.throwIfAborted();

    if (!response.ok) {

        const status =
            response.status >= 400 &&
            response.status <= 599
                ? response.status
                : 502;

        throw new PublicApiError(
            status,
            getPublicErrorCode(
                status,
                readClientErrorCode(data),
            ),
            readClientRetryAfter(response),
        );
    }

    if (
        response.status !== 200 ||
        !isPublicQuoteResponse(data)
    ) {

        throw new PublicApiError(
            502,
            "INTERNAL_ERROR",
        );
    }

    return mapPublicQuoteResponse(data);
}