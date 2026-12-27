import { createHmac } from 'node:crypto';

import { Injectable } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import {
    normalizeTrackingCode,
} from './tracking-code.js';

import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

const CURRENT_TRACKING_KEY_VERSION = 1;

@Injectable()
export class TrackingCodeCryptoService {

    //Gizli anahtarın sürüm numarasını ve byte değerini key value şeklinde saklıyoruz
    private readonly keys = new Map<number, Buffer>();

    constructor(config: ConfigService) {

        //Sunucu env değişkenlerinden gizli anahtarı alır bulamazsa güvensiz varsayılan değerle çalışmasını önler
        const keyHex = config.getOrThrow<string>(
            'RESERVATION_TRACKING_HMAC_KEY_V1',
        );

        if (
            typeof keyHex !== 'string' ||
            !/^[0-9a-fA-F]{64}$/.test(keyHex)
        ) {
            throw new Error(
                'Invalid reservation tracking HMAC key.',
            );
        }

        this.keys.set(
            1,
            Buffer.from(keyHex, 'hex'),
        );
    }

    //Gelen kodu nomralize eder ve sürüm anahtarını bulur
    hashForVersion(
        trackingCode: unknown, //Hash'i hesaplanacak takip kodu
        keyVersion: number,    //Kullanılacak gizli anahtarın sürümü
    ): string {

        const normalizedCode =
            normalizeTrackingCode(trackingCode);

        if (normalizedCode === null) {
            throw new PublicApiException(
                PublicErrorCode.VALIDATION_ERROR,
            );
        }

        const key = this.keys.get(keyVersion);

        if (!key) {
            throw new PublicApiException(
                PublicErrorCode.INTERNAL_ERROR,
            );
        }

        return createHmac('sha256', key) //SHA-256 algoritmasını ve gizli anahtarı kullanarak HMAC nesnesi oluşturur
            .update(normalizedCode, 'utf8') //HMAC hesaplanacak veriyi ekler
            .digest('hex'); //Hesaplanan özeti 64 karakterlik hexadecimal string olarak döndürür
    }

    //Yeni rezervasyon oluşturulurken kullancağımız kod
    createTrackingCodeHash(
        trackingCode: string,
    ): {
        trackingCodeHash: string;
        trackingKeyVersion: number;
    } {

        return {
            trackingCodeHash: this.hashForVersion(
                trackingCode,
                CURRENT_TRACKING_KEY_VERSION,
            ),

            trackingKeyVersion:
                CURRENT_TRACKING_KEY_VERSION,
        };
    }

    getSupportedKeyVersions(): number[] {
        return [...this.keys.keys()];
    }
}