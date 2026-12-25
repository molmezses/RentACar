import "server-only";

import { isValidPublicTenantSlug } from "./slug";

import {
    PublicApiError,
    getPublicErrorCode,
} from "./error-utils";

import type {
    PublicTenant,
    PublicLocation,
    PublicExtraService,
} from "@/types/public-catalog";

import {
    isPublicTenant,
    isPublicLocationList,
    isPublicExtraServiceList,
    isPublicAvailabilityResponse,
} from "./response-validation";

import {
    mapPublicTenantResponse,
    mapPublicLocationListResponse,
    mapPublicExtraServiceListResponse,
    mapPublicAvailabilityResponse,
} from "./response-mapper";

import type {
    PublicAvailabilityQuery,
    PublicAvailabilityResponse,
} from "@/types/public-availability";

import {
    createPublicAvailabilitySearchParams,
} from "./availability-query";

//ortak request fonksiyonumuzdan hangi backend kaynaklarına ulaşabiliyoruz
type PublicResource =
    | "tenant"
    | "locations"
    | "extra-services"
    | "vehicles/availability";

//Backende göndereceğimiz isteğin urlsini oluştururuz - istek URLsini oluşturur
function buildPublicApiUrl(
    slug: string,  //hangi şirkete istek gönderilcek
    resource: PublicResource,  //hangi kaynağı istiyoruz
): URL {
    if (!isValidPublicTenantSlug(slug)) {
        throw new PublicApiError(
            404,
            "RESOURCE_NOT_FOUND",
        );
    }

    //ortam değişkeninden backendin adresini alıyoruz
    const origin = new URL(
        process.env.API_INTERNAL_URL ??
        "http://localhost:3001",
    );

    if (
        !["http:", "https:"].includes(origin.protocol) ||
        origin.username ||
        origin.password ||
        origin.pathname !== "/" ||
        origin.search ||
        origin.hash
    ) {
        throw new PublicApiError(
            502,
            "INTERNAL_ERROR",
        );
    }

    //Tam url oluşturma new URL() burada iki parametre alıyor:endpoint yolu ve backendin temel adresi
    return new URL(
        `/public/${encodeURIComponent(slug)}/${resource}`,
        origin,
    );
}

// Backend hata yanıtından hata kodunu okur.
function readBackendErrorCode(
    data: unknown,
): unknown {
    if (
        typeof data !== "object" ||
        data === null ||
        !("error" in data)
    ) {
        return undefined;
    }

    const error = data.error;

    if (
        typeof error !== "object" ||
        error === null ||
        !("code" in error)
    ) {
        return undefined;
    }

    return error.code;
}

// Retry-After header değerini doğrular.
function readRetryAfter(
    response: Response,
): string | null {
    if (response.status !== 429) {
        return null;
    }

    const value =
        response.headers.get("Retry-After");

    if (
        value === null ||
        !/^\d+$/.test(value) ||
        !Number.isSafeInteger(Number(value))
    ) {
        return null;
    }

    return String(Number(value));
}

// Ortak public HTTP isteği.
export async function requestPublicJson(
    slug: string,
    resource: PublicResource,
    searchParams?: URLSearchParams,
): Promise<unknown> {
    let response: Response;

    try {
        //mevcut url oluşturma
        const url = buildPublicApiUrl(
            slug,
            resource,
        );

        if (searchParams !== undefined) {
            url.search = searchParams.toString();
        }

        //Backende isteği gönderiyoruz
        response = await fetch(url, {
            method: "GET",
            headers: {
                Accept: "application/json",
            },
            cache: "no-store",
            redirect: "error",
            signal: AbortSignal.timeout(10_000),
        });
    } catch (error) {
        if (error instanceof PublicApiError) {
            throw error;
        }

        throw new PublicApiError(
            502,
            "INTERNAL_ERROR",
        );
    }

    //Başarısız http yanıtlarını kontrol eder
    if (!response.ok) {
        let backendCode: unknown;

        try {
            const data: unknown =
                await response.json();
            //backendin gönderdiği hata kodunu okur
            backendCode = readBackendErrorCode(data);
        } catch {
            backendCode = undefined;
        }

        const status =
            response.status >= 400 &&
                response.status <= 599
                ? response.status
                : 502;

        throw new PublicApiError(
            status,
            getPublicErrorCode(status, backendCode),
            readRetryAfter(response), //429 hatasında bekleme süresini alır
        );
    }

    if (response.status !== 200) {
        throw new PublicApiError(
            502,
            "INTERNAL_ERROR",
        );
    }

    try {
        //Yanıtın gövdesini JavaScript değerine dönüştürür
        const data: unknown =
            await response.json();

        return data;
    } catch {
        throw new PublicApiError(
            502,
            "INTERNAL_ERROR",
        );
    }
}

//Şirket bilgilerini getirme
export async function fetchPublicTenant(
    slug: string,
): Promise<PublicTenant> {
    //Ortak HTTP istek fonksiyonunu çağırıyoruz, backendden gelen jsonu okur değişkene atarız
    const data = await requestPublicJson(
        slug,  //hangi şirket
        "tenant", //hangi endpoint
    );

    if (
        !isPublicTenant(data) ||
        data.slug !== slug  //slug bizim beklediğimiz slug mu
    ) {
        throw new PublicApiError(
            502,
            "INTERNAL_ERROR",
        );
    }

    return mapPublicTenantResponse(data);
}

//Lokasyonları getirme
export async function fetchPublicLocations(
    slug: string,
): Promise<PublicLocation[]> {
    const data = await requestPublicJson(
        slug, //hangi şirket
        "locations", //hangi endpoint
    );

    if (!isPublicLocationList(data)) {
        throw new PublicApiError(
            502,
            "INTERNAL_ERROR",
        );
    }

    return mapPublicLocationListResponse(data);
}


//Ek hizmetleri getirme
export async function fetchPublicExtraServices(
    slug: string,
): Promise<PublicExtraService[]> {
    const data = await requestPublicJson(
        slug, //hangi şirket
        "extra-services", //hangi endpoint
    );

    if (!isPublicExtraServiceList(data)) {
        throw new PublicApiError(
            502,
            "INTERNAL_ERROR",
        );
    }

    return mapPublicExtraServiceListResponse(data);
}

//Doğrulanmış lokasyon ve tarih bilgilerini backende göndererek müsait araçları getirir
//Gelen veriyi doğrular,güvenli response a dönüştürür,çağıran yere döndürür
export async function fetchPublicAvailability(
    slug: string,  //hangi şirketin müsait araçları sorgulanacak
    query: PublicAvailabilityQuery,  //alış-iade lokasyonları, tarih ve sayfalama bilgilerini içerir
): Promise<PublicAvailabilityResponse> {

    //Query oluşturma- query nesnesini url parametrelerine dönüştürüyoruz
    const searchParams =
        createPublicAvailabilitySearchParams(query);

    const data = await requestPublicJson(
        slug,  //ilgili şirket
        "vehicles/availability", //istek göndereceğimiz backend kaynağı
        searchParams,  //urlye eklenecek parametreler
    );

    //Response doğrulama
    if (!isPublicAvailabilityResponse(data)) {
        throw new PublicApiError(
            502,
            "INTERNAL_ERROR",
        );
    }

    //Pagination tutarlılığı
    if (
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