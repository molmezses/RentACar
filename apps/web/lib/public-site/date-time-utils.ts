import type { PublicLocation } from "@/types/public-catalog";
import { Temporal } from "@js-temporal/polyfill";

//Lokasyon hangi timeZone bilgisini kullanacak
export function getLocationTimeZone(
    location: PublicLocation,  //seçilen lokasyon nesnesi
    tenantTimeZone: string,    //şirketin timeZone bilgisi
): string {
    return location.timeZone ?? tenantTimeZone;  //lokasyonun timeZoneu varsa onu kullan yoksa tenantın timeZoneunu kullan
}

//Kullanıcının seçtiği tarih ve saati, lokasyonun timezone bilgisine göre doğru UTC offset içeren ISO 8601 formatına dönüştürür
export function toIsoDateTimeWithOffset(
    localDateTime: string, //kullanıcının form üzerinden seçtiği yerel tarih ve saat bilgisi
    timeZone: string,  //tarih ve saat hangi zaman dilimine ait
): string {

    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(localDateTime)) {
        throw new RangeError("Invalid local date and time format.");
    }

    //Temporal.PlainDateTime, herhangi bir timezone bilgisi içermeyen tarih ve saat nesnesidir
    const plainDateTime = Temporal.PlainDateTime.from(
        localDateTime,  //dönüştürülecek giriş değeri
        { overflow: "reject" },
    );

    //toZonedDateTime() metodu, timezone içermeyen tarih ve saati belirli bir zaman dilimiyle ilişkilendirir
    const zonedDateTime = plainDateTime.toZonedDateTime(
        timeZone,  //Hangi lokasyonun zaman diliminin kullanılacak
        { disambiguation: "reject" },
    );

    //ISO 8061 string çıktısı oluşturma
    return zonedDateTime.toString({
        timeZoneName: "never",
        calendarName: "never",  //Takvim sistemi ekini kaldırır
        offset: "auto",  //Hesaplanan UTC offset değerini korur
        smallestUnit: "second",  //Çıktıda saniye bilgisinin bulunmasını sağlar
    });
}