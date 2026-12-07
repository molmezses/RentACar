
import { describe, expect, it } from "vitest";

import { parseReservationDateRange } from "./parse-reservation-date-range.js";

describe("parseReservationDateRange", () => {
  // TEST 1
  it("accepts a valid reservation in Istanbul", () => {
    const result = parseReservationDateRange(
      "2027-12-15T10:00:00+03:00",
      "2027-12-20T10:00:00+03:00",
      "Europe/Istanbul",
      "Europe/Istanbul",
    );

    expect(result.pickupAt.toISOString()).toBe(
      "2027-12-15T07:00:00.000Z",
    );

    expect(result.returnAt.toISOString()).toBe(
      "2027-12-20T07:00:00.000Z",
    );
  });

  // TEST 2
  it("accepts pickup and return in different time zones", () => {
    const result = parseReservationDateRange(
      "2027-12-15T10:00:00+03:00",
      "2027-12-20T10:00:00+01:00",
      "Europe/Istanbul",
      "Europe/Berlin",
    );

    expect(result.pickupAt.toISOString()).toBe(
      "2027-12-15T07:00:00.000Z",
    );

    expect(result.returnAt.toISOString()).toBe(
      "2027-12-20T09:00:00.000Z",
    );
  });

  // TEST 3
  it("rejects when pickup is after return in UTC", () => {
    expect(() =>
      parseReservationDateRange(
        "2027-12-15T12:00:00+03:00",
        "2027-12-15T09:30:00+01:00",
        "Europe/Istanbul",
        "Europe/Berlin",
      ),
    ).toThrow("Return date must be after pickup date.");
  });

  // TEST 4
  it("rejects equal UTC instants with different offsets", () => {
    expect(() =>
      parseReservationDateRange(
        "2027-12-15T10:00:00+03:00",
        "2027-12-15T08:00:00+01:00",
        "Europe/Istanbul",
        "Europe/Berlin",
      ),
    ).toThrow("Return date must be after pickup date.");
  });

  // TEST 5
  it("rejects an incorrect pickup UTC offset", () => {
    expect(() =>
      parseReservationDateRange(
        "2027-12-15T10:00:00+02:00",
        "2027-12-20T10:00:00+01:00",
        "Europe/Istanbul",
        "Europe/Berlin",
      ),
    ).toThrow(
      "Date or UTC offset does not match the time zone.",
    );
  });

  // TEST 6
  it("rejects an incorrect return UTC offset", () => {
    expect(() =>
      parseReservationDateRange(
        "2027-12-15T10:00:00+03:00",
        "2027-12-20T10:00:00+02:00",
        "Europe/Istanbul",
        "Europe/Berlin",
      ),
    ).toThrow(
      "Date or UTC offset does not match the time zone.",
    );
  });

  // TEST 7
  it("rejects a nonexistent pickup time during DST gap", () => {
    expect(() =>
      parseReservationDateRange(
        "2027-03-28T02:30:00+01:00",
        "2027-03-30T10:00:00+02:00",
        "Europe/Berlin",
        "Europe/Berlin",
      ),
    ).toThrow(
      "Date or UTC offset does not match the time zone.",
    );
  });

  // TEST 8
  it("rejects a nonexistent return time during DST gap", () => {
    expect(() =>
      parseReservationDateRange(
        "2027-03-27T10:00:00+01:00",
        "2027-03-28T02:30:00+01:00",
        "Europe/Berlin",
        "Europe/Berlin",
      ),
    ).toThrow(
      "Date or UTC offset does not match the time zone.",
    );
  });

  // TEST 9
  it("accepts the first occurrence of a DST fold", () => {
    const result = parseReservationDateRange(
      "2027-10-31T02:30:00+02:00",
      "2027-10-31T03:30:00+01:00",
      "Europe/Berlin",
      "Europe/Berlin",
    );

    expect(result.pickupAt.toISOString()).toBe(
      "2027-10-31T00:30:00.000Z",
    );

    expect(result.returnAt.toISOString()).toBe(
      "2027-10-31T02:30:00.000Z",
    );
  });

  // TEST 10
  it("accepts the second occurrence of a DST fold", () => {
    const result = parseReservationDateRange(
      "2027-10-31T02:30:00+01:00",
      "2027-10-31T03:30:00+01:00",
      "Europe/Berlin",
      "Europe/Berlin",
    );

    expect(result.pickupAt.toISOString()).toBe(
      "2027-10-31T01:30:00.000Z",
    );

    expect(result.returnAt.toISOString()).toBe(
      "2027-10-31T02:30:00.000Z",
    );
  });

  // TEST 11
  it("compares actual instants across a DST fold", () => {
    const result = parseReservationDateRange(
      "2027-10-31T02:30:00+02:00",
      "2027-10-31T02:30:00+01:00",
      "Europe/Berlin",
      "Europe/Berlin",
    );

    const duration =
      result.returnAt.getTime() -
      result.pickupAt.getTime();

    expect(duration).toBe(60 * 60 * 1000);
  });

  // TEST 12
  it("rejects dates without an explicit UTC offset", () => {
    expect(() =>
      parseReservationDateRange(
        "2027-12-15T10:00:00",
        "2027-12-20T10:00:00+03:00",
        "Europe/Istanbul",
        "Europe/Istanbul",
      ),
    ).toThrow("Invalid ISO 8601 date format.");
  });

  // TEST 13
  it("rejects an invalid IANA time zone", () => {
    expect(() =>
      parseReservationDateRange(
        "2027-12-15T10:00:00+03:00",
        "2027-12-20T10:00:00+03:00",
        "Invalid/TimeZone",
        "Europe/Istanbul",
      ),
    ).toThrow(RangeError);
  });

  // TEST 14
  it("preserves milliseconds in both instants", () => {
    const result = parseReservationDateRange(
      "2027-12-15T10:00:00.125+03:00",
      "2027-12-15T12:00:00.500+03:00",
      "Europe/Istanbul",
      "Europe/Istanbul",
    );

    expect(result.pickupAt.toISOString()).toBe(
      "2027-12-15T07:00:00.125Z",
    );

    expect(result.returnAt.toISOString()).toBe(
      "2027-12-15T09:00:00.500Z",
    );
  });
});
