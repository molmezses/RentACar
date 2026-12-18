import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
    getExtraServiceErrorMessage,
} from "@/lib/extra-services/error-utils";

import {
    mapExtraServiceResponse,
    mapExtraServiceListResponse,
} from "@/lib/extra-services/response-mapper";

import {
    isExtraService,
    isExtraServiceListResponse,
} from "@/lib/extra-services/response-validation";

import {
    isCreateExtraServiceInput,
} from "@/lib/extra-services/request-validation";

import {
    isSameOriginRequest,
    isJsonRequest,
    readExtraServiceJsonBody,
    ExtraServiceRequestTooLargeError,
} from "@/lib/extra-services/request-security";

const ALLOWED_QUERY_PARAMS = [
    "page",
    "limit",
    "search",
    "pricingType",
    "currency",
    "isActive",
    "sortBy",
    "sortOrder",
] as const;

//HTTP hata yanıtlarını tek bir merkezden oluşturmak
function errorResponse(
    status: number,
    fallbackMessage?: string,
) {
    return NextResponse.json(
        {
            message: getExtraServiceErrorMessage(
                status,
                fallbackMessage,
            ),
        },
        {
            status,
            headers: {
                "Cache-Control": "no-store",
            },
        },
    );
}

//Ek hizmetleri listeleme
export async function GET(request: Request) {
    //Gelen isteğin cookie bilgilerini alıp accessTokenine erişiriz
    const cookieStore = await cookies();

    const accessToken = cookieStore.get(
        "rentacar_tenant_access",
    )?.value;

    if (!accessToken) {
        return errorResponse(401);
    }

    //Backend adresi oluştururuz
    try {
        const apiUrl =
            process.env.API_INTERNAL_URL ??
            "http://localhost:3001"; //ortam değişkeninden backend adresini alıyoruz

        const requestUrl = new URL(request.url);

        const backendUrl = new URL(
            "/tenant/extra-services",
            apiUrl,
        );

        //for of: ALLOWED_QUERY_PARAMS -> dizisinin içindeki değerleri tek tek dolaşıyoruz
        for (const key of ALLOWED_QUERY_PARAMS) {
            const values =
                requestUrl.searchParams.getAll(key);

            if (values.length > 1) {
                return errorResponse(400);
            }

            if (values.length === 1) {
                backendUrl.searchParams.set(
                    key,
                    values[0],
                );
            }
        }

        //Backende HTTP isteği gönderme
        const response = await fetch(backendUrl, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${accessToken}`,  //access token bilgisini backende gönderir
                Accept: "application/json",   //json yanıt beklediğimizi belirtir
            },
            cache: "no-store",  //Yanıtın Next.js veri önbelleğinde saklanmasını engeller
            signal: AbortSignal.timeout(10_000),  //İstek için 10 saniyelik zaman aşımı belirler
            redirect: "error", //Backend yönlendirme yaparsa isteği hatayla sonlandırır
        });

        //Http yanıtını kontrol ediyoruz
        if (!response.ok) {
            switch (response.status) {
                case 400:
                case 401:
                case 403:
                case 404:
                    return errorResponse(response.status);

                default:
                    return errorResponse(502);
            }
        }

        if (response.status !== 200) {
            return errorResponse(502);
        }

        //json verisini okuma ve doğrulama
        const data: unknown = await response.json();

        if (!isExtraServiceListResponse(data)) {
            return errorResponse(502);
        }

        //mapper fonksiyonuyla sadece izin verilen alanları seçiyoruz ve status 200 koduyla json yanıtı döndürüyoruz
        return NextResponse.json(
            mapExtraServiceListResponse(data),
            {
                status: 200,
                headers: {
                    "Cache-Control": "no-store",
                },
            },
        );
    } catch {
        return errorResponse(502);
    }
}

export async function POST(request: Request) {
    //Gelen isteğin cookie bilgilerini alıp accessTokenine erişiyoruz
    const cookieStore = await cookies();

    const accessToken = cookieStore.get(
        "rentacar_tenant_access",
    )?.value;

    if (!accessToken) {
        return errorResponse(401);
    }

    //Post işlemi veritabanında değişiklik yapacağı için ek güvenlik kontrolü yapıyoruz
    if (!isSameOriginRequest(request)) {
        return errorResponse(403);
    }

    //Post isteğinin body kısmının json formatında gönderileceğini belirten headerı kontrol ediyoruz
    if (!isJsonRequest(request)) {
        return errorResponse(415);
    }

    //request bodyi okuyoruz
    let body: unknown;

    try {
        body = await readExtraServiceJsonBody(request);
    } catch (error) {
        if (
            error instanceof
            ExtraServiceRequestTooLargeError
        ) {
            return errorResponse(413);
        }

        return errorResponse(400);
    }
    //request validation
    if (!isCreateExtraServiceInput(body)) {
        return errorResponse(400);
    }

    //Backende post isteği gönderme
    try {
        const apiUrl =
            process.env.API_INTERNAL_URL ??
            "http://localhost:3001";  //ortam değişkeninden backend adresini alıyoruz


        const backendUrl = new URL(
            "/tenant/extra-services",
            apiUrl,
        );

        const response = await fetch(backendUrl, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                Accept: "application/json",
                "Content-Type": "application/json",  //backende gönderdiğimiz body json formatında
            },
            body: JSON.stringify(body), //JavaScript nesnesini JSON stringine dönüştür
            cache: "no-store",
            signal: AbortSignal.timeout(10_000),
            redirect: "error",
        });

        //backend yanıtını kontrol ederiz
        if (!response.ok) {
            switch (response.status) {
                case 400:
                case 401:
                case 403:
                case 404:
                case 409:
                    return errorResponse(response.status);

                default:
                    return errorResponse(502);
            }
        }
        //conflict durumu
        if (response.status !== 201) {
            return errorResponse(502);
        }

        //response validation
        const data: unknown = await response.json();

        if (!isExtraService(data)) {
            return errorResponse(502);
        }

        //mapperla gerekli alanları seçip fronta göndeririz
        return NextResponse.json(
            mapExtraServiceResponse(data),
            {
                status: 201,
                headers: {
                    "Cache-Control": "no-store",
                },
            },
        );
    } catch {
        return errorResponse(502);
    }
}