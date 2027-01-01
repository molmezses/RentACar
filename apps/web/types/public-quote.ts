//Public Quote tiplerini oluşturmak
import type {
    BookingExtraSelection,
} from "@/types/booking";

import type {
    DecimalString,
    VehicleCurrency,
} from "@/types/vehicle";

//Müşteri fiyat telifi almak istediğinde backende hangi bilgileri göndereceğiz
export type PublicQuoteRequest = {
    vehicleId: string;
    pickupLocationId: string;
    returnLocationId: string;
    pickupAt: string;
    returnAt: string;
    extras?: BookingExtraSelection[];
};

//Backend hesapladıktan sonra bize hangi bilgileri döndürecek
export type PublicQuoteResponse = {
    rentalDays: number;
    dailyPrice: DecimalString;
    vehicleTotal: DecimalString;
    extrasTotal: DecimalString;
    rentalTotal: DecimalString;
    depositAmount: DecimalString | null;
    currency: VehicleCurrency;
    quoteToken: string;
};