//müşterinin isteğinin ilk defa mı gönderildi, tekrarlanan bir istek mi veya bir çakışma içerip içermediğine karar verir
import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { PublicApiException } from '../../public-tenant/errors/public-api.exception.js';

import { PublicErrorCode } from '../../public-tenant/errors/public-error-code.js';

import type { CreateReservationDto } from './dto/create-reservation.dto.js';

import { hashIdempotencyKey } from './idempotency-key.js';

import {
    ReservationRequestFingerprintService,
} from './reservation-request-fingerprint.service.js';

import {
    ReservationIdempotencyCryptoService,
} from './reservation-idempotency-crypto.service.js';

//Time to live: yanıt ne kadar süre saklanacak
export const IDEMPOTENCY_RESPONSE_TTL_MS =
    30 * 60 * 1000;

//Henüz rezervasyon oluştuurlmadı
export type NewReservationIdempotency = {
    kind: 'new';
    tenantId: string;
    keyHash: string;
    requestFingerprint: string;
    fingerprintKeyVersion: number;
};

//Key daha önce kullanılmış ve aynı rezervasyon başarıyla oluşturulmuş
export type ReservationIdempotencyResult =
    | NewReservationIdempotency
    | {
        kind: 'replay';
        responseJson: string;
    };

@Injectable()
export class ReservationIdempotencyService {

    constructor(
        private readonly fingerprintService:
            ReservationRequestFingerprintService,

        private readonly cryptoService:
            ReservationIdempotencyCryptoService,
    ) { }

    //Idempotency key'e ait transaction kilidini alarak isteğin yeni mi yoksa tekrar mı olduğunu belirler
    async lockAndRead(
        tx: Prisma.TransactionClient,  //mevcut veritabanı transactionu
        tenantId: string,
        rawKey: unknown, //	HTTP header üzerinden gelen idempotency key
        dto: CreateReservationDto,  //doğrulanmış rezervasyon bilgileri
    ): Promise<ReservationIdempotencyResult> {

        const keyHash = hashIdempotencyKey(
            tenantId,
            rawKey,
        );

        //Key hash değerinin başına bir isim alanı ekliyoruz
        const lockKey =
            `reservation-idempotency:${keyHash}`;

        await tx.$queryRaw`
            SELECT 1 AS "locked"
            FROM pg_advisory_xact_lock(
                hashtextextended(
                    ${lockKey}::text,
                    0::bigint
                )
            )
        `;

        const record =
            await tx.reservationIdempotency.findUnique({
                //mevcut idempotency kaydını arıyoruz
                where: {
                    tenantId_keyHash: {
                        tenantId,
                        keyHash,
                    },
                },
                select: {
                    tenantId: true,
                    reservationId: true,
                    keyHash: true,
                    requestFingerprint: true,
                    fingerprintKeyVersion: true,
                    encryptedResponse: true,
                    responseExpiresAt: true,
                },
            });

        //kayıt bulunmazsa başarılı rezervasyon oluşturulmamış demektir
        if (record === null) {

            //Müşterinin rezervasyon bilgilerinin parmak izini oluşturuyoruz
            const fingerprint =
                this.fingerprintService.createFingerprint(
                    tenantId,
                    dto,
                );

            return {
                kind: 'new',
                tenantId,
                keyHash,
                requestFingerprint:
                    fingerprint.requestFingerprint,

                fingerprintKeyVersion:
                    fingerprint.fingerprintKeyVersion,
            };
        }

        //yeni gelen rezervasyon bilgilerinden tekrar fingerprint oluşturur ve veritabanındaki eski fingerprint ile karşılaştırır.
        const matches =
            this.fingerprintService.matchesFingerprint(
                tenantId,
                dto,  //yeni gönderieln rezervasyon bilgileri
                record.requestFingerprint,  //daha önce saklanan fingerprint
                record.fingerprintKeyVersion, //Eski fingerprint oluşturulurken kullanılan HMAC anahtarının sürümü
            );

        if (!matches) {
            throw new PublicApiException(
                PublicErrorCode.IDEMPOTENCY_CONFLICT,
            );
        }

        //Saklanan yanıtın süresi dolmuş veya tam dolma anına ulaşılmışsa 409 fırlatıyoruz
        if (
            record.responseExpiresAt.getTime() <= Date.now()
        ) {
            throw new PublicApiException(
                PublicErrorCode.IDEMPOTENCY_REPLAY_EXPIRED,
            );
        }

        const {
            encryptedResponse,
            ...context
        } = record;

        if (encryptedResponse === null) {
            throw new PublicApiException(
                PublicErrorCode.INTERNAL_ERROR,
            );
        }

        const responseJson =
            this.cryptoService.decrypt(
                encryptedResponse,
                context,
            );

        return {
            kind: 'replay',
            responseJson,
        };
    }

    //Başarıyla oluşturulan rezervasyonun idempotency bilgilerini ve şifrelenmiş responsunu veritabanına kaydeder
    async persistCompletedResponse(
        tx: Prisma.TransactionClient,
        pending: NewReservationIdempotency,
        reservationId: string,
        responseJson: string,
    ): Promise<void> {

        //Responseun son geçerlilik tarihini oluşturuyoruz
        const responseExpiresAt = new Date(
            Date.now() + IDEMPOTENCY_RESPONSE_TTL_MS,
        );

        const context = {
            tenantId: pending.tenantId,
            reservationId,
            keyHash: pending.keyHash,

            requestFingerprint:
                pending.requestFingerprint,

            fingerprintKeyVersion:
                pending.fingerprintKeyVersion,

            responseExpiresAt,
        };

        //Response u şifreliyoruz
        const encryptedResponse =
            this.cryptoService.encrypt(
                responseJson,
                context,
            );

        //Idempotency kaydını mevcut transaction içerisinde oluşturuyoruz
        await tx.reservationIdempotency.create({
            data: {
                ...context,
                encryptedResponse,
            },
            select: {
                id: true,
            },
        });
    }
}