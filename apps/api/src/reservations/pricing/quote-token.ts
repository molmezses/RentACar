import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

import { BadRequestException } from '@nestjs/common';

import { VehicleCurrency } from '../../../generated/prisma/client.js';

import { Prisma } from '../../../generated/prisma/client.js';
import { calculateRentalDays } from './calculate-rental-days.js';

const TOKEN_VERSION = 1;
const TOKEN_LIFETIME_SECONDS = 10 * 60;

export interface QuoteTokenPayload {
  version: number;
  quoteId: string;

  tenantId: string;
  vehicleId: string;

  pickupLocationId: string;
  returnLocationId: string;

  pickupAt: string;
  returnAt: string;

  extras: Array<{
    extraServiceId: string;
    quantity: number;
  }>;

  rentalDays: number;
  dailyPrice: string;
  vehicleTotal: string;
  extrasTotal: string;
  rentalTotal: string;
  depositAmount: string | null;
  currency: string;

  issuedAt: number;
  expiresAt: number;
}

export type QuoteTokenData = Omit<
  QuoteTokenPayload,
  'version' | 'quoteId' | 'issuedAt' | 'expiresAt'
>;

export type QuoteReservationData = Pick<
    QuoteTokenData,
    | 'tenantId'
    | 'vehicleId'
    | 'pickupLocationId'
    | 'returnLocationId'
    | 'pickupAt'
    | 'returnAt'
    | 'extras'
>;

export type QuotePriceData = Omit<
    QuoteTokenData,
    keyof QuoteReservationData
>;

function getSecret(): string {
  const secret = process.env['QUOTE_TOKEN_SECRET'];

  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('QUOTE_TOKEN_SECRET must contain at least 32 bytes');
  }

  return secret;
}

function sign(data: string): Buffer {
  return createHmac('sha256', getSecret()).update(data).digest();
}

export function createQuoteToken(data: QuoteTokenData): string {
  const now = Math.floor(Date.now() / 1000);

  const payload: QuoteTokenPayload = {
    ...data,
    version: TOKEN_VERSION,
    quoteId: randomUUID(),
    issuedAt: now,
    expiresAt: now + TOKEN_LIFETIME_SECONDS,
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
    'base64url',
  );

  const signature = sign(encodedPayload).toString('base64url');

  return `${encodedPayload}.${signature}`;
}

export function verifyQuoteToken(token: string): QuoteTokenPayload {
  if (
    typeof token !== 'string' ||
    token.length > 8192 ||
    !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)
  ) {
    throw new BadRequestException('Invalid quote token');
  }

  const [encodedPayload, encodedSignature] = token.split('.');

  if (!encodedPayload || !encodedSignature) {
    throw new BadRequestException('Invalid quote token');
  }

  const actualSignature = Buffer.from(encodedSignature, 'base64url');

  const expectedSignature = sign(encodedPayload);

  if (
    actualSignature.length !== expectedSignature.length ||
    !timingSafeEqual(actualSignature, expectedSignature)
  ) {
    throw new BadRequestException('Invalid quote token');
  }

  let payload: unknown;

  try {
    payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as unknown;
  } catch {
    throw new BadRequestException('Invalid quote token');
  }

  assertValidQuotePayload(payload);

  const now = Math.floor(Date.now() / 1000);

  if (
    !payload ||
    payload.version !== TOKEN_VERSION ||
    !Number.isSafeInteger(payload.issuedAt) ||
    !Number.isSafeInteger(payload.expiresAt) ||
    payload.issuedAt > now ||
    payload.expiresAt <= now ||
    payload.expiresAt - payload.issuedAt !== TOKEN_LIFETIME_SECONDS
  ) {
    throw new BadRequestException('Invalid or expired quote token');
  }

  return payload;
}

//Doğrulanmış quote toekn içindeki rezervasyon seçimleriyle müşterini yeni gönderdiği rezervasyon seçimleri eşleşiyor mu
export function assertQuoteReservationIdentity(
    payload: QuoteTokenPayload, //kontrol edilmmiş tokenin içeriği
    expected: QuoteReservationData, //müşterinin gerçek rezervasyon için gönderdiği bilgiler
): void {

    const fields = [
        'tenantId',
        'vehicleId',
        'pickupLocationId',
        'returnLocationId',
        'pickupAt',
        'returnAt',
    ] as const;

    //Belirlenen alanları tek tek karşılaştırıyoruz
    for (const field of fields) {

        if (payload[field] !== expected[field]) {

            throw new BadRequestException(
                'Quote no longer matches reservation',
            );
        }
    }

    function normalizeExtras(
        extras: QuoteReservationData['extras'],
    ): string {

        if (extras.length > 20) {
            throw new BadRequestException(
                'Invalid quote extras',
            );
        }

        const ids = new Set<string>();

        const normalized = extras.map((extra) => {

            if (
                !extra ||
                typeof extra.extraServiceId !== 'string' ||
                extra.extraServiceId.length === 0 ||
                extra.extraServiceId.length > 128 ||
                !Number.isSafeInteger(extra.quantity) ||
                extra.quantity < 1 ||
                extra.quantity > 1000 ||
                ids.has(extra.extraServiceId)
            ) {
                throw new BadRequestException(
                    'Invalid quote extras',
                );
            }

            ids.add(extra.extraServiceId);

            return {
                extraServiceId: extra.extraServiceId,
                quantity: extra.quantity,
            };
        });

        normalized.sort((a, b) =>
            a.extraServiceId < b.extraServiceId
                ? -1
                : a.extraServiceId > b.extraServiceId
                    ? 1
                    : 0,
        );

        return JSON.stringify(normalized);
    }

    if (
        normalizeExtras(payload.extras) !==
        normalizeExtras(expected.extras)
    ) {

        throw new BadRequestException(
            'Quote extras no longer match reservation',
        );
    }
}

