
import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";

import { Prisma } from "../../../generated/prisma/client.js";
import { calculateRentalTotal } from "./calculate-rental-total.js";

describe("calculateRentalTotal", () => {
  const money = (value: string) => new Prisma.Decimal(value);

  it("calculates vehicle, extras and rental totals", () => {
    const result = calculateRentalTotal(
      money("4500.00"),
      [money("900.00"), money("250.00")],
    );

    expect(result.vehicleTotal.toFixed(2)).toBe("4500.00");
    expect(result.extrasTotal.toFixed(2)).toBe("1150.00");
    expect(result.rentalTotal.toFixed(2)).toBe("5650.00");
  });

  it("returns zero extras when no extras are selected", () => {
    const result = calculateRentalTotal(
      money("1500.00"),
      [],
    );

    expect(result.extrasTotal.toFixed(2)).toBe("0.00");
    expect(result.rentalTotal.toFixed(2)).toBe("1500.00");
  });

  it("accepts the maximum supported total", () => {
    const result = calculateRentalTotal(
      money("9999999999.99"),
      [],
    );

    expect(result.rentalTotal.toFixed(2)).toBe(
      "9999999999.99",
    );
  });

  it("rejects a total exceeding Decimal(12,2)", () => {
    expect(() =>
      calculateRentalTotal(
        money("9999999999.00"),
        [money("1.00")],
      ),
    ).toThrow(BadRequestException);
  });

  it("rejects negative amounts", () => {
    expect(() =>
      calculateRentalTotal(
        money("1500.00"),
        [money("-100.00")],
      ),
    ).toThrow(BadRequestException);
  });

  it("rejects amounts with more than two decimal places", () => {
    expect(() =>
      calculateRentalTotal(
        money("1500.001"),
        [],
      ),
    ).toThrow(BadRequestException);
  });

  it("rejects non-finite amounts", () => {
    expect(() =>
      calculateRentalTotal(
        money("NaN"),
        [],
      ),
    ).toThrow(BadRequestException);
  });
});
