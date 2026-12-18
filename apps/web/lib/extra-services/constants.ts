import type { ExtraServicePricingType } from "@/types/extra-service";
import type { VehicleCurrency } from "@/types/vehicle";

//Backendde gelen ingilizce enum değerlerini kullanıcıya Türkçe gösterebilmek için bu nesneyi oluşturduk
export const EXTRA_SERVICE_PRICING_TYPE_LABELS: Readonly<
    Record<ExtraServicePricingType, string>
> = {
    PER_DAY: "Günlük",
    FIXED: "Sabit",
};

export const EXTRA_SERVICE_PRICING_TYPES = [
    "PER_DAY",
    "FIXED",
] as const satisfies readonly ExtraServicePricingType[];

export const EXTRA_SERVICE_CURRENCIES = [
    "TRY",
    "USD",
    "EUR",
] as const satisfies readonly VehicleCurrency[];

export const EXTRA_SERVICE_NAME_MAX_LENGTH = 120;

export const EXTRA_SERVICE_DESCRIPTION_MAX_LENGTH = 500;

export const EXTRA_SERVICE_SEARCH_MAX_LENGTH = 100;

export const EXTRA_SERVICE_DEFAULT_PAGE_SIZE = 20;

export const EXTRA_SERVICE_MIN_QUANTITY = 1;

export const EXTRA_SERVICE_MAX_QUANTITY = 2_147_483_647;

export const EXTRA_SERVICE_PRICE_PATTERN =
    /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/;