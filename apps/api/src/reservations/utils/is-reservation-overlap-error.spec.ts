
import { describe, expect, it } from "vitest";
import { Prisma } from "../../../generated/prisma/client.js";
import { isReservationOverlapError } from "./is-reservation-overlap-error.js";

const OVERLAP_CONSTRAINT = "Reservation_confirmed_no_overlap";

function createPrismaAdapterError(
  code: string,
  constraintName: string,
) {
  return new Prisma.PrismaClientKnownRequestError(
    "Database operation failed",
    {
      code: "P2039",
      clientVersion: "7.10.1",
      meta: {
        modelName: "Reservation",
        driverAdapterError: {
          message: `conflicting key value violates exclusion constraint "${constraintName}"`,
          cause: {
            code,
            originalCode: code,
          },
        },
      },
    },
  );
}

describe("isReservationOverlapError", () => {
  it("recognizes PostgreSQL overlap error", () => {
    const error = {
      code: "23P01",
      constraint: OVERLAP_CONSTRAINT,
    };

    expect(isReservationOverlapError(error)).toBe(true);
  });

  it("ignores unrelated PostgreSQL constraint", () => {
    const error = {
      code: "23P01",
      constraint: "Another_constraint",
    };

    expect(isReservationOverlapError(error)).toBe(false);
  });

  it("recognizes Prisma P2039 overlap error", () => {
    const error = createPrismaAdapterError(
      "23P01",
      OVERLAP_CONSTRAINT,
    );

    expect(isReservationOverlapError(error)).toBe(true);
  });

  it("ignores Prisma P2039 with another constraint", () => {
    const error = createPrismaAdapterError(
      "23P01",
      "Another_constraint",
    );

    expect(isReservationOverlapError(error)).toBe(false);
  });

  it("ignores Prisma P2039 with another PostgreSQL code", () => {
    const error = createPrismaAdapterError(
      "23505",
      OVERLAP_CONSTRAINT,
    );

    expect(isReservationOverlapError(error)).toBe(false);
  });

  it("ignores unknown errors", () => {
    expect(isReservationOverlapError(new Error("Unknown"))).toBe(false);
    expect(isReservationOverlapError(null)).toBe(false);
    expect(isReservationOverlapError(undefined)).toBe(false);
  });
});
