//Süreli olarak şifreleyip sakladığımız response'u çözümlüyoruz
import {
    createCipheriv,
    createDecipheriv,
    randomBytes,
} from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

const ENCRYPTION_VERSION = 'v1';

const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

const MAX_RESPONSE_BYTES = 64 * 1024;

export interface IdempotencyResponseContext {
    tenantId: string;
    reservationId: string;
    keyHash: string;
    requestFingerprint: string;
    fingerprintKeyVersion: number;
    responseExpiresAt: Date;
}

@Injectable()
export class ReservationIdempotencyCryptoService {

    private readonly key: Buffer;

    constructor(config: ConfigService) {

        const keyHex = config.getOrThrow<string>(
            'RESERVATION_IDEMPOTENCY_RESPONSE_ENCRYPTION_KEY_V1',
        );

        if (
            typeof keyHex !== 'string' ||
            !/^[0-9a-fA-F]{64}$/.test(keyHex)
        ) {
            throw new Error(
                'Invalid idempotency response encryption key.',
            );
        }

        this.key = Buffer.from(keyHex, 'hex');
    }

    private createAad(
        context: IdempotencyResponseContext,
    ): Buffer {

        if (
            !context.tenantId ||
            !context.reservationId ||
            !/^[0-9a-f]{64}$/.test(context.keyHash) ||
            !/^[0-9a-f]{64}$/.test(
                context.requestFingerprint,
            ) ||
            !Number.isSafeInteger(
                context.fingerprintKeyVersion,
            ) ||
            context.fingerprintKeyVersion < 1 ||
            !(context.responseExpiresAt instanceof Date) ||
            !Number.isFinite(
                context.responseExpiresAt.getTime(),
            )
        ) {
            throw new PublicApiException(
                PublicErrorCode.INTERNAL_ERROR,
            );
        }

        return Buffer.from(
            JSON.stringify([
                'reservation-idempotency-response',
                ENCRYPTION_VERSION,
                context.tenantId,
                context.reservationId,
                context.keyHash,
                context.requestFingerprint,
                context.fingerprintKeyVersion,
                context.responseExpiresAt.toISOString(),
            ]),
            'utf8',
        );
    }

    encrypt(
        plaintext: string,
        context: IdempotencyResponseContext,
    ): string {

        if (
            typeof plaintext !== 'string' ||
            plaintext.length === 0 ||
            Buffer.byteLength(
                plaintext,
                'utf8',
            ) > MAX_RESPONSE_BYTES
        ) {
            throw new PublicApiException(
                PublicErrorCode.INTERNAL_ERROR,
            );
        }

        const aad = this.createAad(context);

        try {

            //Initilizaiton vector:her şifreleme için 12byte rastgele iv oluşturduk
            const iv = randomBytes(IV_LENGTH);

            const cipher = createCipheriv(
                'aes-256-gcm',
                this.key,
                iv,
                {
                    authTagLength: AUTH_TAG_LENGTH,
                },
            );

            //AAD, şifreli veriyi belirli bir bağlama bağlamamızı sağlar
            cipher.setAAD(aad);

            const ciphertext = Buffer.concat([
                cipher.update(plaintext, 'utf8'),
                cipher.final(),
            ]);

            //şifrelenen verinin ve AAD bilgilerinin bütünlüğünün doğrulanmasını sağlar
            const authTag = cipher.getAuthTag();

            return [
                ENCRYPTION_VERSION,
                iv.toString('base64url'),
                authTag.toString('base64url'),
                ciphertext.toString('base64url'),
            ].join('.');

        } catch {
            throw new PublicApiException(
                PublicErrorCode.INTERNAL_ERROR,
            );
        }
    }

    decrypt(
        encrypted: string,
        context: IdempotencyResponseContext,
    ): string {

        const aad = this.createAad(context);

        try {

            if (
                typeof encrypted !== 'string' ||
                encrypted.length >
                Math.ceil(MAX_RESPONSE_BYTES * 4 / 3) + 100
            ) {
                throw new Error('Invalid encrypted response.');
            }

            const [
                version,
                encodedIv,
                encodedAuthTag,
                encodedCiphertext,
            ] = encrypted.split('.');

            if (
                version !== ENCRYPTION_VERSION ||
                encrypted.split('.').length !== 4 ||
                !encodedIv ||
                !encodedAuthTag ||
                !encodedCiphertext
            ) {
                throw new Error('Invalid encryption envelope.');
            }

            const iv = this.decodeBase64Url(encodedIv);

            const authTag =
                this.decodeBase64Url(encodedAuthTag);

            const ciphertext =
                this.decodeBase64Url(encodedCiphertext);

            if (
                iv.length !== IV_LENGTH ||
                authTag.length !== AUTH_TAG_LENGTH ||
                ciphertext.length === 0 ||
                ciphertext.length > MAX_RESPONSE_BYTES
            ) {
                throw new Error('Invalid encrypted response.');
            }

            const decipher = createDecipheriv(
                'aes-256-gcm',
                this.key,
                iv,
                {
                    authTagLength: AUTH_TAG_LENGTH,
                },
            );

            decipher.setAAD(aad);

            decipher.setAuthTag(authTag);

            const plaintext = Buffer.concat([
                decipher.update(ciphertext),
                decipher.final(),
            ]);

            return plaintext.toString('utf8');

        } catch {
            throw new PublicApiException(
                PublicErrorCode.INTERNAL_ERROR,
            );
        }
    }

    private decodeBase64Url(value: string): Buffer {

        if (!/^[A-Za-z0-9_-]+$/.test(value)) {
            throw new Error('Invalid base64url value.');
        }

        const buffer = Buffer.from(
            value,
            'base64url',
        );

        if (buffer.toString('base64url') !== value) {
            throw new Error('Invalid base64url encoding.');
        }

        return buffer;
    }
}