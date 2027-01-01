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

import type {
    VehicleCategory,
    Transmission,
    FuelType,
    VehicleCurrency,
} from "@/types/vehicle";

import type {
    PublicAvailableVehicle,
    PublicAvailabilityPagination,
    PublicAvailabilityResponse,
} from "@/types/public-availability";

import type {
    PublicQuoteResponse,
} from "@/types/public-quote";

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

//Kabul edilen araç türleri
const PUBLIC_VEHICLE_CATEGORIES: readonly VehicleCategory[] = [
    "ECONOMY",
    "COMPACT",
    "SEDAN",
    "SUV",
    "LUXURY",
    "VAN",
    "OTHER",
];

//Kabul edilen vites türleri
const PUBLIC_VEHICLE_TRANSMISSIONS: readonly Transmission[] = [
    "MANUAL",
    "AUTOMATIC",
];

//Kabul edilen yakıt türleri
const PUBLIC_VEHICLE_FUEL_TYPES: readonly FuelType[] = [
    "PETROL",
    "DIESEL",
    "HYBRID",
    "ELECTRIC",
    "LPG",
    "OTHER",
];

//Public araç fiyatlarında kabul edilen para birimleri
const PUBLIC_VEHICLE_CURRENCIES: readonly VehicleCurrency[] = [
    "TRY",
    "USD",
    "EUR",
];

//Kendine gönderilen veri gerçek bir PublicAvailableVehicle nesnesi mi bunu kontrol eder
export function isPublicAvailableVehicle(
    value: unknown,
): value is PublicAvailableVehicle {

    //Gelen değerin null olmayan ve dizi olmayan bir nesne olup olmadığını kontrol eder
    if (!isRecord(value)) {
        return false;
    }

    return (
        typeof value.id === "string" &&
        value.id.trim().length > 0 &&

        typeof value.make === "string" &&
        value.make.trim().length > 0 &&

        typeof value.model === "string" &&
        value.model.trim().length > 0 &&

        typeof value.modelYear === "number" &&
        Number.isSafeInteger(value.modelYear) &&  //güvenli şekilde temsil edilebilen bir sayı mı
        value.modelYear > 0 &&

        //Gelen araç kategorisi kabul ettiğimiz değerlerden biri mi
        PUBLIC_VEHICLE_CATEGORIES.some(
            (category) => category === value.category,
        ) &&

        //Gelen vites türleri kabul ettiğimiz değerlerden biri mi
        PUBLIC_VEHICLE_TRANSMISSIONS.some(
            (transmission) => transmission === value.transmission,
        ) &&

        //Gelen yakıt türleri kabul ettiğimiz değerlerden biri mi
        PUBLIC_VEHICLE_FUEL_TYPES.some(
            (fuelType) => fuelType === value.fuelType,
        ) &&

        typeof value.seatCount === "number" &&
        Number.isSafeInteger(value.seatCount) &&
        value.seatCount > 0 &&

        //Günlük fiyat Decimal string biçiminde olmalı
        typeof value.dailyPrice === "string" &&
        PUBLIC_PRICE_PATTERN.test(value.dailyPrice) &&

        PUBLIC_VEHICLE_CURRENCIES.some(
            (currency) => currency === value.currency,
        ) &&

        //Klima var-yok-bilinmiyor
        (
            value.hasAirConditioning === null ||
            typeof value.hasAirConditioning === "boolean"
        )
    );
}

const MAX_AVAILABILITY_LIMIT = 50;
const MAX_AVAILABILITY_OFFSET = 1000;

//Fonksiyonun kendisine gönderilen pagination nesnesi backend sözleşmesine uygun mu
export function isPublicAvailabilityPagination(
    value: unknown,
): value is PublicAvailabilityPagination {

    if (!isRecord(value)) {
        return false;
    }

    //object destructuring
    const { page, limit, hasNextPage } = value;

    if (
        typeof page !== "number" ||
        !Number.isSafeInteger(page) ||  //sayfa değeri güvenli bir tam sayı değil
        page < 1 ||

        typeof limit !== "number" ||
        !Number.isSafeInteger(limit) ||
        limit < 1 ||
        limit > MAX_AVAILABILITY_LIMIT ||

        typeof hasNextPage !== "boolean"
    ) {
        return false;
    }

    //veritabanından araç getirilirken başlangıçta kaç kayıt atlanacak
    const offset = (page - 1) * limit;

    return (
        Number.isSafeInteger(offset) &&
        offset <= MAX_AVAILABILITY_OFFSET
    );
}

