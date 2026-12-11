import { BadRequestException } from "@nestjs/common";

export function calculateRentalDays(
  pickupAt: Date,
  returnAt: Date,
): number {
    const pickupTime = pickupAt.getTime();
    const returnTime = returnAt.getTime();

    if (
        !Number.isFinite(pickupTime) ||
        !Number.isFinite(returnTime) ||
        pickupTime >= returnTime
    ) {
        throw new BadRequestException(
            "Invalid reservation date range",
        );
    }

    const durationMs = returnTime - pickupTime;

    const millisecondsPerDay = 24 * 60 * 60 * 1000

    const rentalDays = Math.ceil(
        durationMs / millisecondsPerDay
    );

    if (rentalDays > 90 ) {
        throw new BadRequestException(
            "Reservation date range exceed maximum duration"
        );
    }

    return rentalDays;

}