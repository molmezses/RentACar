import { BadRequestException } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { validateMoney } from "./validate-money.js";

export function calculateVehicleTotal(
  dailyPrice: Prisma.Decimal,
  rentalDays: number,
): Prisma.Decimal {
  if (!Number.isSafeInteger(rentalDays) || rentalDays < 1 || rentalDays > 90) {
    throw new BadRequestException('Invalid rental days');
  }

    validateMoney(dailyPrice);

  const vehicleTotal = dailyPrice.mul(rentalDays);

    validateMoney(vehicleTotal);

  return vehicleTotal;
}
