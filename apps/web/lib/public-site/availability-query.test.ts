import { describe, expect, it } from "vitest";

import {
    parsePublicAvailabilityQuery,
    createPublicAvailabilitySearchParams,
} from "./availability-query";

import { PublicApiError } from "./error-utils";

function createValidParams(): URLSearchParams {
    return new URLSearchParams({
        pickupLocationId: "location-1",
        returnLocationId: "location-2",
        pickupAt: "2026-12-25T10:00:00+03:00",
        returnAt: "2026-12-27T10:00:00+03:00",
    });
}

describe("parsePublicAvailabilityQuery", () => {

    it("geçerli query parametrelerini döndürür", () => {
        expect(
            parsePublicAvailabilityQuery(createValidParams()),
        ).toEqual({
            pickupLocationId: "location-1",
            returnLocationId: "location-2",
            pickupAt: "2026-12-25T10:00:00+03:00",
            returnAt: "2026-12-27T10:00:00+03:00",
            page: 1,
            limit: 20,
        });
    });

    it("gönderilen pagination değerlerini number yapar", () => {
        const params = createValidParams();

        params.set("page", "2");
        params.set("limit", "10");

        expect(
            parsePublicAvailabilityQuery(params),
        ).toMatchObject({
            page: 2,
            limit: 10,
        });
    });

    it.each([
        "pickupLocationId",
        "returnLocationId",
        "pickupAt",
        "returnAt",
    ])("eksik zorunlu parametreyi reddeder: %s", (key) => {
        const params = createValidParams();

        params.delete(key);

        expect(() =>
            parsePublicAvailabilityQuery(params),
        ).toThrow(PublicApiError);
    });

    it("izinsiz query parametresini reddeder", () => {
        const params = createValidParams();

        params.set("tenantId", "other-tenant");

        expect(() =>
            parsePublicAvailabilityQuery(params),
        ).toThrow(PublicApiError);
    });

    it("tekrarlı query parametresini reddeder", () => {
        const params = createValidParams();

        params.append("page", "1");
        params.append("page", "2");

        expect(() =>
            parsePublicAvailabilityQuery(params),
        ).toThrow(PublicApiError);
    });

    it.each([
        ["page", "0"],
        ["page", "-1"],
        ["page", "2.5"],
        ["page", "abc"],
        ["limit", "0"],
        ["limit", "51"],
        ["page", "9007199254740992"],
        ["page", "52"],
    ])("geçersiz pagination değerini reddeder: %s=%s", (key, value) => {
        const params = createValidParams();

        params.set(key, value);

        expect(() =>
            parsePublicAvailabilityQuery(params),
        ).toThrow(PublicApiError);
    });

    it("geçersiz lokasyon kimliğini reddeder", () => {
        const params = createValidParams();

        params.set("pickupLocationId", "../admin");

        expect(() =>
            parsePublicAvailabilityQuery(params),
        ).toThrow(PublicApiError);
    });

    it("offset içermeyen tarihi reddeder", () => {
        const params = createValidParams();

        params.set("pickupAt", "2026-12-25T10:00:00");

        expect(() =>
            parsePublicAvailabilityQuery(params),
        ).toThrow(PublicApiError);
    });

    it("geçersiz tarih formatını reddeder", () => {
        const params = createValidParams();

        params.set("returnAt", "27.12.2026");

        expect(() =>
            parsePublicAvailabilityQuery(params),
        ).toThrow(PublicApiError);
    });

    it("URL dönüşümünde pozitif UTC offset değerini korur", () => {
        const serialized = createValidParams().toString();

        const params = new URLSearchParams(serialized);

        expect(
            parsePublicAvailabilityQuery(params).pickupAt,
        ).toBe("2026-12-25T10:00:00+03:00");
    });
});

describe("createPublicAvailabilitySearchParams", () => {

    it("query değerlerini URL parametrelerine dönüştürür", () => {
        const query = parsePublicAvailabilityQuery(
            createValidParams(),
        );

        const result =
            createPublicAvailabilitySearchParams(query);

        expect(result.get("pickupLocationId")).toBe("location-1");
        expect(result.get("pickupAt"))
            .toBe("2026-12-25T10:00:00+03:00");
        expect(result.get("page")).toBe("1");
        expect(result.get("limit")).toBe("20");
    });

    it("belirtilmeyen pagination alanlarını eklemez", () => {
        const result = createPublicAvailabilitySearchParams({
            pickupLocationId: "location-1",
            returnLocationId: "location-2",
            pickupAt: "2026-12-25T10:00:00+03:00",
            returnAt: "2026-12-27T10:00:00+03:00",
        });

        expect(result.has("page")).toBe(false);
        expect(result.has("limit")).toBe(false);
    });
});