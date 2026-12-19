import type { LocationType } from "@/types/location";

import type {
    ExtraServicePricingType,
} from "@/types/extra-service";

import type {
    VehicleCurrency,
    DecimalString,
} from "@/types/vehicle";

//Backend'den müşteriye açık şirket bilgileri geldiğinde kullanılacak tip
// Public şirket bilgileri
export type PublicTenant = {
    slug: string;
    name: string;
    timeZone: string;
};

// Public lokasyon bilgileri
export type PublicLocation = {
    id: string;
    name: string;
    type: LocationType;
    address: string | null;
    allowsPickup: boolean;
    allowsReturn: boolean;
    timeZone: string | null;
};

// Public ek hizmet bilgileri
export type PublicExtraService = {
    id: string;
    name: string;
    description: string | null;
    pricingType: ExtraServicePricingType;
    price: DecimalString;
    currency: VehicleCurrency;
    maxQuantity: number;
};