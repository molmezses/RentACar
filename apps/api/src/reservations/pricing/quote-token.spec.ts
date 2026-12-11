
import { BadRequestException } from "@nestjs/common";

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  createQuoteToken,
  verifyQuoteForReservation,
  verifyQuoteToken,
  type QuoteTokenData,
} from "./quote-token.js";

describe("Quote Token Security", () => {
  const quoteData: QuoteTokenData = {
    tenantId: "tenant-a",
    vehicleId: "vehicle-a",
    pickupLocationId: "pickup-1",
    returnLocationId: "return-1",

    pickupAt: "2027-01-10T10:00:00.000Z",
    returnAt: "2027-01-13T10:00:00.000Z",

    extras: [
      { extraServiceId: "extra-1", quantity: 2 },
      { extraServiceId: "extra-2", quantity: 1 },
    ],

    rentalDays: 3,
    dailyPrice: "1500.00",
    vehicleTotal: "4500.00",
    extrasTotal: "1150.00",
    rentalTotal: "5650.00",
    depositAmount: "3000.00",
    currency: "TRY",
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-01T10:00:00Z"));

    vi.stubEnv(
      "QUOTE_TOKEN_SECRET",
      "0123456789abcdef".repeat(4),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("creates and verifies a valid token", () => {
    const token = createQuoteToken(quoteData);

    const payload = verifyQuoteToken(token);

    expect(payload.tenantId).toBe("tenant-a");
    expect(payload.vehicleId).toBe("vehicle-a");
    expect(payload.rentalTotal).toBe("5650.00");
    expect(payload.expiresAt - payload.issuedAt).toBe(600);
  });

  it("rejects a modified token", () => {
    const token = createQuoteToken(quoteData);

    const [encodedPayload, signature] = token.split(".");

    const payload = JSON.parse(
      Buffer.from(encodedPayload!, "base64url").toString("utf8"),
    ) as Record<string, unknown>;

    payload.rentalTotal = "1.00";

    const tamperedPayload = Buffer.from(
      JSON.stringify(payload),
    ).toString("base64url");

    const tamperedToken = `${tamperedPayload}.${signature}`;

    expect(() => verifyQuoteToken(tamperedToken))
      .toThrow(BadRequestException);
  });

  it("rejects an expired token", () => {
    const token = createQuoteToken(quoteData);

    vi.setSystemTime(new Date("2027-01-01T10:11:00Z"));

    expect(() => verifyQuoteToken(token))
      .toThrow(BadRequestException);
  });

  it("rejects a quote used for another tenant", () => {
    const token = createQuoteToken(quoteData);

    expect(() =>
      verifyQuoteForReservation(token, {
        ...quoteData,
        tenantId: "tenant-b",
      }),
    ).toThrow(BadRequestException);
  });

  it("rejects a quote used for another vehicle", () => {
    const token = createQuoteToken(quoteData);

    expect(() =>
      verifyQuoteForReservation(token, {
        ...quoteData,
        vehicleId: "vehicle-b",
      }),
    ).toThrow(BadRequestException);
  });

  it("rejects a quote when the current price changes", () => {
    const token = createQuoteToken(quoteData);

    expect(() =>
      verifyQuoteForReservation(token, {
        ...quoteData,
        dailyPrice: "2000.00",
        vehicleTotal: "6000.00",
        rentalTotal: "7150.00",
      }),
    ).toThrow(BadRequestException);
  });

  it("rejects a changed extra quantity", () => {
    const token = createQuoteToken(quoteData);

    expect(() =>
      verifyQuoteForReservation(token, {
        ...quoteData,
        extras: [
          { extraServiceId: "extra-1", quantity: 1 },
          { extraServiceId: "extra-2", quantity: 1 },
        ],
      }),
    ).toThrow(BadRequestException);
  });

  it("accepts the same extras in a different order", () => {
    const token = createQuoteToken(quoteData);

    const payload = verifyQuoteForReservation(token, {
      ...quoteData,
      extras: [...quoteData.extras].reverse(),
    });

    expect(payload.rentalTotal).toBe("5650.00");
  });
});
