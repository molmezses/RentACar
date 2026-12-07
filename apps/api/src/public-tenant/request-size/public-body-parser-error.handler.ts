import { Logger } from '@nestjs/common';

import type {
    Request,
    Response,
    NextFunction,
} from 'express';

import { PublicErrorCode } from '../errors/public-error-code.js';
import { PUBLIC_ERROR_DEFINITIONS } from '../errors/public-error-definitions.js';

const logger = new Logger('PublicBodyParserErrorHandler');

export function publicBodyParserErrorHandler(
    error: unknown,
    _request: Request,
    response: Response,
    next: NextFunction,
): void {

    if (
        response.headersSent ||
        response.destroyed ||
        typeof error !== 'object' ||
        error === null ||
        !('type' in error)
    ) {
        next(error);
        return;
    }

    let code: PublicErrorCode;
    let status: number;

    switch (error.type) {

        case 'entity.too.large':
        case 'parameters.too.many':
            code = PublicErrorCode.PAYLOAD_TOO_LARGE;
            status = 413;
            break;

        case 'entity.parse.failed':
        case 'request.size.invalid':
        case 'request.aborted':
            code = PublicErrorCode.VALIDATION_ERROR;
            status = 400;
            break;

        case 'charset.unsupported':
        case 'encoding.unsupported':
            code = PublicErrorCode.CLIENT_ERROR;
            status = 415;
            break;

        case 'stream.encoding.set':
        case 'stream.not.readable':
            code = PublicErrorCode.INTERNAL_ERROR;
            status = 500;
            break;

        default:
            next(error);
            return;
    }

    if (status >= 500) {
        logger.error(
            `Public API body parser error. HTTP ${status}`,
        );
    }

    const definition = PUBLIC_ERROR_DEFINITIONS[code];

    response.status(status).json({
        error: {
            code,
            message: definition.message,
        },
    });
}