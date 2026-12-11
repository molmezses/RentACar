import type {
    CreateLocationInput,
    UpdateLocationInput,
} from "@/types/location";

import {
    LOCATION_TYPES,
    LOCATION_NAME_MAX_LENGTH,
    LOCATION_ADDRESS_MAX_LENGTH,
} from "./constants";

const ALLOWED_BODY_FIELDS = [
    "name",
    "type",
    "address",
    "isActive",
    "allowsPickup",
    "allowsReturn",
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

//izin verilen alanların kontrolü
function hasOnlyAllowedFields(
    value: Record<string, unknown>,
): boolean {
    return Object.keys(value).every(
        (key) => ALLOWED_BODY_FIELDS.some(
            (field) => field === key,
        ),
    );
}

//create request oluşturma fonksiyonu
export function isCreateLocationInput(
    value: unknown,
): value is CreateLocationInput {
    if (!isRecord(value)) {
        return false;
    }

    if (!hasOnlyAllowedFields(value)) {
        return false;
    }

    if (
        typeof value.name !== "string" ||
        value.name.trim().length === 0 ||
        [...value.name.trim()].length >
            LOCATION_NAME_MAX_LENGTH
    ) {
        return false;
    }

    if (
        !LOCATION_TYPES.some(
            (type) => type === value.type,
        )
    ) {
        return false;
    }

    if (
        value.address !== undefined &&
        value.address !== null &&
        (
            typeof value.address !== "string" ||
            [...value.address.trim()].length >
                LOCATION_ADDRESS_MAX_LENGTH
        )
    ) {
        return false;
    }

    return (
        (
            value.isActive === undefined ||
            typeof value.isActive === "boolean"
        ) &&
        (
            value.allowsPickup === undefined ||
            typeof value.allowsPickup === "boolean"
        ) &&
        (
            value.allowsReturn === undefined ||
            typeof value.allowsReturn === "boolean"
        )
    );
}

export function isUpdateLocationInput(
    value: unknown,
): value is UpdateLocationInput {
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

    if (
        value.name !== undefined &&
        (
            typeof value.name !== "string" ||
            value.name.trim().length === 0 ||
            [...value.name.trim()].length >
                LOCATION_NAME_MAX_LENGTH
        )
    ) {
        return false;
    }

    if (
        value.type !== undefined &&
        !LOCATION_TYPES.some(
            (type) => type === value.type,
        )
    ) {
        return false;
    }

    if (
        value.address !== undefined &&
        value.address !== null &&
        (
            typeof value.address !== "string" ||
            [...value.address.trim()].length >
                LOCATION_ADDRESS_MAX_LENGTH
        )
    ) {
        return false;
    }

    return (
        (
            value.isActive === undefined ||
            typeof value.isActive === "boolean"
        ) &&
        (
            value.allowsPickup === undefined ||
            typeof value.allowsPickup === "boolean"
        ) &&
        (
            value.allowsReturn === undefined ||
            typeof value.allowsReturn === "boolean"
        )
    );
}