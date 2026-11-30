import "server-only";

import { cookies } from "next/headers";

import type { VehicleSummary } from "@/types/vehicle";
import { isVehicleSummary } from "@/lib/vehicles/summary-utils";

export async function getVehicleSummary(): Promise<VehicleSummary | null> {
  const cookieStore = await cookies();

  const accessToken = cookieStore.get(
    "rentacar_tenant_access",
  )?.value;

  if (!accessToken) {
    return null;
  }

  const apiUrl =
    process.env.API_INTERNAL_URL ??
    "http://localhost:3001";

  try {
    const response = await fetch(
      new URL("/tenant/vehicles/summary", apiUrl),
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(10000),   //API isteğinin 10 saniyeden uzun sürmesi durumunda isteği iptal eder.
      },
    );

    if (!response.ok) {
      return null;
    }

    const data: unknown = await response.json();

    if (!isVehicleSummary(data)) {
      return null;
    }

    return {
      totalVehicles: data.totalVehicles,
      activeVehicles: data.activeVehicles,
      inactiveVehicles: data.inactiveVehicles,
    };
  } catch {
    return null;
  }
}