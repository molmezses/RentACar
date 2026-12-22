import type {
    PublicTenant,
    PublicLocation,
    PublicExtraService,
} from "@/types/public-catalog";

import { isValidPublicTenantSlug } from "./slug";

import {
    LOCATION_TYPES,
} from "@/lib/locations/constants";

import {
    isValidLocationId,
} from "@/lib/locations/id-validation";

import {
    EXTRA_SERVICE_PRICING_TYPES,
    EXTRA_SERVICE_CURRENCIES,
    EXTRA_SERVICE_MIN_QUANTITY,
    EXTRA_SERVICE_MAX_QUANTITY,
} from "@/lib/extra-services/constants";

import {
    isValidExtraServiceId,
} from "@/lib/extra-services/id-validation";

// Gelen verinin geçerli bir nesne olup olmadığını kontrol eder
function isRecord(
    value: unknown,
): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

// Saat diliminin kullanılabilir olup olmadığını kontrol eder
function isValidTimeZone(
    value: unknown,
): value is string {
    if (
        typeof value !== "string" ||
        !value.trim()
    ) {
        return false;
    }

    try {
        new Intl.DateTimeFormat("tr-TR", {
            timeZone: value,
        });

        return true;
    } catch {
        return false;
    }
}

// Public şirket bilgilerini doğrular
export function isPublicTenant(
    value: unknown,
): value is PublicTenant {
    if (!isRecord(value)) {
        return false;
    }

    return (
        isValidPublicTenantSlug(value.slug) &&  //slug geçerli formatta mı
        typeof value.name === "string" &&
        value.name.trim().length > 0 &&
        isValidTimeZone(value.timeZone)
    );
}

//Public lokasyon bilgilerini doğrula
export function isPublicLocation(
    value: unknown,
): value is PublicLocation {
    if (!isRecord(value)) {
        return false;
    }

    return (
        isValidLocationId(value.id) &&
        typeof value.name === "string" &&
        value.name.trim().length > 0 &&
        LOCATION_TYPES.some( //lokasyon dizisindeki en az bir eleman koşulu sağlarsa true döndürür
            (type) => type === value.type,
        ) &&
        (
            value.address === null ||
            typeof value.address === "string"
        ) &&
        typeof value.allowsPickup === "boolean" &&
        typeof value.allowsReturn === "boolean" &&
        (
            value.allowsPickup ||
            value.allowsReturn
        ) &&
        (
            value.timeZone === null ||
            isValidTimeZone(value.timeZone)
        )
    );
}

const PUBLIC_PRICE_PATTERN =
    /^(?:0|[1-9]\d{0,9})\.\d{2}$/;

//Public ek hizmet doğrulaması
export function isPublicExtraService(
    value: unknown,
): value is PublicExtraService {
    if (!isRecord(value)) {
        return false;
    }

    return (
        isValidExtraServiceId(value.id) &&
        typeof value.name === "string" &&
        value.name.trim().length > 0 &&
        (
            value.description === null ||
            typeof value.description === "string"
        ) &&
        EXTRA_SERVICE_PRICING_TYPES.some(
            (type) => type === value.pricingType,
        ) &&
        typeof value.price === "string" &&
        PUBLIC_PRICE_PATTERN.test(value.price) &&
        EXTRA_SERVICE_CURRENCIES.some(
            (currency) => currency === value.currency,
        ) &&
        typeof value.maxQuantity === "number" &&
        Number.isInteger(value.maxQuantity) &&
        value.maxQuantity >= EXTRA_SERVICE_MIN_QUANTITY &&
        value.maxQuantity <= EXTRA_SERVICE_MAX_QUANTITY
    );
}

//Liste yanıtlarını doğrulama
export function isPublicLocationList(
    value: unknown,
): value is PublicLocation[] {
    return (
        Array.isArray(value) &&
        value.every(isPublicLocation)
    );
}

export function isPublicExtraServiceList(
    value: unknown,
): value is PublicExtraService[] {
    return (
        Array.isArray(value) &&
        value.every(isPublicExtraService)
    );
}