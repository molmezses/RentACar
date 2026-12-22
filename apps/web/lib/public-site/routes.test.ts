import { describe, expect, it } from "vitest";

import { buildPublicSiteRoutes } from "./routes";

describe("buildPublicSiteRoutes", () => {
    it("rezervasyon rotasını oluşturur", () => {
        expect(
            buildPublicSiteRoutes("atlas").booking,
        ).toBe("/book/atlas");
    });

    it("takip rotasını oluşturur", () => {
        expect(
            buildPublicSiteRoutes("atlas").tracking,
        ).toBe("/book/atlas/track");
    });

    it("birden fazla kelimeden oluşan slug değerini destekler", () => {
        expect(
            buildPublicSiteRoutes("atlas-rent-a-car"),
        ).toEqual({
            booking: "/book/atlas-rent-a-car",
            tracking: "/book/atlas-rent-a-car/track",
        });
    });

    it("farklı tenantlar için farklı rotalar oluşturur", () => {
        expect(
            buildPublicSiteRoutes("atlas"),
        ).not.toEqual(
            buildPublicSiteRoutes("mustafa"),
        );
    });

    it.each([
        "",
        " ",
        "Atlas",
        "../admin",
        "atlas/track",
        "atlas?tenantId=123",
        "https://example.com",
        "atlas%2Ftrack",
    ])("geçersiz slug değerini reddeder: %s", (slug) => {
        expect(() => {
            buildPublicSiteRoutes(slug);
        }).toThrow();
    });
});