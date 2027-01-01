//Tarayıcıdan gelen isteği karşılar ve doğrular
import {
    isValidPublicTenantSlug,
} from "@/lib/public-site/slug";

import {
    parsePublicQuoteRequest,
} from "@/lib/public-site/quote-request";

import {
    fetchPublicQuote,
} from "@/lib/public-site/public-api";

import {
    PublicApiError,
} from "@/lib/public-site/error-utils";

import {
    publicJsonResponse,
    publicErrorResponse,
} from "@/lib/public-site/bff-response";

const MAX_QUOTE_BODY_BYTES = 100 * 1024;

type RouteContext = {
    params: Promise<{
        slug: string;
    }>;
};

// Request body değerini güvenli ve sınırlı şekilde okur
async function readQuoteJson(
    request: Request,
): Promise<unknown> {

    const contentType = request.headers
        .get("Content-Type")
        ?.split(";")[0]
        ?.trim()
        .toLowerCase();

    if (contentType !== "application/json") {

        throw new PublicApiError(
            415,
            "CLIENT_ERROR",
        );
    }

    const contentLength =
        request.headers.get("Content-Length");

    if (contentLength !== null) {

        if (!/^\d+$/.test(contentLength)) {

            throw new PublicApiError(
                400,
                "VALIDATION_ERROR",
            );
        }

        if (Number(contentLength) > MAX_QUOTE_BODY_BYTES) {

            throw new PublicApiError(
                413,
                "PAYLOAD_TOO_LARGE",
            );
        }
    }

    if (request.body === null) {

        throw new PublicApiError(
            400,
            "VALIDATION_ERROR",
        );
    }
    //Gelen veriyi parçalar halinde okuyoruz
    const reader = request.body.getReader();

    //Tarayıcıdan gelen baytları JavaScript metnine dönüştürür
    const decoder = new TextDecoder(
        "utf-8",
        { fatal: true },
    );

    let totalBytes = 0;

    let body = "";

    try {

        while (true) {

            const { done, value } =
                await reader.read();

            if (done) {
                break;
            }

            totalBytes += value.byteLength;

            if (totalBytes > MAX_QUOTE_BODY_BYTES) {

                void reader.cancel().catch(() => {});

                throw new PublicApiError(
                    413,
                    "PAYLOAD_TOO_LARGE",
                );
            }

            body += decoder.decode(value, {
                stream: true,
            });
        }

        body += decoder.decode();

        const data: unknown = JSON.parse(body);

        return data;

    } catch (error) {

        if (error instanceof PublicApiError) {
            throw error;
        }

        throw new PublicApiError(
            400,
            "VALIDATION_ERROR",
        );

    } finally {

        reader.releaseLock();
    }
}

// Tarayıcıdan gelen fiyat teklifi isteğini karşılar
export async function POST(
    request: Request,
    { params }: RouteContext,
): Promise<Response> {

    try {

        const { slug } = await params;

        if (!isValidPublicTenantSlug(slug)) {

            throw new PublicApiError(
                404,
                "RESOURCE_NOT_FOUND",
            );
        }

        const url = new URL(request.url);

        // Quote verileri URL üzerinden gönderilmemelidir
        if (url.search !== "") {

            throw new PublicApiError(
                400,
                "VALIDATION_ERROR",
            );
        }

        const rawBody = await readQuoteJson(request);

        const quoteRequest =
            parsePublicQuoteRequest(rawBody);

        const quote = await fetchPublicQuote(
            slug,
            quoteRequest,
        );

        return publicJsonResponse(quote);

    } catch (error) {

        return publicErrorResponse(error);
    }
}