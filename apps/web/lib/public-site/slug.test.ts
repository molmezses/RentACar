import { describe, expect, it } from "vitest";

import { isValidPublicTenantSlug } from "./slug";

describe("isValidPublicTenantSlug", () => {
    it.each([
        "atlas",
        "atlas-rent-a-car",
        "rentacar123",
        "firma-123",
        "123",
        "a",
    ])("geçerli slug değerini kabul eder: %s", (value) => {
        expect(isValidPublicTenantSlug(value)).toBe(true);
    });

    it.each([
        "",
        " ",
        "Atlas",
        "atlas--rent",
        "-atlas",
        "atlas-",
        "atlas rent",
        "atlas_rent",
        "atlas/locations",
        "../admin",
        "atlas?tenantId=123",
        "atlas%2Frent",
        "şirket",
        "atlas\n",
        null,
        undefined,
        123,
        true,
        {},
        [],
    ])("geçersiz slug değerini reddeder: %j", (value) => {
        expect(isValidPublicTenantSlug(value)).toBe(false);
    });
});