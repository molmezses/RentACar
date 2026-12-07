
import { describe, expect, it } from "vitest";
import { isAdultAtPickup } from "./is-adult-at-pickup.js";

describe("isAdultAtPickup", () => {
  // TEST 1
  it("accepts a customer on their 18th birthday", () => {
    const dateOfBirth = new Date("2009-12-15T00:00:00Z");
    const pickupAt = new Date("2027-12-15T07:00:00Z");

    const result = isAdultAtPickup(
      dateOfBirth,
      pickupAt,
      "Europe/Istanbul",
    );

    expect(result).toBe(true);
  });

  // TEST 2
  it("rejects a customer one day before turning 18", () => {
    const dateOfBirth = new Date("2009-12-15T00:00:00Z");
    const pickupAt = new Date("2027-12-14T10:00:00Z");

    expect(
      isAdultAtPickup(
        dateOfBirth,
        pickupAt,
        "Europe/Istanbul",
      ),
    ).toBe(false);
  });

  // TEST 3
  it("accepts a customer one day after turning 18", () => {
    const dateOfBirth = new Date("2009-12-15T00:00:00Z");
    const pickupAt = new Date("2027-12-16T07:00:00Z");

    expect(
      isAdultAtPickup(
        dateOfBirth,
        pickupAt,
        "Europe/Istanbul",
      ),
    ).toBe(true);
  });

  // TEST 4
  it("rejects a customer who is 17 years old", () => {
    const dateOfBirth = new Date("2010-12-15T00:00:00Z");
    const pickupAt = new Date("2027-12-15T07:00:00Z");

    expect(
      isAdultAtPickup(
        dateOfBirth,
        pickupAt,
        "Europe/Istanbul",
      ),
    ).toBe(false);
  });

  // TEST 5
  it("accepts a customer older than 18", () => {
    const dateOfBirth = new Date("1995-05-20T00:00:00Z");
    const pickupAt = new Date("2027-12-15T07:00:00Z");

    expect(
      isAdultAtPickup(
        dateOfBirth,
        pickupAt,
        "Europe/Istanbul",
      ),
    ).toBe(true);
  });

  // TEST 6
  it("uses Istanbul local date instead of UTC date", () => {
    const dateOfBirth = new Date("2009-12-15T00:00:00Z");

    // UTC: 14 Aralık, 21:30
    // İstanbul: 15 Aralık, 00:30
    const pickupAt = new Date("2027-12-14T21:30:00Z");

    expect(
      isAdultAtPickup(
        dateOfBirth,
        pickupAt,
        "Europe/Istanbul",
      ),
    ).toBe(true);
  });

  // TEST 7
  it("uses Berlin local date instead of UTC date", () => {
    const dateOfBirth = new Date("2009-12-15T00:00:00Z");

    // UTC: 14 Aralık, 23:30
    // Berlin: 15 Aralık, 00:30
    const pickupAt = new Date("2027-12-14T23:30:00Z");

    expect(
      isAdultAtPickup(
        dateOfBirth,
        pickupAt,
        "Europe/Berlin",
      ),
    ).toBe(true);
  });

  // TEST 8
  it("rejects when local date is before birthday despite UTC date", () => {
    const dateOfBirth = new Date("2009-12-15T00:00:00Z");

    // UTC: 15 Aralık, 02:00
    // New York: 14 Aralık, 21:00
    const pickupAt = new Date("2027-12-15T02:00:00Z");

    expect(
      isAdultAtPickup(
        dateOfBirth,
        pickupAt,
        "America/New_York",
      ),
    ).toBe(false);
  });

  // TEST 9
it("rejects February 29 birthday on February 28 in a non-leap year", () => {
  const dateOfBirth = new Date("2008-02-29T00:00:00Z");
  const pickupAt = new Date("2026-02-28T12:00:00Z");

  expect(
    isAdultAtPickup(
      dateOfBirth,
      pickupAt,
      "UTC",
    ),
  ).toBe(false);
});

  // TEST 10
it("accepts February 29 birthday on March 1 in a non-leap year", () => {
  const dateOfBirth = new Date("2008-02-29T00:00:00Z");
  const pickupAt = new Date("2026-03-01T12:00:00Z");

  expect(
    isAdultAtPickup(
      dateOfBirth,
      pickupAt,
      "UTC",
    ),
  ).toBe(true);
});

  // TEST 11
  it("rejects an invalid date of birth", () => {
    const dateOfBirth = new Date("invalid-date");
    const pickupAt = new Date("2027-12-15T07:00:00Z");

    expect(() =>
      isAdultAtPickup(
        dateOfBirth,
        pickupAt,
        "Europe/Istanbul",
      ),
    ).toThrow("Invalid date.");
  });

  // TEST 12
  it("rejects an invalid pickup date", () => {
    const dateOfBirth = new Date("2009-12-15T00:00:00Z");
    const pickupAt = new Date("invalid-date");

    expect(() =>
      isAdultAtPickup(
        dateOfBirth,
        pickupAt,
        "Europe/Istanbul",
      ),
    ).toThrow("Invalid date.");
  });

  // TEST 13
  it("rejects an unknown time zone", () => {
    const dateOfBirth = new Date("2009-12-15T00:00:00Z");
    const pickupAt = new Date("2027-12-15T07:00:00Z");

    expect(() =>
      isAdultAtPickup(
        dateOfBirth,
        pickupAt,
        "Invalid/TimeZone",
      ),
    ).toThrow(RangeError);
  });
});
