//Backendden dönen veri beklediğimiz yapıda mı
import type {
    ExtraService,
    ExtraServicePagination,
    ExtraServiceListResponse,
} from "@/types/extra-service";

import {
    EXTRA_SERVICE_PRICING_TYPES,
    EXTRA_SERVICE_CURRENCIES,
    EXTRA_SERVICE_PRICE_PATTERN,
    EXTRA_SERVICE_MIN_QUANTITY,
    EXTRA_SERVICE_MAX_QUANTITY,
} from "./constants";

function isRecord(
    value: unknown,
): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

export function isExtraService(
    value: unknown,
): value is ExtraService {
    if (!isRecord(value)) {
        return false;
    }

    return (
        typeof value.id === "string" &&
        value.id.length > 0 &&
        typeof value.name === "string" &&
        (
            value.description === null ||
            typeof value.description === "string"
        ) &&
        EXTRA_SERVICE_PRICING_TYPES.some(
            (type) => type === value.pricingType,
        ) &&
        typeof value.price === "string" &&
        EXTRA_SERVICE_PRICE_PATTERN.test(value.price) &&
        value.price.split(".")[1]?.length === 2 &&
        EXTRA_SERVICE_CURRENCIES.some(
            (currency) => currency === value.currency,
        ) &&
        typeof value.maxQuantity === "number" &&
        Number.isInteger(value.maxQuantity) &&
        value.maxQuantity >= EXTRA_SERVICE_MIN_QUANTITY &&
        value.maxQuantity <= EXTRA_SERVICE_MAX_QUANTITY &&
        typeof value.isActive === "boolean" &&
        typeof value.createdAt === "string" &&
        typeof value.updatedAt === "string"
    );
}

function isExtraServicePagination(
    value: unknown,
): value is ExtraServicePagination {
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

export function isExtraServiceListResponse(
    value: unknown,
): value is ExtraServiceListResponse {
    if (!isRecord(value)) {
        return false;
    }

    return (
        Array.isArray(value.items) &&
        value.items.every(isExtraService) &&
        isExtraServicePagination(value.pagination)
    );
}