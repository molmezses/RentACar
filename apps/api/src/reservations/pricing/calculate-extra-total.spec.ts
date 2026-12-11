import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import {
  ExtraServicePricingType,
  Prisma,
} from '../../../generated/prisma/client.js';

import { calculateExtraTotal } from './calculate-extra-total.js';

describe('calculateExtraTotal', () => {
  it('calculates PER_DAY extra service total', () => {
    const price = new Prisma.Decimal('150.00');

    const result = calculateExtraTotal(
      price,
      ExtraServicePricingType.PER_DAY,
      2,
      3,
    );

    expect(result.toFixed(2)).toBe('900.00');
  });

  it('calculates FIXED extra service total', () => {
    const price = new Prisma.Decimal('300.00');

    const result = calculateExtraTotal(
      price,
      ExtraServicePricingType.FIXED,
      2,
      5,
    );

    expect(result.toFixed(2)).toBe('600.00');
  });

  it('allows zero price', () => {
    const result = calculateExtraTotal(
      new Prisma.Decimal('0.00'),
      ExtraServicePricingType.PER_DAY,
      1,
      3,
    );

    expect(result.toFixed(2)).toBe('0.00');
  });

  it.each([0, -1, 1.5, NaN, Infinity])(
    'rejects invalid quantity: %s',
    (quantity) => {
      expect(() =>
        calculateExtraTotal(
          new Prisma.Decimal('150.00'),
          ExtraServicePricingType.PER_DAY,
          quantity,
          3,
        ),
      ).toThrow(BadRequestException);
    },
  );

  it('rejects negative price', () => {
    expect(() =>
      calculateExtraTotal(
        new Prisma.Decimal('-100.00'),
        ExtraServicePricingType.FIXED,
        1,
        3,
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects invalid pricing type', () => {
    expect(() =>
      calculateExtraTotal(
        new Prisma.Decimal('100.00'),
        'UNKNOWN' as ExtraServicePricingType,
        1,
        3,
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects extra total exceeding monetary limit', () => {
    expect(() =>
      calculateExtraTotal(
        new Prisma.Decimal('9999999999.99'),
        ExtraServicePricingType.PER_DAY,
        2,
        3,
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects extra total with excessive precision', () => {
    expect(() =>
      calculateExtraTotal(
        new Prisma.Decimal('150.001'),
        ExtraServicePricingType.FIXED,
        1,
        3,
      ),
    ).toThrow(BadRequestException);
  });
});
