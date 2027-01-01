//Bu bileşen, ayrı ayrı geliştirdiğimiz bütün yapıları koordine eden bir üst bileşen, yani container component olarak görev yapıyor
"use client";

import {
    useEffect,
    useState,
} from "react";

import type {
    PublicAvailableVehicle,
} from "@/types/public-availability";

import type {
    PublicExtraService,
} from "@/types/public-catalog";

import type {
    CustomerDetailsFormValues,
} from "@/types/public-customer";

import type {
    BookingExtraSelection,
} from "@/types/booking";

import {
    prepareCustomerDetails,
} from "@/lib/public-site/customer-details";

import {
    validateExtraSelections,
} from "@/lib/public-site/extra-service-utils";

import {
    prepareBookingQuoteRequest,
    prepareReservationPayload,
} from "@/lib/public-site/booking-payload";

import {
    useQuote,
} from "@/lib/public-site/use-quote";

import { useBooking } from "./BookingProvider";

import PublicExtraServices from "./PublicExtraServices";

import CustomerDetailsForm from "./CustomerDetailsForm";

import QuotePriceSummary from "./QuotePriceSummary";

import AvailabilityErrorState from "./AvailabilityErrorState";

type PublicBookingDetailsProps = {
    vehicle: PublicAvailableVehicle;
    services: PublicExtraService[];
    pickupTimeZone: string;
};

type CustomerField =
    keyof CustomerDetailsFormValues;

type CustomerErrors =
    ReturnType<typeof prepareCustomerDetails>["errors"];

const CUSTOMER_FIELDS: CustomerField[] = [
    "firstName",
    "lastName",
    "phone",
    "email",
    "emailConfirmation",
    "dateOfBirth",
    "flightNumber",
];

