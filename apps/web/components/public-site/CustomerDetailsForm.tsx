"use client";

import { useId } from "react";

import type {
    CustomerDetailsFormValues,
    CustomerDetailsFormErrors,
} from "@/types/public-customer";

import {
    NAME_MAX_LENGTH,
    EMAIL_MAX_LENGTH,
    FLIGHT_NUMBER_MAX_LENGTH,
} from "@/lib/public-site/customer-details";

type CustomerDetailsFormProps = {
    values: CustomerDetailsFormValues;
    errors: CustomerDetailsFormErrors;

    onChange: (
        field: keyof CustomerDetailsFormValues,
        value: string,
    ) => void;

    onBlur?: (
        field: keyof CustomerDetailsFormValues,
    ) => void;
};

//Her input alanının hangi özelliklere sahip olacak
type CustomerFormField = {
    name: keyof CustomerDetailsFormValues;
    label: string;
    type: "text" | "email" | "tel" | "date";
    autoComplete: string;
    required: boolean;
    maxLength?: number;
    placeholder?: string;
    helpText?: string;
};

const CUSTOMER_FORM_FIELDS: CustomerFormField[] = [
    {
        name: "firstName",
        label: "Ad",
        type: "text",
        autoComplete: "given-name",
        required: true,
        maxLength: NAME_MAX_LENGTH,
        placeholder: "Adınız",
    },
    {
        name: "lastName",
        label: "Soyad",
        type: "text",
        autoComplete: "family-name",
        required: true,
        maxLength: NAME_MAX_LENGTH,
        placeholder: "Soyadınız",
    },
    {
        name: "phone",
        label: "Telefon numarası",
        type: "tel",
        autoComplete: "tel",
        required: true,
        placeholder: "+90 555 111 22 33",
        helpText:
            "Telefon numaranızı ülke koduyla birlikte giriniz.",
    },
    {
        name: "email",
        label: "E-posta adresi",
        type: "email",
        autoComplete: "email",
        required: true,
        maxLength: EMAIL_MAX_LENGTH,
        placeholder: "ornek@example.com",
    },
    {
        name: "emailConfirmation",
        label: "E-posta adresi tekrar",
        type: "email",
        autoComplete: "off",
        required: true,
        maxLength: EMAIL_MAX_LENGTH,
        placeholder: "E-posta adresinizi tekrar giriniz",
    },
    {
        name: "dateOfBirth",
        label: "Doğum tarihi",
        type: "date",
        autoComplete: "bday",
        required: true,
        helpText:
            "Araç alış tarihinde en az 18 yaşında olmalısınız.",
    },
    {
        name: "flightNumber",
        label: "Uçuş numarası (opsiyonel)",
        type: "text",
        autoComplete: "off",
        required: false,
        maxLength: FLIGHT_NUMBER_MAX_LENGTH,
        placeholder: "TK1234",
    },
];

export default function CustomerDetailsForm({
    values,
    errors,
    onChange,
    onBlur,
}: CustomerDetailsFormProps) {

    const formId = useId();

    return (
        <section
            aria-labelledby={`${formId}-title`}
            className="space-y-6 rounded-xl border
                border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
            <div>
                <h2
                    id={`${formId}-title`}
                    className="text-xl font-semibold text-slate-900"
                >
                    Müşteri bilgileri
                </h2>

                <p className="mt-1 text-sm text-slate-600">
                    Uçuş numarası dışındaki bütün alanlar zorunludur.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                {CUSTOMER_FORM_FIELDS.map((field) => {

                    const inputId =
                        `${formId}-${field.name}`;

                    const errorId =
                        `${inputId}-error`;

                    const helpId =
                        `${inputId}-help`;

                    const error =
                        errors[field.name];

                    const describedBy = [
                        field.helpText ? helpId : "",
                        error ? errorId : "",
                    ].filter(Boolean).join(" ");

                    return (
                        <div
                            key={field.name}
                            className={
                                field.name === "phone"
                                    ? "space-y-2 sm:col-span-2"
                                    : "space-y-2"
                            }
                        >
                            <label
                                htmlFor={inputId}
                                className="block text-sm font-medium
                                    text-slate-800"
                            >
                                {field.label}
                            </label>

                            <input
                                id={inputId}
                                name={field.name}
                                type={field.type}
                                value={values[field.name]}
                                required={field.required}
                                autoComplete={field.autoComplete}
                                maxLength={field.maxLength}
                                placeholder={field.placeholder}
                                aria-invalid={Boolean(error)}
                                aria-describedby={
                                    describedBy || undefined
                                }
                                onChange={(event) =>
                                    onChange(
                                        field.name,
                                        event.target.value,
                                    )
                                }
                                onBlur={() =>
                                    onBlur?.(field.name)
                                }
                                className={`w-full min-w-0 rounded-lg
                                    border bg-white px-3 py-3 text-sm
                                    text-slate-900 outline-none
                                    focus:ring-2 ${
                                        error
                                            ? "border-red-500 focus:ring-red-100"
                                            : "border-slate-300 focus:border-emerald-600 focus:ring-emerald-100"
                                    }`}
                            />

                            {field.helpText && (
                                <p
                                    id={helpId}
                                    className="text-xs text-slate-500"
                                >
                                    {field.helpText}
                                </p>
                            )}

                            {error && (
                                <p
                                    id={errorId}
                                    className="text-sm text-red-700"
                                >
                                    {error}
                                </p>
                            )}
                        </div>
                    );
                })}
            </div>

            <div className="space-y-2 rounded-lg
                bg-slate-50 p-4 text-sm text-slate-600">

                <h3 className="font-semibold text-slate-800">
                    Bilgilerinizin kullanımı
                </h3>

                <p>
                    Bilgileriniz rezervasyon talebinizin hazırlanması
                    ve talebiniz gönderildiğinde kiralama şirketinin
                    sizinle iletişim kurabilmesi için kullanılacaktır.
                </p>

                <p>
                    Bu adımda rezervasyon talebiniz henüz gönderilmez.
                </p>
            </div>
        </section>
    );
}