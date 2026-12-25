import type {
    PublicAvailabilityQuery,
    RentalDetailsFormValues,
    RentalDetailsFormErrors,
} from "@/types/public-availability";

import type {
    PublicLocation,
} from "@/types/public-catalog";

import {
    getPickupLocations,
    getReturnLocations,
} from "./location-utils";

import {
    getLocationTimeZone,
    toIsoDateTimeWithOffset,
} from "./date-time-utils";

import {
    validateRentalDateRange,
} from "./rental-date-validation";

type RentalDetailsPreparation = {
    query: PublicAvailabilityQuery | null;
    errors: RentalDetailsFormErrors;
};

//Müşterinin formda seçtiği bilgileri alır, gerekli kontrolleri gerçekleştirir,
// tarihleri doğru timezone bilgileriyle dönüştürür ve
// backend'e gönderilebilecek geçerli bir availability query nesnesi oluşturur.
export function prepareAvailabilityQuery(
    values: RentalDetailsFormValues, //müşterinin form üzerinde seçtiği değerler
    locations: PublicLocation[], //tenanta ait public lokasyonlar
    tenantTimeZone: string, //lokasyon timeZoneu yoksa kullanılacak tenantTimeZoneu
    nowEpochMs: number = Date.now(), //Geçmiş tarih kontrolünde kullanılacak referans zaman
): RentalDetailsPreparation {

    //Boş hata nesnesi oluşturduk
    const errors: RentalDetailsFormErrors = {};

    //Alış yapılabilen lokasyonları dizi olarak döndürür ve bu diziden müşterinin seçtiği lokasyonu buluruz
    const pickupLocation = getPickupLocations(locations)
        .find((location) =>
            location.id === values.pickupLocationId,
        );

    //Bırakış yapılabilen lokasyonları dizi olarak döndürür ve bu diziden müşterinin seçtiği lokasyonu buluruz
    const returnLocation = getReturnLocations(locations)
        .find((location) =>
            location.id === values.returnLocationId,
        );

    //bir hata olursa ilgili form alanına hata mesajını atarız
    if (!pickupLocation) {
        errors.pickupLocationId =
            "Geçerli bir alış lokasyonu seçiniz.";
    }

    if (!returnLocation) {
        errors.returnLocationId =
            "Geçerli bir iade lokasyonu seçiniz.";
    }

    let pickupAt: string | null = null;
    let returnAt: string | null = null;

    if (!values.pickupAtLocal) {
        errors.pickupAtLocal =
            "Alış tarihi ve saatini seçiniz.";

    } else if (pickupLocation) {

        try {
            //TimeZone dönüşümü
            pickupAt = toIsoDateTimeWithOffset(
                values.pickupAtLocal,
                getLocationTimeZone(
                    pickupLocation,
                    tenantTimeZone,
                ),
            );

        } catch {
            errors.pickupAtLocal =
                "Geçerli ve belirsiz olmayan bir alış saati seçiniz.";
        }
    }

    if (!values.returnAtLocal) {
        errors.returnAtLocal =
            "İade tarihi ve saatini seçiniz.";

    } else if (returnLocation) {

        try {
            returnAt = toIsoDateTimeWithOffset(
                values.returnAtLocal,
                getLocationTimeZone(
                    returnLocation,
                    tenantTimeZone,
                ),
            );

        } catch {
            errors.returnAtLocal =
                "Geçerli ve belirsiz olmayan bir iade saati seçiniz.";
        }
    }

    if (
        !pickupLocation ||
        !returnLocation ||
        pickupAt === null ||
        returnAt === null
    ) {
        return {
            query: null,
            errors,
        };
    }

    //Tarih aralığı kontrolü
    const rangeError = validateRentalDateRange(
        pickupAt,
        returnAt,
        nowEpochMs,
    );

    switch (rangeError) {

        case "PICKUP_IN_PAST":
            errors.pickupAtLocal =
                "Alış tarihi geçmişte olamaz.";
            break;

        case "RETURN_NOT_AFTER_PICKUP":
            errors.returnAtLocal =
                "İade tarihi alış tarihinden sonra olmalıdır.";
            break;

        case "MAX_DURATION_EXCEEDED":
            errors.returnAtLocal =
                "Kiralama süresi 90 günü aşamaz.";
            break;

        case "INVALID_DATE_TIME":
            errors.returnAtLocal =
                "Geçerli bir tarih aralığı seçiniz.";
            break;
    }

    //Object.keys() nesnenin kendi enumerable string özellik isimlerini bir dizi olarak döndürür
    if (Object.keys(errors).length > 0) {
        //Veriler geçersizse
        return {
            query: null,
            errors,
        };
    }

    //Veriler geçerliyse
    return {
        query: {
            pickupLocationId: pickupLocation.id,
            returnLocationId: returnLocation.id,
            pickupAt,
            returnAt,
        },
        errors,
    };
}