"use client";

import { useId, useState } from "react";
import type { FormEvent } from "react";

import type { ExtraServiceFormValues } from "@/types/extra-service";

import {
    EXTRA_SERVICE_NAME_MAX_LENGTH,
    EXTRA_SERVICE_DESCRIPTION_MAX_LENGTH,
    EXTRA_SERVICE_PRICING_TYPE_LABELS,
    EXTRA_SERVICE_PRICING_TYPES,
    EXTRA_SERVICE_CURRENCIES,
} from "@/lib/extra-services/constants";

import {
    DEFAULT_EXTRA_SERVICE_FORM_VALUES,
} from "@/lib/extra-services/form-utils";

import {
    validateExtraServiceForm,
    type ExtraServiceValidationErrors,
} from "@/lib/extra-services/validation";

type ExtraServiceFormProps = {
    initialValues?: ExtraServiceFormValues;
    onSubmit: (values: ExtraServiceFormValues) => void;
    onCancel: () => void;
    onValuesChange?: (values: ExtraServiceFormValues) => void;
    isSubmitting?: boolean;
    submitDisabled?: boolean;
    errorMessage?: string | null;
    submitLabel?: string;
    submittingLabel?: string;
};

const inputClassName =
    "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 disabled:cursor-not-allowed disabled:bg-slate-100";

const labelClassName =
    "mb-2 block text-sm font-medium text-slate-700";

const sectionClassName =
    "rounded-2xl border border-slate-200 bg-white p-5 sm:p-6";

