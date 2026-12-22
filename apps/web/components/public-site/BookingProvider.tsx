"use client";

import {
    createContext,
    useContext,
    useReducer,
} from "react";

import type {
    ReactNode,
    Dispatch,
} from "react";

import type {
    BookingState,
    BookingAction,
} from "@/types/booking";

import type {
    PublicTenant,
} from "@/types/public-catalog";

import {
    bookingReducer,
} from "@/lib/public-site/booking-reducer";

import {
    createInitialBookingState,
} from "@/lib/public-site/booking-state";

//Context içerisinde ne tutucaz
type BookingContextValue = {
    tenant: PublicTenant;
    tenantKey: string;  //şirkete özel state anahtarı
    state: BookingState;  //mevcut rezervasyon bilgileri
    dispatch: Dispatch<BookingAction>; //state güncelleme fonksiyonu
};

//ortak context
const BookingContext =
    createContext<BookingContextValue | null>(null);

type BookingProviderProps = {
    tenant: PublicTenant;
    tenantKey: string;
    children: ReactNode;
};

function BookingStateProvider({
    tenant,
    tenantKey,
    children,
}: BookingProviderProps) {
    //dispatch fonk.bir action gönderildiğinde react reducer fonk. çalıştırarak statei günceller
    const [state, dispatch] = useReducer(
        bookingReducer,
        undefined,
        createInitialBookingState,
    );

    //Context içerisinden erişilmesini istediğimiz bilgileri value prop'u aracılığıyla sunuyoruz
    return (
        <BookingContext.Provider
            value={{
                tenant,
                tenantKey,
                state,
                dispatch,
            }}
        >
            {children}
        </BookingContext.Provider>
    );
}

export default function BookingProvider({
    tenant,
    tenantKey,
    children,
}: BookingProviderProps) {
    return (
        <BookingStateProvider
            key={tenantKey}
            tenant={tenant}
            tenantKey={tenantKey}
        >
            {children}
        </BookingStateProvider>
    );
}

//Custom hooku oluşturduk
export function useBooking(): BookingContextValue {
    const context = useContext(BookingContext);

    if (context === null) {
        throw new Error(
            "useBooking, BookingProvider içerisinde kullanılmalıdır.",
        );
    }

    return context;
}