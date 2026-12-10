import type {
    Location,
    LocationListQuery,
    LocationListResponse,
    CreateLocationInput,
    UpdateLocationInput,
} from "@/types/location";

import {
    LocationApiError,
    getLocationErrorMessage,
} from "./error-utils";

import {
    isLocation,
    isLocationListResponse,
} from "./response-validation";

import {
    mapLocationResponse,
    mapLocationListResponse,
} from "./response-mapper";

import { isValidLocationId } from "./id-validation";

const BASE_URL = "/api/tenant/locations";

type LocationRequestOptions = {
    method: "GET" | "POST" | "PATCH" | "DELETE";
    body?: CreateLocationInput | UpdateLocationInput;
    signal?: AbortSignal;
};

function buildLocationListUrl(
    query: LocationListQuery = {},
): string {
    const params = new URLSearchParams();

    if (query.page !== undefined) {
        params.set("page", String(query.page));
    }

    if (query.limit !== undefined) {
        params.set("limit", String(query.limit));
    }

    if (query.search !== undefined) {
        const search = query.search.trim();

        if (search.length > 0) {
            params.set("search", search);
        }
    }

    if (query.type !== undefined) {
        params.set("type", query.type);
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

    const queryString = params.toString();

    return queryString
        ? `${BASE_URL}?${queryString}`
        : BASE_URL;
}

function buildLocationDetailUrl(
    id: string,
): string {
    if (!isValidLocationId(id)) {
        throw new LocationApiError(
            "Geçersiz lokasyon kimliği.",
            400,
        );
    }

    return `${BASE_URL}/${encodeURIComponent(id)}`;
}

async function requestLocation(
    url: string,
    options: LocationRequestOptions,
): Promise<Response> {
    const headers: Record<string, string> = {
        Accept: "application/json",
    };

    if (options.body !== undefined) {
        headers["Content-Type"] = "application/json";
    }

    let response: Response;

    try {
        response = await fetch(url, {
            method: options.method,
            headers,
            body:
                options.body !== undefined
                    ? JSON.stringify(options.body)
                    : undefined,
            credentials: "same-origin",
            cache: "no-store",
            redirect: "error",
            signal: options.signal,
        });
    } catch (error) {
        if (
            options.signal?.aborted ||
            (
                error instanceof Error &&
                error.name === "AbortError"
            )
        ) {
            throw error;
        }

        throw new LocationApiError(
            getLocationErrorMessage(0),
            0,
        );
    }

    if (!response.ok) {
        throw new LocationApiError(
            getLocationErrorMessage(response.status),
            response.status,
        );
    }

    return response;
}

function invalidResponseError(): LocationApiError {
    return new LocationApiError(
        getLocationErrorMessage(502),
        502,
    );
}

async function readResponseJson(
    response: Response,
    expectedStatus: number,
    signal?: AbortSignal,
): Promise<unknown> {
    if (response.status !== expectedStatus) {
        throw invalidResponseError();
    }

    try {
        const data: unknown = await response.json();

        return data;
    } catch (error) {
        if (
            signal?.aborted ||
            (
                error instanceof Error &&
                error.name === "AbortError"
            )
        ) {
            throw error;
        }

        throw invalidResponseError();
    }
}

async function readLocationResponse(
    response: Response,
    expectedStatus: number,
    signal?: AbortSignal,
    expectedId?: string,
): Promise<Location> {
    const data = await readResponseJson(
        response,
        expectedStatus,
        signal,
    );

    if (!isLocation(data)) {
        throw invalidResponseError();
    }

    if (
        expectedId !== undefined &&
        data.id !== expectedId
    ) {
        throw invalidResponseError();
    }

    return mapLocationResponse(data);
}

export async function fetchLocations(
    query: LocationListQuery = {},
    signal?: AbortSignal,
): Promise<LocationListResponse> {
    const response = await requestLocation(
        buildLocationListUrl(query),
        {
            method: "GET",
            signal,
        },
    );

    const data = await readResponseJson(
        response,
        200,
        signal,
    );

    if (!isLocationListResponse(data)) {
        throw invalidResponseError();
    }

    return mapLocationListResponse(data);
}

export async function fetchLocationById(
    id: string,
    signal?: AbortSignal,
): Promise<Location> {
    const response = await requestLocation(
        buildLocationDetailUrl(id),
        {
            method: "GET",
            signal,
        },
    );

    return readLocationResponse(
        response,
        200,
        signal,
        id,
    );
}

export async function createLocation(
    input: CreateLocationInput,
    signal?: AbortSignal,
): Promise<Location> {
    const response = await requestLocation(
        BASE_URL,
        {
            method: "POST",
            body: input,
            signal,
        },
    );

    return readLocationResponse(
        response,
        201,
        signal,
    );
}

export async function updateLocation(
    id: string,
    input: UpdateLocationInput,
    signal?: AbortSignal,
): Promise<Location> {
    const response = await requestLocation(
        buildLocationDetailUrl(id),
        {
            method: "PATCH",
            body: input,
            signal,
        },
    );

    return readLocationResponse(
        response,
        200,
        signal,
        id,
    );
}

export async function deleteLocation(
    id: string,
    signal?: AbortSignal,
): Promise<void> {
    const response = await requestLocation(
        buildLocationDetailUrl(id),
        {
            method: "DELETE",
            signal,
        },
    );

    if (response.status !== 204) {
        throw invalidResponseError();
    }
}