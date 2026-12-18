//Kullanıcının formda girdiği verileri doğruluyoruz
//Kullanıcı formda hatalı verileri girdiğinde hata  mesajları göstercez
import type { ExtraServiceFormValues } from "@/types/extra-service";

import {
    EXTRA_SERVICE_PRICING_TYPES,
    EXTRA_SERVICE_CURRENCIES,
    EXTRA_SERVICE_NAME_MAX_LENGTH,
    EXTRA_SERVICE_DESCRIPTION_MAX_LENGTH,
    EXTRA_SERVICE_PRICE_PATTERN,
    EXTRA_SERVICE_MIN_QUANTITY,
    EXTRA_SERVICE_MAX_QUANTITY,
} from "./constants";

export type ExtraServiceValidationErrors = Partial<
    Record<keyof ExtraServiceFormValues, string>
>;

export function validateExtraServiceForm(
    values: ExtraServiceFormValues,
): ExtraServiceValidationErrors {
    const errors: ExtraServiceValidationErrors = {};

    const name = values.name.trim();
    const description = values.description.trim();
    const price = values.price.trim();
    const quantity = values.maxQuantity.trim();

    if (!name) {
        errors.name = "Ek hizmet adı zorunludur.";
    } else if (
        [...name].length > EXTRA_SERVICE_NAME_MAX_LENGTH
    ) {
        errors.name =
            `Ek hizmet adı en fazla ${EXTRA_SERVICE_NAME_MAX_LENGTH} karakter olabilir.`;
    }

    if (
        [...description].length >
        EXTRA_SERVICE_DESCRIPTION_MAX_LENGTH
    ) {
        errors.description =
            `Açıklama en fazla ${EXTRA_SERVICE_DESCRIPTION_MAX_LENGTH} karakter olabilir.`;
    }

    if (
        !EXTRA_SERVICE_PRICING_TYPES.includes(
            values.pricingType,
        )
    ) {
        errors.pricingType =
            "Geçerli bir ücretlendirme tipi seçiniz.";
    }

    if (!price) {
        errors.price = "Fiyat zorunludur.";
    } else if (!EXTRA_SERVICE_PRICE_PATTERN.test(price)) {
        errors.price =
            "Geçerli, negatif olmayan ve en fazla iki ondalık basamaklı bir fiyat giriniz.";
    }

    if (!EXTRA_SERVICE_CURRENCIES.includes(values.currency)) {
        errors.currency =
            "Geçerli bir para birimi seçiniz.";
    }

    if (!quantity) {
        errors.maxQuantity =
            "Maksimum seçim adedi zorunludur.";
    } else if (!/^-?\d+$/.test(quantity)) {
        errors.maxQuantity =
            "Maksimum seçim adedi tam sayı olmalıdır.";
    } else {
        const numericQuantity = Number(quantity);

        if (numericQuantity < EXTRA_SERVICE_MIN_QUANTITY) {
            errors.maxQuantity =
                `Maksimum seçim adedi en az ${EXTRA_SERVICE_MIN_QUANTITY} olmalıdır.`;
        } else if (
            !Number.isSafeInteger(numericQuantity) ||
            numericQuantity > EXTRA_SERVICE_MAX_QUANTITY
        ) {
            errors.maxQuantity =
                "Maksimum seçim adedi izin verilen üst sınırı aşıyor.";
        }
    }

    if (typeof values.isActive !== "boolean") {
        errors.isActive = "Geçerli bir durum seçiniz.";
    }

    return errors;
}