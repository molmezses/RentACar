import { describe, expect, it } from 'vitest';
import { Prisma } from '../../../generated/prisma/client.js';
import { calculateVehicleTotal } from './calculate-vehicle-total.js';
import { BadRequestException } from '@nestjs/common';

describe('calculateVehicleTotal', () => {
  it('calculates vehicle total with decimal precision', () => {
    const dailyPrice = new Prisma.Decimal('1499.99');

    const result = calculateVehicleTotal(dailyPrice, 3);

    expect(result.toFixed(2)).toBe('4499.97');
  });

  it('allows zero daily price', () => {
    const dailyPrice = new Prisma.Decimal('0.00');

    const result = calculateVehicleTotal(dailyPrice, 3);

    expect(result.toFixed(2)).toBe('0.00');
  });

  it('rejects negative daily price', () => {
    const price = new Prisma.Decimal('-100.00');

    expect(() => calculateVehicleTotal(price, 3)).toThrow(BadRequestException);
  });

  it('rejects NaN daily price', () => {
    const price = new Prisma.Decimal(NaN);

    expect(() => calculateVehicleTotal(price, 3)).toThrow(BadRequestException);
  });

  it.each([0, -1, 2.5, 91, NaN, Infinity])(
    'rejects invalid rental days: %s',
    (days) => {
      const price = new Prisma.Decimal('1500.00');

      expect(() => calculateVehicleTotal(price, days)).toThrow(
        BadRequestException,
      );
    },
  );

  it('accepts exactly 90 rental days', () => {
    const price = new Prisma.Decimal('1500.00');

    const result = calculateVehicleTotal(price, 90);

    expect(result.toFixed(2)).toBe('135000.00');
  });

  it('rejects vehicle total exceeding monetary limit', () => {
    const price = new Prisma.Decimal('9999999999.99');

    expect(() => calculateVehicleTotal(price, 2)).toThrow(BadRequestException);
  });

  it('rejects monetary amounts with excessive precision', () => {
    const price = new Prisma.Decimal('100.001');

    expect(() => calculateVehicleTotal(price, 2)).toThrow(BadRequestException);
  });
});
