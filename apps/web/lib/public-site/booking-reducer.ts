//Reducer, mevcut state'i ve yapılacak işlemi (action) alarak yeni state'i oluşturan fonksiyondur
import type {
    BookingState,
    BookingAction,
} from "@/types/booking";

import {
    createInitialBookingState,
} from "./booking-state";

export function bookingReducer(
    state: BookingState,
    action: BookingAction,
): BookingState {
    //gelen actionun hangi işlem olduğunu belirliyoruz
    switch (action.type) {

        case "SET_RENTAL_DETAILS": {
            const {
                pickupLocationId,
                returnLocationId,
                pickupAt,
                returnAt,
            } = action.payload;

            if (
                state.pickupLocationId === pickupLocationId &&
                state.returnLocationId === returnLocationId &&
                state.pickupAt === pickupAt &&
                state.returnAt === returnAt
            ) {
                return state;
            }

            return {
                ...state,
                pickupLocationId,
                returnLocationId,
                pickupAt,
                returnAt,
                vehicleId: null,
                extras: [],
            };
        }

        case "SET_VEHICLE": {
            if (state.vehicleId === action.payload) {
                return state;
            }

            return {
                ...state,
                vehicleId: action.payload,
                extras: [],
            };
        }

        case "SET_EXTRAS": {
            return {
                ...state,
                extras: action.payload.map((extra) => ({
                    extraServiceId: extra.extraServiceId,
                    quantity: extra.quantity,
                })),
            };
        }

        case "RESET": {
            return createInitialBookingState();
        }

        default:
            return state;
    }
}
//...state ile eski nesnenin özelliklerini yeni nesneye kopyalıyoruz. Ardından değiştirmek istediğimiz alanlara yeni değerler atıyoruz.