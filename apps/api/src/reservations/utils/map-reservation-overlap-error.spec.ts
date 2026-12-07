
import { ConflictException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { Prisma } from "../../../generated/prisma/client.js";
import { mapReservationOverlapError } from "./map-reservation-overlap-error.js";

const OVERLAP_CONSTRAINT = "Reservation_confirmed_no_overlap";

function createPrismaOverlapError() {
  return new Prisma.PrismaClientKnownRequestError(
    "Database operation failed",
    {
      code: "P2039",
      clientVersion: "7.10.1",
      meta: {
        modelName: "Reservation",
        driverAdapterError: {
          message: `conflicting key value violates exclusion constraint "${OVERLAP_CONSTRAINT}"`,
          cause: {
            code: "23P01",
            originalCode: "23P01",
          },
        },
      },
    },
  );
}

describe("mapReservationOverlapError", () => {
  it("converts a PostgreSQL overlap error to HTTP 409", () => {
    const databaseError = {
      code: "23P01",
      constraint: OVERLAP_CONSTRAINT,
    };

    try {
      mapReservationOverlapError(databaseError);
      expect.fail("ConflictException bekleniyordu");
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);

      const exception = error as ConflictException;

      expect(exception.getStatus()).toBe(409);
      expect(exception.message).toBe(
        "Vehicle is not available for the selected dates",
      );
    }
  });

  it("converts a Prisma P2039 overlap error to HTTP 409", () => {
    const databaseError = createPrismaOverlapError();

    try {
      mapReservationOverlapError(databaseError);
      expect.fail("ConflictException bekleniyordu");
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getStatus()).toBe(409);
    }
  });

  it("preserves unrelated errors without changing them", () => {
    const originalError = new Error("Unrelated database failure");

    expect(() => mapReservationOverlapError(originalError)).toThrow(
      originalError,
    );
  });

  it("does not convert another PostgreSQL constraint error", () => {
    const originalError = {
      code: "23P01",
      constraint: "Another_constraint",
    };

    try {
      mapReservationOverlapError(originalError);
      expect.fail("Orijinal hata bekleniyordu");
    } catch (error) {
      expect(error).toBe(originalError);
    }
  });

  it("does not convert an unrelated Prisma error", () => {
    const originalError = new Prisma.PrismaClientKnownRequestError(
      "Unique constraint failed",
      {
        code: "P2002",
        clientVersion: "7.10.1",
      },
    );

    try {
      mapReservationOverlapError(originalError);
      expect.fail("Orijinal hata bekleniyordu");
    } catch (error) {
      expect(error).toBe(originalError);
    }
  });
});
