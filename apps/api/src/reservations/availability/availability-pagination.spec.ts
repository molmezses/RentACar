
import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";

import { validateAvailabilityPagination } from "./availability-pagination.js";

describe("validateAvailabilityPagination", () => {
  it("uses default pagination values", () => {
    expect(validateAvailabilityPagination()).toEqual({
      page: 1,
      limit: 20,
      skip: 0,
    });
  });

  it("calculates skip for the second page", () => {
    expect(validateAvailabilityPagination(2, 20)).toEqual({
      page: 2,
      limit: 20,
      skip: 20,
    });
  });

  it("calculates skip for the third page", () => {
    expect(validateAvailabilityPagination(3, 20)).toEqual({
      page: 3,
      limit: 20,
      skip: 40,
    });
  });

  it("accepts the maximum limit of 50", () => {
    expect(validateAvailabilityPagination(1, 50)).toEqual({
      page: 1,
      limit: 50,
      skip: 0,
    });
  });

  it("rejects a limit greater than 50", () => {
    expect(() =>
      validateAvailabilityPagination(1, 51),
    ).toThrow(BadRequestException);
  });

  it("rejects a zero page", () => {
    expect(() =>
      validateAvailabilityPagination(0, 20),
    ).toThrow(BadRequestException);
  });

  it("rejects a negative page", () => {
    expect(() =>
      validateAvailabilityPagination(-1, 20),
    ).toThrow(BadRequestException);
  });

  it("rejects a zero limit", () => {
    expect(() =>
      validateAvailabilityPagination(1, 0),
    ).toThrow(BadRequestException);
  });

  it("rejects a negative limit", () => {
    expect(() =>
      validateAvailabilityPagination(1, -5),
    ).toThrow(BadRequestException);
  });

  it("rejects fractional page numbers", () => {
    expect(() =>
      validateAvailabilityPagination(1.5, 20),
    ).toThrow(BadRequestException);
  });

  it("rejects fractional limits", () => {
    expect(() =>
      validateAvailabilityPagination(1, 2.5),
    ).toThrow(BadRequestException);
  });

  it("rejects NaN", () => {
    expect(() =>
      validateAvailabilityPagination(Number.NaN, 20),
    ).toThrow(BadRequestException);

    expect(() =>
      validateAvailabilityPagination(1, Number.NaN),
    ).toThrow(BadRequestException);
  });

  it("rejects Infinity", () => {
    expect(() =>
      validateAvailabilityPagination(Infinity, 20),
    ).toThrow(BadRequestException);

    expect(() =>
      validateAvailabilityPagination(1, Infinity),
    ).toThrow(BadRequestException);
  });

  it("rejects unsafe integer values", () => {
    expect(() =>
      validateAvailabilityPagination(
        Number.MAX_SAFE_INTEGER + 1,
        20,
      ),
    ).toThrow(BadRequestException);
  });

  it("rejects pagination when skip exceeds safe integer range", () => {
    expect(() =>
      validateAvailabilityPagination(
        Number.MAX_SAFE_INTEGER,
        50,
      ),
    ).toThrow("Availability page is too large");
  });

  // TEST 16
  it("accepts an offset of exactly 1000", () => {
    const result = validateAvailabilityPagination(
      1001,
      1,
    );

    expect(result).toEqual({
      page: 1001,
      limit: 1,
      skip: 1000,
    });
  });

  // TEST 17
  it("rejects an offset exceeding 1000", () => {
    expect(() =>
      validateAvailabilityPagination(
        1002,
        1,
      ),
    ).toThrow("Availability page is too large");
  });

  // TEST 18
  it("accepts page 51 with a limit of 20", () => {
    const result = validateAvailabilityPagination(
      51,
      20,
    );

    expect(result).toEqual({
      page: 51,
      limit: 20,
      skip: 1000,
    });
  });

  // TEST 19
  it("rejects page 52 with a limit of 20", () => {
    expect(() =>
      validateAvailabilityPagination(
        52,
        20,
      ),
    ).toThrow("Availability page is too large");
  });
});
