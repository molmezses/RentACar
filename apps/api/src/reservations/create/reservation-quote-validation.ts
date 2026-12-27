import {
    BadRequestException,
} from '@nestjs/common';

import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

import {
    verifyQuoteToken,
    assertQuoteReservationIdentity,
    matchesQuotePrice,
} from '../pricing/quote-token.js';

import type {
    QuoteTokenPayload,
    QuoteReservationData,
    QuotePriceData,
} from '../pricing/quote-token.js';


export function verifyReservationQuoteIdentity(
    token: string,
    expected: QuoteReservationData,
): QuoteTokenPayload {

    try {

        const payload = verifyQuoteToken(token);

        assertQuoteReservationIdentity(
            payload,
            expected,
        );

        return payload;

    } catch (error) {

        if (error instanceof BadRequestException) {

            throw new PublicApiException(
                PublicErrorCode.VALIDATION_ERROR,
            );
        }

        throw error;
    }
}


export function assertReservationQuotePrice(
    payload: QuoteTokenPayload,
    currentPrice: QuotePriceData,
): void {

    if (!matchesQuotePrice(payload, currentPrice)) {

        throw new PublicApiException(
            PublicErrorCode.PRICE_CHANGED,
        );
    }
}