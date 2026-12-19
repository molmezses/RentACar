import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import {
    GET as getTenant,
} from "./tenant/route";

import {
    GET as getLocations,
} from "./locations/route";

import {
    GET as getExtraServices,
} from "./extra-services/route";

import {
    getPublicErrorCode,
} from "@/lib/public-site/error-utils";

vi.mock("server-only", () => ({}));

const fetchMock = vi.fn<typeof fetch>();

const routes = [
    {
        resource: "tenant",
        handler: getTenant,
    },
    {
        resource: "locations",
        handler: getLocations,
    },
    {
        resource: "extra-services",
        handler: getExtraServices,
    },
] as const;

type Resource = typeof routes[number]["resource"];

// Örnek backend yanıtları.
function createCatalogData(
    resource: Resource,
    slug: string,
) {
    switch (resource) {
        case "tenant":
            return {
                slug,
                name: `${slug} Rent A Car`,
                timeZone: "Europe/Istanbul",
            };

        case "locations":
            return [
                {
                    id: "cmxhvwimz0003t4vm0ui9ymko",
                    name: `${slug} Merkez Ofis`,
                    address: "Ankara, Türkiye",
                    type: "BRANCH",
                    timeZone: null,
                    allowsPickup: true,
                    allowsReturn: true,
                },
            ];

        case "extra-services":
            return [
                {
                    id: "cmxsyni5s0002xsvmarf5fnzc",
                    name: `${slug} Bebek Koltuğu`,
                    description: null,
                    currency: "TRY",
                    maxQuantity: 2,
                    price: "100.00",
                    pricingType: "FIXED",
                },
            ];
    }
}

function createRequest(
    resource: Resource,
    slug: string,
) {
    return new Request(
        `http://localhost:3000/api/public/${slug}/${resource}`,
        {
            headers: {
                "x-tenant-id": "different-tenant",
                "x-forwarded-host": "evil.example.com",
                "x-forwarded-for": "192.0.2.10",
                Authorization: "Bearer fake-token",
                Cookie: "rentacar_tenant_access=fake-token",
            },
        },
    );
}

function createContext(slug: string) {
    return {
        params: Promise.resolve({ slug }),
    };
}

function jsonResponse(
    data: unknown,
    status = 200,
    headers?: HeadersInit,
) {
    return new Response(JSON.stringify(data), {
        status,
        headers,
    });
}

