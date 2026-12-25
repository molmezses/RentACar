"use client";

import {
    useState,
    useEffect,
} from "react";

import type {
    PublicLocation,
} from "@/types/public-catalog";

import type {
    RentalDetailsFormValues,
    RentalDetailsFormErrors,
} from "@/types/public-availability";

import {
    prepareAvailabilityQuery,
} from "@/lib/public-site/rental-details";

import {
    restoreRentalDetailsFormValues,
    toBookingRentalDetails,
} from "@/lib/public-site/booking-rental-details";

import {
    useAvailability,
} from "@/lib/public-site/use-availability";

import { useBooking } from "./BookingProvider";

import RentalDetailsForm from "./RentalDetailsForm";

import AvailabilityResults from "./AvailabilityResults";

type PublicAvailabilitySearchProps = {
    locations: PublicLocation[];
};

//Müşterinin henüz üzerinde çalıştığı geçici form durumunu saklayacağız
type RentalSearchDraft = {
    //kullanıcının form girişleri
    values: RentalDetailsFormValues;

    //Form doğrulama sonucu ve hazırlanmış sorgu
    //ReturnType bir fonksiyonun dönüş tipini elde etmemizi sağlar
    validation: ReturnType<
        typeof prepareAvailabilityQuery
    >;

    //Kullanıcının değiştirdiği form alanları
    //touched ile müşterinin hangi alanları değiştirdiğini takip ederiz
    touched: Partial<
        Record<keyof RentalDetailsFormValues, boolean>
    >;
};

const AVAILABILITY_PAGE_SIZE = 20;

const FORM_FIELDS: (keyof RentalDetailsFormValues)[] = [
    "pickupLocationId",
    "returnLocationId",
    "pickupAtLocal",
    "returnAtLocal",
];

export default function PublicAvailabilitySearch({
    locations,
}: PublicAvailabilitySearchProps) {
    const {
        tenant,
        state: bookingState,
        dispatch,
    } = useBooking(); //Daha önce oluşturduğumuz BookingContext içerisindeki bilgilere erişmemizi sağlar

    const [draft, setDraft] =
        useState<RentalSearchDraft>(() => {
            const values =
                restoreRentalDetailsFormValues(
                    bookingState,
                    locations,
                    tenant.timeZone,
                );

            return {
                values,
                validation: prepareAvailabilityQuery(
                    values,
                    locations,
                    tenant.timeZone,
                ),
                touched: {},
            };
        });

    const [page, setPage] = useState(1);

    //Form doğrulamasının sonucuna göre useAvailability hook'una gönderilecek sorguyu oluşturuyor
    const query = draft.validation.query
        ? {
            ...draft.validation.query,
            page,
            limit: AVAILABILITY_PAGE_SIZE,
        }
        : null;

    const {
        state: availabilityState,
        retry,
    } = useAvailability(
        tenant.slug,
        query,
    );

    useEffect(() => {
        dispatch({
            type: "SET_RENTAL_DETAILS",
            payload: toBookingRentalDetails(
                draft.validation.query,
            ),
        });
    }, [
        dispatch,
        draft.validation.query,
    ]);

    useEffect(() => {
        if (bookingState.vehicleId === null) {
            return;
        }

        const selectionIsInvalid =
            availabilityState.status === "idle" ||
            availabilityState.status === "error" ||
            (
                availabilityState.status === "success" &&
                !availabilityState.data.items.some(
                    (vehicle) =>
                        vehicle.id === bookingState.vehicleId,
                )
            );

        if (selectionIsInvalid) {
            dispatch({
                type: "SET_VEHICLE",
                payload: null,
            });
        }
    }, [
        availabilityState,
        bookingState.vehicleId,
        dispatch,
    ]);

    //Müşteri formdaki herhangi bir alanı değiştirdiğinde çalışacak.
    function handleFormChange(
        field: keyof RentalDetailsFormValues,
        value: string,
    ) {
        if (draft.values[field] === value) {
            return;
        }

        const nextValues = {
            ...draft.values,
            [field]: value,
        };

        const validation =
            prepareAvailabilityQuery(
                nextValues,
                locations,
                tenant.timeZone,
            );

        setDraft({
            values: nextValues,
            validation,
            touched: {
                ...draft.touched,
                [field]: true,
            },
        });

        setPage(1);

        dispatch({
            type: "SET_RENTAL_DETAILS",
            payload: toBookingRentalDetails(
                validation.query,
            ),
        });
    }

    function revalidateCurrentForm(): boolean {
        const validation =
            prepareAvailabilityQuery(
                draft.values,
                locations,
                tenant.timeZone,
            );

        const previous = draft.validation.query;
        const next = validation.query;

        setDraft({
            ...draft,
            validation,
        });

        dispatch({
            type: "SET_RENTAL_DETAILS",
            payload: toBookingRentalDetails(next),
        });

        const sameQuery =
            previous !== null &&
            next !== null &&
            previous.pickupLocationId === next.pickupLocationId &&
            previous.returnLocationId === next.returnLocationId &&
            previous.pickupAt === next.pickupAt &&
            previous.returnAt === next.returnAt;

        if (!sameQuery) {
            setPage(1);
            return false;
        }

        return true;
    }

    //Müşterinin seçtiği aracın ID değerini BookingProvider içerisinde saklı
    function handleVehicleSelect(
        vehicleId: string,
    ) {
        if (availabilityState.status !== "success") {
            return;
        }

        const vehicleExists =
            availabilityState.data.items.some(
                (vehicle) => vehicle.id === vehicleId,
            );

        if (!vehicleExists) {
            return;
        }

        if (!revalidateCurrentForm()) {
            return;
        }

        dispatch({
            type: "SET_VEHICLE",
            payload: vehicleId,
        });
    }

    function handlePageChange(
        nextPage: number,
    ) {
        if (
            availabilityState.status !== "success" ||
            !Number.isSafeInteger(nextPage) ||
            nextPage < 1 ||
            nextPage === page
        ) {
            return;
        }

        if (!revalidateCurrentForm()) {
            return;
        }

        dispatch({
            type: "SET_VEHICLE",
            payload: null,
        });

        setPage(nextPage);
    }

    function handleRetry() {
        if (!revalidateCurrentForm()) {
            return;
        }

        dispatch({
            type: "SET_VEHICLE",
            payload: null,
        });

        retry();
    }

    const visibleErrors: RentalDetailsFormErrors = {};

    for (const field of FORM_FIELDS) {
        const error =
            draft.validation.errors[field];

        const shouldShowError =
            draft.touched[field] ||
            draft.values[field] !== "";

        if (error && shouldShowError) {
            visibleErrors[field] = error;
        }
    }

    return (
        <div className="space-y-8">
            <RentalDetailsForm
                locations={locations}
                tenantTimeZone={tenant.timeZone}
                values={draft.values}
                errors={visibleErrors}
                onChange={handleFormChange}
            />

            <AvailabilityResults
                state={availabilityState}
                selectedVehicleId={bookingState.vehicleId}
                onSelect={handleVehicleSelect}
                onPageChange={handlePageChange}
                onRetry={handleRetry}
            />
        </div>
    );
}