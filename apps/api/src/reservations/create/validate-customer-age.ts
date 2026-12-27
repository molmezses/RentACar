//Müşteri yaş doğrulaması
import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

const MINIMUM_CUSTOMER_AGE = 18;

export function assertCustomerAge(
    dateOfBirth: string,
    pickupAt: Date,
    pickupTimeZone: string,
): void {

    if (
        typeof dateOfBirth !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) || //doğum tarihinin yıl-ay-günbiçimind eolup olmadığını kontorl eder
        dateOfBirth.startsWith('0000')
    ) {
        throw new PublicApiException(
            PublicErrorCode.VALIDATION_ERROR,
        );
    }
    //Takvim tarihinin geçerliliğini kontrol etmek
    const birthDate = new Date(
        `${dateOfBirth}T00:00:00.000Z`,
    );

    if (
        !Number.isFinite(birthDate.getTime()) ||
        birthDate.toISOString().slice(0, 10) !== dateOfBirth  //javascriptin dönüştürüdüğü tarihle başlangıçta gönderilen tarih eşit mi
    ) {
        throw new PublicApiException(
            PublicErrorCode.VALIDATION_ERROR,
        );
    }

    if (
        !(pickupAt instanceof Date) ||
        !Number.isFinite(pickupAt.getTime())
    ) {
        throw new PublicApiException(
            PublicErrorCode.INVALID_DATE_RANGE,
        );
    }

    const birthYear = Number(dateOfBirth.slice(0, 4));
    const birthMonth = Number(dateOfBirth.slice(5, 7));
    const birthDay = Number(dateOfBirth.slice(8, 10));

    let parts: Intl.DateTimeFormatPart[];

    try {
        if (
            typeof pickupTimeZone !== 'string' ||
            pickupTimeZone.trim().length === 0
        ) {
            throw new Error('Missing pickup time zone');
        }

        const formatter = new Intl.DateTimeFormat('en-US', {
            timeZone: pickupTimeZone,
            calendar: 'gregory',
            numberingSystem: 'latn',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        });

        parts = formatter.formatToParts(pickupAt);

    } catch {
        throw new PublicApiException(
            PublicErrorCode.INTERNAL_ERROR,
        );
    }

    //Tarih parçaları içinden istediğimiz istediğimiz parçayı bulur ve sayı olarak döndürür
    const getPart = (
        type: 'year' | 'month' | 'day',
    ): number => {
        return Number(
            parts.find((part) => part.type === type)?.value,
        );
    };

    const pickupYear = getPart('year');
    const pickupMonth = getPart('month');
    const pickupDay = getPart('day');

    if (
        !Number.isInteger(pickupYear) ||
        !Number.isInteger(pickupMonth) ||
        !Number.isInteger(pickupDay)
    ) {
        throw new PublicApiException(
            PublicErrorCode.INTERNAL_ERROR,
        );
    }

    //Yaş hesaplama
    let age = pickupYear - birthYear;

    //İki yıl arasındaki farkı hesapla sonra doğum gününün henüz gelip gelmediğine bak
    const birthdayNotReached =
        pickupMonth < birthMonth ||
        (
            pickupMonth === birthMonth &&
            pickupDay < birthDay
        );

    if (birthdayNotReached) {
        age--;
    }

    if (age < 0) {
        throw new PublicApiException(
            PublicErrorCode.VALIDATION_ERROR,
        );
    }

    if (age < MINIMUM_CUSTOMER_AGE) {
        throw new PublicApiException(
            PublicErrorCode.AGE_REQUIREMENT_NOT_MET,
        );
    }
}