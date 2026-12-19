import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import {
    fetchPublicTenant,
    fetchPublicLocations,
    fetchPublicExtraServices,
    requestPublicJson,
} from "./public-api";

vi.mock("server-only", () => ({}));

const fetchMock = vi.fn();

const tenant = {
    slug: "atlas",
    name: "Atlas Rent A Car",
    timeZone: "Europe/Istanbul",
};

const location = {
    id: "location-123",
    name: "Merkez Şube",
    type: "BRANCH",
    address: null,
    allowsPickup: true,
    allowsReturn: true,
    timeZone: null,
};

const extraService = {
    id: "service-123",
    name: "GPS",
    description: null,
    pricingType: "PER_DAY",
    price: "150.00",
    currency: "TRY",
    maxQuantity: 2,
};

beforeEach(() => {
    vi.resetAllMocks();

    vi.stubEnv(
        "API_INTERNAL_URL",
        "http://localhost:3001",
    );

    vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe("Public API requests", () => {
    it("doğru tenant endpoint'ine istek gönderir", async () => {
        fetchMock.mockResolvedValue(
            Response.json(tenant),
        );

        await fetchPublicTenant("atlas");

        expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
            new URL(
                "http://localhost:3001/public/atlas/tenant",
            ),
            {
                method: "GET",
                headers: {
                    Accept: "application/json",
                },
                cache: "no-store",
                redirect: "error",
                signal: expect.any(AbortSignal),
            },
        );
    });

    it("geçersiz slug için istek göndermez", async () => {
        await expect(
            fetchPublicTenant("../admin"),
        ).rejects.toMatchObject({
            status: 404,
            code: "RESOURCE_NOT_FOUND",
        });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([
        "invalid-url",
        "ftp://localhost",
        "http://user:pass@localhost:3001",
        "http://localhost:3001/api",
        "http://localhost:3001?test=1",
        "http://localhost:3001/#section",
    ])("geçersiz backend adresini reddeder: %s", async (url) => {
        vi.stubEnv("API_INTERNAL_URL", url);

        await expect(
            fetchPublicTenant("atlas"),
        ).rejects.toMatchObject({
            status: 502,
        });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([
        [400, "VALIDATION_ERROR"],
        [401, "UNAUTHORIZED"],
        [403, "FORBIDDEN"],
        [404, "RESOURCE_NOT_FOUND"],
        [409, "CONFLICT"],
        [413, "PAYLOAD_TOO_LARGE"],
        [415, "CLIENT_ERROR"],
        [429, "RATE_LIMITED"],
        [500, "INTERNAL_ERROR"],
        [503, "INTERNAL_ERROR"],
    ])("%s hata durumunu doğru yönetir", async (status, code) => {
        fetchMock.mockResolvedValue(
            Response.json(
                {
                    error: {
                        code,
                        message: "Backend error",
                    },
                },
                { status },
            ),
        );

        await expect(
            fetchPublicTenant("atlas"),
        ).rejects.toMatchObject({
            status,
            code,
        });
    });

    it("Retry-After header değerini korur", async () => {
        fetchMock.mockResolvedValue(
            Response.json(
                {
                    error: {
                        code: "RATE_LIMITED",
                    },
                },
                {
                    status: 429,
                    headers: {
                        "Retry-After": "60",
                    },
                },
            ),
        );

        await expect(
            fetchPublicTenant("atlas"),
        ).rejects.toMatchObject({
            status: 429,
            retryAfter: "60",
        });
    });

    it("geçersiz Retry-After değerini reddeder", async () => {
        fetchMock.mockResolvedValue(
            Response.json(
                {},
                {
                    status: 429,
                    headers: {
                        "Retry-After": "-5",
                    },
                },
            ),
        );

        await expect(
            fetchPublicTenant("atlas"),
        ).rejects.toMatchObject({
            status: 429,
            retryAfter: null,
        });
    });

    it("bağlantı hatasında 502 döndürür", async () => {
        fetchMock.mockRejectedValue(
            new Error("Connection failed"),
        );

        await expect(
            fetchPublicTenant("atlas"),
        ).rejects.toMatchObject({
            status: 502,
            code: "INTERNAL_ERROR",
        });
    });

    it("JSON olmayan başarılı yanıtı reddeder", async () => {
        fetchMock.mockResolvedValue(
            new Response("Invalid JSON"),
        );

        await expect(
            requestPublicJson("atlas", "tenant"),
        ).rejects.toMatchObject({
            status: 502,
        });
    });

    it("beklenmeyen 201 yanıtını reddeder", async () => {
        fetchMock.mockResolvedValue(
            Response.json(tenant, { status: 201 }),
        );

        await expect(
            fetchPublicTenant("atlas"),
        ).rejects.toMatchObject({
            status: 502,
        });
    });

    it("JSON olmayan hata yanıtında status kodunu korur", async () => {
        fetchMock.mockResolvedValue(
            new Response("Payload too large", {
                status: 413,
            }),
        );

        await expect(
            fetchPublicTenant("atlas"),
        ).rejects.toMatchObject({
            status: 413,
            code: "PAYLOAD_TOO_LARGE",
        });
    });
});

describe("Public tenant API", () => {
    it("geçerli şirket bilgilerini döndürür", async () => {
        fetchMock.mockResolvedValue(
            Response.json(tenant),
        );

        expect(
            await fetchPublicTenant("atlas"),
        ).toEqual(tenant);
    });

    it("farklı tenant slug yanıtını reddeder", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                ...tenant,
                slug: "other-company",
            }),
        );

        await expect(
            fetchPublicTenant("atlas"),
        ).rejects.toMatchObject({
            status: 502,
        });
    });

    it("fazladan alanları temizler", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                ...tenant,
                tenantId: "private-id",
            }),
        );

        expect(
            await fetchPublicTenant("atlas"),
        ).toEqual(tenant);
    });

    it("geçersiz tenant yanıtını reddeder", async () => {
        fetchMock.mockResolvedValue(
            Response.json({}),
        );

        await expect(
            fetchPublicTenant("atlas"),
        ).rejects.toMatchObject({
            status: 502,
        });
    });
});

