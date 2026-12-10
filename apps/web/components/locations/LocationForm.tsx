"use client";

import {
    useId,
    useState,
    type FormEvent,
} from "react";

import type {
    LocationFormValues,
    LocationType,
} from "@/types/location";

import {
    LOCATION_TYPES,
    LOCATION_TYPE_LABELS,
    LOCATION_NAME_MAX_LENGTH,
    LOCATION_ADDRESS_MAX_LENGTH,
} from "@/lib/locations/constants";

import {
    validateLocationForm,
    type LocationValidationErrors,
} from "@/lib/locations/validation";

type LocationFormProps = {
    initialValues: LocationFormValues;
    onSubmit: (
        values: LocationFormValues,
    ) => Promise<void> | void;
    onCancel: () => void;
    isSubmitting?: boolean;
    errorMessage?: string | null;
    submitLabel?: string;
    submittingLabel?: string;
    submitDisabled?: boolean;
};

const INPUT_CLASS =
    "w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition-colors focus:ring-2 focus:ring-[#285344]/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-70";

const LABEL_CLASS =
    "mb-2 block text-sm font-medium text-slate-700";

function getInputClass(hasError: boolean): string {
    return `${INPUT_CLASS} ${
        hasError
            ? "border-red-400 focus:border-red-500"
            : "border-slate-300 focus:border-[#285344]"
    }`;
}

type BooleanFieldProps = {
    id: string;
    label: string;
    description: string;
    checked: boolean;
    disabled: boolean;
    onChange: (checked: boolean) => void;
};

function BooleanField({
    id,
    label,
    description,
    checked,
    disabled,
    onChange,
}: BooleanFieldProps) {
    return (
        <label
            htmlFor={id}
            className={`flex items-start justify-between gap-4 rounded-xl border p-4 transition-colors ${
                checked
                    ? "border-[#c8dcd2] bg-[#f5faf7]"
                    : "border-slate-200 bg-white"
            } ${
                disabled
                    ? "cursor-not-allowed opacity-60"
                    : "cursor-pointer hover:border-[#285344]"
            }`}
        >
            <div className="min-w-0">
                <span className="block text-sm font-medium text-slate-800">
                    {label}
                </span>

                <span
                    id={`${id}-description`}
                    className="mt-1 block text-xs leading-relaxed text-slate-500"
                >
                    {description}
                </span>
            </div>

            <span className="relative mt-0.5 inline-flex shrink-0">
                <input
                    id={id}
                    type="checkbox"
                    role="switch"
                    checked={checked}
                    disabled={disabled}
                    aria-describedby={`${id}-description`}
                    onChange={(event) =>
                        onChange(event.target.checked)
                    }
                    className="peer sr-only"
                />

                <span
                    aria-hidden="true"
                    className="h-6 w-11 rounded-full bg-slate-300 transition-colors peer-checked:bg-[#285344] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#285344]"
                />

                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-5"
                />
            </span>
        </label>
    );
}

