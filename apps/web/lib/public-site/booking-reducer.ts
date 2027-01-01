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
                quote: null,
                quoteVersion: state.quoteVersion + 1,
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
                quote: null,
                quoteVersion: state.quoteVersion + 1,
            };
        }

        case "SET_EXTRAS": {
            //mevcut ek hizmetlerle yeni gönderilen ek hizmetleri karşılaştır
            const extrasUnchanged =
                state.extras.length === action.payload.length &&
                state.extras.every((extra, index) =>
                    extra.extraServiceId ===
                    action.payload[index].extraServiceId &&
                    extra.quantity ===
                    action.payload[index].quantity,
                );

            if (extrasUnchanged) {
                return state;
            }

            return {
                ...state,
                extras: action.payload.map((extra) => ({
                    extraServiceId: extra.extraServiceId,
                    quantity: extra.quantity,
                })),
                quote: null,
                quoteVersion: state.quoteVersion + 1,
            };
        }
        //sadece müşteri bilgilerini günceller
        case "SET_CUSTOMER_DETAILS": {

            return {
                ...state,
                customerDetails: {
                    ...action.payload,
                },
            };
        }
        //Gelen fiyat teklifinin güncel rezervasyon seçimlerine ait olup olmadığını kontrol eder
        case "SET_QUOTE": {

            if (
                action.payload.quoteVersion !==
                state.quoteVersion ||
                state.vehicleId === null ||
                state.pickupLocationId === null ||
                state.returnLocationId === null ||
                state.pickupAt === null ||
                state.returnAt === null
            ) {
                return state;
            }

            return {
                ...state,
                quote: {
                    expiresAt: action.payload.quote.expiresAt,
                    response: {
                        ...action.payload.quote.response,
                    },
                },
            };
        }

        // Rezervasyon seçimlerini değiştirmeden fiyat onayını kaldırır
        case "CLEAR_QUOTE": {

            if (state.quote === null) {
                return state;
            }

            return {
                ...state,
                quote: null,
            };
        }

        case "INVALIDATE_QUOTE": {

            return {
                ...state,
                quote: null,
                quoteVersion: state.quoteVersion + 1,
            };
        }
        //Tüm rezervasyon bilgilerini temizler
        case "RESET": {

            return {
                ...createInitialBookingState(),
                quoteVersion: state.quoteVersion + 1,
            };
        }

        default:
            return state;
    }
}
//...state ile eski nesnenin özelliklerini yeni nesneye kopyalıyoruz. Ardından değiştirmek istediğimiz alanlara yeni değerler atıyoruz.