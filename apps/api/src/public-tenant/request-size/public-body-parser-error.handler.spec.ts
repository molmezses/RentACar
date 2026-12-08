import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { Logger } from '@nestjs/common';

import type {
    Request,
    Response,
    NextFunction,
} from 'express';

import { publicBodyParserErrorHandler } from './public-body-parser-error.handler.js';
import { PublicErrorCode } from '../errors/public-error-code.js';

describe('publicBodyParserErrorHandler', () => {

    const request = {} as Request;

    const response = {
        headersSent: false,
        destroyed: false,
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
    };

    const next = vi.fn();

    let loggerSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        vi.clearAllMocks();

        response.headersSent = false;
        response.destroyed = false;

        loggerSpy = vi
            .spyOn(Logger.prototype, 'error')
            .mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it.each([
        {
            type: 'entity.too.large',
            status: 413,
            code: PublicErrorCode.PAYLOAD_TOO_LARGE,
            message: 'Request payload is too large.',
        },
        {
            type: 'parameters.too.many',
            status: 413,
            code: PublicErrorCode.PAYLOAD_TOO_LARGE,
            message: 'Request payload is too large.',
        },
        {
            type: 'entity.parse.failed',
            status: 400,
            code: PublicErrorCode.VALIDATION_ERROR,
            message: 'Request validation failed.',
        },
        {
            type: 'request.size.invalid',
            status: 400,
            code: PublicErrorCode.VALIDATION_ERROR,
            message: 'Request validation failed.',
        },
        {
            type: 'request.aborted',
            status: 400,
            code: PublicErrorCode.VALIDATION_ERROR,
            message: 'Request validation failed.',
        },
        {
            type: 'charset.unsupported',
            status: 415,
            code: PublicErrorCode.CLIENT_ERROR,
            message: 'The request could not be processed.',
        },
        {
            type: 'encoding.unsupported',
            status: 415,
            code: PublicErrorCode.CLIENT_ERROR,
            message: 'The request could not be processed.',
        },
        {
            type: 'stream.encoding.set',
            status: 500,
            code: PublicErrorCode.INTERNAL_ERROR,
            message: 'An unexpected error occurred.',
        },
        {
            type: 'stream.not.readable',
            status: 500,
            code: PublicErrorCode.INTERNAL_ERROR,
            message: 'An unexpected error occurred.',
        },
    ])('should handle $type with HTTP $status', ({
        type,
        status,
        code,
        message,
    }) => {

        const error = {
            type,
            message: 'Sensitive internal details',
            body: 'Sensitive request data',
        };

        publicBodyParserErrorHandler(
            error,
            request,
            response as unknown as Response,
            next as NextFunction,
        );

        expect(response.status)
            .toHaveBeenCalledExactlyOnceWith(status);

        expect(response.json)
            .toHaveBeenCalledExactlyOnceWith({
                error: {
                    code,
                    message,
                },
            });

        expect(next).not.toHaveBeenCalled();

        if (status >= 500) {
            expect(loggerSpy)
                .toHaveBeenCalledExactlyOnceWith(
                    `Public API body parser error. HTTP ${status}`,
                );
        } else {
            expect(loggerSpy).not.toHaveBeenCalled();
        }
    });

    it('should forward unexpected errors', () => {

        const error = new Error('Unexpected error');

        publicBodyParserErrorHandler(
            error,
            request,
            response as unknown as Response,
            next as NextFunction,
        );

        expect(next).toHaveBeenCalledExactlyOnceWith(error);

        expect(response.status).not.toHaveBeenCalled();
        expect(response.json).not.toHaveBeenCalled();
    });

    it.each([
        null,
        undefined,
        'entity.too.large',
        413,
        true,
        {},
        { type: null },
        { type: 413 },
        { type: 'unknown.error' },
    ])('should forward unrecognized error %j', (error) => {

        publicBodyParserErrorHandler(
            error,
            request,
            response as unknown as Response,
            next as NextFunction,
        );

        expect(next).toHaveBeenCalledExactlyOnceWith(error);

        expect(response.status).not.toHaveBeenCalled();
        expect(response.json).not.toHaveBeenCalled();
        expect(loggerSpy).not.toHaveBeenCalled();
    });

    it('should forward errors when response headers are already sent', () => {

        response.headersSent = true;

        const error = {
            type: 'entity.too.large',
        };

        publicBodyParserErrorHandler(
            error,
            request,
            response as unknown as Response,
            next as NextFunction,
        );

        expect(next).toHaveBeenCalledExactlyOnceWith(error);

        expect(response.status).not.toHaveBeenCalled();
        expect(response.json).not.toHaveBeenCalled();
    });

    it('should forward errors when the response is destroyed', () => {

        response.destroyed = true;

        const error = {
            type: 'request.aborted',
        };

        publicBodyParserErrorHandler(
            error,
            request,
            response as unknown as Response,
            next as NextFunction,
        );

        expect(next).toHaveBeenCalledExactlyOnceWith(error);

        expect(response.status).not.toHaveBeenCalled();
        expect(response.json).not.toHaveBeenCalled();
    });
});