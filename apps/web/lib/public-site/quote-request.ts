import type {
    PublicQuoteRequest,
} from "@/types/public-quote";

import type {
    BookingExtraSelection,
} from "@/types/booking";

import {
    isValidLocationId,
} from "@/lib/locations/id-validation";

import {
    isValidExtraServiceId,
} from "@/lib/extra-services/id-validation";

import {
    MAX_PUBLIC_EXTRA_SELECTIONS,
    MAX_PUBLIC_EXTRA_QUANTITY,
} from "./extra-service-utils";

import {
    validateRentalDateRange,
} from "./rental-date-validation";

import { PublicApiError } from "./error-utils";

const ALLOWED_QUOTE_FIELDS = [
    "vehicleId",
    "pickupLocationId",
    "returnLocationId",
    "pickupAt",
    "returnAt",
    "extras",
];

const ALLOWED_EXTRA_FIELDS = [
    "extraServiceId",
    "quantity",
];

const ISO_DATE_TIME_PATTERN =
    /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

function isRecord(
    value: unknown,
): value is Record<string, unknown> {

    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

function isValidVehicleId(
    value: unknown,
): value is string {

    return (
        typeof value === "string" &&
        value.length >= 1 &&
        value.length <= 128 &&
        /^[a-zA-Z0-9_-]+$/.test(value)
    );
}

function parseQuoteExtras(
    value: unknown,
): BookingExtraSelection[] {

    if (
        !Array.isArray(value) ||
        value.length > MAX_PUBLIC_EXTRA_SELECTIONS
    ) {
        throw new PublicApiError(
            400,
            "VALIDATION_ERROR",
        );
    }

    const selections: BookingExtraSelection[] = [];

    const selectedIds = new Set<string>();

    const rawExtras: unknown[] = value;

    for (const extra of rawExtras) {

        if (
            !isRecord(extra) ||
            Object.keys(extra).some(
                (key) => !ALLOWED_EXTRA_FIELDS.includes(key),
            )
        ) {
            throw new PublicApiError(
                400,
                "VALIDATION_ERROR",
            );
        }

        const {
            extraServiceId,
            quantity,
        } = extra;

        if (
            !isValidExtraServiceId(extraServiceId) ||
            typeof quantity !== "number" ||
            !Number.isSafeInteger(quantity) ||
            quantity < 1 ||
            quantity > MAX_PUBLIC_EXTRA_QUANTITY ||
            selectedIds.has(extraServiceId)
        ) {
            throw new PublicApiError(
                400,
                "VALIDATION_ERROR",
            );
        }

        selectedIds.add(extraServiceId);

        selections.push({
            extraServiceId,
            quantity,
        });
    }

    return selections;
}

export function parsePublicQuoteRequest(
    value: unknown,
    nowEpochMs: number = Date.now(),
): PublicQuoteRequest {

    if (
        !isRecord(value) ||
        Object.keys(value).some(
            (key) => !ALLOWED_QUOTE_FIELDS.includes(key),
        )
    ) {
        throw new PublicApiError(
            400,
            "VALIDATION_ERROR",
        );
    }

    const {
        vehicleId,
        pickupLocationId,
        returnLocationId,
        pickupAt,
        returnAt,
        extras,
    } = value;

    if (
        !isValidVehicleId(vehicleId) ||
        !isValidLocationId(pickupLocationId) ||
        !isValidLocationId(returnLocationId) ||
        typeof pickupAt !== "string" ||
        typeof returnAt !== "string" ||
        !ISO_DATE_TIME_PATTERN.test(pickupAt) ||
        !ISO_DATE_TIME_PATTERN.test(returnAt)
    ) {
        throw new PublicApiError(
            400,
            "VALIDATION_ERROR",
        );
    }

    const dateError = validateRentalDateRange(
        pickupAt,
        returnAt,
        nowEpochMs,
    );

    if (dateError !== null) {
        throw new PublicApiError(
            400,
            "INVALID_DATE_RANGE",
        );
    }

    return {
        vehicleId,
        pickupLocationId,
        returnLocationId,
        pickupAt,
        returnAt,

        ...(extras !== undefined
            ? { extras: parseQuoteExtras(extras) }
            : {}),
    };
}