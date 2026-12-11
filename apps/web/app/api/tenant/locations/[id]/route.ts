import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { getLocationErrorMessage } from "@/lib/locations/error-utils";

import { isLocation } from "@/lib/locations/response-validation";

import { mapLocationResponse } from "@/lib/locations/response-mapper";

import { isValidLocationId } from "@/lib/locations/id-validation";

import {
    isUpdateLocationInput,
} from "@/lib/locations/request-validation";

import {
    isSameOriginRequest,
    isJsonRequest,
    readLocationJsonBody,
    LocationRequestTooLargeError,
} from "@/lib/locations/request-security";

//Dinamik URL içerisindeki id değerine erişmek için kullanacağımız context tipini oluşturduk.
type LocationRouteContext = {
    params: Promise<{
        id: string;
    }>;
};

function errorResponse(status: number) {
    return NextResponse.json(
        {
            message: getLocationErrorMessage(status),
        },
        {
            status,
            headers: {
                "Cache-Control": "no-store",
            },
        },
    );
}

export async function GET(
    _request: Request,
    { params }: LocationRouteContext,
) {
    const cookieStore = await cookies();

    const accessToken = cookieStore.get(
        "rentacar_tenant_access",
    )?.value;

    if (!accessToken) {
        return errorResponse(401);
    }

    try {
        const { id } = await params;

         if (!isValidLocationId(id))  {
            return errorResponse(400);
        }

        const apiUrl =
            process.env.API_INTERNAL_URL ??
            "http://localhost:3001";

        const backendUrl = new URL(
            `/tenant/locations/${encodeURIComponent(id)}`,
            apiUrl,
        );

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

        if (!isLocation(data) || data.id !== id) {
            return errorResponse(502);
        }

        return NextResponse.json(
            mapLocationResponse(data),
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

export async function PATCH(
    request: Request,
    { params }: LocationRouteContext,
) {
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

    try {
        const { id } = await params;

        if (!isValidLocationId(id)) {
            return errorResponse(400);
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

        if (!isUpdateLocationInput(body)) {
            return errorResponse(400);
        }

        const apiUrl =
            process.env.API_INTERNAL_URL ??
            "http://localhost:3001";

        const backendUrl = new URL(
            `/tenant/locations/${encodeURIComponent(id)}`,
            apiUrl,
        );

        const response = await fetch(backendUrl, {
            method: "PATCH",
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

        if (response.status !== 200) {
            return errorResponse(502);
        }

        const data: unknown = await response.json();

        if (!isLocation(data) || data.id !== id) {
            return errorResponse(502);
        }

        return NextResponse.json(
            mapLocationResponse(data),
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
    { params }: LocationRouteContext,
) {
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

    try {
        const { id } = await params;

        if (!isValidLocationId(id))  {
            return errorResponse(400);
        }

        const apiUrl =
            process.env.API_INTERNAL_URL ??
            "http://localhost:3001";

        const backendUrl = new URL(
            `/tenant/locations/${encodeURIComponent(id)}`,
            apiUrl,
        );

        const response = await fetch(backendUrl, {
            method: "DELETE",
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
                case 409:
                    return errorResponse(response.status);

                default:
                    return errorResponse(502);
            }
        }

        if (response.status !== 204) {
            return errorResponse(502);
        }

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