import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getLocationErrorMessage } from "@/lib/locations/error-utils";
import {
    mapLocationResponse,
    mapLocationListResponse,
} from "@/lib/locations/response-mapper";
import {
    isLocation,
    isLocationListResponse,
} from "@/lib/locations/response-validation";
import {
    isCreateLocationInput,
} from "@/lib/locations/request-validation";

import {
    isSameOriginRequest,
    isJsonRequest,
    readLocationJsonBody,
    LocationRequestTooLargeError,
} from "@/lib/locations/request-security";

//İzin listesi
const ALLOWED_QUERY_PARAMS = [
    "page",
    "limit",
    "search",
    "type",
    "isActive",
    "sortBy",
    "sortOrder",
] as const;

function errorResponse(
    status: number,
    fallbackMessage?: string,
) {
    return NextResponse.json(
        {
            message: getLocationErrorMessage(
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

export async function GET(request: Request) {
    const cookieStore = await cookies();

    const accessToken = cookieStore.get(
        "rentacar_tenant_access",
    )?.value;

    if (!accessToken) {
        return errorResponse(401);
    }

    try {
        const apiUrl =
            process.env.API_INTERNAL_URL ??
            "http://localhost:3001";

        const requestUrl = new URL(request.url);

        const backendUrl = new URL(
            "/tenant/locations",
            apiUrl,
        );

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

        const response = await fetch(backendUrl, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                Accept: "application/json",
            },
            cache: "no-store",
            signal: AbortSignal.timeout(10_000),
            redirect: "error",
        });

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

        const data: unknown = await response.json();

        if (!isLocationListResponse(data)) {
            return errorResponse(502);
        }

        return NextResponse.json(
            mapLocationListResponse(data),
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
    const cookieStore = await cookies();

    const accessToken = cookieStore.get(
        "rentacar_tenant_access",
    )?.value;

    if (!accessToken) {
        return errorResponse(401);
    }

    if (!isSameOriginRequest(request)) {
        return errorResponse(403);
    }

    if (!isJsonRequest(request)) {
        return errorResponse(415);
    }

    let body: unknown;

    try {
        body = await readLocationJsonBody(request);
    } catch (error) {
        if (error instanceof LocationRequestTooLargeError) {
            return errorResponse(413);
        }

        return errorResponse(400);
    }

    if (!isCreateLocationInput(body)) {
        return errorResponse(400);
    }

    try {
        const apiUrl =
            process.env.API_INTERNAL_URL ??
            "http://localhost:3001";

        const backendUrl = new URL(
            "/tenant/locations",
            apiUrl,
        );

        const response = await fetch(backendUrl, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                Accept: "application/json",
                "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
            cache: "no-store",
            signal: AbortSignal.timeout(10_000),
            redirect: "error",
        });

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

        if (response.status !== 201) {
            return errorResponse(502);
        }

        const data: unknown = await response.json();

        if (!isLocation(data)) {
            return errorResponse(502);
        }

        return NextResponse.json(
            mapLocationResponse(data),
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