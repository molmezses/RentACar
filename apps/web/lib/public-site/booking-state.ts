import type {
    BookingState,
} from "@/types/booking";

//Müşteri siteye ilk girdiğinde henüz seçim yapmadığı için boş rezervasyon statei oluşturduk
//Rezervasyon sıfırlamada kullancaz
export function createInitialBookingState(): BookingState {
    return {
        pickupLocationId: null,
        returnLocationId: null,
        pickupAt: null,
        returnAt: null,
        vehicleId: null,
        extras: [],
    };
}