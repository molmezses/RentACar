import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import { NextRequest } from "next/server";

import { proxy, config } from "./proxy";

import {
    resolvePublicSiteContext,
} from "@/lib/public-site/tenant-resolver";

import {
    PublicApiError,
    getPublicErrorCode,
} from "@/lib/public-site/error-utils";

vi.mock("@/lib/public-site/tenant-resolver", () => ({
    resolvePublicSiteContext: vi.fn(),
}));

const resolveMock = vi.mocked(resolvePublicSiteContext);

function createRequest(slug: string) {
    return new NextRequest(
        `http://localhost:3000/book/${slug}`,
    );
}

function createContext(slug: string) {
    return {
        tenant: {
            slug,
            name: "RentACar",
            timeZone: "Europe/Istanbul",
        },
        tenantKey: `tenant:${slug}`,
    };
}

describe("Public booking proxy", () => {
    beforeEach(() => {
        vi.resetAllMocks();

        resolveMock.mockResolvedValue(
            createContext("atlas"),
        );
    });

    it("mevcut şirket için isteğin devam etmesini sağlar", async () => {
        const response = await proxy(
            createRequest("atlas"),
        );

        expect(
            response.headers.get("x-middleware-next"),
        ).toBe("1");

        expect(resolveMock).toHaveBeenCalledWith({
            kind: "slug",
            slug: "atlas",
        });
    });

    it.each([
        "atlas",
        "mustafa-rent-a-car",
    ])("doğru tenant slug değerini kullanır: %s", async (slug) => {
        resolveMock.mockResolvedValue(
            createContext(slug),
        );

        await proxy(createRequest(slug));

        expect(resolveMock).toHaveBeenCalledWith({
            kind: "slug",
            slug,
        });
    });

    it("bulunamayan şirket için 404 döndürür", async () => {
        resolveMock.mockRejectedValue(
            new PublicApiError(
                404,
                "RESOURCE_NOT_FOUND",
            ),
        );

        const response = await proxy(
            createRequest("olmayan-sirket"),
        );

        expect(response.status).toBe(404);

        expect(await response.text()).toBe(
            "Şirket bulunamadı.",
        );
    });

    it("404 yanıtında no-store kullanır", async () => {
        resolveMock.mockRejectedValue(
            new PublicApiError(
                404,
                "RESOURCE_NOT_FOUND",
            ),
        );

        const response = await proxy(
            createRequest("olmayan-sirket"),
        );

        expect(
            response.headers.get("cache-control"),
        ).toBe("no-store");
    });

    it("geçersiz URL kodlamasını reddeder", async () => {
        const response = await proxy(
            createRequest("%ZZ"),
        );

        expect(response.status).toBe(404);

        expect(resolveMock).not.toHaveBeenCalled();
    });

    it.each([413, 429, 502, 503])(
        "%s hata durumunu korur",
        async (status) => {
            resolveMock.mockRejectedValue(
                new PublicApiError(
                    status,
                    getPublicErrorCode(status, undefined),
                ),
            );

            const response = await proxy(
                createRequest("atlas"),
            );

            expect(response.status).toBe(status);

            expect(
                response.headers.get("cache-control"),
            ).toBe("no-store");
        },
    );

    it("Retry-After değerini korur", async () => {
        resolveMock.mockRejectedValue(
            new PublicApiError(
                429,
                getPublicErrorCode(429, undefined),
                "30",
            ),
        );

        const response = await proxy(
            createRequest("atlas"),
        );

        expect(response.status).toBe(429);

        expect(
            response.headers.get("retry-after"),
        ).toBe("30");
    });

    it("beklenmeyen hata detayını dışarıya sızdırmaz", async () => {
        resolveMock.mockRejectedValue(
            new Error("Internal database details"),
        );

        const response = await proxy(
            createRequest("atlas"),
        );

        expect(response.status).toBe(502);

        expect(await response.text()).not.toContain(
            "Internal database details",
        );
    });

    it("host ve tenant header değerlerine güvenmez", async () => {
        const request = new NextRequest(
            "http://evil.example.com/book/atlas",
            {
                headers: {
                    "x-tenant-id": "different-tenant",
                    "x-forwarded-host": "different.example.com",
                    "x-forwarded-for": "192.0.2.10",
                },
            },
        );

        await proxy(request);

        expect(resolveMock).toHaveBeenCalledWith({
            kind: "slug",
            slug: "atlas",
        });
    });

    it("proxy matcher yalnızca public booking rotalarını hedefler", () => {
        expect(config.matcher).toBe(
            "/book/:slug/:path*",
        );
    });
});