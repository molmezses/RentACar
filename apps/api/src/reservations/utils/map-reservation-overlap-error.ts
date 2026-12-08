
import { ConflictException } from "@nestjs/common";
import { isReservationOverlapError } from "./is-reservation-overlap-error.js";

export function mapReservationOverlapError(error: unknown): never {
  if (isReservationOverlapError(error)) {
    throw new ConflictException(
      "Vehicle is not available for the selected dates",
    );
  }

  throw error;
}
