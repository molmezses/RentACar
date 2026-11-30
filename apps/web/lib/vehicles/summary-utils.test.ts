import { describe, expect, it } from "vitest";

import { isVehicleSummary } from "./summary-utils";

describe("isVehicleSummary", () => {
  it("geçerli filo özetini kabul eder", () => {
    expect(
      isVehicleSummary({
        totalVehicles: 25,
        activeVehicles: 21,
        inactiveVehicles: 4,
      }),
    ).toBe(true);
  });

  it("boş filo özetini kabul eder", () => {
    expect(
      isVehicleSummary({
        totalVehicles: 0,
        activeVehicles: 0,
        inactiveVehicles: 0,
      }),
    ).toBe(true);
  });

  it("yalnızca aktif araç bulunan filoyu kabul eder", () => {
    expect(
      isVehicleSummary({
        totalVehicles: 5,
        activeVehicles: 5,
        inactiveVehicles: 0,
      }),
    ).toBe(true);
  });

  it("yalnızca pasif araç bulunan filoyu kabul eder", () => {
    expect(
      isVehicleSummary({
        totalVehicles: 5,
        activeVehicles: 0,
        inactiveVehicles: 5,
      }),
    ).toBe(true);
  });

  it.each([
    { data: null },
    { data: undefined },
    { data: [] },
    { data: "invalid" },
    { data: 12 },
    { data: true },
    { data: {} },
  ])("geçersiz veri yapısını reddeder: $data", ({ data }) => {
    expect(isVehicleSummary(data)).toBe(false);
  });

  it.each([
    { totalVehicles: 12, activeVehicles: 9 },
    { totalVehicles: 12, inactiveVehicles: 3 },
    { activeVehicles: 9, inactiveVehicles: 3 },
  ])("eksik alan içeren yanıtı reddeder", (data) => {
    expect(isVehicleSummary(data)).toBe(false);
  });

  it.each([
    { totalVehicles: "12", activeVehicles: 9, inactiveVehicles: 3 },
    { totalVehicles: 12, activeVehicles: "9", inactiveVehicles: 3 },
    { totalVehicles: 12, activeVehicles: 9, inactiveVehicles: "3" },
    { totalVehicles: -1, activeVehicles: 0, inactiveVehicles: -1 },
    { totalVehicles: 2.5, activeVehicles: 1.5, inactiveVehicles: 1 },
    { totalVehicles: NaN, activeVehicles: 0, inactiveVehicles: 0 },
    { totalVehicles: Infinity, activeVehicles: Infinity, inactiveVehicles: 0 },
    {
      totalVehicles: Number.MAX_SAFE_INTEGER + 1,
      activeVehicles: Number.MAX_SAFE_INTEGER + 1,
      inactiveVehicles: 0,
    },
  ])("geçersiz araç sayılarını reddeder", (data) => {
    expect(isVehicleSummary(data)).toBe(false);
  });

  it("toplam araç sayısı tutarsız olduğunda yanıtı reddeder", () => {
    expect(
      isVehicleSummary({
        totalVehicles: 25,
        activeVehicles: 21,
        inactiveVehicles: 8,
      }),
    ).toBe(false);
  });
});