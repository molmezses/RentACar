import type {
    PublicAvailabilityQuery,
} from "@/types/public-availability";

import {
    isValidLocationId,
} from "@/lib/locations/id-validation";

import { PublicApiError } from "./error-utils";

//Backende gönderilmesine izin verilen query parametreleri
const ALLOWED_QUERY_PARAMS = [
    "pickupLocationId",
    "returnLocationId",
    "pickupAt",
    "returnAt",
    "page",
    "limit",
];

//ISO tarih format kontrolü
const ISO_DATE_TIME_PATTERN =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

//URL içinden alınan sayfa ve limit değerlerini stringden numbera dönüştürme
function parsePaginationValue(
    value: string | null,
    defaultValue: number,
): number {

    if (value === null) {
        return defaultValue;
    }

    if (!/^[1-9]\d*$/.test(value)) {
        throw new PublicApiError(400, "VALIDATION_ERROR");
    }

    //Number:verilen değeri sayısal değere  dönüştürür
    const parsed = Number(value);

    //dönüştürdüğümüz sayı javascriptte güvenli şekilde temsil edilebilen bir sayı mı
    if (!Number.isSafeInteger(parsed)) {
        throw new PublicApiError(400, "VALIDATION_ERROR");
    }

    return parsed;
}

//BFF'ye gelen query parametrelerinin tamamını kontrol eder
//Geçerli parametreleri TypeScript tipimize uygun bir nesne olarak döndürür
export function parsePublicAvailabilityQuery(
    searchParams: URLSearchParams,
): PublicAvailabilityQuery {

    //URL içerisinde bulunan parametrelerin isimlerini tek tek dolaş allowed query params dizisi bu değerleri içeriyor mu kontrol et
    for (const key of searchParams.keys()) {
        if (
            !ALLOWED_QUERY_PARAMS.includes(key) ||
            searchParams.getAll(key).length !== 1
        ) {
            //Parametre adı izin verilen dizide bulunmuyorsa isteği reddet
            throw new PublicApiError(400, "VALIDATION_ERROR");
        }
    }

    const pickupLocationId =
        searchParams.get("pickupLocationId");

    const returnLocationId =
        searchParams.get("returnLocationId");

    const pickupAt = searchParams.get("pickupAt");
    const returnAt = searchParams.get("returnAt");

    //lokasyon doğrulaması
    if (
        !isValidLocationId(pickupLocationId) ||
        !isValidLocationId(returnLocationId)
    ) {
        throw new PublicApiError(400, "VALIDATION_ERROR");
    }

    if (
        pickupAt === null ||
        returnAt === null ||
        pickupAt.trim() !== pickupAt ||
        returnAt.trim() !== returnAt ||
        !ISO_DATE_TIME_PATTERN.test(pickupAt) ||
        !ISO_DATE_TIME_PATTERN.test(returnAt)
    ) {
        throw new PublicApiError(400, "VALIDATION_ERROR");
    }

    const page = parsePaginationValue(
        searchParams.get("page"),
        1,
    );

    const limit = parsePaginationValue(
        searchParams.get("limit"),
        20,
    );

    const offset = (page - 1) * limit;

    if (
        limit > 50 ||
        !Number.isSafeInteger(offset) ||
        offset > 1000
    ) {
        throw new PublicApiError(400, "VALIDATION_ERROR");
    }

    return {
        pickupLocationId,
        returnLocationId,
        pickupAt,
        returnAt,
        page,
        limit,
    };
}

//Kendisine gönderilen PublicAvailabilityQuery tipindeki nesneyi URL query parametrelerine döndürür
export function createPublicAvailabilitySearchParams(
    query: PublicAvailabilityQuery,
): URLSearchParams {

    //Bu nesne query parametrelerini yönetmemizi ve gerektiğinde URL formatına çevirmemizi sağlar
    const searchParams = new URLSearchParams({
        pickupLocationId: query.pickupLocationId,
        returnLocationId: query.returnLocationId,
        pickupAt: query.pickupAt,
        returnAt: query.returnAt,
    });

    if (query.page !== undefined) {
        searchParams.set("page", String(query.page));
    }

    if (query.limit !== undefined) {
        searchParams.set("limit", String(query.limit));
    }

    return searchParams;
}