describe("Public location API", () => {
    it("lokasyonları doğru endpoint üzerinden getirir", async () => {
        fetchMock.mockResolvedValue(
            Response.json([location]),
        );

        expect(
            await fetchPublicLocations("atlas"),
        ).toEqual([location]);

        expect(fetchMock).toHaveBeenCalledWith(
            new URL(
                "http://localhost:3001/public/atlas/locations",
            ),
            expect.any(Object),
        );
    });

    it("boş listeyi kabul eder", async () => {
        fetchMock.mockResolvedValue(
            Response.json([]),
        );

        expect(
            await fetchPublicLocations("atlas"),
        ).toEqual([]);
    });

    it("geçersiz lokasyon listesini reddeder", async () => {
        fetchMock.mockResolvedValue(
            Response.json([{}]),
        );

        await expect(
            fetchPublicLocations("atlas"),
        ).rejects.toMatchObject({
            status: 502,
        });
    });
});

describe("Public extra service API", () => {
    it("ek hizmetleri doğru endpoint üzerinden getirir", async () => {
        fetchMock.mockResolvedValue(
            Response.json([extraService]),
        );

        expect(
            await fetchPublicExtraServices("atlas"),
        ).toEqual([extraService]);

        expect(fetchMock).toHaveBeenCalledWith(
            new URL(
                "http://localhost:3001/public/atlas/extra-services",
            ),
            expect.any(Object),
        );
    });

    it("boş listeyi kabul eder", async () => {
        fetchMock.mockResolvedValue(
            Response.json([]),
        );

        expect(
            await fetchPublicExtraServices("atlas"),
        ).toEqual([]);
    });

    it("geçersiz ek hizmet listesini reddeder", async () => {
        fetchMock.mockResolvedValue(
            Response.json([{}]),
        );

        await expect(
            fetchPublicExtraServices("atlas"),
        ).rejects.toMatchObject({
            status: 502,
        });
    });
});