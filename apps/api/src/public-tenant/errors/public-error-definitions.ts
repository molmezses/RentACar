//PublicErrorCode da belirlediğimzi hata kodlarının hangi status ve mesajla eşleşeceğini belirtiyoruz
import { HttpStatus } from '@nestjs/common';
import { PublicErrorCode } from './public-error-code.js';

//Her hata tanımı hangi özelliklere sahip olmalı: status ve message
type PublicErrorDefinition = {
    readonly status: HttpStatus;
    readonly message: string;
};

//Record:nesnenin anahtarları ve değerleri hangi tipte olcak
export const PUBLIC_ERROR_DEFINITIONS: Readonly<
    Record<PublicErrorCode, PublicErrorDefinition>
> = {
    [PublicErrorCode.VALIDATION_ERROR]: {
        status: HttpStatus.BAD_REQUEST,
        message: 'Request validation failed.',
    },

    [PublicErrorCode.INVALID_DATE_RANGE]: {
        status: HttpStatus.BAD_REQUEST,
        message: 'Invalid date range.',
    },

    [PublicErrorCode.AGE_REQUIREMENT_NOT_MET]: {
        status: HttpStatus.BAD_REQUEST,
        message: 'Minimum age requirement is not met.',
    },

    [PublicErrorCode.UNAUTHORIZED]: {
        status: HttpStatus.UNAUTHORIZED,
        message: 'Authentication is required.',
    },

    [PublicErrorCode.FORBIDDEN]: {
        status: HttpStatus.FORBIDDEN,
        message: 'Access is forbidden.',
    },

    [PublicErrorCode.RESOURCE_NOT_FOUND]: {
        status: HttpStatus.NOT_FOUND,
        message: 'Resource not found.',
    },

    [PublicErrorCode.CONFLICT]: {
        status: HttpStatus.CONFLICT,
        message: 'Request conflicts with the current resource state.',
    },

    [PublicErrorCode.RESERVATION_CONFLICT]: {
        status: HttpStatus.CONFLICT,
        message: 'Reservation conflict.',
    },

    [PublicErrorCode.IDEMPOTENCY_CONFLICT]: {
        status: HttpStatus.CONFLICT,
        message: 'Idempotency key conflicts with the original request.',
    },

    [PublicErrorCode.IDEMPOTENCY_REPLAY_EXPIRED]: {
        status: HttpStatus.CONFLICT,
        message: 'Reservation replay period has expired.',
    },

    [PublicErrorCode.PRICE_CHANGED]: {
        status: HttpStatus.CONFLICT,
        message: 'The quote price has changed. Please request a new quote.',
    },

    [PublicErrorCode.PAYLOAD_TOO_LARGE]: {
        status: HttpStatus.PAYLOAD_TOO_LARGE,
        message: 'Request payload is too large.',
    },

    [PublicErrorCode.RATE_LIMITED]: {
        status: HttpStatus.TOO_MANY_REQUESTS,
        message: 'Too many requests.',
    },

    [PublicErrorCode.CLIENT_ERROR]: {
        status: HttpStatus.BAD_REQUEST,
        message: 'The request could not be processed.',
    },

    [PublicErrorCode.INTERNAL_ERROR]: {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'An unexpected error occurred.',
    },
};