export default function ExtraServiceForm({
    initialValues = DEFAULT_EXTRA_SERVICE_FORM_VALUES,
    onSubmit,
    onCancel,
    onValuesChange,
    isSubmitting = false,
    submitDisabled = false,
    errorMessage = null,
    submitLabel = "Kaydet",
    submittingLabel = "Kaydediliyor...",
}: ExtraServiceFormProps) {
    const formId = useId();

    const [values, setValues] =
        useState<ExtraServiceFormValues>(() => ({
            ...initialValues,
        }));

    const [errors, setErrors] =
        useState<ExtraServiceValidationErrors>({});

    function updateField<K extends keyof ExtraServiceFormValues>(
        field: K,
        value: ExtraServiceFormValues[K],
    ) {
        const nextValues = {
            ...values,
            [field]: value,
        };

        setValues(nextValues);

        setErrors((previous) => {
            const nextErrors = { ...previous };
            delete nextErrors[field];
            return nextErrors;
        });

        onValuesChange?.(nextValues);
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (isSubmitting || submitDisabled) {
            return;
        }

        const validationErrors =
            validateExtraServiceForm(values);

        setErrors(validationErrors);

        const firstInvalidField =
            Object.keys(validationErrors)[0];

        if (firstInvalidField) {
            const element =
                event.currentTarget.elements.namedItem(
                    firstInvalidField,
                );

            if (element instanceof HTMLElement) {
                element.focus();
            }

            return;
        }

        onSubmit(values);
    }

    function fieldId(field: keyof ExtraServiceFormValues) {
        return `${formId}-${field}`;
    }

    function errorId(field: keyof ExtraServiceFormValues) {
        return `${fieldId(field)}-error`;
    }

    function renderFieldError(
        field: keyof ExtraServiceFormValues,
    ) {
        if (!errors[field]) {
            return null;
        }

        return (
            <p
                id={errorId(field)}
                className="mt-2 text-sm text-red-600"
            >
                {errors[field]}
            </p>
        );
    }

    return (
        <form
            onSubmit={handleSubmit}
            noValidate
            aria-busy={isSubmitting}
            className="space-y-6"
        >
            {errorMessage && (
                <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                    {errorMessage}
                </div>
            )}

            <fieldset
                disabled={isSubmitting}
                className="min-w-0 space-y-6"
            >
                {/* Genel bilgiler */}

                <section className={sectionClassName}>
                    <h2 className="mb-5 text-lg font-semibold text-slate-900">
                        Genel Bilgiler
                    </h2>

                    <div className="space-y-5">
                        <div>
                            <label
                                htmlFor={fieldId("name")}
                                className={labelClassName}
                            >
                                Ek hizmet adı *
                            </label>

                            <input
                                id={fieldId("name")}
                                name="name"
                                type="text"
                                value={values.name}
                                onChange={(event) =>
                                    updateField(
                                        "name",
                                        event.target.value,
                                    )
                                }
                                placeholder="Örn. Bebek Koltuğu"
                                required
                                aria-invalid={Boolean(errors.name)}
                                aria-describedby={
                                    errors.name
                                        ? `${fieldId("name")}-count ${errorId("name")}`
                                        : `${fieldId("name")}-count`
                                }
                                className={inputClassName}
                            />

                            <p
                                id={`${fieldId("name")}-count`}
                                className="mt-1 text-right text-xs text-slate-500"
                            >
                                {[...values.name.trim()].length}
                                {" / "}
                                {EXTRA_SERVICE_NAME_MAX_LENGTH}
                            </p>

                            {renderFieldError("name")}
                        </div>

                        <div>
                            <label
                                htmlFor={fieldId("description")}
                                className={labelClassName}
                            >
                                Açıklama
                            </label>

                            <textarea
                                id={fieldId("description")}
                                name="description"
                                rows={4}
                                value={values.description}
                                onChange={(event) =>
                                    updateField(
                                        "description",
                                        event.target.value,
                                    )
                                }
                                placeholder="Ek hizmet hakkında açıklama giriniz..."
                                aria-invalid={
                                    Boolean(errors.description)
                                }
                                aria-describedby={
                                    errors.description
                                        ? `${fieldId("description")}-count ${errorId("description")}`
                                        : `${fieldId("description")}-count`
                                }
                                className={inputClassName}
                            />

                            <p
                                id={`${fieldId("description")}-count`}
                                className="mt-1 text-right text-xs text-slate-500"
                            >
                                {
                                    [...values.description.trim()]
                                        .length
                                }
                                {" / "}
                                {EXTRA_SERVICE_DESCRIPTION_MAX_LENGTH}
                            </p>

                            {renderFieldError("description")}
                        </div>
                    </div>
                </section>

                {/* Ücretlendirme */}

                <section className={sectionClassName}>
                    <h2 className="mb-5 text-lg font-semibold text-slate-900">
                        Ücretlendirme
                    </h2>

                    <div className="space-y-5">
                        <div>
                            <label
                                htmlFor={fieldId("pricingType")}
                                className={labelClassName}
                            >
                                Ücretlendirme türü *
                            </label>

                            <select
                                id={fieldId("pricingType")}
                                name="pricingType"
                                value={values.pricingType}
                                onChange={(event) =>
                                    updateField(
                                        "pricingType",
                                        event.target.value as ExtraServiceFormValues["pricingType"],
                                    )
                                }
                                required
                                aria-invalid={
                                    Boolean(errors.pricingType)
                                }
                                aria-describedby={
                                    errors.pricingType
                                        ? errorId("pricingType")
                                        : undefined
                                }
                                className={inputClassName}
                            >
                                {EXTRA_SERVICE_PRICING_TYPES.map(
                                    (type) => (
                                        <option
                                            key={type}
                                            value={type}
                                        >
                                            {
                                                EXTRA_SERVICE_PRICING_TYPE_LABELS[
                                                    type
                                                ]
                                            }
                                        </option>
                                    ),
                                )}
                            </select>

                            <p className="mt-2 text-xs text-slate-500">
                                {values.pricingType === "PER_DAY"
                                    ? "Hizmet ücreti kiralama günleri üzerinden hesaplanır."
                                    : "Hizmet ücreti kiralama süresinden bağımsız olarak uygulanır."}
                            </p>

                            {renderFieldError("pricingType")}
                        </div>

                        <div className="grid gap-5 sm:grid-cols-2">
                            <div>
                                <label
                                    htmlFor={fieldId("price")}
                                    className={labelClassName}
                                >
                                    Fiyat *
                                </label>

                                <input
                                    id={fieldId("price")}
                                    name="price"
                                    type="text"
                                    inputMode="decimal"
                                    value={values.price}
                                    onChange={(event) =>
                                        updateField(
                                            "price",
                                            event.target.value,
                                        )
                                    }
                                    placeholder="250.00"
                                    required
                                    aria-invalid={
                                        Boolean(errors.price)
                                    }
                                    aria-describedby={
                                        errors.price
                                            ? `${fieldId("price")}-hint ${errorId("price")}`
                                            : `${fieldId("price")}-hint`
                                    }
                                    className={inputClassName}
                                />

                                <p
                                    id={`${fieldId("price")}-hint`}
                                    className="mt-2 text-xs text-slate-500"
                                >
                                    Örn. 250.50 — ondalık ayırıcı
                                    olarak nokta kullanınız.
                                </p>

                                {renderFieldError("price")}
                            </div>

                            <div>
                                <label
                                    htmlFor={fieldId("currency")}
                                    className={labelClassName}
                                >
                                    Para birimi *
                                </label>

                                <select
                                    id={fieldId("currency")}
                                    name="currency"
                                    value={values.currency}
                                    onChange={(event) =>
                                        updateField(
                                            "currency",
                                            event.target.value as ExtraServiceFormValues["currency"],
                                        )
                                    }
                                    required
                                    aria-invalid={
                                        Boolean(errors.currency)
                                    }
                                    aria-describedby={
                                        errors.currency
                                            ? errorId("currency")
                                            : undefined
                                    }
                                    className={inputClassName}
                                >
                                    {EXTRA_SERVICE_CURRENCIES.map(
                                        (currency) => (
                                            <option
                                                key={currency}
                                                value={currency}
                                            >
                                                {currency}
                                            </option>
                                        ),
                                    )}
                                </select>

                                {renderFieldError("currency")}
                            </div>
                        </div>
                    </div>
                </section>

                {/* Hizmet ayarları */}

                <section className={sectionClassName}>
                    <h2 className="mb-5 text-lg font-semibold text-slate-900">
                        Hizmet Ayarları
                    </h2>

                    <div className="space-y-5">
                        <div>
                            <label
                                htmlFor={fieldId("maxQuantity")}
                                className={labelClassName}
                            >
                                Maksimum miktar *
                            </label>

                            <input
                                id={fieldId("maxQuantity")}
                                name="maxQuantity"
                                type="text"
                                inputMode="numeric"
                                value={values.maxQuantity}
                                onChange={(event) =>
                                    updateField(
                                        "maxQuantity",
                                        event.target.value,
                                    )
                                }
                                required
                                aria-invalid={
                                    Boolean(errors.maxQuantity)
                                }
                                aria-describedby={
                                    errors.maxQuantity
                                        ? `${fieldId("maxQuantity")}-hint ${errorId("maxQuantity")}`
                                        : `${fieldId("maxQuantity")}-hint`
                                }
                                className={inputClassName}
                            />

                            <p
                                id={`${fieldId("maxQuantity")}-hint`}
                                className="mt-2 text-xs text-slate-500"
                            >
                                Bir rezervasyonda seçilebilecek
                                maksimum hizmet adedi. Stok
                                miktarını ifade etmez.
                            </p>

                            {renderFieldError("maxQuantity")}
                        </div>

                        <div className="rounded-xl border border-slate-200 p-4">
                            <div className="flex items-center justify-between gap-4">
                                <div>
                                    <label
                                        htmlFor={fieldId("isActive")}
                                        className="text-sm font-medium text-slate-900"
                                    >
                                        Aktif hizmet
                                    </label>

                                    <p
                                        id={`${fieldId("isActive")}-hint`}
                                        className="mt-1 text-xs text-slate-500"
                                    >
                                        Hizmetin yeni rezervasyonlarda
                                        seçilebilmesini sağlar.
                                    </p>
                                </div>

                                <button
                                    id={fieldId("isActive")}
                                    name="isActive"
                                    type="button"
                                    role="switch"
                                    aria-checked={values.isActive}
                                    aria-describedby={
                                        `${fieldId("isActive")}-hint`
                                    }
                                    aria-invalid={
                                        Boolean(errors.isActive)
                                    }
                                    onClick={() =>
                                        updateField(
                                            "isActive",
                                            !values.isActive,
                                        )
                                    }
                                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:opacity-50 ${
                                        values.isActive
                                            ? "bg-emerald-600"
                                            : "bg-slate-300"
                                    }`}
                                >
                                    <span
                                        className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                                            values.isActive
                                                ? "translate-x-5"
                                                : "translate-x-0.5"
                                        }`}
                                    />
                                </button>
                            </div>

                            {renderFieldError("isActive")}
                        </div>

                        {!values.isActive && (
                            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                                Pasif hizmetler yeni rezervasyonlarda
                                seçilemez.
                            </div>
                        )}
                    </div>
                </section>
            </fieldset>

            {/* Form butonları */}

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                    type="button"
                    onClick={onCancel}
                    disabled={isSubmitting}
                    className="rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    Vazgeç
                </button>

                <button
                    type="submit"
                    disabled={isSubmitting || submitDisabled}
                    className="rounded-xl bg-[#285344] px-6 py-3 text-sm font-medium text-white transition hover:bg-[#1d4034] disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {isSubmitting
                        ? submittingLabel
                        : submitLabel}
                </button>
            </div>
        </form>
    );
}