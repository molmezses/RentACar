import { BadRequestException } from '@nestjs/common';

import {
  ExtraServicePricingType,
  Prisma,
} from '../../../generated/prisma/client.js';
import { validateMoney } from "./validate-money.js";

export function calculateExtraTotal(
  unitPrice: Prisma.Decimal,
  pricingType: ExtraServicePricingType,
  quantity: number,
  rentalDays: number,
): Prisma.Decimal {
  if (
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    !Number.isSafeInteger(rentalDays) ||
    rentalDays < 1 ||
    rentalDays > 90
  ) {
    throw new BadRequestException(
      'Invalid extra service quantity or rental days.',
    );
  }

  validateMoney(unitPrice);

  let extraTotal: Prisma.Decimal;

  if (pricingType === ExtraServicePricingType.PER_DAY) {
    extraTotal = unitPrice.mul(quantity).mul(rentalDays);
  } else if (pricingType === ExtraServicePricingType.FIXED) {
    extraTotal = unitPrice.mul(quantity);
  } else {
    throw new BadRequestException('Invalid extra service pricing type');
  }

  validateMoney(extraTotal)

  return extraTotal;

}
