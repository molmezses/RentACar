
import { describe, expect, it } from "vitest";
import { parseIsoInstantInTimeZone } from "./parse-iso-instant-in-time-zone.js";

describe("parseIsoInstantInTimeZone", () => {
  // TEST 1
  it("accepts a valid Istanbul date and converts it to UTC", () => {
    const result = parseIsoInstantInTimeZone(
      "2027-12-15T10:00:00+03:00",
      "Europe/Istanbul",
    );

    expect(result.toISOString()).toBe(
      "2027-12-15T07:00:00.000Z",
    );
  });

  // TEST 2
  it("accepts UTC when it matches the local time zone", () => {
    const result = parseIsoInstantInTimeZone(
      "2027-01-15T10:00:00Z",
      "UTC",
    );

    expect(result.toISOString()).toBe(
      "2027-01-15T10:00:00.000Z",
    );
  });

  // TEST 3
  it("rejects an incorrect UTC offset for Istanbul", () => {
    expect(() =>
      parseIsoInstantInTimeZone(
        "2027-12-15T10:00:00+02:00",
        "Europe/Istanbul",
      ),
    ).toThrow(
      "Date or UTC offset does not match the time zone.",
    );
  });

  // TEST 4
  it("rejects a nonexistent local time during DST gap", () => {
    expect(() =>
      parseIsoInstantInTimeZone(
        "2027-03-28T02:30:00+01:00",
        "Europe/Berlin",
      ),
    ).toThrow(
      "Date or UTC offset does not match the time zone.",
    );
  });

  // TEST 5
  it("accepts a valid time after the DST gap", () => {
    const result = parseIsoInstantInTimeZone(
      "2027-03-28T03:30:00+02:00",
      "Europe/Berlin",
    );

    expect(result.toISOString()).toBe(
      "2027-03-28T01:30:00.000Z",
    );
  });

  // TEST 6
  it("accepts the first occurrence of a DST fold", () => {
    const result = parseIsoInstantInTimeZone(
      "2027-10-31T02:30:00+02:00",
      "Europe/Berlin",
    );

    expect(result.toISOString()).toBe(
      "2027-10-31T00:30:00.000Z",
    );
  });

  // TEST 7
  it("accepts the second occurrence of a DST fold", () => {
    const result = parseIsoInstantInTimeZone(
      "2027-10-31T02:30:00+01:00",
      "Europe/Berlin",
    );

    expect(result.toISOString()).toBe(
      "2027-10-31T01:30:00.000Z",
    );
  });

  // TEST 8
  it("rejects an incorrect offset during a DST fold", () => {
    expect(() =>
      parseIsoInstantInTimeZone(
        "2027-10-31T02:30:00+03:00",
        "Europe/Berlin",
      ),
    ).toThrow(
      "Date or UTC offset does not match the time zone.",
    );
  });

  // TEST 9
  it("rejects an ISO date without an explicit offset", () => {
    expect(() =>
      parseIsoInstantInTimeZone(
        "2027-12-15T10:00:00",
        "Europe/Istanbul",
      ),
    ).toThrow("Invalid ISO 8601 date format.");
  });

  // TEST 10
  it("rejects an invalid calendar date", () => {
    expect(() =>
      parseIsoInstantInTimeZone(
        "2027-02-30T10:00:00+03:00",
        "Europe/Istanbul",
      ),
    ).toThrow("Invalid calendar date.");
  });

  // TEST 11
  it("rejects an unknown IANA time zone", () => {
    expect(() =>
      parseIsoInstantInTimeZone(
        "2027-12-15T10:00:00+03:00",
        "Invalid/TimeZone",
      ),
    ).toThrow(RangeError);
  });

  // TEST 12
  it("accepts milliseconds without changing the instant", () => {
    const result = parseIsoInstantInTimeZone(
      "2027-12-15T10:00:00.125+03:00",
      "Europe/Istanbul",
    );

    expect(result.toISOString()).toBe(
      "2027-12-15T07:00:00.125Z",
    );
  });
});
