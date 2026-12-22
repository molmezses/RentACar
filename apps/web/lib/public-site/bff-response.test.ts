import { describe, expect, it } from "vitest";

import {
    publicJsonResponse,
    publicErrorResponse,
} from "./bff-response";

import { PublicApiError } from "./error-utils";

describe("publicJsonResponse", () => {
    it("başarılı yanıtı 200 ile döndürür", async () => {
        const data = {
            slug: "atlas",
            name: "Atlas Rent A Car",
        };

        const response = publicJsonResponse(data);

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual(data);
    });

    it("no-store cache header kullanır", () => {
        const response = publicJsonResponse([]);

        expect(
            response.headers.get("Cache-Control"),
        ).toBe("no-store");
    });
});

describe("publicErrorResponse", () => {
    it.each([
        [400, "VALIDATION_ERROR"],
        [401, "UNAUTHORIZED"],
        [403, "FORBIDDEN"],
        [404, "RESOURCE_NOT_FOUND"],
        [409, "CONFLICT"],
        [413, "PAYLOAD_TOO_LARGE"],
        [415, "CLIENT_ERROR"],
        [429, "RATE_LIMITED"],
        [502, "INTERNAL_ERROR"],
    ] as const)("%s hata sözleşmesini korur", async (status, code) => {
        const response = publicErrorResponse(
            new PublicApiError(status, code),
        );

        expect(response.status).toBe(status);

        expect(await response.json()).toEqual({
            error: {
                code,
                message: expect.any(String),
            },
        });
    });

    it("Retry-After header değerini korur", () => {
        const response = publicErrorResponse(
            new PublicApiError(
                429,
                "RATE_LIMITED",
                "60",
            ),
        );

        expect(
            response.headers.get("Retry-After"),
        ).toBe("60");
    });

    it("geçersiz Retry-After değerini kaldırır", () => {
        const response = publicErrorResponse(
            new PublicApiError(
                429,
                "RATE_LIMITED",
                "-5",
            ),
        );

        expect(
            response.headers.get("Retry-After"),
        ).toBeNull();
    });

    it("429 dışındaki yanıtlarda Retry-After göndermez", () => {
        const response = publicErrorResponse(
            new PublicApiError(
                404,
                "RESOURCE_NOT_FOUND",
                "60",
            ),
        );

        expect(
            response.headers.get("Retry-After"),
        ).toBeNull();
    });

    it("beklenmeyen hata içeriğini dışarıya aktarmaz", async () => {
        const response = publicErrorResponse(
            new Error("Private database error"),
        );

        expect(response.status).toBe(502);

        expect(await response.json()).toEqual({
            error: {
                code: "INTERNAL_ERROR",
                message:
                    "Beklenmeyen bir hata oluştu. Lütfen tekrar deneyiniz.",
            },
        });
    });

    it("hata yanıtında no-store kullanır", () => {
        const response = publicErrorResponse(
            new Error(),
        );

        expect(
            response.headers.get("Cache-Control"),
        ).toBe("no-store");
    });
});