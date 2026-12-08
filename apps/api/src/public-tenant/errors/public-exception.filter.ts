//Fırlatılan hataları yakalar ve ortak formata dönüştürür.
import {
    Catch,
    ExceptionFilter,
    ArgumentsHost,
    HttpException,
    HttpStatus,
    Logger,
} from '@nestjs/common';

import type { Response } from 'express';

import { PublicErrorCode } from './public-error-code.js';
import { PublicApiException } from './public-api.exception.js';
import { PUBLIC_ERROR_DEFINITIONS } from './public-error-definitions.js';

import type {
    PublicErrorResponseDto,
} from '../dto/public-error-response.dto.js';

//Hataları yönetecek sınıf
@Catch()
export class PublicExceptionFilter implements ExceptionFilter {

    private readonly logger = new Logger(
        PublicExceptionFilter.name,
    );

    catch(exception: unknown, host: ArgumentsHost): void {
        const response = host.switchToHttp().getResponse<Response>();
        //switchToHttp() ile HTTP bağlamına geçiyoruz, getResponse() ile müşteriye cevap gönderebileceğimiz nesneyi alıyoruz.

        if (exception instanceof PublicApiException) {
            const definition = PUBLIC_ERROR_DEFINITIONS[exception.code];

            if (
                exception.code === PublicErrorCode.RATE_LIMITED &&
                typeof exception.retryAfter === 'number' &&
                Number.isSafeInteger(exception.retryAfter) &&
                exception.retryAfter >= 0
            ) {
                response.setHeader(
                    'Retry-After',
                    String(exception.retryAfter),
                );
            }

            if (definition.status >= 500) {
                this.logger.error(
                    `Public API server error. HTTP ${definition.status}`,
                );
            }

            const body: PublicErrorResponseDto = {
                error: {
                    code: exception.code,
                    message: definition.message,
                },
            };

            response.status(definition.status).json(body);

            return;
        }

        const rawStatus = exception instanceof HttpException
            ? exception.getStatus()
            : HttpStatus.INTERNAL_SERVER_ERROR;

        const status =
            Number.isInteger(rawStatus) &&
                rawStatus >= 400 &&
                rawStatus <= 599
                ? rawStatus
                : HttpStatus.INTERNAL_SERVER_ERROR;

        if (status >= 500) {
            this.logger.error(`Public API server error. HTTP ${status}`);
        }

        //Eğer yakalanan hata bir NestJS HTTP exception ise kendi status değerini alıyoruz. Değilse beklenmeyen sunucu hatası olarak değerlendiriyoruz.
        //Status değerine göre hata kodunu ve mesajını belirlemek
        let code: PublicErrorCode;

        switch (status) {
            case HttpStatus.BAD_REQUEST:
                code = PublicErrorCode.VALIDATION_ERROR;
                break;

            case HttpStatus.UNAUTHORIZED:
                code = PublicErrorCode.UNAUTHORIZED;
                break;

            case HttpStatus.FORBIDDEN:
                code = PublicErrorCode.FORBIDDEN;
                break;

            case HttpStatus.NOT_FOUND:
                code = PublicErrorCode.RESOURCE_NOT_FOUND;
                break;

            case HttpStatus.CONFLICT:
                code = PublicErrorCode.CONFLICT;
                break;

            case HttpStatus.PAYLOAD_TOO_LARGE:
                code = PublicErrorCode.PAYLOAD_TOO_LARGE;
                break;

            case HttpStatus.TOO_MANY_REQUESTS:
                code = PublicErrorCode.RATE_LIMITED;
                break;

            default:
                if (status >= 400 && status < 500) {
                    code = PublicErrorCode.CLIENT_ERROR;
                } else {
                    code = PublicErrorCode.INTERNAL_ERROR;
                }
        }

        const definition = PUBLIC_ERROR_DEFINITIONS[code];

        const body: PublicErrorResponseDto = {
            error: {
                code,
                message: definition.message,
            },
        };

        response.status(status).json(body);

    }
}