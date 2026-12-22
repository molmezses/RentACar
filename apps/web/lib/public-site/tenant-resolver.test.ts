import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import {
    resolvePublicSiteContext,
} from "./tenant-resolver";

import type {
    PublicSiteSource,
} from "./tenant-resolver";

import {
    fetchPublicTenant,
} from "./public-api";

import {
    PublicApiError,
} from "./error-utils";

vi.mock("server-only", () => ({}));

vi.mock("./public-api", () => ({
    fetchPublicTenant: vi.fn(),
}));

const fetchTenantMock =
    vi.mocked(fetchPublicTenant);

const atlasTenant = {
    slug: "atlas",
    name: "Atlas Rent A Car",
    timeZone: "Europe/Istanbul",
};

const edaTenant = {
    slug: "eda-elif",
    name: "Eda Elif Rent A Car",
    timeZone: "Europe/Istanbul",
};

beforeEach(() => {
    vi.resetAllMocks();
});

describe("resolvePublicSiteContext", () => {
    it("doğru slug ile backend isteği gönderir", async () => {
        fetchTenantMock.mockResolvedValue(
            atlasTenant,
        );

        await resolvePublicSiteContext({
            kind: "slug",
            slug: "atlas",
        });

        expect(
            fetchTenantMock,
        ).toHaveBeenCalledExactlyOnceWith("atlas");
    });

    it("doğrulanmış şirket bağlamını oluşturur", async () => {
        fetchTenantMock.mockResolvedValue(
            atlasTenant,
        );

        const result =
            await resolvePublicSiteContext({
                kind: "slug",
                slug: "atlas",
            });

        expect(result).toEqual({
            tenant: atlasTenant,
            tenantKey: "tenant:atlas",
        });
    });

    it("farklı şirket için farklı context oluşturur", async () => {
        fetchTenantMock.mockResolvedValue(
            edaTenant,
        );

        const result =
            await resolvePublicSiteContext({
                kind: "slug",
                slug: "eda-elif",
            });

        expect(result).toEqual({
            tenant: edaTenant,
            tenantKey: "tenant:eda-elif",
        });
    });

    it("iki tenant için farklı state anahtarları oluşturur", async () => {
        fetchTenantMock
            .mockResolvedValueOnce(atlasTenant)
            .mockResolvedValueOnce(edaTenant);

        const first =
            await resolvePublicSiteContext({
                kind: "slug",
                slug: "atlas",
            });

        const second =
            await resolvePublicSiteContext({
                kind: "slug",
                slug: "eda-elif",
            });

        expect(first.tenantKey).not.toBe(
            second.tenantKey,
        );

        expect(first.tenant).toEqual(atlasTenant);
        expect(second.tenant).toEqual(edaTenant);
    });

    it("aynı tenant için tutarlı state anahtarı oluşturur", async () => {
        fetchTenantMock.mockResolvedValue(
            atlasTenant,
        );

        const first =
            await resolvePublicSiteContext({
                kind: "slug",
                slug: "atlas",
            });

        const second =
            await resolvePublicSiteContext({
                kind: "slug",
                slug: "atlas",
            });

        expect(first.tenantKey).toBe(
            second.tenantKey,
        );
    });

    it.each([
        "",
        " ",
        "Atlas",
        "atlas--rent",
        "../admin",
        "atlas/locations",
        null,
        undefined,
        123,
        {},
    ])("geçersiz slug değerini reddeder: %j", async (slug) => {
        await expect(
            resolvePublicSiteContext({
                kind: "slug",
                slug,
            }),
        ).rejects.toMatchObject({
            status: 404,
            code: "RESOURCE_NOT_FOUND",
        });

        expect(
            fetchTenantMock,
        ).not.toHaveBeenCalled();
    });

    it("desteklenmeyen çözümleme yöntemini reddeder", async () => {
        const source = {
            kind: "host",
            host: "unknown.example.com",
        } as unknown as PublicSiteSource;

        await expect(
            resolvePublicSiteContext(source),
        ).rejects.toMatchObject({
            status: 404,
            code: "RESOURCE_NOT_FOUND",
        });

        expect(
            fetchTenantMock,
        ).not.toHaveBeenCalled();
    });

    it("bulunamayan tenant için 404 hatasını korur", async () => {
        fetchTenantMock.mockRejectedValue(
            new PublicApiError(
                404,
                "RESOURCE_NOT_FOUND",
            ),
        );

        await expect(
            resolvePublicSiteContext({
                kind: "slug",
                slug: "unknown-company",
            }),
        ).rejects.toMatchObject({
            status: 404,
            code: "RESOURCE_NOT_FOUND",
        });
    });

    it("backend bağlantı hatasını korur", async () => {
        fetchTenantMock.mockRejectedValue(
            new PublicApiError(
                502,
                "INTERNAL_ERROR",
            ),
        );

        await expect(
            resolvePublicSiteContext({
                kind: "slug",
                slug: "atlas",
            }),
        ).rejects.toMatchObject({
            status: 502,
            code: "INTERNAL_ERROR",
        });
    });

    it("rate limit hatasını ve Retry-After değerini korur", async () => {
        fetchTenantMock.mockRejectedValue(
            new PublicApiError(
                429,
                "RATE_LIMITED",
                "60",
            ),
        );

        await expect(
            resolvePublicSiteContext({
                kind: "slug",
                slug: "atlas",
            }),
        ).rejects.toMatchObject({
            status: 429,
            code: "RATE_LIMITED",
            retryAfter: "60",
        });
    });

    it("farklı tenant yanıtını reddeder", async () => {
        fetchTenantMock.mockResolvedValue(
            edaTenant,
        );

        await expect(
            resolvePublicSiteContext({
                kind: "slug",
                slug: "atlas",
            }),
        ).rejects.toMatchObject({
            status: 502,
            code: "INTERNAL_ERROR",
        });
    });

    it("bilinmeyen tenant için başka şirkete fallback yapmaz", async () => {
        fetchTenantMock
            .mockResolvedValueOnce(atlasTenant)
            .mockRejectedValueOnce(
                new PublicApiError(
                    404,
                    "RESOURCE_NOT_FOUND",
                ),
            );

        await resolvePublicSiteContext({
            kind: "slug",
            slug: "atlas",
        });

        await expect(
            resolvePublicSiteContext({
                kind: "slug",
                slug: "unknown",
            }),
        ).rejects.toMatchObject({
            status: 404,
        });

        expect(
            fetchTenantMock,
        ).toHaveBeenCalledTimes(2);

        expect(
            fetchTenantMock,
        ).toHaveBeenNthCalledWith(2, "unknown");
    });
});