
import { describe, expect, it } from "vitest";
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";

import { CreateQuoteDto } from "./create-quote.dto.js";

describe("CreateQuoteDto", () => {
  const validInput = {
    vehicleId: "vehicle-1",
    pickupLocationId: "location-1",
    returnLocationId: "location-2",
    pickupAt: "2027-01-10T13:00:00+03:00",
    returnAt: "2027-01-13T13:00:00+03:00",
    extras: [
      {
        extraServiceId: "extra-1",
        quantity: 2,
      },
    ],
  };

  function validateInput(input: Record<string, unknown>) {
    const dto = plainToInstance(CreateQuoteDto, input);

    return validateSync(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
  }

  it("accepts a valid quote request", () => {
    const errors = validateInput(validInput);

    expect(errors).toHaveLength(0);
  });

  it("accepts a request without extras", () => {
    const { extras: _extras, ...input } = validInput;

    const errors = validateInput(input);

    expect(errors).toHaveLength(0);
  });

  it("rejects client-provided price and tenant fields", () => {
    const errors = validateInput({
      ...validInput,
      tenantId: "tenant-b",
      rentalTotal: "1.00",
    });

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining([
        "tenantId",
        "rentalTotal",
      ]),
    );
  });

  it("rejects invalid extra service quantities", () => {
    for (const quantity of [0, -1, 1.5, 1001, "2"]) {
      const errors = validateInput({
        ...validInput,
        extras: [
          {
            extraServiceId: "extra-1",
            quantity,
          },
        ],
      });

      expect(errors.length).toBeGreaterThan(0);
    }
  });

  it("rejects more than 20 extra selections", () => {
    const errors = validateInput({
      ...validInput,
      extras: Array.from({ length: 21 }, (_, index) => ({
        extraServiceId: `extra-${index}`,
        quantity: 1,
      })),
    });

    expect(errors.map((error) => error.property)).toContain(
      "extras",
    );
  });

  it("rejects null extras", () => {
    const errors = validateInput({
      ...validInput,
      extras: null,
    });

    expect(errors.map((error) => error.property)).toContain(
      "extras",
    );
  });

  it("rejects unknown fields inside extra selections", () => {
    const errors = validateInput({
      ...validInput,
      extras: [
        {
          extraServiceId: "extra-1",
          quantity: 1,
          price: "0.01",
        },
      ],
    });

    expect(errors.some((error) => error.property === "extras")).toBe(true);
  });

  it("rejects missing vehicleId", () => {
    const { vehicleId: _vehicleId, ...input } = validInput;

    const errors = validateInput(input);

    expect(errors.map((error) => error.property)).toContain(
      "vehicleId",
    );
  });
});
