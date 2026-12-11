import type {
    Location,
    LocationFormValues,
    CreateLocationInput,
    UpdateLocationInput,
} from "@/types/location";

export const DEFAULT_LOCATION_FORM_VALUES: Readonly<LocationFormValues> = {
    name: "",
    type: "BRANCH",
    address: "",
    isActive: true,
    allowsPickup: true,
    allowsReturn: true,
};

//Backend verisini form verilerine dönüştürme - Düzenleme ekranında kullanılır
export function locationToFormValues(
    location: Location,
): LocationFormValues {
    return {
        name: location.name,
        type: location.type,
        address: location.address ?? "",
        isActive: location.isActive,
        allowsPickup: location.allowsPickup,
        allowsReturn: location.allowsReturn,
    };
}

//Form değerlerini create request'e dönüştürme
export function formValuesToCreateInput(
    values: LocationFormValues,
): CreateLocationInput {
    return {
        name: values.name.trim(),
        type: values.type,
        address: values.address.trim() || null,
        isActive: values.isActive,
        allowsPickup: values.allowsPickup,
        allowsReturn: values.allowsReturn,
    };
}

//Sadece değiştirilen alanları güncelleme
export function getLocationUpdateInput(
    original: Location,
    values: LocationFormValues,
): UpdateLocationInput {
    const current = formValuesToCreateInput(values);

    const update: UpdateLocationInput = {};

    if (current.name !== original.name) {
        update.name = current.name;
    }

    if (current.type !== original.type) {
        update.type = current.type;
    }

    if (current.address !== original.address) {
        update.address = current.address;
    }

    if (current.isActive !== original.isActive) {
        update.isActive = current.isActive;
    }

    if (current.allowsPickup !== original.allowsPickup) {
        update.allowsPickup = current.allowsPickup;
    }

    if (current.allowsReturn !== original.allowsReturn) {
        update.allowsReturn = current.allowsReturn;
    }

    return update;
}