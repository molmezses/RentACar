import { describe, expect, it } from "vitest";

import {
    createInitialBookingState,
    createInitialCustomerDetails,
} from "./booking-state";

describe("createInitialCustomerDetails", () => {

    it("boş müşteri formu oluşturur", () => {
        expect(createInitialCustomerDetails()).toEqual({
            firstName: "",
            lastName: "",
            phone: "",
            email: "",
            dateOfBirth: "",
            emailConfirmation: "",
            flightNumber: "",
        });
    });

    it("her çağrıda bağımsız müşteri nesnesi oluşturur", () => {
        const first = createInitialCustomerDetails();
        const second = createInitialCustomerDetails();

        expect(first).not.toBe(second);

        first.firstName = "Ahmet";

        expect(second.firstName).toBe("");
    });
});

describe("createInitialBookingState", () => {

    it("başlangıçta boş rezervasyon state'i oluşturur", () => {
        expect(createInitialBookingState()).toEqual({
            pickupLocationId: null,
            returnLocationId: null,
            pickupAt: null,
            returnAt: null,
            vehicleId: null,
            extras: [],
            customerDetails: {
                firstName: "",
                lastName: "",
                phone: "",
                email: "",
                dateOfBirth: "",
                emailConfirmation: "",
                flightNumber: "",
            },
            quote: null,
            quoteVersion: 0,
        });
    });

    it("her çağrıda yeni bir state nesnesi oluşturur", () => {
        const first = createInitialBookingState();
        const second = createInitialBookingState();

        expect(first).not.toBe(second);
    });

    it("her state için bağımsız ek hizmet dizisi oluşturur", () => {
        const first = createInitialBookingState();
        const second = createInitialBookingState();

        expect(first.extras).not.toBe(second.extras);
    });

    it("bir state değiştiğinde diğer state etkilenmez", () => {
        const first = createInitialBookingState();
        const second = createInitialBookingState();

        first.extras.push({
            extraServiceId: "gps",
            quantity: 1,
        });

        expect(second.extras).toEqual([]);
    });

    it("her state için bağımsız müşteri bilgileri oluşturur", () => {
        const first = createInitialBookingState();
        const second = createInitialBookingState();

        expect(first.customerDetails).not.toBe(
            second.customerDetails,
        );

        first.customerDetails.email = "ahmet@example.com";

        expect(second.customerDetails.email).toBe("");
    });

    it("başlangıçta fiyat teklifi bulunmaz", () => {
        const state = createInitialBookingState();

        expect(state.quote).toBeNull();
        expect(state.quoteVersion).toBe(0);
    });
});