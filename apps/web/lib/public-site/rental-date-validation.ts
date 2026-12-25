import { Temporal } from "@js-temporal/polyfill";
//max kiralama süresi
const MAX_RENTAL_DURATION_MS =
    90 * 24 * 60 * 60 * 1000;

//Fonksiyon hangi hata türlerini döndürebilir - union type
export type RentalDateRangeError =
    | "INVALID_DATE_TIME"
    | "PICKUP_IN_PAST"
    | "RETURN_NOT_AFTER_PICKUP"
    | "MAX_DURATION_EXCEEDED";

//Kendisine gönderilen iki ISO tarihinin geçerli bir kiralama aralığı oluşturup oluşturmadığını kontrol eder
export function validateRentalDateRange(
    pickupAt: string,  //aracın teslim alınacağı tarih-saat
    returnAt: string,  //aracın iade edileceği tarih-saat
    nowEpochMs: number = Date.now(),  //şuanki zamanı milisaniye cinsinden temsil eder
): RentalDateRangeError | null {

    //ISO tarihlerini gerçek zamana dönüştürme
    let pickupMs: number;
    let returnMs: number;
    //Temporal.Instant.from(): Offset içeren ISO tarihini belirli bir gerçek zaman noktasına dönüştürür
    try {
        pickupMs =
            Temporal.Instant.from(pickupAt).epochMilliseconds;

        returnMs =
            Temporal.Instant.from(returnAt).epochMilliseconds;

    } catch {
        return "INVALID_DATE_TIME";
    }
    //geçmiş tarih kontrolü
    if (pickupMs < nowEpochMs) {
        return "PICKUP_IN_PAST";
    }
    //alış iade sıralaması
    if (returnMs <= pickupMs) {
        return "RETURN_NOT_AFTER_PICKUP";
    }
    //kiralama süresi kontrolü
    const durationMs = returnMs - pickupMs;

    if (durationMs > MAX_RENTAL_DURATION_MS) {
        return "MAX_DURATION_EXCEEDED";
    }

    return null;
}