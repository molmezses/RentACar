//Backende gönderilecek veri geçerli mi
import type {
    CreateExtraServiceInput,
    UpdateExtraServiceInput,
} from "@/types/extra-service";

import {
    EXTRA_SERVICE_PRICING_TYPES,
    EXTRA_SERVICE_CURRENCIES,
    EXTRA_SERVICE_NAME_MAX_LENGTH,
    EXTRA_SERVICE_DESCRIPTION_MAX_LENGTH,
    EXTRA_SERVICE_PRICE_PATTERN,
    EXTRA_SERVICE_MIN_QUANTITY,
    EXTRA_SERVICE_MAX_QUANTITY,
} from "./constants";

const ALLOWED_BODY_FIELDS = [
    "name",
    "description",
    "pricingType",
    "price",
    "currency",
    "maxQuantity",
    "isActive",
] as const;

function isRecord(
    value: unknown,
): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

function hasOnlyAllowedFields(
    value: Record<string, unknown>,
): boolean {
    return Object.keys(value).every(
        (key) => ALLOWED_BODY_FIELDS.some(
            (field) => field === key,
        ),
    );
}

function isValidName(value: unknown): boolean {
    return (
        typeof value === "string" &&
        value.trim().length > 0 &&
        [...value.trim()].length <=
            EXTRA_SERVICE_NAME_MAX_LENGTH
    );
}

function isValidPricingType(value: unknown): boolean {
    return EXTRA_SERVICE_PRICING_TYPES.some(
        (type) => type === value,
    );
}

function isValidPrice(value: unknown): boolean {
    return (
        typeof value === "string" &&
        EXTRA_SERVICE_PRICE_PATTERN.test(value)
    );
}

function isValidCurrency(value: unknown): boolean {
    return EXTRA_SERVICE_CURRENCIES.some(
        (currency) => currency === value,
    );
}

//Ortak opsiyonel alan kontrolü
function hasValidOptionalFields(
    value: Record<string, unknown>,
): boolean {
    return (
        (
            value.description === undefined ||
            value.description === null ||
            (
                typeof value.description === "string" &&
                [...value.description.trim()].length <=
                    EXTRA_SERVICE_DESCRIPTION_MAX_LENGTH
            )
        ) &&
        (
            value.maxQuantity === undefined ||
            (
                typeof value.maxQuantity === "number" &&
                Number.isInteger(value.maxQuantity) &&
                value.maxQuantity >=
                    EXTRA_SERVICE_MIN_QUANTITY &&
                value.maxQuantity <=
                    EXTRA_SERVICE_MAX_QUANTITY
            )
        ) &&
        (
            value.isActive === undefined ||
            typeof value.isActive === "boolean"
        )
    );
}

//POST isteği için
export function isCreateExtraServiceInput(
    value: unknown,
): value is CreateExtraServiceInput {
    if (!isRecord(value)) {
        return false;
    }

    if (!hasOnlyAllowedFields(value)) {
        return false;
    }

    return (
        isValidName(value.name) &&
        isValidPricingType(value.pricingType) &&
        isValidPrice(value.price) &&
        isValidCurrency(value.currency) &&
        hasValidOptionalFields(value)
    );
}

//PATCH isteği için
export function isUpdateExtraServiceInput(
    value: unknown,
): value is UpdateExtraServiceInput {
    if (!isRecord(value)) {
        return false;
    }

    if (!hasOnlyAllowedFields(value)) {
        return false;
    }

    if (!Object.values(value).some(
        (field) => field !== undefined,
    )) {
        return false;
    }

    return (
        (
            value.name === undefined ||
            isValidName(value.name)
        ) &&
        (
            value.pricingType === undefined ||
            isValidPricingType(value.pricingType)
        ) &&
        (
            value.price === undefined ||
            isValidPrice(value.price)
        ) &&
        (
            value.currency === undefined ||
            isValidCurrency(value.currency)
        ) &&
        hasValidOptionalFields(value)
    );
}