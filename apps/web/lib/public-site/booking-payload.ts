import type {
    BookingState,
    BookingQuote,
} from "@/types/booking";

import type {
    PublicQuoteRequest,
} from "@/types/public-quote";

import type {
    PublicReservationRequest,
} from "@/types/public-reservation";

import {
    parsePublicQuoteRequest,
} from "./quote-request";

import {
    prepareCustomerDetails,
} from "./customer-details";

import {
    isPublicQuoteResponse,
} from "./response-validation";

import {
    PublicApiError,
} from "./error-utils";

type CustomerErrors =
    ReturnType<typeof prepareCustomerDetails>["errors"];

// Rezervasyon payload hazırlama işleminin sonucunu temsil eder.
export type ReservationPayloadResult =
    | {
        status: "success";
        data: PublicReservationRequest;
    }
    | {
        status: "invalid_rental_details";
    }
    | {
        status: "invalid_customer";
        errors: CustomerErrors;
    }
    | {
        status: "quote_required";
    }
    | {
        status: "quote_expired";
    };

// BookingState içerisinden fiyat teklifi için gereken alanları alır
export function prepareBookingQuoteRequest(
    state: BookingState,
    nowEpochMs: number = Date.now(),
): PublicQuoteRequest | null {

    try {

        return parsePublicQuoteRequest(
            {
                vehicleId: state.vehicleId,
                pickupLocationId: state.pickupLocationId,
                returnLocationId: state.returnLocationId,
                pickupAt: state.pickupAt,
                returnAt: state.returnAt,
                extras: state.extras,
            },
            nowEpochMs,
        );

    } catch (error) {

        if (error instanceof PublicApiError) {
            return null;
        }

        throw error;
    }
}

// I10 kapsamında gönderilecek rezervasyon request body değerini hazırlar.
export function prepareReservationPayload(
    state: BookingState,
    latestQuote: BookingQuote | null,
    pickupTimeZone: string,
    nowEpochMs: number = Date.now(),
): ReservationPayloadResult {

    const quoteRequest =
        prepareBookingQuoteRequest(
            state,
            nowEpochMs,
        );

    if (quoteRequest === null) {

        return {
            status: "invalid_rental_details",
        };
    }

    const customerResult =
        prepareCustomerDetails(
            state.customerDetails,
            quoteRequest.pickupAt,
            pickupTimeZone,
        );

    if (customerResult.data === null) {

        return {
            status: "invalid_customer",
            errors: customerResult.errors,
        };
    }

    const confirmedQuote = state.quote;

    // Hem alınmış güncel teklif hem de müşteri onayı bulunmalıdır.
    if (
        confirmedQuote === null ||
        latestQuote === null ||
        !isPublicQuoteResponse(
            confirmedQuote.response,
        ) ||
        !isPublicQuoteResponse(
            latestQuote.response,
        )
    ) {

        return {
            status: "quote_required",
        };
    }

    // Fiyat teklifinin geçerlilik süresini kontrol et.
    if (
        !Number.isSafeInteger(
            confirmedQuote.expiresAt,
        ) ||
        !Number.isSafeInteger(
            latestQuote.expiresAt,
        ) ||
        confirmedQuote.expiresAt <= nowEpochMs ||
        latestQuote.expiresAt <= nowEpochMs
    ) {

        return {
            status: "quote_expired",
        };
    }

    // Onaylanan teklif en son alınan teklif olmalıdır.
    if (
        confirmedQuote.response.quoteToken !==
            latestQuote.response.quoteToken ||
        confirmedQuote.expiresAt !==
            latestQuote.expiresAt
    ) {

        return {
            status: "quote_required",
        };
    }

    const {
        customer,
        flightNumber,
    } = customerResult.data;

    return {
        status: "success",
        data: {
            vehicleId: quoteRequest.vehicleId,
            pickupLocationId: quoteRequest.pickupLocationId,
            returnLocationId: quoteRequest.returnLocationId,
            pickupAt: quoteRequest.pickupAt,
            returnAt: quoteRequest.returnAt,

            extras: (quoteRequest.extras ?? []).map(
                (extra) => ({
                    extraServiceId: extra.extraServiceId,
                    quantity: extra.quantity,
                }),
            ),

            customer: {
                firstName: customer.firstName,
                lastName: customer.lastName,
                phone: customer.phone,
                email: customer.email,
                dateOfBirth: customer.dateOfBirth,
            },

            quoteToken:
                latestQuote.response.quoteToken,

            ...(flightNumber !== undefined
                ? { flightNumber }
                : {}),
        },
    };
}