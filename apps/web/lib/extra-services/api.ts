import type {
    CreateExtraServiceInput,
    ExtraService,
    ExtraServiceListQuery,
    ExtraServiceListResponse,
    UpdateExtraServiceInput,
} from "@/types/extra-service";

import {
    ExtraServiceApiError,
    getExtraServiceErrorMessage,
} from "./error-utils";

import {
    isExtraService,
    isExtraServiceListResponse,
} from "./response-validation";

import {
    mapExtraServiceResponse,
    mapExtraServiceListResponse,
} from "./response-mapper";

import { isValidExtraServiceId } from "./id-validation";

const EXTRA_SERVICES_API_URL = "/api/tenant/extra-services";

type ExtraServiceRequestOptions = {
    method: "GET" | "POST" | "PATCH" | "DELETE";
    body?: CreateExtraServiceInput | UpdateExtraServiceInput;
    signal?: AbortSignal;
};

//Standart hata nesnesi
function createApiError(status: number): ExtraServiceApiError {
    return new ExtraServiceApiError(
        getExtraServiceErrorMessage(status),
        status,
    );
}

//kullanıcının seçtiği filtreleri, sıralama seçeneklerini ve sayfalama bilgilerini HTTP isteğinde bir URL'ye dönüştür.
function buildListUrl(query: ExtraServiceListQuery): string {
    //url parametrelerini elle birleştirmek zorunda kalmıyoruz
    const params = new URLSearchParams();

    if (query.page !== undefined) {
        params.set("page", String(query.page)); //page=1
    }

    if (query.limit !== undefined) {
        params.set("limit", String(query.limit)); //limit=20
    }

    if (query.search?.trim()) {
        params.set("search", query.search.trim());
    }

    if (query.pricingType !== undefined) {
        params.set("pricingType", query.pricingType); //pricingType=PER_DAY
    }

    if (query.currency !== undefined) {
        params.set("currency", query.currency); //currency=TRY
    }

    if (query.isActive !== undefined) {
        params.set("isActive", String(query.isActive));
    }

    if (query.sortBy !== undefined) {
        params.set("sortBy", query.sortBy);
    }

    if (query.sortOrder !== undefined) {
        params.set("sortOrder", query.sortOrder);
    }

    //oluşturulan tüm parametreleri urlde kullanılabilecek tek stringe dönüştürüyoruz
    //page=1&limit=20&pricingType=PER_DAY&isActive=true
    const queryString = params.toString();

    return queryString
        ? `${EXTRA_SERVICES_API_URL}?${queryString}`
        : EXTRA_SERVICES_API_URL;
}

//Bir ek hizmet üzerinde işlem yapmak için url oluşturur
function buildDetailUrl(id: string): string {
    if (!isValidExtraServiceId(id)) {
        throw createApiError(400);
    }
    ///api/tenant/extra-services/service-123
    return `${EXTRA_SERVICES_API_URL}/${encodeURIComponent(id)}`;
}

//Oluşan hatanın bir http isteğinden kaynaklanıp kaynaklanmadığını kontrol etme
function isAbortError(error: unknown): boolean {
    return error instanceof Error && error.name === "AbortError";
}

//Ortak HTTP isteklerini yönetmek
async function request(
    url: string, //İstek gönderilecek adres
    options: ExtraServiceRequestOptions, //HTTP metodu, body ve signal bilgileri
): Promise<Response> {
    const headers: Record<string, string> = {
        Accept: "application/json",
    };

    //karşı taraftan json formatında yanıt bekleniyor
    if (options.body !== undefined) {
        headers["Content-Type"] = "application/json";
    }

    //HTTP isteği gönderme
    let response: Response;

    try {
        response = await fetch(url, {
            method: options.method,
            headers,
            credentials: "same-origin", //Aynı origin'e yapılan istekte cookie'lerin gönderilmesini sağlar
            cache: "no-store",
            redirect: "error",  //HTTP yönlendirmesiyle karşılaşılırsa hata oluşturur
            signal: options.signal, //İsteğin iptal edilebilmesini sağlar
            body:
                options.body !== undefined
                    ? JSON.stringify(options.body) //json stringine dönüştür
                    : undefined,
        });
    } catch (error) {
        if (options.signal?.aborted || isAbortError(error)) {
            throw error;
        }

        throw createApiError(0);
    }

    if (!response.ok) {
        throw createApiError(response.status);
    }

    return response;
}

