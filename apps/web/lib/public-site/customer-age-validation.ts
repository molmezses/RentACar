import { Temporal } from "@js-temporal/polyfill";

export const MINIMUM_CUSTOMER_AGE = 18;

//Müşterinin aracın alış tarihinde yaş şartını sağlayıp sağlamadığını kontrol eder
export function validateCustomerAge(
    dateOfBirth: string,
    pickupAt: string,
    pickupTimeZone: string,
): string | null {

    if (
        !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) ||
        dateOfBirth.startsWith("0000")
    ) {
        return "Geçerli bir doğum tarihi giriniz.";
    }

    let birthDate: Temporal.PlainDate;

    try {
        birthDate = Temporal.PlainDate.from(
            dateOfBirth,
            {
                overflow: "reject",
            },
        );
    } catch {
        return "Geçerli bir doğum tarihi giriniz.";
    }

    let pickupDate: Temporal.PlainDate;
    //Alış tarihinin yerel takvim günü
    try {
        pickupDate = Temporal.Instant
            .from(pickupAt)
            .toZonedDateTimeISO(pickupTimeZone)
            .toPlainDate();

    } catch {
        return "Alış tarihi veya saat dilimi geçersiz.";
    }

    if (
        Temporal.PlainDate.compare(
            birthDate,
            pickupDate,
        ) > 0
    ) {
        return "Doğum tarihi alış tarihinden sonra olamaz.";
    }
    //Yaş hesaplama
    let age =
        pickupDate.year - birthDate.year;

    const birthdayNotReached =
        pickupDate.month < birthDate.month ||
        (
            pickupDate.month === birthDate.month &&
            pickupDate.day < birthDate.day
        );

    if (birthdayNotReached) {
        age--;
    }

    if (age < MINIMUM_CUSTOMER_AGE) {
        return "Araç alış tarihinde en az 18 yaşında olmalısınız.";
    }

    return null;
}