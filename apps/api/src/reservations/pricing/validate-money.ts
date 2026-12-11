
import { BadRequestException } from "@nestjs/common";
import { Prisma } from "../../../generated/prisma/client.js";

const MAX_MONEY = new Prisma.Decimal("9999999999.99");

export function validateMoney(
  amount: Prisma.Decimal,
): void {
  if (
    !amount.isFinite() ||
    amount.isNegative() ||
    amount.decimalPlaces() > 2 ||
    amount.gt(MAX_MONEY)
  ) {
    throw new BadRequestException(
      "Invalid monetary amount",
    );
  }
}
