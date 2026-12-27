import {
    createHmac,
    timingSafeEqual,
} from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type {
    CreateReservationDto,
} from './dto/create-reservation.dto.js';

import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

const CURRENT_FINGERPRINT_KEY_VERSION = 1;

@Injectable()
export class ReservationRequestFingerprintService {

    private readonly keys = new Map<number, Buffer>();

    constructor(config: ConfigService) {

        const keyHex = config.getOrThrow<string>(
            'RESERVATION_IDEMPOTENCY_FINGERPRINT_KEY_V1',
        );

        if (
            typeof keyHex !== 'string' ||
            !/^[0-9a-fA-F]{64}$/.test(keyHex)
        ) {
            throw new Error(
                'Invalid reservation fingerprint key.',
            );
        }

        this.keys.set(
            1,
            Buffer.from(keyHex, 'hex'),
        );
    }

    //Aynı anlamı taşıyan verileri standart ve tutarlı bir biçime dönüştürme işlemi
    private canonicalize(
        tenantId: string,
        dto: CreateReservationDto,
    ): string {

        //hizmetleri sıralama
        const extras = (dto.extras ?? [])
            .map((extra) => ({ //Yalnızca gerekli alanları içeren yeni bir dizi oluşturur
                extraServiceId: extra.extraServiceId,
                quantity: extra.quantity,
            }))
            .sort((a, b) => //Yeni diziyi hizmet idsine göre sıralar
                a.extraServiceId < b.extraServiceId
                    ? -1
                    : a.extraServiceId > b.extraServiceId
                        ? 1
                        : 0,
            );

        return JSON.stringify({
            version: 1,
            tenantId,

            vehicleId: dto.vehicleId,
            pickupLocationId: dto.pickupLocationId,
            returnLocationId: dto.returnLocationId,

            pickupAt: dto.pickupAt,
            returnAt: dto.returnAt,

            customer: {
                firstName: dto.customer.firstName,
                lastName: dto.customer.lastName,
                phone: dto.customer.phone,
                email: dto.customer.email,
                dateOfBirth: dto.customer.dateOfBirth,
            },

            flightNumber: dto.flightNumber ?? null,

            extras,

            quoteToken: dto.quoteToken,
        });
    }

    fingerprintForVersion(
        tenantId: string,
        dto: CreateReservationDto,
        keyVersion: number,
    ): string {

        if (
            typeof tenantId !== 'string' ||
            tenantId.trim().length === 0
        ) {
            throw new PublicApiException(
                PublicErrorCode.INTERNAL_ERROR,
            );
        }

        const key = this.keys.get(keyVersion);

        if (!key) {
            throw new PublicApiException(
                PublicErrorCode.INTERNAL_ERROR,
            );
        }

        const canonicalRequest =
            this.canonicalize(tenantId, dto);

        return createHmac('sha256', key)
            .update(canonicalRequest, 'utf8')
            .digest('hex');
    }

    //Yeni rezervasyon oluşturulurken çağırılacak fonksiyon
    createFingerprint(
        tenantId: string,
        dto: CreateReservationDto,
    ): {
        requestFingerprint: string;
        fingerprintKeyVersion: number;
    } {

        return {
            requestFingerprint:
                this.fingerprintForVersion(
                    tenantId,
                    dto,
                    CURRENT_FINGERPRINT_KEY_VERSION,
                ),

            fingerprintKeyVersion:
                CURRENT_FINGERPRINT_KEY_VERSION,
        };
    }

    //Müşteri keyi tekrar gönderdiğinde çalışacak fonksiyon
    matchesFingerprint(
        tenantId: string,
        dto: CreateReservationDto,
        expectedFingerprint: string,
        keyVersion: number,
    ): boolean {

        if (!/^[0-9a-f]{64}$/.test(expectedFingerprint)) {
            throw new PublicApiException(
                PublicErrorCode.INTERNAL_ERROR,
            );
        }

        const actualFingerprint =
            this.fingerprintForVersion(
                tenantId,
                dto,
                keyVersion,
            );

        return timingSafeEqual(
            Buffer.from(actualFingerprint, 'hex'),
            Buffer.from(expectedFingerprint, 'hex'),
        );
    }
}