
//Fronta booking tiplerini typscripte bildiriyoruz
import type {
    CustomerDetailsFormValues,
} from "@/types/public-customer";

import type {
    PublicQuoteResponse,
} from "@/types/public-quote";

//Müşteri hangi ek hizmeti kaç adet seçecek
export type BookingExtraSelection = {
    extraServiceId: string;
    quantity: number;
};

//Başarılı fiyat teklifine ait bilgileri tutar
export type BookingQuote = {
    response: PublicQuoteResponse;
    expiresAt: number;
};

export type BookingState = {
    pickupLocationId: string | null;
    returnLocationId: string | null;

    pickupAt: string | null;
    returnAt: string | null;

    vehicleId: string | null;

    extras: BookingExtraSelection[];

    customerDetails: CustomerDetailsFormValues;  //Müşterinin formda girdiği bilgileri ortak rezervasyon state'inde tutmamızı sağlar

    quote: BookingQuote | null; //Henüz fiyat teklifi alınmadıysa veya mevcut teklif geçersiz hale geldiyse null olacak

    quoteVersion: number;
};

export type BookingRentalDetails = Pick<
    BookingState,
    | "pickupLocationId"
    | "returnLocationId"
    | "pickupAt"
    | "returnAt"
>;

//Action, reducer fonksiyonuna hangi işlemi yapması gerektiğini bildiren nesne
//type:yapılacak işlemin adı payload:işlem için gerekli veri
export type BookingAction =
    | {
        type: "SET_RENTAL_DETAILS";
        payload: BookingRentalDetails;
    }
    | {
        type: "SET_VEHICLE";
        payload: string | null;
    }
    | {
        type: "SET_EXTRAS";
        payload: BookingExtraSelection[];
    }
    | {
        type: "SET_CUSTOMER_DETAILS";
        payload: CustomerDetailsFormValues;
    }
    | {
        type: "SET_QUOTE";
        payload: {
            quote: BookingQuote;
            quoteVersion: number;
        };
    }
    | {
        type: "INVALIDATE_QUOTE";
    }
    | {
        type: "CLEAR_QUOTE";
    }
    | {
        type: "RESET";
    };