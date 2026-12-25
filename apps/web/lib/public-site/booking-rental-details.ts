import { Temporal } from "@js-temporal/polyfill";

import type {
    BookingRentalDetails,
} from "@/types/booking";

import type {
    PublicLocation,
} from "@/types/public-catalog";

import type {
    PublicAvailabilityQuery,
    RentalDetailsFormValues,
} from "@/types/public-availability";

import {
    getPickupLocations,
    getReturnLocations,
} from "./location-utils";

import {
    getLocationTimeZone,
} from "./date-time-utils";

//ISO tarihini yerel tarih formatına dönüştürme
function restoreLocalDateTime(
    dateTime: string | null, //BookingState içerisinde saklanan ISO tarihi
    location: PublicLocation | undefined, //Seçilen alış veya iade lokasyonu
    tenantTimeZone: string, //Şirketin varsayılan saat dilimi
): string {
    if (dateTime === null || location === undefined) {
        return "";
    }

    try {
        const timeZone = getLocationTimeZone(
            location,
            tenantTimeZone,
        );

        return Temporal.Instant
            .from(dateTime)
            .toZonedDateTimeISO(timeZone)
            .toPlainDateTime()
            .toString({
                smallestUnit: "minute",
            });
    } catch {
        return "";
    }
}

//BookingState bilgilerini forma aktarmak
export function restoreRentalDetailsFormValues(
    details: BookingRentalDetails, //BookingState içerisinde saklanan kiralama bilgileri
    locations: PublicLocation[], //Şirketin güncel public lokasyon listesi
    tenantTimeZone: string, //Şirketin varsayılan saat dilimi
): RentalDetailsFormValues {
    //Alış-Bırakış lokasyonları filtreleme
    //Aktif değilse forma eklemeyeceğiz
    const pickupLocation = getPickupLocations(
        locations,
    ).find(
        (location) =>
            location.id === details.pickupLocationId,
    );

    const returnLocation = getReturnLocations(
        locations,
    ).find(
        (location) =>
            location.id === details.returnLocationId,
    );

    return {
        pickupLocationId: pickupLocation?.id ?? "",
        returnLocationId: returnLocation?.id ?? "",

        pickupAtLocal: restoreLocalDateTime(
            details.pickupAt,
            pickupLocation,
            tenantTimeZone,
        ),

        returnAtLocal: restoreLocalDateTime(
            details.returnAt,
            returnLocation,
            tenantTimeZone,
        ),
    };
}

//Doğrulanmış sorguyu BookingState bilgisine dönüştürme
export function toBookingRentalDetails(
    query: PublicAvailabilityQuery | null,
): BookingRentalDetails {
    if (query === null) {
        return {
            pickupLocationId: null,
            returnLocationId: null,
            pickupAt: null,
            returnAt: null,
        };
    }

    return {
        pickupLocationId: query.pickupLocationId,
        returnLocationId: query.returnLocationId,
        pickupAt: query.pickupAt,
        returnAt: query.returnAt,
    };
}