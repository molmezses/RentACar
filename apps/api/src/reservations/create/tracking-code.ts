import { randomBytes } from 'node:crypto';

const TRACKING_CODE_ENTROPY_BYTES = 16;
const TRACKING_CODE_GROUP_SIZE = 4;

//Takip kodunu üretme
export function generateTrackingCode(): string {

    //rastgele veri üretimi
    const randomValue = randomBytes(
        TRACKING_CODE_ENTROPY_BYTES,
    )
        .toString('hex') //Byte değerlerini hexadecimal string'e dönüştürür
        .toUpperCase();

    //Karakterleri gruplara ayırma
    const groups: string[] = [];

    for (
        let i = 0;
        i < randomValue.length;
        i += TRACKING_CODE_GROUP_SIZE  //4 erlik gruplara böler karakteri
    ) {
        groups.push( //oluşturulan parçayı dizinin sonuna ekler
            randomValue.slice(
                i,
                i + TRACKING_CODE_GROUP_SIZE,
            ),
        );
    }

    return `RC-${groups.join('-')}`;
}

//Dışarıdan gelen takip kodu geçerli biçimde mi , ortak formata dönüştür
export function normalizeTrackingCode(
    value: unknown,
): string | null {

    //Gelen kod string olmalı
    if (typeof value !== 'string') {
        return null;
    }

    //Kodun başındaki sonundaki boşlukları temizle
    const trimmedValue = value.trim();

    const formattedPattern =
        /^[Rr][Cc](?:-[0-9A-Fa-f]{4}){8}$/;

    //Tiresiz kodların kontrolü
    const compactPattern =
        /^[Rr][Cc][0-9A-Fa-f]{32}$/;

    if (
        !formattedPattern.test(trimmedValue) &&
        !compactPattern.test(trimmedValue)
    ) {
        return null;
    }

    //Tireleri kaldır,harfleri büyüt
    return trimmedValue
        .replace(/-/g, '')
        .toUpperCase();
}