export default function LocationForm({
    initialValues,
    onSubmit,
    onCancel,
    isSubmitting = false,
    errorMessage = null,
    submitLabel = "Kaydet",
    submittingLabel = "Kaydediliyor...",
    submitDisabled = false,
}: LocationFormProps) {
    const formId = useId();

    const [values, setValues] =
        useState<LocationFormValues>(() => ({
            ...initialValues,
        }));

    const [errors, setErrors] =
        useState<LocationValidationErrors>({});

    const nameId = `${formId}-name`;
    const typeId = `${formId}-type`;
    const addressId = `${formId}-address`;

    function handleChange<
        K extends keyof LocationFormValues,
    >(
        field: K,
        value: LocationFormValues[K],
    ) {
        setValues((current) => ({
            ...current,
            [field]: value,
        }));

        setErrors((current) => {
            if (!current[field]) {
                return current;
            }

            const nextErrors = {
                ...current,
            };

            delete nextErrors[field];

            return nextErrors;
        });
    }

    async function handleSubmit(
        event: FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        if (isSubmitting || submitDisabled) {
            return;
        }

        const validationErrors =
            validateLocationForm(values);

        setErrors(validationErrors);

        if (Object.keys(validationErrors).length > 0) {
            const firstInvalidField = (
                ["name", "type", "address"] as const
            ).find((field) => validationErrors[field]);

            if (firstInvalidField) {
                event.currentTarget
                    .querySelector<HTMLElement>(
                        `[name="${firstInvalidField}"]`,
                    )
                    ?.focus();
            }

            return;
        }

        await onSubmit({ ...values });
    }

    return (
        <form
            noValidate
            onSubmit={handleSubmit}
            aria-busy={isSubmitting}
            className="space-y-6"
        >
            {errorMessage && (
                <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-relaxed text-red-700"
                >
                    {errorMessage}
                </div>
            )}

            <section
                aria-labelledby={`${formId}-general-heading`}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
            >
                <div className="mb-6">
                    <h2
                        id={`${formId}-general-heading`}
                        className="text-lg font-semibold text-slate-900"
                    >
                        Genel bilgiler
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                        Lokasyonun temel bilgilerini girin.
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div>
                        <label
                            htmlFor={nameId}
                            className={LABEL_CLASS}
                        >
                            Lokasyon adı{" "}
                            <span
                                aria-hidden="true"
                                className="text-red-500"
                            >
                                *
                            </span>
                        </label>

                        <input
                            id={nameId}
                            name="name"
                            type="text"
                            value={values.name}
                            required
                            disabled={isSubmitting}
                            autoComplete="off"
                            placeholder="Örn. Merkez Ofis"
                            aria-invalid={Boolean(errors.name)}
                            aria-describedby={
                                errors.name
                                    ? `${nameId}-hint ${nameId}-error`
                                    : `${nameId}-hint`
                            }
                            onChange={(event) =>
                                handleChange(
                                    "name",
                                    event.target.value,
                                )
                            }
                            className={getInputClass(
                                Boolean(errors.name),
                            )}
                        />

                        <div
                            id={`${nameId}-hint`}
                            className="mt-1.5 flex justify-between gap-3 text-xs text-slate-500"
                        >
                            <span>
                                Lokasyonun görünen adı.
                            </span>

                            <span className="shrink-0">
                                {[...values.name.trim()].length}
                                /{LOCATION_NAME_MAX_LENGTH}
                            </span>
                        </div>

                        {errors.name && (
                            <p
                                id={`${nameId}-error`}
                                role="alert"
                                className="mt-1.5 text-xs text-red-600"
                            >
                                {errors.name}
                            </p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor={typeId}
                            className={LABEL_CLASS}
                        >
                            Lokasyon türü{" "}
                            <span
                                aria-hidden="true"
                                className="text-red-500"
                            >
                                *
                            </span>
                        </label>

                        <select
                            id={typeId}
                            name="type"
                            value={values.type}
                            required
                            disabled={isSubmitting}
                            aria-invalid={Boolean(errors.type)}
                            aria-describedby={
                                errors.type
                                    ? `${typeId}-hint ${typeId}-error`
                                    : `${typeId}-hint`
                            }
                            onChange={(event) =>
                                handleChange(
                                    "type",
                                    event.target.value as LocationType,
                                )
                            }
                            className={getInputClass(
                                Boolean(errors.type),
                            )}
                        >
                            {LOCATION_TYPES.map((type) => (
                                <option
                                    key={type}
                                    value={type}
                                >
                                    {LOCATION_TYPE_LABELS[type]}
                                </option>
                            ))}
                        </select>

                        <p
                            id={`${typeId}-hint`}
                            className="mt-1.5 text-xs text-slate-500"
                        >
                            Lokasyonun kullanım kategorisi.
                        </p>

                        {errors.type && (
                            <p
                                id={`${typeId}-error`}
                                role="alert"
                                className="mt-1.5 text-xs text-red-600"
                            >
                                {errors.type}
                            </p>
                        )}
                    </div>

                    <div className="md:col-span-2">
                        <label
                            htmlFor={addressId}
                            className={LABEL_CLASS}
                        >
                            Adres{" "}
                            <span className="font-normal text-slate-400">
                                (Opsiyonel)
                            </span>
                        </label>

                        <textarea
                            id={addressId}
                            name="address"
                            rows={4}
                            value={values.address}
                            disabled={isSubmitting}
                            placeholder="Lokasyonun açık adresini girin."
                            aria-invalid={Boolean(errors.address)}
                            aria-describedby={
                                errors.address
                                    ? `${addressId}-hint ${addressId}-error`
                                    : `${addressId}-hint`
                            }
                            onChange={(event) =>
                                handleChange(
                                    "address",
                                    event.target.value,
                                )
                            }
                            className={`${getInputClass(
                                Boolean(errors.address),
                            )} min-h-28 resize-y`}
                        />

                        <div
                            id={`${addressId}-hint`}
                            className="mt-1.5 flex justify-between gap-3 text-xs text-slate-500"
                        >
                            <span>
                                Mahalle, cadde, ilçe ve şehir bilgisi.
                            </span>

                            <span className="shrink-0">
                                {[...values.address.trim()].length}
                                /{LOCATION_ADDRESS_MAX_LENGTH}
                            </span>
                        </div>

                        {errors.address && (
                            <p
                                id={`${addressId}-error`}
                                role="alert"
                                className="mt-1.5 text-xs text-red-600"
                            >
                                {errors.address}
                            </p>
                        )}
                    </div>
                </div>
            </section>

            <section
                aria-labelledby={`${formId}-settings-heading`}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
            >
                <div className="mb-6">
                    <h2
                        id={`${formId}-settings-heading`}
                        className="text-lg font-semibold text-slate-900"
                    >
                        Lokasyon ayarları
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                        Lokasyonun aktiflik ve araç teslim
                        işlemlerine ilişkin izinlerini belirleyin.
                    </p>
                </div>

                <div className="space-y-3">
                    <BooleanField
                        id={`${formId}-active`}
                        label="Aktif lokasyon"
                        description="Lokasyonun yeni rezervasyonlarda kullanılabilmesini sağlar."
                        checked={values.isActive}
                        disabled={isSubmitting}
                        onChange={(checked) =>
                            handleChange(
                                "isActive",
                                checked,
                            )
                        }
                    />

                    <BooleanField
                        id={`${formId}-pickup`}
                        label="Araç teslim alma"
                        description="Müşteriler bu lokasyondan araç teslim alabilir."
                        checked={values.allowsPickup}
                        disabled={isSubmitting}
                        onChange={(checked) =>
                            handleChange(
                                "allowsPickup",
                                checked,
                            )
                        }
                    />

                    <BooleanField
                        id={`${formId}-return`}
                        label="Araç iade etme"
                        description="Müşteriler araçlarını bu lokasyona iade edebilir."
                        checked={values.allowsReturn}
                        disabled={isSubmitting}
                        onChange={(checked) =>
                            handleChange(
                                "allowsReturn",
                                checked,
                            )
                        }
                    />
                </div>

                {!values.isActive && (
                    <div
                        role="status"
                        className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800"
                    >
                        Pasif lokasyonlar yeni rezervasyonlarda
                        teslim alma veya iade noktası olarak
                        kullanılamaz.
                    </div>
                )}

                {values.isActive &&
                    !values.allowsPickup &&
                    !values.allowsReturn && (
                        <div
                            role="status"
                            className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800"
                        >
                            Bu lokasyon aktif olsa da teslim alma
                            ve iade izinleri kapalı olduğundan
                            bu işlemlerde kullanılamaz.
                        </div>
                    )}
            </section>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
                <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={onCancel}
                    className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285344] disabled:cursor-not-allowed disabled:opacity-50"
                >
                    Vazgeç
                </button>

                <button
                    type="submit"
                    disabled={
                        isSubmitting || submitDisabled
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#285344] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1d4033] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285344] disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {isSubmitting && (
                        <svg
                            aria-hidden="true"
                            className="h-4 w-4 motion-safe:animate-spin"
                            viewBox="0 0 24 24"
                            fill="none"
                        >
                            <circle
                                cx="12"
                                cy="12"
                                r="9"
                                stroke="currentColor"
                                strokeWidth="3"
                                className="opacity-25"
                            />

                            <path
                                d="M21 12a9 9 0 0 0-9-9"
                                stroke="currentColor"
                                strokeWidth="3"
                                strokeLinecap="round"
                            />
                        </svg>
                    )}

                    {isSubmitting
                        ? submittingLabel
                        : submitLabel}
                </button>
            </div>
        </form>
    );
}