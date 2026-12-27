import {
    BadRequestException,
    HttpException,
    HttpStatus,
    InternalServerErrorException,
    NotFoundException,
    PayloadTooLargeException,
    UnauthorizedException,
    ForbiddenException,
    ConflictException,
    Logger,
} from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicExceptionFilter } from './public-exception.filter.js';
import { PublicErrorCode } from './public-error-code.js';
import { PublicApiException } from './public-api.exception.js';

describe('PublicExceptionFilter', () => {

    let filter: PublicExceptionFilter;

    const response = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
    };

    const host = {
        switchToHttp: () => ({
            getResponse: () => response,
        }),
    } as unknown as ArgumentsHost;

    let loggerSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        vi.clearAllMocks();

        loggerSpy = vi
            .spyOn(Logger.prototype, 'error')
            .mockImplementation(() => { });

        filter = new PublicExceptionFilter();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should return 400 for validation errors', () => {
        filter.catch(new BadRequestException(), host);

        expect(response.status).toHaveBeenCalledWith(400);
        expect(response.json).toHaveBeenCalledWith({
            error: {
                code: PublicErrorCode.VALIDATION_ERROR,
                message: 'Request validation failed.',
            },
        });
    });

    it('should return 404 for missing resources', () => {
        filter.catch(new NotFoundException(), host);

        expect(response.status).toHaveBeenCalledWith(404);
        expect(response.json).toHaveBeenCalledWith({
            error: {
                code: PublicErrorCode.RESOURCE_NOT_FOUND,
                message: 'Resource not found.',
            },
        });
    });

    it('should return 413 for large payloads', () => {
        filter.catch(new PayloadTooLargeException(), host);

        expect(response.status).toHaveBeenCalledWith(413);
        expect(response.json).toHaveBeenCalledWith({
            error: {
                code: PublicErrorCode.PAYLOAD_TOO_LARGE,
                message: 'Request payload is too large.',
            },
        });
    });

    it('should return 429 for rate limit errors', () => {
        filter.catch(
            new HttpException('Rate limit', HttpStatus.TOO_MANY_REQUESTS),
            host,
        );

        expect(response.status).toHaveBeenCalledWith(429);
        expect(response.json).toHaveBeenCalledWith({
            error: {
                code: PublicErrorCode.RATE_LIMITED,
                message: 'Too many requests.',
            },
        });
    });

    it('should return 500 for internal server errors', () => {
        filter.catch(new InternalServerErrorException(), host);

        expect(response.status).toHaveBeenCalledWith(500);
        expect(response.json).toHaveBeenCalledWith({
            error: {
                code: PublicErrorCode.INTERNAL_ERROR,
                message: 'An unexpected error occurred.',
            },
        });
    });

    it('should not expose sensitive error details', () => {
        filter.catch(new Error('Sensitive database details'), host);

        expect(response.status).toHaveBeenCalledWith(500);
        expect(response.json).toHaveBeenCalledWith({
            error: {
                code: PublicErrorCode.INTERNAL_ERROR,
                message: 'An unexpected error occurred.',
            },
        });
    });
    it.each([
        {
            code: PublicErrorCode.INVALID_DATE_RANGE,
            status: 400,
            message: 'Invalid date range.',
        },
        {
            code: PublicErrorCode.AGE_REQUIREMENT_NOT_MET,
            status: 400,
            message: 'Minimum age requirement is not met.',
        },
        {
            code: PublicErrorCode.RESERVATION_CONFLICT,
            status: 409,
            message: 'Reservation conflict.',
        },
    ])('should preserve public error code $code', ({
        code,
        status,
        message,
    }) => {
        filter.catch(new PublicApiException(code), host);

        expect(response.status).toHaveBeenCalledWith(status);

        expect(response.json).toHaveBeenCalledWith({
            error: {
                code,
                message,
            },
        });
    });

    it.each([
        {
            exception: new UnauthorizedException(),
            status: 401,
            code: PublicErrorCode.UNAUTHORIZED,
            message: 'Authentication is required.',
        },
        {
            exception: new ForbiddenException(),
            status: 403,
            code: PublicErrorCode.FORBIDDEN,
            message: 'Access is forbidden.',
        },
        {
            exception: new ConflictException(),
            status: 409,
            code: PublicErrorCode.CONFLICT,
            message: 'Request conflicts with the current resource state.',
        },
    ])('should return $status for $code', ({
        exception,
        status,
        code,
        message,
    }) => {
        filter.catch(exception, host);

        expect(response.status).toHaveBeenCalledWith(status);

        expect(response.json).toHaveBeenCalledWith({
            error: {
                code,
                message,
            },
        });
    });

    it.each([
        {
            status: 405,
            code: PublicErrorCode.CLIENT_ERROR,
            message: 'The request could not be processed.',
        },
        {
            status: 415,
            code: PublicErrorCode.CLIENT_ERROR,
            message: 'The request could not be processed.',
        },
        {
            status: 422,
            code: PublicErrorCode.CLIENT_ERROR,
            message: 'The request could not be processed.',
        },
        {
            status: 503,
            code: PublicErrorCode.INTERNAL_ERROR,
            message: 'An unexpected error occurred.',
        },
    ])('should preserve unmapped HTTP status $status', ({
        status,
        code,
        message,
    }) => {
        filter.catch(
            new HttpException('Sensitive error details', status),
            host,
        );

        expect(response.status).toHaveBeenCalledWith(status);

        expect(response.json).toHaveBeenCalledWith({
            error: {
                code,
                message,
            },
        });
    });
    it.each([
        'UNKNOWN_ERROR',
        PublicErrorCode.RESERVATION_CONFLICT,
    ])('should ignore untrusted error code %s', (code) => {
        filter.catch(
            new BadRequestException({
                code,
                message: 'Sensitive database details',
            }),
            host,
        );

        expect(response.status).toHaveBeenCalledWith(400);

        expect(response.json).toHaveBeenCalledWith({
            error: {
                code: PublicErrorCode.VALIDATION_ERROR,
                message: 'Request validation failed.',
            },
        });
    });
    it.each([
        200,
        399,
        600,
        999,
        450.5,
        NaN,
    ])('should return 500 for invalid error status %s', (status) => {
        filter.catch(
            new HttpException('Invalid status details', status),
            host,
        );

        expect(response.status).toHaveBeenCalledWith(500);

        expect(response.json).toHaveBeenCalledWith({
            error: {
                code: PublicErrorCode.INTERNAL_ERROR,
                message: 'An unexpected error occurred.',
            },
        });
    });

    it('should log unexpected server errors safely', () => {
        filter.catch(
            new Error('Sensitive database details'),
            host,
        );

        expect(loggerSpy).toHaveBeenCalledExactlyOnceWith(
            'Public API server error. HTTP 500',
        );
    });

    it('should log HTTP 503 errors safely', () => {
        filter.catch(
            new HttpException('Sensitive details', 503),
            host,
        );

        expect(loggerSpy).toHaveBeenCalledExactlyOnceWith(
            'Public API server error. HTTP 503',
        );
    });

    it('should log custom public server errors', () => {
        filter.catch(
            new PublicApiException(PublicErrorCode.INTERNAL_ERROR),
            host,
        );

        expect(loggerSpy).toHaveBeenCalledExactlyOnceWith(
            'Public API server error. HTTP 500',
        );
    });

    it.each([
        new BadRequestException(),
        new NotFoundException(),
        new ConflictException(),
        new HttpException('Rate limit', 429),
        new PublicApiException(PublicErrorCode.INVALID_DATE_RANGE),
    ])('should not log client errors', (exception) => {
        filter.catch(exception, host);

        expect(loggerSpy).not.toHaveBeenCalled();
    });

    it.each([
        {
            code: PublicErrorCode.IDEMPOTENCY_CONFLICT,
            message: 'Idempotency key conflicts with the original request.',
        },
        {
            code: PublicErrorCode.IDEMPOTENCY_REPLAY_EXPIRED,
            message: 'Reservation replay period has expired.',
        },
        {
            code: PublicErrorCode.PRICE_CHANGED,
            message: 'The quote price has changed. Please request a new quote.',
        },
    ])('should preserve reservation error code $code', ({
        code,
        message,
    }) => {
        filter.catch(
            new PublicApiException(code),
            host,
        );

        expect(response.status).toHaveBeenCalledWith(
            HttpStatus.CONFLICT,
        );

        expect(response.json).toHaveBeenCalledWith({
            error: {
                code,
                message,
            },
        });

        expect(loggerSpy).not.toHaveBeenCalled();
    });
});