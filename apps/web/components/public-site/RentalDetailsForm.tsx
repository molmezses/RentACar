import { useId } from "react";

import type { PublicLocation } from "@/types/public-catalog";

import type {
    RentalDetailsFormValues,
    RentalDetailsFormErrors,
} from "@/types/public-availability";

import {
    getPickupLocations,
    getReturnLocations,
} from "@/lib/public-site/location-utils";

import {
    getLocationTimeZone,
} from "@/lib/public-site/date-time-utils";

//Bileşenimizin dışarıdan hangi bilgileri alacak
type RentalDetailsFormProps = {
    locations: PublicLocation[];
    tenantTimeZone: string;
    values: RentalDetailsFormValues; //Müşterinin mevcut form seçimleri
    errors: RentalDetailsFormErrors; //	Form doğrulamasında oluşan hata mesajları
    onChange: (
        field: keyof RentalDetailsFormValues,
        value: string,
    ) => void;
};

//Oluşturacağımız ortak bileşenin alacağı parametreler
type RentalEndpointFieldsProps = {
    label: "Alış" | "İade";
    locations: PublicLocation[];
    tenantTimeZone: string;
    locationId: string;
    dateTime: string;
    locationError?: string;
    dateTimeError?: string;
    onLocationChange: (value: string) => void;
    onDateTimeChange: (value: string) => void;
};

const inputClassName =
    "w-full rounded-lg border border-slate-300 " +
    "bg-white px-3 py-2.5 text-sm text-slate-900 " +
    "focus:border-emerald-600 focus:outline-none " +
    "focus:ring-2 focus:ring-emerald-600/20 " +
    "disabled:bg-slate-100";

function RentalEndpointFields({
    label,
    locations,
    tenantTimeZone,
    locationId,
    dateTime,
    locationError,
    dateTimeError,
    onLocationChange,
    onDateTimeChange,
}: RentalEndpointFieldsProps) {
    const id = useId();

    const selectedLocation = locations.find(
        (location) => location.id === locationId,
    );

    const timeZone = selectedLocation
        ? getLocationTimeZone(
            selectedLocation,
            tenantTimeZone,
        )
        : null;

    const locationInputId = `${id}-location`;
    const dateTimeInputId = `${id}-datetime`;

    const locationErrorId = `${id}-location-error`;
    const dateTimeErrorId = `${id}-datetime-error`;
    const timeZoneHintId = `${id}-timezone`;

    return (
        <fieldset className="min-w-0 space-y-4">
            <legend className="mb-4 text-lg font-semibold">
                {label}
            </legend>

            <div className="space-y-2">
                <label
                    htmlFor={locationInputId}
                    className="block text-sm font-medium"
                >
                    {label} lokasyonu
                </label>

                <select
                    id={locationInputId}
                    value={locationId}
                    onChange={(event) =>  //müşteri farklı lokasyon seçtiğinde çalışır
                        onLocationChange(event.target.value)
                    }
                    disabled={locations.length === 0}
                    aria-invalid={Boolean(locationError)}
                    aria-describedby={
                        locationError
                            ? locationErrorId
                            : undefined
                    }
                    className={inputClassName}
                >
                    <option value="">
                        Lokasyon seçiniz
                    </option>

                    {locations.map((location) => (
                        <option
                            key={location.id}
                            value={location.id}
                        >
                            {location.name}
                        </option>
                    ))}
                </select>

                {locations.length === 0 && (
                    <p className="text-sm text-slate-600">
                        Uygun lokasyon bulunamadı.
                    </p>
                )}

                {locationError && (
                    <p
                        id={locationErrorId}
                        className="text-sm text-red-600"
                    >
                        {locationError}
                    </p>
                )}
            </div>

            <div className="space-y-2">
                <label
                    htmlFor={dateTimeInputId}
                    className="block text-sm font-medium"
                >
                    {label} tarihi ve saati
                </label>

                <input
                    id={dateTimeInputId}
                    type="datetime-local"
                    step={60}
                    value={dateTime}
                    onChange={(event) =>
                        onDateTimeChange(event.target.value)
                    }
                    aria-invalid={Boolean(dateTimeError)} //aria-invalid: Alanın geçersiz olup olmadığını belirtir
                    aria-describedby={ //aria-describedby: Input alanıyla hata mesajını veya açıklamayı ilişkilendirir
                        [
                            timeZone ? timeZoneHintId : null,
                            dateTimeError ? dateTimeErrorId : null,
                        ]
                            .filter(Boolean)
                            .join(" ") || undefined
                    }
                    className={inputClassName}
                />

                {timeZone && (
                    <p
                        id={timeZoneHintId}
                        className="text-sm text-slate-500"
                    >
                        Yerel saat dilimi: {timeZone}
                    </p>
                )}

                {dateTimeError && (
                    <p
                        id={dateTimeErrorId}
                        className="text-sm text-red-600"
                    >
                        {dateTimeError}
                    </p>
                )}
            </div>
        </fieldset>
    );
}

//Oluşturduğumuz ortak RentalEndpointFields bileşenini iki defa kullanarak kiralama formunun tamamını oluşturuyor
export default function RentalDetailsForm({
    locations,
    tenantTimeZone,
    values,
    errors,
    onChange,
}: RentalDetailsFormProps) {
    const pickupLocations =
        getPickupLocations(locations);

    const returnLocations =
        getReturnLocations(locations);

    return (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-6 text-xl font-semibold">
                Kiralama bilgileri
            </h2>

            <div className="grid gap-8 md:grid-cols-2">
                <RentalEndpointFields
                    label="Alış"
                    locations={pickupLocations}
                    tenantTimeZone={tenantTimeZone}
                    locationId={values.pickupLocationId}
                    dateTime={values.pickupAtLocal}
                    locationError={errors.pickupLocationId}
                    dateTimeError={errors.pickupAtLocal}
                    onLocationChange={(value) =>
                        onChange("pickupLocationId", value)
                    }
                    onDateTimeChange={(value) =>
                        onChange("pickupAtLocal", value)
                    }
                />

                <RentalEndpointFields
                    label="İade"
                    locations={returnLocations}
                    tenantTimeZone={tenantTimeZone}
                    locationId={values.returnLocationId}
                    dateTime={values.returnAtLocal}
                    locationError={errors.returnLocationId}
                    dateTimeError={errors.returnAtLocal}
                    onLocationChange={(value) =>
                        onChange("returnLocationId", value)
                    }
                    onDateTimeChange={(value) =>
                        onChange("returnAtLocal", value)
                    }
                />
            </div>
        </section>
    );
}