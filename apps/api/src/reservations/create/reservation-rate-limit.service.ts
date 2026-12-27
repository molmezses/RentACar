import {
    Injectable,
} from '@nestjs/common';

import {
    ConfigService,
} from '@nestjs/config';

import {
    InjectThrottlerStorage,
} from '@nestjs/throttler';

import type {
    ThrottlerStorage,
} from '@nestjs/throttler';

import {
    createHmac,
} from 'node:crypto';

import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

//Şirket başına rezervasyon isteği
export const RESERVATION_TENANT_RATE_LIMIT_POLICY = {
    name: 'reservation-tenant', //Rate limit politikasının adı
    ttl: 60_000,  //İsteklerin sayıldığı zaman aralığı
    limit: 60, //İzin verilen maksimum istek sayısı
    blockDuration: 60_000,  //Limit aşılırsa uygulanacak engelleme süresi
} as const;

//Şirket ve müşteri e postası başına
export const RESERVATION_EMAIL_RATE_LIMIT_POLICY = {
    name: 'reservation-email',
    ttl: 600_000,
    limit: 5,
    blockDuration: 600_000,
} as const;


type RateLimitPolicy = {
    name: string;
    ttl: number;
    limit: number;
    blockDuration: number;
};


@Injectable()
export class ReservationRateLimitService {

    private readonly emailHmacKey: Buffer;

    constructor(
        @InjectThrottlerStorage()
        private readonly storage: ThrottlerStorage,
        config: ConfigService,
    ) {

        const secret = config.getOrThrow<string>(
            'RESERVATION_EMAIL_RATE_LIMIT_HMAC_KEY_V1',
        );

        if (
            typeof secret !== 'string' ||
            !/^[a-fA-F0-9]{64}$/.test(secret)
        ) {
            throw new Error(
                'Invalid reservation email rate limit configuration.',
            );
        }

        this.emailHmacKey =
            Buffer.from(secret, 'hex');
    }

    //Şirket ve müşterinin eposta bilgisine göre benzersiz bir rate limit key oluşturur
    private createEmailKey(
        tenantId: string,
        email: string,
    ): string {
        //Eposta adresini standart hale getiriyoruz
        const normalizedEmail =
            email.trim().toLowerCase();

        const digest = createHmac(
            'sha256',
            this.emailHmacKey,
        )
            .update(
                JSON.stringify([
                    'reservation-email-rate-limit:v1',
                    tenantId,
                    normalizedEmail,
                ]),
            )
            .digest('hex');

        return `public-api:reservation-email:${digest}`;
    }

    //Belirtilen anahtara ve politikaya göre rate limit kontrolünü yapmak
    private async enforceLimit(
        key: string,
        policy: RateLimitPolicy,
    ): Promise<void> {

        const result = await this.storage.increment(
            key,
            policy.ttl,
            policy.limit,
            policy.blockDuration,
            policy.name,
        );
        //Limit aşıldıysa işlem devam etmesin
        if (result.isBlocked) {

            throw new PublicApiException(
                PublicErrorCode.RATE_LIMITED,
                result.timeToBlockExpire,
            );
        }
    }

    //Önce şirketin rezervasyon limitini, ardından müşteri e-postasının limitini kontrol eder
    async checkLimit(
        tenantId: string,
        email: string,
    ): Promise<void> {

        await this.enforceLimit(
            `public-api:reservation-tenant:${tenantId}`,
            RESERVATION_TENANT_RATE_LIMIT_POLICY,
        );

        const emailKey = this.createEmailKey(
            tenantId,
            email,
        );

        await this.enforceLimit(
            emailKey,
            RESERVATION_EMAIL_RATE_LIMIT_POLICY,
        );
    }
}