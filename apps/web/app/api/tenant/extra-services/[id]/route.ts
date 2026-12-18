//Detay görüntüleme - Güncelleme - Silme
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
    getExtraServiceErrorMessage,
} from "@/lib/extra-services/error-utils";

import {
    isExtraService,
} from "@/lib/extra-services/response-validation";

import {
    mapExtraServiceResponse,
} from "@/lib/extra-services/response-mapper";

import {
    isValidExtraServiceId,
} from "@/lib/extra-services/id-validation";

import {
    isUpdateExtraServiceInput,
} from "@/lib/extra-services/request-validation";

import {
    isSameOriginRequest,
    isJsonRequest,
    readExtraServiceJsonBody,
    ExtraServiceRequestTooLargeError,
} from "@/lib/extra-services/request-security";

//Dinamik url içindeki parametrenin veri yapısını belirtiyoruz
//params asenkron olduğu için Promise olarak tanımlarız
type ExtraServiceRouteContext = {
    params: Promise<{
        id: string;
    }>;
};

function errorResponse(status: number) {
    return NextResponse.json(
        {
            message: getExtraServiceErrorMessage(status),
        },
        {
            status,
            headers: {
                "Cache-Control": "no-store",
            },
        },
    );
}

//Detay görüntüleme
export async function GET(
    _request: Request,
    { params }: ExtraServiceRouteContext,
) {
    //cookie bilgilerini alıp accessTokene erişip kontrol ediyoruz
    const cookieStore = await cookies();

    const accessToken = cookieStore.get(
        "rentacar_tenant_access",
    )?.value;

    if (!accessToken) {
        return errorResponse(401);
    }

    try {
        const { id } = await params;

        //id validasyonu
        if (!isValidExtraServiceId(id)) {
            return errorResponse(400);
        }

        const apiUrl =
            process.env.API_INTERNAL_URL ??
            "http://localhost:3001";     //ortam değişkeninden backend adresini alıyoruz

        //encodeURIComponent() URL içerisinde kullanılan değeri güvenli şekilde kodlar
        const backendUrl = new URL(
            `/tenant/extra-services/${encodeURIComponent(id)}`,
            apiUrl,
        );

        //Backende HTTP isteği gönderme
        const response = await fetch(backendUrl, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${accessToken}`, //accesstoken bilgisini backende gönderir
                Accept: "application/json", //json yanıt beklediğimizi belirtir
            },
            cache: "no-store",  //Yanıtın Next.js veri önbelleğinde saklanmasını engeller
            signal: AbortSignal.timeout(10_000),
            redirect: "error",   //backend yönlendirme yaparsa isteği hatayla sonlandırır
        });

        //http yanıtını kontrol ederiz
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

        if (!isExtraService(data) || data.id !== id) {
            return errorResponse(502);
        }

        //mapper fonksiyonuyla sadece izin verilen alanları seçiyoruz ve status 200 koduyla json yanıtı döndürüyoruz
        return NextResponse.json(
            mapExtraServiceResponse(data),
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

//Güncelleme
export async function PATCH(
    request: Request,
    { params }: ExtraServiceRouteContext,
) {
    //cookie bilgilerini alma ve accesstokene erişim ve validasyonu
    const cookieStore = await cookies();

    const accessToken = cookieStore.get(
        "rentacar_tenant_access",
    )?.value;

    if (!accessToken) {
        return errorResponse(401);
    }

    //Patch işlemi de veritabanında değişiklik yapacağı için ek güvenlik önlemi ekliyoruz
    if (!isSameOriginRequest(request)) {
        return errorResponse(403);
    }

    //Post isteğinin body kısmının json formatında gönderileceğini belirten headerı kontrol ediyoruz
    if (!isJsonRequest(request)) {
        return errorResponse(415);
    }

    //patch isteği yollamadan önce id ve rquest bodyi kontrol ediyoruz
    try {
        //destructuring ile nesnenin id sini alıyoruz
        const { id } = await params;

        if (!isValidExtraServiceId(id)) {
            return errorResponse(400);
        }

        //fronttan gelen güncelleme verilerini bu değişkende saklıcaz
        let body: unknown;

        try {
            //request bodyi okuruz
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

        if (!isUpdateExtraServiceInput(body)) {
            return errorResponse(400);
        }

        const apiUrl =
            process.env.API_INTERNAL_URL ??
            "http://localhost:3001";  //ortam değişkeninden backend adresini alıyoruz

        const backendUrl = new URL(
            `/tenant/extra-services/${encodeURIComponent(id)}`,
            apiUrl,
        );

        const response = await fetch(backendUrl, {
            method: "PATCH",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                Accept: "application/json",
                "Content-Type": "application/json", //backende gönderdiğimiz body json formatında
            },
            body: JSON.stringify(body),  //JavaScript nesnesini JSON stringine dönüştür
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

        if (response.status !== 200) {
            return errorResponse(502);
        }

        //response validation
        const data: unknown = await response.json();

        if (!isExtraService(data) || data.id !== id) {
            return errorResponse(502);
        }

        //mapperla gerekli alanalrı seçip fronta göndeririz
        return NextResponse.json(
            mapExtraServiceResponse(data),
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

export async function DELETE(
    request: Request,
    { params }: ExtraServiceRouteContext,
) {
    //cookie bilgilerini alır accesstokene erişirzi ve kontrol ederiz
    const cookieStore = await cookies();

    const accessToken = cookieStore.get(
        "rentacar_tenant_access",
    )?.value;

    if (!accessToken) {
        return errorResponse(401);
    }

    //delete işlemide veritabanında değişiklik yapacağı için origin kontrolü de yapıyoruz
    if (!isSameOriginRequest(request)) {
        return errorResponse(403);
    }

    //delete isteği gönderilmeden önce id kontrolü yapıyoruz
    try {
        const { id } = await params;

        if (!isValidExtraServiceId(id)) {
            return errorResponse(400);
        }

        const apiUrl =
            process.env.API_INTERNAL_URL ??
            "http://localhost:3001"; //ortam değişkeninden backend adresini alıyoruz

        const backendUrl = new URL(
            `/tenant/extra-services/${encodeURIComponent(id)}`,
            apiUrl,
        );

        const response = await fetch(backendUrl, {
            method: "DELETE",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                Accept: "application/json",  //backende gönderdiğimiz body json formatında
            },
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

        if (response.status !== 204) {
            return errorResponse(502);
        }

        //Silme işleminin sonucunu fronta bildiriyyoruz
        return new NextResponse(null, {
            status: 204,
            headers: {
                "Cache-Control": "no-store",
            },
        });
    } catch {
        return errorResponse(502);
    }
}