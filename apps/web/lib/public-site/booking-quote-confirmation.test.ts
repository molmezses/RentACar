import {
    describe,
    expect,
    it,
} from "vitest";

import type {
    BookingState,
    BookingQuote,
} from "@/types/booking";

import {
    bookingReducer,
} from "./booking-reducer";

import {
    createInitialBookingState,
} from "./booking-state";

const quote: BookingQuote = {
    expiresAt: 1800000000000,
    response: {
        rentalDays: 3,
        dailyPrice: "1500.00",
        vehicleTotal: "4500.00",
        extrasTotal: "600.00",
        rentalTotal: "5100.00",
        depositAmount: "3000.00",
        currency: "TRY",
        quoteToken: "examplePayload.exampleSignature",
    },
};

function createState(): BookingState {

    return {
        ...createInitialBookingState(),

        pickupLocationId: "location-1",
        returnLocationId: "location-2",
        pickupAt: "2027-01-10T10:00:00+03:00",
        returnAt: "2027-01-13T10:00:00+03:00",
        vehicleId: "vehicle-1",

        extras: [
            {
                extraServiceId: "extra-1",
                quantity: 2,
            },
        ],

        quote,
        quoteVersion: 3,
    };
}

describe("Booking quote confirmation", () => {

    it("CLEAR_QUOTE action ile fiyat onayını kaldırır", () => {

        const result = bookingReducer(
            createState(),
            { type: "CLEAR_QUOTE" },
        );

        expect(result.quote).toBeNull();
    });

    it("CLEAR_QUOTE quoteVersion değerini değiştirmez", () => {

        const state = createState();

        const result = bookingReducer(
            state,
            { type: "CLEAR_QUOTE" },
        );

        expect(result.quoteVersion).toBe(
            state.quoteVersion,
        );
    });

    it("CLEAR_QUOTE rezervasyon seçimlerini korur", () => {

        const state = createState();

        const result = bookingReducer(
            state,
            { type: "CLEAR_QUOTE" },
        );

        expect(result).toEqual({
            ...state,
            quote: null,
        });
    });

    it("fiyat onayı yoksa mevcut state nesnesini korur", () => {

        const state =
            createInitialBookingState();

        const result = bookingReducer(
            state,
            { type: "CLEAR_QUOTE" },
        );

        expect(result).toBe(state);
    });

    it("önceki state içerisindeki fiyat teklifini değiştirmez", () => {

        const state = createState();

        bookingReducer(
            state,
            { type: "CLEAR_QUOTE" },
        );

        expect(state.quote).toEqual(quote);
    });
});