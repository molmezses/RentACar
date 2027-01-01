import { describe, expect, it } from "vitest";

import {
    bookingReducer,
} from "./booking-reducer";

import {
    createInitialBookingState,
} from "./booking-state";

import type {
    BookingState,
    BookingQuote,
} from "@/types/booking";

import type {
    CustomerDetailsFormValues,
} from "@/types/public-customer";

function createQuote(): BookingQuote {
    return {
        expiresAt: 1800000000000,
        response: {
            rentalDays: 3,
            dailyPrice: "1500.00",
            vehicleTotal: "4500.00",
            extrasTotal: "900.00",
            rentalTotal: "5400.00",
            depositAmount: "3000.00",
            currency: "TRY",
            quoteToken: "example-signed-token",
        },
    };
}

function createFilledState(): BookingState {
    return {
        ...createInitialBookingState(),
        pickupLocationId: "location-1",
        returnLocationId: "location-2",
        pickupAt: "2027-01-10T10:00:00+03:00",
        returnAt: "2027-01-13T10:00:00+03:00",
        vehicleId: "vehicle-1",
        extras: [
            {
                extraServiceId: "gps",
                quantity: 1,
            },
        ],
        customerDetails: {
            firstName: "Ahmet",
            lastName: "Yılmaz",
            phone: "+905551112233",
            email: "ahmet@example.com",
            emailConfirmation: "ahmet@example.com",
            dateOfBirth: "1998-05-10",
            flightNumber: "TK1234",
        },
        quote: createQuote(),
        quoteVersion: 5,
    };
}

