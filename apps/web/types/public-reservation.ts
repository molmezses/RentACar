import type {
    PublicQuoteRequest,
} from "@/types/public-quote";

import type {
    PublicReservationCustomer,
} from "@/types/public-customer";

// H5 rezervasyon oluşturma endpoint'inin beklediği request body.
export type PublicReservationRequest =
    PublicQuoteRequest & {
        customer: PublicReservationCustomer;
        quoteToken: string;
        flightNumber?: string;
    };