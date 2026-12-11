import { describe, expect, it } from "vitest";
import { calculateRentalDays } from "./calculate-rental-days.js";
import { BadRequestException } from "@nestjs/common";

describe("calculateRentalDays", () => {
  it.each([
    [1, 1],
    [24, 1],
    [25, 2],
    [48, 2],
    [49, 3],
  ])("%i saatlik kiralamayı %i gün olarak hesaplar", (hours, expectedDays) => {
    const pickupAt = new Date("2027-01-01T10:00:00Z");
    const returnAt = new Date(
      pickupAt.getTime() + hours * 60 * 60 * 1000,
    );

    expect(calculateRentalDays(pickupAt, returnAt)).toBe(expectedDays);
  });


it("rejects return date before pickup date", () => {
  const pickupAt = new Date("2027-01-10T10:00:00Z");
  const returnAt = new Date("2027-01-09T10:00:00Z");

  expect(() =>
    calculateRentalDays(pickupAt, returnAt),
  ).toThrow(BadRequestException);
});

it("rejects identical pickup and return dates", () => {
  const date = new Date("2027-01-10T10:00:00Z");

  expect(() =>
    calculateRentalDays(date, date),
  ).toThrow(BadRequestException);
});

it("rejects invalid dates", () => {
  const pickupAt = new Date("invalid");
  const returnAt = new Date("2027-01-10T10:00:00Z");

  expect(() =>
    calculateRentalDays(pickupAt, returnAt),
  ).toThrow(BadRequestException);
});

it("accepts exactly 90 days", () => {
  const pickupAt = new Date("2027-01-01T10:00:00Z");
  const returnAt = new Date(
    pickupAt.getTime() + 90 * 24 * 60 * 60 * 1000,
  );

  expect(calculateRentalDays(pickupAt, returnAt)).toBe(90);
});

it("rejects reservations longer than 90 days", () => {
  const pickupAt = new Date("2027-01-01T10:00:00Z");
  const returnAt = new Date(
    pickupAt.getTime() + 91 * 24 * 60 * 60 * 1000,
  );

  expect(() =>
    calculateRentalDays(pickupAt, returnAt),
  ).toThrow(BadRequestException);
});

});