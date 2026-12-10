//Enum ve Görüntüleme değerleri
import type { LocationType } from "@/types/location";

export const LOCATION_TYPE_LABELS: Readonly<
    Record<LocationType, string>
> = {
    BRANCH: "Şube",
    AIRPORT: "Havalimanı",
    HOTEL: "Otel",
    OTHER: "Diğer",
};

export const LOCATION_TYPES = [
    "BRANCH",
    "AIRPORT",
    "HOTEL",
    "OTHER",
] as const satisfies readonly LocationType[];

export const LOCATION_NAME_MAX_LENGTH = 120;

export const LOCATION_ADDRESS_MAX_LENGTH = 500;

export const LOCATION_SEARCH_MAX_LENGTH = 100;

export const LOCATION_DEFAULT_PAGE_SIZE = 20;