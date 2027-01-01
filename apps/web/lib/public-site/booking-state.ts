import type {
    BookingState,
} from "@/types/booking";

import type {
    CustomerDetailsFormValues,
} from "@/types/public-customer";

//Müşteri siteye ilk girdiğinde henüz seçim yapmadığı için boş rezervasyon statei oluşturduk
//Rezervasyon sıfırlamada kullancaz
export function createInitialCustomerDetails():
    CustomerDetailsFormValues {
    return {
        firstName: "",
        lastName: "",
        phone: "",
        email: "",
        dateOfBirth: "",
        emailConfirmation: "",
        flightNumber: "",
    };
}

export function createInitialBookingState(): BookingState {
    return {
        pickupLocationId: null,
        returnLocationId: null,
        pickupAt: null,
        returnAt: null,
        vehicleId: null,
        extras: [],
        customerDetails: createInitialCustomerDetails(),
        quote: null,
        quoteVersion: 0,
    };
}