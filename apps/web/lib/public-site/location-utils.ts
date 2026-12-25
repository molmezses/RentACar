import type { PublicLocation } from "@/types/public-catalog";

//lokasyonlardan allowsPickup değeri true olanları bulur ve dizi olarak döndürür
export function getPickupLocations(
    locations: PublicLocation[],
): PublicLocation[] {
    return locations.filter(
        (location) => location.allowsPickup,
    );
}

//lokasyonlardan araç bırakılabilecek lokasyonları/allowsReturn değeri true olanları bulur ve bir dizi olarak döndürür
export function getReturnLocations(
    locations: PublicLocation[],
): PublicLocation[] {
    return locations.filter(
        (location) => location.allowsReturn,
    );
}