beforeEach(() => {
    fetchMock.mockReset();

    vi.stubGlobal("fetch", fetchMock);

    vi.stubEnv(
        "API_INTERNAL_URL",
        "http://localhost:3001",
    );
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe.each(routes)(
    "GET /api/public/[slug]/$resource",
    ({ resource, handler }) => {

        it("doğru backend endpoint'ine güvenli istek gönderir", async () => {
            const data = createCatalogData(
                resource,
                "atlas",
            );

            fetchMock.mockResolvedValue(
                jsonResponse(data),
            );

            const response = await handler(
                createRequest(resource, "atlas"),
                createContext("atlas"),
            );

            expect(response.status).toBe(200);

            expect(await response.json()).toEqual(data);

            expect(
                response.headers.get("cache-control"),
            ).toBe("no-store");

            expect(fetchMock).toHaveBeenCalledTimes(1);

            const [url, options] =
                fetchMock.mock.calls[0];

            expect(String(url)).toBe(
                `http://localhost:3001/public/atlas/${resource}`,
            );

            expect(options?.method).toBe("GET");
            expect(options?.cache).toBe("no-store");
            expect(options?.redirect).toBe("error");

            const headers = new Headers(options?.headers);

            expect(headers.get("authorization")).toBeNull();
            expect(headers.get("cookie")).toBeNull();
            expect(headers.get("x-tenant-id")).toBeNull();
            expect(headers.get("x-forwarded-host")).toBeNull();
            expect(headers.get("x-forwarded-for")).toBeNull();
        });

        it("geçersiz slug için backend isteği göndermez", async () => {
            const response = await handler(
                createRequest(resource, "Atlas"),
                createContext("Atlas"),
            );

            expect(response.status).toBe(404);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("bulunamayan tenant için 404 döndürür", async () => {
            fetchMock.mockResolvedValue(
                jsonResponse({
                    error: {
                        code: "RESOURCE_NOT_FOUND",
                        message: "Internal error details",
                    },
                }, 404),
            );

            const response = await handler(
                createRequest(resource, "olmayan-sirket"),
                createContext("olmayan-sirket"),
            );

            expect(response.status).toBe(404);

            expect(await response.json()).toEqual({
                error: {
                    code: "RESOURCE_NOT_FOUND",
                    message: "İstenen kaynak bulunamadı.",
                },
            });
        });

        it("429 ve Retry-After değerini korur", async () => {
            fetchMock.mockResolvedValue(
                jsonResponse({
                    error: {},
                }, 429, {
                    "Retry-After": "30",
                }),
            );

            const response = await handler(
                createRequest(resource, "atlas"),
                createContext("atlas"),
            );

            expect(response.status).toBe(429);

            expect(
                response.headers.get("retry-after"),
            ).toBe("30");

            expect(
                response.headers.get("cache-control"),
            ).toBe("no-store");

            expect(await response.json()).toMatchObject({
                error: {
                    code: getPublicErrorCode(
                        429,
                        undefined,
                    ),
                },
            });
        });

        it("413 hata durumunu korur", async () => {
            fetchMock.mockResolvedValue(
                jsonResponse({
                    error: {},
                }, 413),
            );

            const response = await handler(
                createRequest(resource, "atlas"),
                createContext("atlas"),
            );

            expect(response.status).toBe(413);

            expect(
                response.headers.get("cache-control"),
            ).toBe("no-store");

            expect(await response.json()).toMatchObject({
                error: {
                    code: getPublicErrorCode(
                        413,
                        undefined,
                    ),
                },
            });
        });

        it("geçersiz backend yanıtını reddeder", async () => {
            fetchMock.mockResolvedValue(
                jsonResponse(null),
            );

            const response = await handler(
                createRequest(resource, "atlas"),
                createContext("atlas"),
            );

            expect(response.status).toBe(502);

            expect(
                response.headers.get("cache-control"),
            ).toBe("no-store");
        });

        it("iki farklı tenant için farklı veriler döndürür", async () => {
            const atlasData = createCatalogData(
                resource,
                "atlas",
            );

            const mustafaData = createCatalogData(
                resource,
                "mustafa",
            );

            fetchMock
                .mockResolvedValueOnce(jsonResponse(atlasData))
                .mockResolvedValueOnce(jsonResponse(mustafaData));

            const first = await handler(
                createRequest(resource, "atlas"),
                createContext("atlas"),
            );

            const second = await handler(
                createRequest(resource, "mustafa"),
                createContext("mustafa"),
            );

            expect(first.status).toBe(200);
            expect(second.status).toBe(200);

            expect(await first.json()).toEqual(atlasData);
            expect(await second.json()).toEqual(mustafaData);

            expect(
                String(fetchMock.mock.calls[0][0]),
            ).toBe(
                `http://localhost:3001/public/atlas/${resource}`,
            );

            expect(
                String(fetchMock.mock.calls[1][0]),
            ).toBe(
                `http://localhost:3001/public/mustafa/${resource}`,
            );
        });
    },
);

describe("Public tenant response security", () => {

    it("farklı slug içeren tenant yanıtını reddeder", async () => {
        fetchMock.mockResolvedValue(
            jsonResponse(
                createCatalogData("tenant", "mustafa"),
            ),
        );

        const response = await getTenant(
            createRequest("tenant", "atlas"),
            createContext("atlas"),
        );

        expect(response.status).toBe(502);
    });
});