export default function PublicBookingDetails({
    vehicle,
    services,
    pickupTimeZone,
}: PublicBookingDetailsProps) {

    const {
        tenant,
        state: bookingState,
        dispatch,
    } = useBooking();

    const [touched, setTouched] =
        useState<Partial<
            Record<CustomerField, boolean>
        >>({});

    const [showAllErrors, setShowAllErrors] =
        useState(false);

    const [notice, setNotice] =
        useState<string | null>(null);

    // Ek hizmetlerin mevcut katalog ve araçla uyumunu kontrol et.
    const extraError = validateExtraSelections(
        bookingState.extras,
        services,
        vehicle.currency,
    );

    // Render sırasında yapısal olarak geçerli fiyat isteğini hazırla.
    // Güncel zaman kontrolü istek gönderilirken tekrar yapılır.
    const quoteRequest =
        bookingState.vehicleId === vehicle.id &&
        extraError === null
            ? prepareBookingQuoteRequest(
                bookingState,
                0,
            )
            : null;

    const {
        state: quoteState,
        requestQuote,
        priceChanged,
    } = useQuote(
        tenant.slug,
        quoteRequest,
        bookingState.quoteVersion,
    );

    const customerValidation =
        prepareCustomerDetails(
            bookingState.customerDetails,
            bookingState.pickupAt ?? "",
            pickupTimeZone,
        );

    const visibleErrors: CustomerErrors = {};

    for (const field of CUSTOMER_FIELDS) {

        const error =
            customerValidation.errors[field];

        if (
            error &&
            (showAllErrors || touched[field])
        ) {

            visibleErrors[field] = error;
        }
    }

    // Backend fiyat teklifinin para birimi araçla uyuşmalı.
    const quoteCurrencyMismatch =
        quoteState.status === "success" &&
        quoteState.quote.response.currency !==
            vehicle.currency;

    const latestQuote =
        quoteState.status === "success" &&
        !quoteCurrencyMismatch
            ? quoteState.quote
            : null;

    const isConfirmed =
        latestQuote !== null &&
        bookingState.quote !== null &&
        latestQuote.response.quoteToken ===
            bookingState.quote.response.quoteToken &&
        latestQuote.expiresAt ===
            bookingState.quote.expiresAt;

    // Teklif artık güncel değilse merkezi fiyat onayını temizle.
    useEffect(() => {

        if (
            bookingState.quote !== null &&
            !isConfirmed
        ) {

            dispatch({
                type: "CLEAR_QUOTE",
            });
        }

    }, [
        bookingState.quote,
        isConfirmed,
        dispatch,
    ]);

    function handleExtrasChange(
        extras: BookingExtraSelection[],
    ) {

        setNotice(null);

        dispatch({
            type: "SET_EXTRAS",
            payload: extras,
        });
    }

    function handleCustomerChange(
        field: CustomerField,
        value: string,
    ) {

        setNotice(null);

        dispatch({
            type: "SET_CUSTOMER_DETAILS",
            payload: {
                ...bookingState.customerDetails,
                [field]: value,
            },
        });
    }

    function handleCustomerBlur(
        field: CustomerField,
    ) {

        setTouched((previous) => ({
            ...previous,
            [field]: true,
        }));
    }

    // Kullanıcının manuel fiyat teklifi isteğini yönetir.
    //Müşteri fiyat teklifini almak veya yenilemek istediğinde çalışır
    function handleRequestQuote() {

        setNotice(null);

        const validatedRequest =
            prepareBookingQuoteRequest(
                bookingState,
            );

        if (
            quoteRequest === null ||
            validatedRequest === null
        ) {

            dispatch({
                type: "INVALIDATE_QUOTE",
            });

            setNotice(
                "Lütfen kiralama bilgilerinizi ve ek hizmet seçimlerinizi kontrol ediniz.",
            );

            return;
        }

        // Yeni teklif alınırken eski fiyat onayı kullanılmamalı.
        dispatch({
            type: "CLEAR_QUOTE",
        });

        void requestQuote();
    }

    // Kullanıcının güncel fiyat teklifini onaylamasını yönetir.
    function handleConfirmQuote() {

        setShowAllErrors(true);

        setNotice(null);

        if (latestQuote === null) {

            return;
        }

        const candidateState = {
            ...bookingState,
            quote: latestQuote,
        };

        const result =
            prepareReservationPayload(
                candidateState,
                latestQuote,
                pickupTimeZone,
            );

        if (result.status !== "success") {

            switch (result.status) {

                case "invalid_customer":

                    setNotice(
                        "Lütfen müşteri bilgilerinizi eksiksiz ve doğru şekilde giriniz.",
                    );

                    break;

                case "quote_expired":

                    dispatch({
                        type: "INVALIDATE_QUOTE",
                    });

                    setNotice(
                        "Fiyat teklifinizin süresi doldu. Lütfen yeni bir teklif alınız.",
                    );

                    break;

                case "invalid_rental_details":

                    dispatch({
                        type: "INVALIDATE_QUOTE",
                    });

                    setNotice(
                        "Kiralama bilgilerinizi yeniden kontrol ediniz.",
                    );

                    break;

                case "quote_required":

                    setNotice(
                        "Lütfen güncel bir fiyat teklifi alınız.",
                    );

                    break;
            }

            return;
        }

        // Burada rezervasyon gönderimi yapılmaz.
        // Yalnızca doğrulanan fiyat teklifi merkezi state'e yazılır.
        dispatch({
            type: "SET_QUOTE",
            payload: {
                quote: latestQuote,
                quoteVersion:
                    bookingState.quoteVersion,
            },
        });
    }

    const readyForReservation =
        isConfirmed &&
        quoteRequest !== null &&
        customerValidation.data !== null;

    return (

        <div className="space-y-6">

            <section className="rounded-xl border
                border-emerald-200 bg-emerald-50 p-5">

                <h2 className="text-lg font-semibold
                    text-emerald-900">

                    Seçilen araç

                </h2>

                <p className="mt-1 font-medium
                    text-emerald-800">

                    {vehicle.make} {vehicle.model}
                    {" · "}
                    {vehicle.modelYear}

                </p>

            </section>

            <PublicExtraServices
                services={services}
                currency={vehicle.currency}
                selections={bookingState.extras}
                onChange={handleExtrasChange}
            />

            <CustomerDetailsForm
                values={bookingState.customerDetails}
                errors={visibleErrors}
                onChange={handleCustomerChange}
                onBlur={handleCustomerBlur}
            />

            {notice !== null && (

                <p
                    role="alert"
                    className="rounded-lg border
                        border-red-200 bg-red-50
                        p-4 text-sm text-red-800"
                >

                    {notice}

                </p>
            )}

            {quoteState.status === "idle" && (

                <section className="rounded-xl border
                    border-slate-200 bg-white p-5">

                    <h2 className="text-lg font-semibold
                        text-slate-900">

                        Fiyat teklifi

                    </h2>

                    <p className="mt-2 text-sm
                        text-slate-600">

                        Kiralama bedelini, ek hizmet
                        fiyatlarını ve depozito tutarını
                        öğrenmek için fiyat teklifi alınız.

                    </p>

                    <button
                        type="button"
                        disabled={quoteRequest === null}
                        onClick={handleRequestQuote}
                        className="mt-4 w-full rounded-lg
                            bg-emerald-700 px-4 py-3
                            text-sm font-semibold text-white
                            hover:bg-emerald-800
                            disabled:cursor-not-allowed
                            disabled:opacity-50"
                    >

                        Fiyat teklifini al

                    </button>

                </section>
            )}

            {quoteState.status === "loading" && (

                <div
                    role="status"
                    aria-busy="true"
                    className="rounded-xl border
                        border-slate-200 bg-white
                        p-6 text-center"
                >

                    Fiyat teklifiniz hazırlanıyor...

                </div>
            )}

            {quoteState.status === "error" && (

                <AvailabilityErrorState
                    error={quoteState.error}
                    heading="Fiyat teklifi alınamadı"
                    invalidRequestHint="Kiralama bilgilerinizi ve ek hizmet seçimlerinizi kontrol ediniz."
                    onRetry={handleRequestQuote}
                />
            )}

            {quoteState.status === "expired" && (

                <section className="rounded-xl border
                    border-amber-200 bg-amber-50 p-5">

                    <h2 className="font-semibold
                        text-amber-900">

                        Fiyat teklifinin süresi doldu

                    </h2>

                    <p className="mt-2 text-sm
                        text-amber-900">

                        Devam etmek için güncel bir
                        fiyat teklifi alınız.

                    </p>

                    <button
                        type="button"
                        onClick={handleRequestQuote}
                        disabled={quoteRequest === null}
                        className="mt-4 rounded-lg
                            bg-emerald-700 px-4 py-2
                            text-sm font-semibold text-white
                            disabled:opacity-50"
                    >

                        Yeni fiyat teklifi al

                    </button>

                </section>
            )}

            {quoteCurrencyMismatch && (

                <p
                    role="alert"
                    className="rounded-lg border
                        border-amber-200 bg-amber-50
                        p-4 text-sm text-amber-900"
                >

                    Aracın para birimi değişmiş olabilir.
                    Lütfen müsait araç sonuçlarını
                    yeniden getiriniz.

                </p>
            )}

            {latestQuote !== null && (

                <div className="space-y-3">

                    <QuotePriceSummary
                        quote={latestQuote.response}
                        isConfirmed={isConfirmed}
                        priceChanged={priceChanged}
                        onConfirm={handleConfirmQuote}
                    />

                    <button
                        type="button"
                        onClick={handleRequestQuote}
                        className="rounded-lg border
                            border-slate-300 bg-white
                            px-4 py-2 text-sm
                            font-medium text-slate-700
                            hover:bg-slate-50"
                    >

                        Fiyat teklifini yenile

                    </button>

                </div>
            )}

            {readyForReservation && (

                <p
                    role="status"
                    className="rounded-lg border
                        border-emerald-200 bg-emerald-50
                        p-4 text-sm font-medium
                        text-emerald-800"
                >

                    Rezervasyon bilgileriniz hazır.
                    Henüz rezervasyon oluşturulmadı.

                </p>
            )}

        </div>
    );
}