//Müşterinin önceden onayladığı fiyat bilgisiyle backendin yeniden hesapladığı fiyat bilgisini karşılaştır
export function matchesQuotePrice(
    payload: QuoteTokenPayload,
    expected: QuotePriceData,
): boolean {

    const fields = [
        'rentalDays',
        'dailyPrice',
        'vehicleTotal',
        'extrasTotal',
        'rentalTotal',
        'depositAmount',
        'currency',
    ] as const;
    //fiyat alanlarının hepsi eşleşiyorsa true
    return fields.every(
        (field) => payload[field] === expected[field],
    );
}


export function verifyQuoteForReservation(
    token: string,
    expected: QuoteTokenData,
): QuoteTokenPayload {

    const payload = verifyQuoteToken(token);

    assertQuoteReservationIdentity(
        payload,
        expected,
    );

    if (!matchesQuotePrice(payload, expected)) {

        throw new BadRequestException(
            'Quote no longer matches reservation',
        );
    }

    return payload;
}

function assertValidQuotePayload(
  value: unknown,
): asserts value is QuoteTokenPayload {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new BadRequestException('Invalid quote payload');
  }

  const payload = value as Record<string, unknown>;

  const validId = (input: unknown): input is string =>
    typeof input === 'string' && input.length > 0 && input.length <= 128;

  const validMoney = (input: unknown): boolean =>
    typeof input === 'string' && /^(?:0|[1-9]\d{0,9})\.\d{2}$/.test(input);

  const validInstant = (input: unknown): input is string => {
    if (typeof input !== 'string') return false;

    const date = new Date(input);

    return Number.isFinite(date.getTime()) && date.toISOString() === input;
  };

  if (
    !validId(payload.tenantId) ||
    !validId(payload.vehicleId) ||
    !validId(payload.pickupLocationId) ||
    !validId(payload.returnLocationId) ||
    typeof payload.quoteId !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      payload.quoteId,
    ) ||
    !validInstant(payload.pickupAt) ||
    !validInstant(payload.returnAt) ||
    new Date(payload.pickupAt).getTime() >= new Date(payload.returnAt).getTime()
  ) {
    throw new BadRequestException('Invalid quote identity');
  }

  if (
    !Number.isSafeInteger(payload.rentalDays) ||
    (payload.rentalDays as number) < 1 ||
    (payload.rentalDays as number) > 90
  ) {
    throw new BadRequestException('Invalid rental days');
  }

  const amounts = [
    payload.dailyPrice,
    payload.vehicleTotal,
    payload.extrasTotal,
    payload.rentalTotal,
  ];

  if (
    amounts.some((amount) => !validMoney(amount)) ||
    (payload.depositAmount !== null && !validMoney(payload.depositAmount))
  ) {
    throw new BadRequestException('Invalid quote amount');
  }

  if (
    !Object.values(VehicleCurrency).includes(
      payload.currency as VehicleCurrency,
    )
  ) {
    throw new BadRequestException('Invalid quote currency');
  }

  if (!Array.isArray(payload.extras) || payload.extras.length > 20) {
    throw new BadRequestException('Invalid quote extras');
  }

  const ids = new Set<string>();

  for (const extra of payload.extras) {
    if (
      typeof extra !== 'object' ||
      extra === null ||
      Array.isArray(extra) ||
      !validId(extra.extraServiceId) ||
      !Number.isSafeInteger(extra.quantity) ||
      extra.quantity < 1 ||
      extra.quantity > 1000 ||
      ids.has(extra.extraServiceId)
    ) {
      throw new BadRequestException('Invalid quote extras');
    }

    ids.add(extra.extraServiceId);
  }

  const actualRentalDays = calculateRentalDays(
    new Date(payload.pickupAt),
    new Date(payload.returnAt),
  );

  if (payload.rentalDays !== actualRentalDays) {
    throw new BadRequestException('Quote rental days do not match dates');
  }

  const dailyPrice = new Prisma.Decimal(payload.dailyPrice as string);

  const vehicleTotal = new Prisma.Decimal(payload.vehicleTotal as string);

  const extrasTotal = new Prisma.Decimal(payload.extrasTotal as string);

  const rentalTotal = new Prisma.Decimal(payload.rentalTotal as string);

  if (
    !dailyPrice.mul(actualRentalDays).eq(vehicleTotal) ||
    !vehicleTotal.plus(extrasTotal).eq(rentalTotal)
  ) {
    throw new BadRequestException('Invalid quote totals');
  }
}