describe("bookingReducer", () => {

    it("kiralama bilgilerini günceller", () => {
        const state = createInitialBookingState();

        const result = bookingReducer(state, {
            type: "SET_RENTAL_DETAILS",
            payload: {
                pickupLocationId: "location-1",
                returnLocationId: "location-2",
                pickupAt: "2027-01-10T10:00:00+03:00",
                returnAt: "2027-01-13T10:00:00+03:00",
            },
        });

        expect(result.pickupLocationId).toBe("location-1");
        expect(result.returnLocationId).toBe("location-2");
        expect(result.pickupAt).toBe("2027-01-10T10:00:00+03:00");
        expect(result.returnAt).toBe("2027-01-13T10:00:00+03:00");
        expect(result.quoteVersion).toBe(1);
    });

    it.each([
        "pickupLocationId",
        "returnLocationId",
        "pickupAt",
        "returnAt",
    ] as const)(
        "%s değiştiğinde araç, ek hizmetler ve fiyat teklifini sıfırlar",
        (field) => {
            const state = createFilledState();

            const result = bookingReducer(state, {
                type: "SET_RENTAL_DETAILS",
                payload: {
                    pickupLocationId: state.pickupLocationId,
                    returnLocationId: state.returnLocationId,
                    pickupAt: state.pickupAt,
                    returnAt: state.returnAt,
                    [field]: null,
                },
            });

            expect(result[field]).toBeNull();
            expect(result.vehicleId).toBeNull();
            expect(result.extras).toEqual([]);
            expect(result.quote).toBeNull();
            expect(result.quoteVersion).toBe(6);
            expect(result.customerDetails).toEqual(
                state.customerDetails,
            );
        },
    );

    it("kiralama bilgileri değişmediyse mevcut state'i korur", () => {
        const state = createFilledState();

        const result = bookingReducer(state, {
            type: "SET_RENTAL_DETAILS",
            payload: {
                pickupLocationId: state.pickupLocationId,
                returnLocationId: state.returnLocationId,
                pickupAt: state.pickupAt,
                returnAt: state.returnAt,
            },
        });

        expect(result).toBe(state);
    });

    it("araç değiştiğinde ek hizmetleri ve fiyat teklifini sıfırlar", () => {
        const state = createFilledState();

        const result = bookingReducer(state, {
            type: "SET_VEHICLE",
            payload: "vehicle-2",
        });

        expect(result.vehicleId).toBe("vehicle-2");
        expect(result.extras).toEqual([]);
        expect(result.quote).toBeNull();
        expect(result.quoteVersion).toBe(6);
    });

    it("aynı araç seçilirse mevcut state'i korur", () => {
        const state = createFilledState();

        const result = bookingReducer(state, {
            type: "SET_VEHICLE",
            payload: "vehicle-1",
        });

        expect(result).toBe(state);
    });

    it("ek hizmet seçimlerini günceller ve fiyat teklifini temizler", () => {
        const state = createFilledState();

        const result = bookingReducer(state, {
            type: "SET_EXTRAS",
            payload: [
                {
                    extraServiceId: "baby-seat",
                    quantity: 2,
                },
            ],
        });

        expect(result.extras).toEqual([
            {
                extraServiceId: "baby-seat",
                quantity: 2,
            },
        ]);

        expect(result.vehicleId).toBe("vehicle-1");
        expect(result.quote).toBeNull();
        expect(result.quoteVersion).toBe(6);
    });

    it("ek hizmet adedi değiştiğinde fiyat teklifini temizler", () => {
        const state = createFilledState();

        const result = bookingReducer(state, {
            type: "SET_EXTRAS",
            payload: [
                {
                    extraServiceId: "gps",
                    quantity: 2,
                },
            ],
        });

        expect(result.quote).toBeNull();
        expect(result.quoteVersion).toBe(6);
    });

    it("ek hizmetler değişmediyse mevcut state'i korur", () => {
        const state = createFilledState();

        const result = bookingReducer(state, {
            type: "SET_EXTRAS",
            payload: [
                {
                    extraServiceId: "gps",
                    quantity: 1,
                },
            ],
        });

        expect(result).toBe(state);
    });

    it("tüm ek hizmetler kaldırıldığında fiyat teklifini temizler", () => {
        const state = createFilledState();

        const result = bookingReducer(state, {
            type: "SET_EXTRAS",
            payload: [],
        });

        expect(result.extras).toEqual([]);
        expect(result.quote).toBeNull();
        expect(result.quoteVersion).toBe(6);
    });

    it("orijinal state nesnesini değiştirmez", () => {
        const state = createFilledState();

        const result = bookingReducer(state, {
            type: "SET_VEHICLE",
            payload: "vehicle-2",
        });

        expect(state).toEqual(createFilledState());
        expect(result).not.toBe(state);
    });

    it("ek hizmet dizisini ve nesnelerini bağımsız kopyalar", () => {
        const state = createFilledState();

        const extras = [
            {
                extraServiceId: "gps",
                quantity: 2,
            },
        ];

        const result = bookingReducer(state, {
            type: "SET_EXTRAS",
            payload: extras,
        });

        expect(result.extras).not.toBe(extras);
        expect(result.extras[0]).not.toBe(extras[0]);

        extras[0].quantity = 5;

        expect(result.extras[0].quantity).toBe(2);
    });

    it("müşteri bilgilerini günceller", () => {
        const state = createFilledState();

        const customerDetails: CustomerDetailsFormValues = {
            ...state.customerDetails,
            firstName: "Mehmet",
        };

        const result = bookingReducer(state, {
            type: "SET_CUSTOMER_DETAILS",
            payload: customerDetails,
        });

        expect(result.customerDetails).toEqual(customerDetails);
        expect(state.customerDetails.firstName).toBe("Ahmet");
    });

    it("müşteri bilgileri değiştiğinde fiyat teklifini korur", () => {
        const state = createFilledState();

        const result = bookingReducer(state, {
            type: "SET_CUSTOMER_DETAILS",
            payload: {
                ...state.customerDetails,
                email: "new@example.com",
            },
        });

        expect(result.quote).toBe(state.quote);
        expect(result.quoteVersion).toBe(5);
    });

    it("müşteri bilgilerini bağımsız bir nesne olarak kopyalar", () => {
        const state = createFilledState();

        const customerDetails = {
            ...state.customerDetails,
            firstName: "Mehmet",
        };

        const result = bookingReducer(state, {
            type: "SET_CUSTOMER_DETAILS",
            payload: customerDetails,
        });

        expect(result.customerDetails).not.toBe(customerDetails);

        customerDetails.firstName = "Ali";

        expect(result.customerDetails.firstName).toBe("Mehmet");
    });

    it("güncel sürüme ait fiyat teklifini kaydeder", () => {
        const state = {
            ...createFilledState(),
            quote: null,
        };

        const quote = createQuote();

        const result = bookingReducer(state, {
            type: "SET_QUOTE",
            payload: {
                quote,
                quoteVersion: 5,
            },
        });

        expect(result.quote).toEqual(quote);
        expect(result.quoteVersion).toBe(5);
    });

    it("eski sürüme ait fiyat teklifini reddeder", () => {
        const state = createFilledState();

        const result = bookingReducer(state, {
            type: "SET_QUOTE",
            payload: {
                quote: createQuote(),
                quoteVersion: 4,
            },
        });

        expect(result).toBe(state);
    });

    it.each([
        "vehicleId",
        "pickupLocationId",
        "returnLocationId",
        "pickupAt",
        "returnAt",
    ] as const)(
        "%s eksik olduğunda fiyat teklifini kaydetmez",
        (field) => {
            const state: BookingState = {
                ...createFilledState(),
                [field]: null,
                quote: null,
            };

            const result = bookingReducer(state, {
                type: "SET_QUOTE",
                payload: {
                    quote: createQuote(),
                    quoteVersion: 5,
                },
            });

            expect(result).toBe(state);
            expect(result.quote).toBeNull();
        },
    );

    it("fiyat teklifi nesnesini bağımsız olarak kopyalar", () => {
        const state = createFilledState();
        const quote = createQuote();

        const result = bookingReducer(state, {
            type: "SET_QUOTE",
            payload: {
                quote,
                quoteVersion: 5,
            },
        });

        expect(result.quote).not.toBe(quote);
        expect(result.quote?.response).not.toBe(quote.response);

        quote.response.rentalTotal = "9999.00";

        expect(result.quote?.response.rentalTotal).toBe("5400.00");
    });

    it("INVALIDATE_QUOTE ile fiyat teklifini temizler", () => {
        const state = createFilledState();

        const result = bookingReducer(state, {
            type: "INVALIDATE_QUOTE",
        });

        expect(result.quote).toBeNull();
        expect(result.quoteVersion).toBe(6);
        expect(result.vehicleId).toBe(state.vehicleId);
        expect(result.extras).toEqual(state.extras);
        expect(result.customerDetails).toEqual(state.customerDetails);
    });

    it("henüz fiyat teklifi olmasa bile sürümü artırır", () => {
        const state: BookingState = {
            ...createFilledState(),
            quote: null,
        };

        const result = bookingReducer(state, {
            type: "INVALIDATE_QUOTE",
        });

        expect(result.quoteVersion).toBe(6);
        expect(result.quote).toBeNull();
    });

    it("araç seçimi A-B-A olduğunda önceki A teklifini reddeder", () => {
        const state = createFilledState();

        const second = bookingReducer(state, {
            type: "SET_VEHICLE",
            payload: "vehicle-2",
        });

        const third = bookingReducer(second, {
            type: "SET_VEHICLE",
            payload: "vehicle-1",
        });

        const result = bookingReducer(third, {
            type: "SET_QUOTE",
            payload: {
                quote: createQuote(),
                quoteVersion: state.quoteVersion,
            },
        });

        expect(result).toBe(third);
        expect(result.quote).toBeNull();
        expect(result.quoteVersion).toBe(7);
    });

    it("RESET ile bütün rezervasyon bilgilerini temizler", () => {
        const state = createFilledState();

        const result = bookingReducer(state, {
            type: "RESET",
        });

        expect(result).toEqual({
            ...createInitialBookingState(),
            quoteVersion: 6,
        });
    });

    it("RESET ile bağımsız yeni state oluşturur", () => {
        const state = createFilledState();

        const first = bookingReducer(state, {
            type: "RESET",
        });

        const second = bookingReducer(state, {
            type: "RESET",
        });

        expect(first).not.toBe(second);
        expect(first.extras).not.toBe(second.extras);
        expect(first.customerDetails).not.toBe(second.customerDetails);
    });

    it("RESET sonrası eski fiyat teklifini reddeder", () => {
        const state = createFilledState();

        const reset = bookingReducer(state, {
            type: "RESET",
        });

        const result = bookingReducer(reset, {
            type: "SET_QUOTE",
            payload: {
                quote: createQuote(),
                quoteVersion: 5,
            },
        });

        expect(result).toBe(reset);
        expect(result.quote).toBeNull();
        expect(result.quoteVersion).toBe(6);
    });
});