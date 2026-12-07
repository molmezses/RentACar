
import { parseIsoInstantInTimeZone } from "./parse-iso-instant-in-time-zone.js";

export function parseReservationDateRange(
  pickupAtInput: string,
  returnAtInput: string,
  pickupTimeZone: string,
  returnTimeZone: string,
): {
  pickupAt: Date;
  returnAt: Date;
} {
  const pickupAt = parseIsoInstantInTimeZone(
    pickupAtInput,
    pickupTimeZone,
  );

  const returnAt = parseIsoInstantInTimeZone(
    returnAtInput,
    returnTimeZone,
  );

  if (pickupAt >= returnAt) {
    throw new Error(
      "Return date must be after pickup date.",
    );
  }

  return {
    pickupAt,
    returnAt,
  };
}