//Http yanıtının Status kodunu doğrula ve içerisindeki jsonu oku
//Veriyi okur
async function readResponseJson(
    response: Response,
    expectedStatus: number,
    signal?: AbortSignal,
): Promise<unknown> {
    if (response.status !== expectedStatus) {
        throw createApiError(502);
    }

    try {
        //HTTP response body'sini okuyarak JSON verisini JavaScript değerine dönüştürüyoruz
        return await response.json();
    } catch (error) {
        if (signal?.aborted || isAbortError(error)) {
            throw error;
        }

        throw createApiError(502);
    }
}

//Bir ek hizmet için gelen yanıtın doğruluğunu kontrol etme
//Okunan veriyi doğrular ve güvenli hale getirir
async function readExtraServiceResponse(
    response: Response,
    expectedStatus: number,
    expectedId?: string,
    signal?: AbortSignal,
): Promise<ExtraService> {
    const data = await readResponseJson(
        response,
        expectedStatus,
        signal,
    );

    if (!isExtraService(data)) {
        throw createApiError(502);
    }

    //istediğimiz ek hizmetle dönen ek hizmet aynı mı
    if (expectedId !== undefined && data.id !== expectedId) {
        throw createApiError(502);
    }

    //mapperla sadece istediğimiz alanları döndürürüz
    return mapExtraServiceResponse(data);
}

//Listeleme
export async function fetchExtraServices(
    query: ExtraServiceListQuery = {},  //Arama, filtreleme, sıralama ve sayfalama bilgilerini içerir
    signal?: AbortSignal,
): Promise<ExtraServiceListResponse> {
    //request() ise bu adrese isteği gönderir ve HTTP yanıtını döndürür
    const response = await request(buildListUrl(query), {
        method: "GET",
        signal,
    });

    //HTTP durum kodunun 200 olduğunu doğruluyoruz ve response içerisindeki JSON verisini okuyoruz.
    const data = await readResponseJson(
        response,
        200,
        signal,
    );

    //backendden gelen veri beklediğimiz liste yapısına uygun mu
    if (!isExtraServiceListResponse(data)) {
        throw createApiError(502);
    }

    return mapExtraServiceListResponse(data);
}

//Detay getirme
export async function fetchExtraServiceById(
    id: string,
    signal?: AbortSignal,
): Promise<ExtraService> {
    //ilgili adrese istek gönderir ve http yanıtını döndürür
    const response = await request(buildDetailUrl(id), {
        method: "GET",
        signal,
    });

    return readExtraServiceResponse(
        response,
        200,
        id,
        signal,
    );
}

//Ek hizmet oluşturma
export async function createExtraService(
    input: CreateExtraServiceInput,
    signal?: AbortSignal,
): Promise<ExtraService> {
    const response = await request(EXTRA_SERVICES_API_URL, {
        method: "POST",
        body: input,
        signal,
    });

    return readExtraServiceResponse(
        response,
        201,
        undefined,
        signal,
    );
}

//Güncelleme
export async function updateExtraService(
    id: string,
    input: UpdateExtraServiceInput,
    signal?: AbortSignal,
): Promise<ExtraService> {
    const response = await request(buildDetailUrl(id), {
        method: "PATCH",
        body: input,
        signal,
    });

    return readExtraServiceResponse(
        response,
        200,
        id,
        signal,
    );
}

//Silme
export async function deleteExtraService(
    id: string,
    signal?: AbortSignal,
): Promise<void> {
    const response = await request(buildDetailUrl(id), {
        method: "DELETE",
        signal,
    });

    if (response.status !== 204) {
        throw createApiError(502);
    }
}