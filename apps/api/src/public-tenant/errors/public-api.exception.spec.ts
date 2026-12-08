import { describe, it, expect } from 'vitest';
import { HttpException, HttpStatus } from '@nestjs/common';

import { PublicApiException } from './public-api.exception.js';
import { PublicErrorCode } from './public-error-code.js';

describe('PublicApiException', () => {

    it('should preserve the public error code', () => {
        const exception = new PublicApiException(
            PublicErrorCode.INVALID_DATE_RANGE,
        );

        expect(exception.code).toBe(
            PublicErrorCode.INVALID_DATE_RANGE,
        );
    });

    it('should return the correct HTTP status', () => {
        const exception = new PublicApiException(
            PublicErrorCode.RESERVATION_CONFLICT,
        );

        expect(exception.getStatus()).toBe(
            HttpStatus.CONFLICT,
        );
    });

    it('should return the predefined safe message', () => {
        const exception = new PublicApiException(
            PublicErrorCode.AGE_REQUIREMENT_NOT_MET,
        );

        expect(exception.message).toBe(
            'Minimum age requirement is not met.',
        );
    });

    it('should extend HttpException', () => {
        const exception = new PublicApiException(
            PublicErrorCode.VALIDATION_ERROR,
        );

        expect(exception).toBeInstanceOf(HttpException);
    });

    it('should reject an unknown public error code', () => {
        expect(() => {
            new PublicApiException(
                'UNKNOWN_ERROR' as PublicErrorCode,
            );
        }).toThrow('Invalid public error code.');
    });

    it('should reject inherited object properties', () => {
        expect(() => {
            new PublicApiException(
                'toString' as PublicErrorCode,
            );
        }).toThrow('Invalid public error code.');
    });
});