//Backendden gelen availibility responseun tamamını doğrular
export function isPublicAvailabilityResponse(
    value: unknown,
): value is PublicAvailabilityResponse {
    //nesne kontrolü
    if (!isRecord(value)) {
        return false;
    }

    const { items, pagination } = value;

    if (
        !Array.isArray(items) ||  //gönderilen değer dizi mi
        !items.every(isPublicAvailableVehicle) || //dizini tüm elemanları verilen koşulu sağlıyor mu
        !isPublicAvailabilityPagination(pagination)  //pagination kontrolü
    ) {
        return false;
    }

    //araç sayısı - limit karşılaştırması
    if (items.length > pagination.limit) {
        return false;
    }

    //sonraki sayfa tutarlılık kontrolü
    if (
        pagination.hasNextPage &&
        items.length !== pagination.limit
    ) {
        return false;
    }

    return true;
}

const MAX_QUOTE_RENTAL_DAYS = 90;

const MAX_QUOTE_TOKEN_LENGTH = 8192;

//Quote token kontrolü
const QUOTE_TOKEN_PATTERN =
    /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

//Gönderilen değer backendin parasal veri sözleşmesine uygun mu
function isPublicQuoteMoney(
    value: unknown,
): value is string {

    return (
        typeof value === "string" &&
        PUBLIC_PRICE_PATTERN.test(value)
    );
}

//Parasal değeri en küçük para birimi cinsine dönüştürüyoruz
function toMinorUnits(
    value: string,
): bigint {

    return BigInt(
        value.replace(".", ""),
    );
}

//Gerekli alanların geçerli olup olmadığını kontrol eder
export function isPublicQuoteResponse(
    value: unknown,
): value is PublicQuoteResponse {

    if (!isRecord(value)) {
        return false;
    }

    const {
        rentalDays,
        dailyPrice,
        vehicleTotal,
        extrasTotal,
        rentalTotal,
        depositAmount,
        currency,
        quoteToken,
    } = value;

    if (
        typeof rentalDays !== "number" ||
        !Number.isSafeInteger(rentalDays) ||
        rentalDays < 1 ||
        rentalDays > MAX_QUOTE_RENTAL_DAYS
    ) {
        return false;
    }

    if (
        !isPublicQuoteMoney(dailyPrice) ||
        !isPublicQuoteMoney(vehicleTotal) ||
        !isPublicQuoteMoney(extrasTotal) ||
        !isPublicQuoteMoney(rentalTotal)
    ) {
        return false;
    }

    if (
        depositAmount !== null &&
        !isPublicQuoteMoney(depositAmount)
    ) {
        return false;
    }

    if (
        !PUBLIC_VEHICLE_CURRENCIES.some(
            (item) => item === currency,
        )
    ) {
        return false;
    }

    if (
        typeof quoteToken !== "string" ||
        quoteToken.length > MAX_QUOTE_TOKEN_LENGTH ||
        !QUOTE_TOKEN_PATTERN.test(quoteToken)
    ) {
        return false;
    }

    const dailyPriceMinor =
        toMinorUnits(dailyPrice);

    const vehicleTotalMinor =
        toMinorUnits(vehicleTotal);

    const extrasTotalMinor =
        toMinorUnits(extrasTotal);

    const rentalTotalMinor =
        toMinorUnits(rentalTotal);

    if (
        dailyPriceMinor * BigInt(rentalDays) !==
        vehicleTotalMinor
    ) {
        return false;
    }
    //Fiyat tutarlılığını kontrol ediyoruz
    if (
        vehicleTotalMinor + extrasTotalMinor !==
        rentalTotalMinor
    ) {
        return false;
    }

    return true;
}