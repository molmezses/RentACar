import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import { cookies } from "next/headers";

import type {
    Location,
    LocationListResponse,
} from "@/types/location";

import { getLocationErrorMessage } from "@/lib/locations/error-utils";

import { GET, POST } from "./route";

vi.mock("next/headers", () => ({
    cookies: vi.fn(),
}));

const fetchMock = vi.fn<typeof fetch>();

const cookieGetMock = vi.fn();

const location: Location = {
    id: "location-1",
    name: "Merkez Ofis",
    type: "BRANCH",
    address: "Kırşehir, Türkiye",
    isActive: true,
    allowsPickup: true,
    allowsReturn: true,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
};

const listResponse: LocationListResponse = {
    items: [location],
    pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
    },
};

function createRequest(query = ""): Request {
    return new Request(
        `http://localhost:3000/api/tenant/locations${query}`,
        {
            method: "GET",
        },
    );
}

function mockBackendResponse(
    body: unknown,
    status = 200,
) {
    fetchMock.mockResolvedValueOnce(
        Response.json(body, { status }),
    );
}

beforeEach(() => {
    vi.resetAllMocks();

    vi.stubGlobal("fetch", fetchMock);

    vi.stubEnv(
        "API_INTERNAL_URL",
        "http://localhost:3001",
    );

    cookieGetMock.mockReturnValue({
        name: "rentacar_tenant_access",
        value: "test-access-token",
    });

    vi.mocked(cookies).mockResolvedValue({
        get: cookieGetMock,
    } as unknown as Awaited<ReturnType<typeof cookies>>);
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe("GET /api/tenant/locations", () => {

    describe("authentication", () => {
        it("access token bulunmadığında 401 döndürür", async () => {
            cookieGetMock.mockReturnValue(undefined);

            const response = await GET(createRequest());

            expect(response.status).toBe(401);

            expect(await response.json()).toEqual({
                message: getLocationErrorMessage(401),
            });

            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("access token boş olduğunda 401 döndürür", async () => {
            cookieGetMock.mockReturnValue({
                name: "rentacar_tenant_access",
                value: "",
            });

            const response = await GET(createRequest());

            expect(response.status).toBe(401);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("doğru access token cookie'sini okur", async () => {
            mockBackendResponse(listResponse);

            await GET(createRequest());

            expect(cookieGetMock).toHaveBeenCalledWith(
                "rentacar_tenant_access",
            );
        });
    });

    describe("backend request", () => {
        it("doğru backend endpoint'ine GET isteği gönderir", async () => {
            mockBackendResponse(listResponse);

            await GET(createRequest());

            expect(fetchMock).toHaveBeenCalledTimes(1);

            expect(fetchMock).toHaveBeenCalledWith(
                new URL(
                    "http://localhost:3001/tenant/locations",
                ),
                expect.objectContaining({
                    method: "GET",
                }),
            );
        });

        it("access token'ı Authorization header içerisinde gönderir", async () => {
            mockBackendResponse(listResponse);

            await GET(createRequest());

            expect(fetchMock).toHaveBeenCalledWith(
                expect.any(URL),
                expect.objectContaining({
                    headers: {
                        Authorization:
                            "Bearer test-access-token",
                        Accept: "application/json",
                    },
                }),
            );
        });

        it("fetch cache kullanımını engeller", async () => {
            mockBackendResponse(listResponse);

            await GET(createRequest());

            expect(fetchMock).toHaveBeenCalledWith(
                expect.any(URL),
                expect.objectContaining({
                    cache: "no-store",
                }),
            );
        });

        it("backend isteğine timeout signal ekler", async () => {
            mockBackendResponse(listResponse);

            const timeoutSpy = vi.spyOn(
                AbortSignal,
                "timeout",
            );

            try {
                await GET(createRequest());

                expect(timeoutSpy)
                    .toHaveBeenCalledWith(10_000);

                expect(fetchMock).toHaveBeenCalledWith(
                    expect.any(URL),
                    expect.objectContaining({
                        signal: expect.any(AbortSignal),
                    }),
                );
            } finally {
                timeoutSpy.mockRestore();
            }
        });

        it("backend redirect işlemlerini engeller", async () => {
            mockBackendResponse(listResponse);

            await GET(createRequest());

            expect(fetchMock).toHaveBeenCalledWith(
                expect.any(URL),
                expect.objectContaining({
                    redirect: "error",
                }),
            );
        });

        it("API_INTERNAL_URL değerini kullanır", async () => {
            vi.stubEnv(
                "API_INTERNAL_URL",
                "http://internal-api:4000",
            );

            mockBackendResponse(listResponse);

            await GET(createRequest());

            expect(fetchMock).toHaveBeenCalledWith(
                new URL(
                    "http://internal-api:4000/tenant/locations",
                ),
                expect.any(Object),
            );
        });

        it("environment variable yoksa varsayılan backend adresini kullanır", async () => {
            vi.stubEnv("API_INTERNAL_URL", undefined);

            mockBackendResponse(listResponse);

            await GET(createRequest());

            expect(fetchMock).toHaveBeenCalledWith(
                new URL(
                    "http://localhost:3001/tenant/locations",
                ),
                expect.any(Object),
            );
        });

        it("geçersiz backend URL'sinde güvenli 502 döndürür", async () => {
            vi.stubEnv(
                "API_INTERNAL_URL",
                "invalid-url",
            );

            const response = await GET(createRequest());

            expect(response.status).toBe(502);
            expect(fetchMock).not.toHaveBeenCalled();
        });
    });

    describe("query parameters", () => {
        it.each([
            ["page", "2"],
            ["limit", "10"],
            ["search", "Merkez Ofis"],
            ["type", "AIRPORT"],
            ["isActive", "true"],
            ["isActive", "false"],
            ["sortBy", "name"],
            ["sortOrder", "asc"],
        ])(
            "izin verilen %s parametresini backend'e aktarır",
            async (key, value) => {
                mockBackendResponse(listResponse);

                const params = new URLSearchParams({
                    [key]: value,
                });

                await GET(
                    createRequest(`?${params.toString()}`),
                );

                const backendUrl =
                    fetchMock.mock.calls[0][0] as URL;

                expect(
                    backendUrl.searchParams.get(key),
                ).toBe(value);
            },
        );

        it.each([
            "tenantId",
            "deletedAt",
            "includeDeleted",
            "timeZone",
            "unknownParam",
            "accessToken",
        ])(
            "izin verilmeyen %s parametresini backend'e aktarmaz",
            async (key) => {
                mockBackendResponse(listResponse);

                await GET(
                    createRequest(`?${key}=invalid`),
                );

                const backendUrl =
                    fetchMock.mock.calls[0][0] as URL;

                expect(
                    backendUrl.searchParams.has(key),
                ).toBe(false);
            },
        );

        it.each([
            "page",
            "limit",
            "search",
            "type",
            "isActive",
            "sortBy",
            "sortOrder",
        ])(
            "tekrarlanan %s parametresini reddeder",
            async (key) => {
                const response = await GET(
                    createRequest(
                        `?${key}=first&${key}=second`,
                    ),
                );

                expect(response.status).toBe(400);

                expect(await response.json()).toEqual({
                    message: getLocationErrorMessage(400),
                });

                expect(fetchMock).not.toHaveBeenCalled();
            },
        );

        it("birden fazla geçerli query parametresini aktarır", async () => {
            mockBackendResponse(listResponse);

            await GET(
                createRequest(
                    "?page=2&limit=10&type=HOTEL&isActive=false",
                ),
            );

            const backendUrl =
                fetchMock.mock.calls[0][0] as URL;

            expect(
                Object.fromEntries(
                    backendUrl.searchParams,
                ),
            ).toEqual({
                page: "2",
                limit: "10",
                type: "HOTEL",
                isActive: "false",
            });
        });

        it("tenantId parametresini kaldırırken geçerli parametreleri korur", async () => {
            mockBackendResponse(listResponse);

            await GET(
                createRequest(
                    "?page=1&tenantId=another-tenant",
                ),
            );

            const backendUrl =
                fetchMock.mock.calls[0][0] as URL;

            expect(
                Object.fromEntries(
                    backendUrl.searchParams,
                ),
            ).toEqual({
                page: "1",
            });
        });
    });

    describe("successful responses", () => {
        it("geçerli lokasyon listesini 200 ile döndürür", async () => {
            mockBackendResponse(listResponse);

            const response = await GET(createRequest());

            expect(response.status).toBe(200);

            expect(await response.json())
                .toEqual(listResponse);
        });

        it("boş lokasyon listesini destekler", async () => {
            const emptyResponse: LocationListResponse = {
                items: [],
                pagination: {
                    page: 1,
                    limit: 20,
                    total: 0,
                    totalPages: 0,
                },
            };

            mockBackendResponse(emptyResponse);

            const response = await GET(createRequest());

            expect(response.status).toBe(200);

            expect(await response.json())
                .toEqual(emptyResponse);
        });

        it("başarılı response için no-store header döndürür", async () => {
            mockBackendResponse(listResponse);

            const response = await GET(createRequest());

            expect(
                response.headers.get("Cache-Control"),
            ).toBe("no-store");
        });

        it("lokasyon seviyesindeki fazladan alanları temizler", async () => {
            mockBackendResponse({
                ...listResponse,
                items: [
                    {
                        ...location,
                        tenantId: "tenant-1",
                        deletedAt: null,
                        timeZone: "Europe/Istanbul",
                        internalField: "secret",
                    },
                ],
            });

            const response = await GET(createRequest());

            expect(await response.json())
                .toEqual(listResponse);
        });

        it("pagination seviyesindeki fazladan alanları temizler", async () => {
            mockBackendResponse({
                ...listResponse,
                pagination: {
                    ...listResponse.pagination,
                    internalCount: 100,
                },
            });

            const response = await GET(createRequest());

            expect(await response.json())
                .toEqual(listResponse);
        });

        it("response seviyesindeki fazladan alanları temizler", async () => {
            mockBackendResponse({
                ...listResponse,
                debugInfo: "internal-data",
                tenantId: "tenant-1",
            });

            const response = await GET(createRequest());

            expect(await response.json())
                .toEqual(listResponse);
        });

        it("access token'ı response içerisinde döndürmez", async () => {
            mockBackendResponse(listResponse);

            const response = await GET(createRequest());

            expect(await response.text())
                .not.toContain("test-access-token");

            expect(
                response.headers.get("Authorization"),
            ).toBeNull();
        });
    });

    describe("invalid backend responses", () => {
        it.each([
            null,
            {},
            { items: null },
            { items: [], pagination: null },
            {
                ...listResponse,
                items: [{ ...location, type: "INVALID" }],
            },
            {
                ...listResponse,
                pagination: {
                    ...listResponse.pagination,
                    page: -1,
                },
            },
        ])(
            "geçersiz backend response'unu reddeder: %j",
            async (body) => {
                mockBackendResponse(body);

                const response = await GET(createRequest());

                expect(response.status).toBe(502);

                expect(await response.json()).toEqual({
                    message: getLocationErrorMessage(502),
                });
            },
        );

        it("JSON olmayan backend response'unu reddeder", async () => {
            fetchMock.mockResolvedValueOnce(
                new Response("invalid-json", {
                    status: 200,
                }),
            );

            const response = await GET(createRequest());

            expect(response.status).toBe(502);
        });

        it.each([201, 202, 206])(
            "beklenmeyen başarılı %i durum kodunu reddeder",
            async (status) => {
                mockBackendResponse(
                    listResponse,
                    status,
                );

                const response = await GET(createRequest());

                expect(response.status).toBe(502);
            },
        );

        it("204 No Content response'unu reddeder", async () => {
            fetchMock.mockResolvedValueOnce(
                new Response(null, {
                    status: 204,
                }),
            );

            const response = await GET(createRequest());

            expect(response.status).toBe(502);
        });
    });

    describe("backend error handling", () => {
        it.each([400, 401, 403, 404])(
            "%i durum kodunu güvenli mesajla döndürür",
            async (status) => {
                mockBackendResponse(
                    {
                        message: "Sensitive backend error",
                        stack: "Internal stack trace",
                    },
                    status,
                );

                const response = await GET(createRequest());

                expect(response.status).toBe(status);

                expect(await response.json()).toEqual({
                    message:
                        getLocationErrorMessage(status),
                });
            },
        );

        it.each([409, 422, 429, 500, 503, 504])(
            "beklenmeyen %i backend hatasını 502 olarak döndürür",
            async (status) => {
                mockBackendResponse(
                    {
                        message: "Internal database error",
                    },
                    status,
                );

                const response = await GET(createRequest());

                expect(response.status).toBe(502);

                expect(await response.json()).toEqual({
                    message: getLocationErrorMessage(502),
                });
            },
        );

        it("ağ bağlantısı hatasında güvenli 502 döndürür", async () => {
            fetchMock.mockRejectedValueOnce(
                new Error("ECONNREFUSED"),
            );

            const response = await GET(createRequest());

            expect(response.status).toBe(502);

            expect(await response.json()).toEqual({
                message: getLocationErrorMessage(502),
            });
        });

        it("timeout hatasında güvenli 502 döndürür", async () => {
            fetchMock.mockRejectedValueOnce(
                new DOMException(
                    "Request timed out",
                    "TimeoutError",
                ),
            );

            const response = await GET(createRequest());

            expect(response.status).toBe(502);
        });

        it("hata response'larında no-store header döndürür", async () => {
            mockBackendResponse(
                { message: "Internal error" },
                500,
            );

            const response = await GET(createRequest());

            expect(
                response.headers.get("Cache-Control"),
            ).toBe("no-store");
        });

        it("401 response'unda no-store header döndürür", async () => {
            cookieGetMock.mockReturnValue(undefined);

            const response = await GET(createRequest());

            expect(
                response.headers.get("Cache-Control"),
            ).toBe("no-store");
        });
    });
});

describe("POST /api/tenant/locations", () => {
    const validInput = {
        name: "Merkez Ofis",
        type: "BRANCH",
        address: "Kırşehir, Türkiye",
        isActive: true,
        allowsPickup: true,
        allowsReturn: true,
    };

    function createPostRequest(
        body: unknown = validInput,
        headers: HeadersInit = {
            Origin: "http://localhost:3000",
            "Content-Type": "application/json",
        },
    ): Request {
        return new Request(
            "http://localhost:3000/api/tenant/locations",
            {
                method: "POST",
                headers,
                body: JSON.stringify(body),
            },
        );
    }

    describe("authentication", () => {
        it("access token bulunmadığında 401 döndürür", async () => {
            cookieGetMock.mockReturnValue(undefined);

            const response = await POST(
                createPostRequest(),
            );

            expect(response.status).toBe(401);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("access token boş olduğunda 401 döndürür", async () => {
            cookieGetMock.mockReturnValue({
                name: "rentacar_tenant_access",
                value: "",
            });

            const response = await POST(
                createPostRequest(),
            );

            expect(response.status).toBe(401);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("doğru access token cookie'sini okur", async () => {
            mockBackendResponse(location, 201);

            await POST(createPostRequest());

            expect(cookieGetMock).toHaveBeenCalledWith(
                "rentacar_tenant_access",
            );
        });
    });

    describe("origin security", () => {
        it.each([
            "https://another-site.com",
            "http://localhost:4000",
            "https://localhost:3000",
            "null",
        ])(
            "farklı origin üzerinden gelen isteği reddeder: %s",
            async (origin) => {
                const response = await POST(
                    createPostRequest(validInput, {
                        Origin: origin,
                        "Content-Type": "application/json",
                    }),
                );

                expect(response.status).toBe(403);
                expect(fetchMock).not.toHaveBeenCalled();
            },
        );

        it("Origin header bulunmadığında isteği reddeder", async () => {
            const response = await POST(
                createPostRequest(validInput, {
                    "Content-Type": "application/json",
                }),
            );

            expect(response.status).toBe(403);
            expect(fetchMock).not.toHaveBeenCalled();
        });
    });

    describe("content type security", () => {
        it.each([
            "text/plain",
            "multipart/form-data",
            "application/x-www-form-urlencoded",
            "application/xml",
        ])(
            "desteklenmeyen content type değerini reddeder: %s",
            async (contentType) => {
                const response = await POST(
                    createPostRequest(validInput, {
                        Origin: "http://localhost:3000",
                        "Content-Type": contentType,
                    }),
                );

                expect(response.status).toBe(415);

                expect(await response.json()).toEqual({
                    message: getLocationErrorMessage(415),
                });

                expect(fetchMock).not.toHaveBeenCalled();
            },
        );

        it("Content-Type bulunmadığında 415 döndürür", async () => {
            const request = createPostRequest(
                validInput,
            );

            request.headers.delete("Content-Type");

            const response = await POST(request);

            expect(response.status).toBe(415);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("charset içeren JSON content type değerini kabul eder", async () => {
            mockBackendResponse(location, 201);

            const response = await POST(
                createPostRequest(validInput, {
                    Origin: "http://localhost:3000",
                    "Content-Type":
                        "application/json; charset=utf-8",
                }),
            );

            expect(response.status).toBe(201);
        });
    });

    describe("request body security", () => {
        it("izin verilen boyutu aşan isteği reddeder", async () => {
            const response = await POST(
                createPostRequest({
                    ...validInput,
                    address: "A".repeat(20_000),
                }),
            );

            expect(response.status).toBe(413);

            expect(await response.json()).toEqual({
                message: getLocationErrorMessage(413),
            });

            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("geçersiz JSON isteğini reddeder", async () => {
            const request = new Request(
                "http://localhost:3000/api/tenant/locations",
                {
                    method: "POST",
                    headers: {
                        Origin: "http://localhost:3000",
                        "Content-Type": "application/json",
                    },
                    body: "{invalid-json",
                },
            );

            const response = await POST(request);

            expect(response.status).toBe(400);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("body bulunmadığında 400 döndürür", async () => {
            const request = new Request(
                "http://localhost:3000/api/tenant/locations",
                {
                    method: "POST",
                    headers: {
                        Origin: "http://localhost:3000",
                        "Content-Type": "application/json",
                    },
                },
            );

            const response = await POST(request);

            expect(response.status).toBe(400);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it.each([
            "tenantId",
            "id",
            "deletedAt",
            "createdAt",
            "updatedAt",
            "timeZone",
            "accessToken",
        ])(
            "izin verilmeyen %s alanını içeren isteği reddeder",
            async (field) => {
                const response = await POST(
                    createPostRequest({
                        ...validInput,
                        [field]: "invalid",
                    }),
                );

                expect(response.status).toBe(400);
                expect(fetchMock).not.toHaveBeenCalled();
            },
        );

        it.each([
            { body: null },
            { body: [] },
            { body: {} },
            { body: { ...validInput, name: "" } },
            { body: { ...validInput, name: "A".repeat(121) } },
            { body: { ...validInput, type: "INVALID" } },
            { body: { ...validInput, isActive: null } },
            { body: { ...validInput, allowsPickup: "false" } },
            { body: { ...validInput, allowsReturn: 1 } },
        ])(
            "geçersiz request body'yi reddeder: %j",
            async ({ body }) => {
                const response = await POST(
                    createPostRequest(body),
                );

                expect(response.status).toBe(400);
                expect(fetchMock).not.toHaveBeenCalled();
            },
        );
    });

    describe("backend request", () => {
        it("doğru backend endpoint'ine POST isteği gönderir", async () => {
            mockBackendResponse(location, 201);

            await POST(createPostRequest());

            expect(fetchMock).toHaveBeenCalledTimes(1);

            expect(fetchMock).toHaveBeenCalledWith(
                new URL(
                    "http://localhost:3001/tenant/locations",
                ),
                expect.objectContaining({
                    method: "POST",
                }),
            );
        });

        it("doğru request header değerlerini gönderir", async () => {
            mockBackendResponse(location, 201);

            await POST(createPostRequest());

            expect(fetchMock).toHaveBeenCalledWith(
                expect.any(URL),
                expect.objectContaining({
                    headers: {
                        Authorization:
                            "Bearer test-access-token",
                        Accept: "application/json",
                        "Content-Type": "application/json",
                    },
                }),
            );
        });

        it("doğrulanan request body'yi backend'e aktarır", async () => {
            mockBackendResponse(location, 201);

            await POST(createPostRequest());

            expect(fetchMock).toHaveBeenCalledWith(
                expect.any(URL),
                expect.objectContaining({
                    body: JSON.stringify(validInput),
                }),
            );
        });

        it("yalnızca zorunlu alanların gönderilmesini destekler", async () => {
            const input = {
                name: "Merkez Ofis",
                type: "BRANCH",
            };

            mockBackendResponse(location, 201);

            const response = await POST(
                createPostRequest(input),
            );

            expect(response.status).toBe(201);

            expect(fetchMock).toHaveBeenCalledWith(
                expect.any(URL),
                expect.objectContaining({
                    body: JSON.stringify(input),
                }),
            );
        });

        it("false boolean değerlerini backend'e aktarır", async () => {
            const input = {
                ...validInput,
                isActive: false,
                allowsPickup: false,
                allowsReturn: false,
            };

            mockBackendResponse({
                ...location,
                isActive: false,
                allowsPickup: false,
                allowsReturn: false,
            }, 201);

            await POST(createPostRequest(input));

            expect(fetchMock).toHaveBeenCalledWith(
                expect.any(URL),
                expect.objectContaining({
                    body: JSON.stringify(input),
                }),
            );
        });

        it("null adres değerini backend'e aktarır", async () => {
            const input = {
                ...validInput,
                address: null,
            };

            mockBackendResponse({
                ...location,
                address: null,
            }, 201);

            await POST(createPostRequest(input));

            expect(fetchMock).toHaveBeenCalledWith(
                expect.any(URL),
                expect.objectContaining({
                    body: JSON.stringify(input),
                }),
            );
        });

        it("fetch cache ve redirect kullanımını engeller", async () => {
            mockBackendResponse(location, 201);

            await POST(createPostRequest());

            expect(fetchMock).toHaveBeenCalledWith(
                expect.any(URL),
                expect.objectContaining({
                    cache: "no-store",
                    redirect: "error",
                }),
            );
        });

        it("backend isteğine 10 saniyelik timeout ekler", async () => {
            mockBackendResponse(location, 201);

            const timeoutSpy = vi.spyOn(
                AbortSignal,
                "timeout",
            );

            try {
                await POST(createPostRequest());

                expect(timeoutSpy)
                    .toHaveBeenCalledWith(10_000);

                expect(fetchMock).toHaveBeenCalledWith(
                    expect.any(URL),
                    expect.objectContaining({
                        signal: expect.any(AbortSignal),
                    }),
                );
            } finally {
                timeoutSpy.mockRestore();
            }
        });

        it("geçersiz backend URL'sinde 502 döndürür", async () => {
            vi.stubEnv(
                "API_INTERNAL_URL",
                "invalid-url",
            );

            const response = await POST(
                createPostRequest(),
            );

            expect(response.status).toBe(502);
            expect(fetchMock).not.toHaveBeenCalled();
        });
    });

    describe("successful responses", () => {
        it("oluşturulan lokasyonu 201 ile döndürür", async () => {
            mockBackendResponse(location, 201);

            const response = await POST(
                createPostRequest(),
            );

            expect(response.status).toBe(201);
            expect(await response.json()).toEqual(location);
        });

        it("fazladan backend alanlarını temizler", async () => {
            mockBackendResponse({
                ...location,
                tenantId: "tenant-1",
                deletedAt: null,
                timeZone: "Europe/Istanbul",
                internalField: "secret",
            }, 201);

            const response = await POST(
                createPostRequest(),
            );

            expect(await response.json()).toEqual(location);
        });

        it("başarılı response için no-store header döndürür", async () => {
            mockBackendResponse(location, 201);

            const response = await POST(
                createPostRequest(),
            );

            expect(
                response.headers.get("Cache-Control"),
            ).toBe("no-store");
        });

        it("access token'ı response içerisinde döndürmez", async () => {
            mockBackendResponse(location, 201);

            const response = await POST(
                createPostRequest(),
            );

            expect(await response.text())
                .not.toContain("test-access-token");

            expect(
                response.headers.get("Authorization"),
            ).toBeNull();
        });
    });

    describe("invalid backend responses", () => {
        it.each([
            { body: null },
            { body: {} },
            { body: [] },
            { body: { ...location, type: "INVALID" } },
            { body: { ...location, id: "" } },
            { body: { ...location, isActive: "true" } },
        ])(
            "geçersiz backend response'unu reddeder: %j",
            async ({ body }) => {
                mockBackendResponse(body, 201);

                const response = await POST(
                    createPostRequest(),
                );

                expect(response.status).toBe(502);
            },
        );

        it("JSON olmayan backend response'unu reddeder", async () => {
            fetchMock.mockResolvedValueOnce(
                new Response("invalid-json", {
                    status: 201,
                }),
            );

            const response = await POST(
                createPostRequest(),
            );

            expect(response.status).toBe(502);
        });

        it.each([200, 202, 206])(
            "beklenmeyen başarılı %i durum kodunu reddeder",
            async (status) => {
                mockBackendResponse(location, status);

                const response = await POST(
                    createPostRequest(),
                );

                expect(response.status).toBe(502);
            },
        );

        it("204 No Content response'unu reddeder", async () => {
            fetchMock.mockResolvedValueOnce(
                new Response(null, { status: 204 }),
            );

            const response = await POST(
                createPostRequest(),
            );

            expect(response.status).toBe(502);
        });
    });

    describe("backend error handling", () => {
        it.each([400, 401, 403, 404, 409])(
            "%i durum kodunu güvenli mesajla döndürür",
            async (status) => {
                mockBackendResponse({
                    message: "Internal backend error",
                    stack: "Sensitive stack trace",
                }, status);

                const response = await POST(
                    createPostRequest(),
                );

                expect(response.status).toBe(status);

                expect(await response.json()).toEqual({
                    message: getLocationErrorMessage(status),
                });
            },
        );

        it.each([422, 429, 500, 503, 504])(
            "beklenmeyen %i hatasını 502 olarak döndürür",
            async (status) => {
                mockBackendResponse({
                    message: "Internal database error",
                }, status);

                const response = await POST(
                    createPostRequest(),
                );

                expect(response.status).toBe(502);

                expect(await response.json()).toEqual({
                    message: getLocationErrorMessage(502),
                });
            },
        );

        it("ağ bağlantısı hatasında 502 döndürür", async () => {
            fetchMock.mockRejectedValueOnce(
                new Error("ECONNREFUSED"),
            );

            const response = await POST(
                createPostRequest(),
            );

            expect(response.status).toBe(502);
        });

        it("timeout hatasında 502 döndürür", async () => {
            fetchMock.mockRejectedValueOnce(
                new DOMException(
                    "Request timed out",
                    "TimeoutError",
                ),
            );

            const response = await POST(
                createPostRequest(),
            );

            expect(response.status).toBe(502);
        });

        it("başarısız POST isteğini otomatik olarak tekrarlamaz", async () => {
            fetchMock.mockRejectedValueOnce(
                new Error("Connection lost"),
            );

            const response = await POST(
                createPostRequest(),
            );

            expect(response.status).toBe(502);
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        it("backend hata response'unda no-store header döndürür", async () => {
            mockBackendResponse({
                message: "Internal error",
            }, 500);

            const response = await POST(
                createPostRequest(),
            );

            expect(
                response.headers.get("Cache-Control"),
            ).toBe("no-store");
        });
    });
});