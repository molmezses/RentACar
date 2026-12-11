import type { LocationFormValues } from "@/types/location";

import {
    LOCATION_TYPES,
    LOCATION_NAME_MAX_LENGTH,
    LOCATION_ADDRESS_MAX_LENGTH,
} from "./constants";

export type LocationValidationErrors = Partial<
    Record<keyof LocationFormValues, string>
>;

export function validateLocationForm(
    values: LocationFormValues,
): LocationValidationErrors {
    const errors: LocationValidationErrors = {};

    const name = values.name.trim();
    const address = values.address.trim();

    if (!name) {
        errors.name = "Lokasyon adı zorunludur.";
    } else if ([...name].length > LOCATION_NAME_MAX_LENGTH) {
        errors.name =
            `Lokasyon adı en fazla ${LOCATION_NAME_MAX_LENGTH} karakter olabilir.`;
    }

    if (!LOCATION_TYPES.includes(values.type)) {
        errors.type = "Geçerli bir lokasyon türü seçiniz.";
    }

    if ([...address].length > LOCATION_ADDRESS_MAX_LENGTH) {
        errors.address =
            `Adres en fazla ${LOCATION_ADDRESS_MAX_LENGTH} karakter olabilir.`;
    }

    return errors;
}