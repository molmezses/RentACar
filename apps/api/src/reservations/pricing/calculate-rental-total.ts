import { Prisma } from "../../../generated/prisma/client.js";
import { validateMoney } from "./validate-money.js";

export function calculateRentalTotal(
    vehicleTotal: Prisma.Decimal,
    extraTotals: Prisma.Decimal[]
) {
    validateMoney(vehicleTotal);

    let extrasTotal = Prisma.Decimal("0");

    for(const extraTotal of extraTotals){
        validateMoney(extraTotal);
        
        extrasTotal = extrasTotal.plus(extraTotal);

        validateMoney(extrasTotal);
    }

    const rentalTotal = vehicleTotal.plus(extrasTotal);

    validateMoney(rentalTotal);

    return {
        vehicleTotal,
        extrasTotal,
        rentalTotal
    }
}

