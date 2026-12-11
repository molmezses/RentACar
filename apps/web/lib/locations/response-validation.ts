import type {
    Location,
    LocationPagination,
    LocationListResponse,
} from "@/types/location";

import { LOCATION_TYPES } from "./constants";

function isRecord(
    value: unknown,
): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

export function isLocation(
    value: unknown,
): value is Location {
    if (!isRecord(value)) {
        return false;
    }

    return (
        typeof value.id === "string" &&
        value.id.length > 0 &&
        typeof value.name === "string" &&
        LOCATION_TYPES.some(
            (type) => type === value.type,
        ) &&
        (
            value.address === null ||
            typeof value.address === "string"
        ) &&
        typeof value.isActive === "boolean" &&
        typeof value.allowsPickup === "boolean" &&
        typeof value.allowsReturn === "boolean" &&
        typeof value.createdAt === "string" &&
        typeof value.updatedAt === "string"
    );
}

function isLocationPagination(
    value: unknown,
): value is LocationPagination {
    if (!isRecord(value)) {
        return false;
    }

    return (
        typeof value.page === "number" &&
        Number.isInteger(value.page) &&
        value.page >= 1 &&
        typeof value.limit === "number" &&
        Number.isInteger(value.limit) &&
        value.limit >= 1 &&
        typeof value.total === "number" &&
        Number.isInteger(value.total) &&
        value.total >= 0 &&
        typeof value.totalPages === "number" &&
        Number.isInteger(value.totalPages) &&
        value.totalPages >= 0
    );
}

export function isLocationListResponse(
    value: unknown,
): value is LocationListResponse {
    if (!isRecord(value)) {
        return false;
    }

    return (
        Array.isArray(value.items) &&
        value.items.every(isLocation) &&
        isLocationPagination(value.pagination)
    );
}