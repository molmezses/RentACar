import type { VehicleSummary } from "@/types/vehicle";

function isVehicleCount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

export function isVehicleSummary(
  data: unknown,
): data is VehicleSummary {
  if (
    typeof data !== "object" ||
    data === null ||
    Array.isArray(data)
  ) {
    return false;
  }

  return (
    "totalVehicles" in data &&
    "activeVehicles" in data &&
    "inactiveVehicles" in data &&
    isVehicleCount(data.totalVehicles) &&
    isVehicleCount(data.activeVehicles) &&
    isVehicleCount(data.inactiveVehicles) &&
    data.totalVehicles ===
      data.activeVehicles + data.inactiveVehicles
  );
}