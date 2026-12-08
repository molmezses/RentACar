
import { describe, expect, it } from "vitest";
import { parseIsoInstant } from "./parse-iso-instant.js";

describe("parseIsoInstant", () => {
  it("accepts a valid UTC date", () => {
    const result = parseIsoInstant(
      "2027-12-15T10:00:00Z",
    );

    expect(result.toISOString()).toBe(
      "2027-12-15T10:00:00.000Z",
    );
  });

  it("converts an explicit offset to UTC", () => {
    const result = parseIsoInstant(
      "2027-12-15T10:00:00+03:00",
    );

    expect(result.toISOString()).toBe(
      "2027-12-15T07:00:00.000Z",
    );
  });

  it("accepts milliseconds", () => {
    const result = parseIsoInstant(
      "2027-12-15T10:00:00.125Z",
    );

    expect(result.toISOString()).toBe(
      "2027-12-15T10:00:00.125Z",
    );
  });

  it("accepts February 29 in a leap year", () => {
    const result = parseIsoInstant(
      "2028-02-29T10:00:00Z",
    );

    expect(result.toISOString()).toBe(
      "2028-02-29T10:00:00.000Z",
    );
  });

  it("rejects February 29 in a non-leap year", () => {
    expect(() =>
      parseIsoInstant(
        "2027-02-29T10:00:00Z",
      ),
    ).toThrow("Invalid calendar date.");
  });

  it("rejects a day that does not exist in the month", () => {
    expect(() =>
      parseIsoInstant(
        "2027-04-31T10:00:00Z",
      ),
    ).toThrow("Invalid calendar date.");
  });

  it("rejects an invalid month", () => {
    expect(() =>
      parseIsoInstant(
        "2027-13-15T10:00:00Z",
      ),
    ).toThrow("Invalid calendar date.");
  });

  it("rejects a date without an explicit offset", () => {
    expect(() =>
      parseIsoInstant(
        "2027-12-15T10:00:00",
      ),
    ).toThrow("Invalid ISO 8601 date format.");
  });

  it("rejects an invalid hour", () => {
    expect(() =>
      parseIsoInstant(
        "2027-12-15T25:00:00Z",
      ),
    ).toThrow("Invalid time.");
  });

  it("rejects an invalid minute", () => {
    expect(() =>
      parseIsoInstant(
        "2027-12-15T10:60:00Z",
      ),
    ).toThrow("Invalid time.");
  });

  it("rejects an invalid second", () => {
    expect(() =>
      parseIsoInstant(
        "2027-12-15T10:00:60Z",
      ),
    ).toThrow("Invalid time.");
  });

  it("rejects an invalid UTC offset", () => {
    expect(() =>
      parseIsoInstant(
        "2027-12-15T10:00:00+24:00",
      ),
    ).toThrow("Invalid UTC offset.");
  });

  it("rejects more than three fractional digits", () => {
    expect(() =>
      parseIsoInstant(
        "2027-12-15T10:00:00.1234Z",
      ),
    ).toThrow("Invalid ISO 8601 date format.");
  });
});
