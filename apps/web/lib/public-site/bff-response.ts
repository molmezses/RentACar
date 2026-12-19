import {
    PublicApiError,
    getPublicErrorCode,
    getPublicErrorMessage,
} from "./error-utils";

//Başarılı veriyi JSON yanıtına dönüştürür
export function publicJsonResponse(
    data: unknown,
): Response {
    return Response.json(data, {
        status: 200,
        headers: {
            "Cache-Control": "no-store",
        },
    });
}

//Hatayı güvenli JSON hata yanıtına dönüştürür
export function publicErrorResponse(
    error: unknown,
): Response {
    const apiError =
        error instanceof PublicApiError
            ? error
            : null;

    const status =
        apiError &&
        Number.isInteger(apiError.status) &&
        apiError.status >= 400 &&
        apiError.status <= 599
            ? apiError.status
            : 502;

    const code = getPublicErrorCode(
        status,
        apiError?.code,
    );

    const headers = new Headers({
        "Cache-Control": "no-store",
    });

    const retryAfter = apiError?.retryAfter;

    if (
        status === 429 &&
        typeof retryAfter === "string" &&
        /^\d+$/.test(retryAfter) &&
        Number.isSafeInteger(Number(retryAfter))
    ) {
        headers.set(
            "Retry-After",
            String(Number(retryAfter)),
        );
    }

    return Response.json(
        {
            error: {
                code,
                message: getPublicErrorMessage(code),
            },
        },
        {
            status,
            headers,
        },
    );
}