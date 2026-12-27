import { createHash } from 'node:crypto';

import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

const UUID_V4_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

//idempotency anahtarını doğrular ve standart biçime dönüştürür
export function normalizeIdempotencyKey(
    value: unknown, //gelen anahatr hangi tipte bilmiyoruz
): string {

    if (typeof value !== 'string') {
        throw new PublicApiException(
            PublicErrorCode.VALIDATION_ERROR,
        );
    }

    const normalizedKey = value
        .trim()
        .toLowerCase();

    //test:string değerinin belirtilen regex kuralına uyup uymadığını kontrol eder ve boolean döndürür
    if (!UUID_V4_PATTERN.test(normalizedKey)) {
        throw new PublicApiException(
            PublicErrorCode.VALIDATION_ERROR,
        );
    }

    return normalizedKey;
}

//idempotency anahtarını tenantla ilişkilendirip veritabanına kaydedilecek hash değerini üretir
//tenant bazlı hashini oluşturma
export function hashIdempotencyKey(
    tenantId: string,
    value: unknown,
): string {

    if (
        typeof tenantId !== 'string' ||
        tenantId.trim().length === 0
    ) {
        throw new PublicApiException(
            PublicErrorCode.INTERNAL_ERROR,
        );
    }

    const normalizedKey =
        normalizeIdempotencyKey(value);

    const scopedKey = JSON.stringify([
        tenantId,
        normalizedKey,
    ]);

    return createHash('sha256')
        .update(scopedKey, 'utf8')
        .digest('hex');
}