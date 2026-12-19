import { describe, expect, it } from "vitest";

import {
    bookingReducer,
} from "./booking-reducer";

import {
    createInitialBookingState,
} from "./booking-state";

import type {
    BookingState,
} from "@/types/booking";

function createFilledState(): BookingState {
    return {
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
    });

    it.each([
        "pickupLocationId",
        "returnLocationId",
        "pickupAt",
        "returnAt",
    ] as const)(
        "%s değiştiğinde araç ve ek hizmetleri sıfırlar",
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

    it("araç seçimini günceller ve ek hizmetleri sıfırlar", () => {
        const state = createFilledState();

        const result = bookingReducer(state, {
            type: "SET_VEHICLE",
            payload: "vehicle-2",
        });

        expect(result.vehicleId).toBe("vehicle-2");
        expect(result.extras).toEqual([]);
    });

    it("aynı araç seçilirse mevcut state'i korur", () => {
        const state = createFilledState();

        const result = bookingReducer(state, {
            type: "SET_VEHICLE",
            payload: "vehicle-1",
        });

        expect(result).toBe(state);
    });

    it("ek hizmet seçimlerini günceller", () => {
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

    it("RESET ile bütün rezervasyon bilgilerini temizler", () => {
        const state = createFilledState();

        const result = bookingReducer(state, {
            type: "RESET",
        });

        expect(result).toEqual(
            createInitialBookingState(),
        );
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
    });
});