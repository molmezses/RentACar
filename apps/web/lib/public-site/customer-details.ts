import type {
    PublicReservationCustomer,
    CustomerDetailsFormValues,
    CustomerDetailsFormErrors,
} from "@/types/public-customer";

import {
    validateCustomerAge,
} from "./customer-age-validation";

export const NAME_MAX_LENGTH = 100;

export const EMAIL_MAX_LENGTH = 254;

export const FLIGHT_NUMBER_MAX_LENGTH = 32;

const PHONE_PATTERN = /^\+[1-9]\d{1,14}$/;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type CustomerDetailsPayload = {
    customer: PublicReservationCustomer;
    flightNumber?: string;
};

//Fonksiyon nasıl bir sonuç döndürecek
type CustomerDetailsValidationResult = {
    data: CustomerDetailsPayload | null;
    errors: CustomerDetailsFormErrors;
};

//Müşterinin telefon numarasını standart biçime dönüştürür
export function normalizeCustomerPhone(
    phone: string,
): string {

    return phone
        .trim()
        .replace(/[\s()-]/g, "");
}

//Müşterinin emailini normalize eder
export function normalizeCustomerEmail(
    email: string,
): string {

    return email.trim().toLowerCase();
}

export function prepareCustomerDetails(
    values: CustomerDetailsFormValues,
    pickupAt: string,
    pickupTimeZone: string,
): CustomerDetailsValidationResult {

    const errors: CustomerDetailsFormErrors = {};

    const firstName = values.firstName.trim();

    const lastName = values.lastName.trim();

    const phone = normalizeCustomerPhone(values.phone);

    const email = normalizeCustomerEmail(values.email);

    const emailConfirmation =
        normalizeCustomerEmail(values.emailConfirmation);

    const dateOfBirth = values.dateOfBirth;

    const flightNumber = values.flightNumber.trim();

    if (firstName === "") {
        errors.firstName = "Adınızı giriniz.";

    } else if (firstName.length > NAME_MAX_LENGTH) {
        errors.firstName =
            "Ad en fazla 100 karakter olabilir.";
    }

    if (lastName === "") {
        errors.lastName = "Soyadınızı giriniz.";

    } else if (lastName.length > NAME_MAX_LENGTH) {
        errors.lastName =
            "Soyad en fazla 100 karakter olabilir.";
    }

    if (phone === "") {
        errors.phone = "Telefon numaranızı giriniz.";

    } else if (!PHONE_PATTERN.test(phone)) {
        errors.phone =
            "Telefon numaranızı ülke koduyla birlikte giriniz.";
    }

    if (email === "") {
        errors.email = "E-posta adresinizi giriniz.";

    } else if (
        email.length > EMAIL_MAX_LENGTH ||
        !EMAIL_PATTERN.test(email)
    ) {
        errors.email =
            "Geçerli bir e-posta adresi giriniz.";
    }

    if (emailConfirmation === "") {
        errors.emailConfirmation =
            "E-posta adresinizi tekrar giriniz.";

    } else if (emailConfirmation !== email) {
        errors.emailConfirmation =
            "E-posta adresleri eşleşmiyor.";
    }

    if (dateOfBirth === "") {
        errors.dateOfBirth =
            "Doğum tarihinizi giriniz.";

    } else {
        const ageError = validateCustomerAge(
            dateOfBirth,
            pickupAt,
            pickupTimeZone,
        );

        if (ageError !== null) {
            errors.dateOfBirth = ageError;
        }
    }

    if (flightNumber.length > FLIGHT_NUMBER_MAX_LENGTH) {
        errors.flightNumber =
            "Uçuş numarası en fazla 32 karakter olabilir.";
    }

    if (Object.keys(errors).length > 0) {
        return {
            data: null,
            errors,
        };
    }

    return {
        data: {
            customer: {
                firstName,
                lastName,
                phone,
                email,
                dateOfBirth,
            }, //Conditional spread:uçuş numarası doluysa nesneye eklenir boşsa boş nesen olur ve flightNumber alanı hiç oluşturulmaz
            ...(flightNumber !== ""
                ? { flightNumber }
                : {}),
        },
        errors,
    };
}