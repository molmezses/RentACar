import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import { cookies } from "next/headers";

import type { Location } from "@/types/location";

import { getLocationErrorMessage } from "@/lib/locations/error-utils";

import { GET, PATCH, DELETE } from "./route";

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

function createRequest(
    id = location.id,
): Request {
    return new Request(
        `http://localhost:3000/api/tenant/locations/${encodeURIComponent(id)}`,
        {
            method: "GET",
        },
    );
}

function createContext(id = location.id) {
    return {
        params: Promise.resolve({ id }),
    };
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

describe("GET /api/tenant/locations/[id]", () => {
    describe("authentication", () => {
        it("access token bulunmadığında 401 döndürür", async () => {
            cookieGetMock.mockReturnValue(undefined);

            const response = await GET(
                createRequest(),
                createContext(),
            );

            expect(response.status).toBe(401);

            expect(await response.json()).toEqual({
                message: getLocationErrorMessage(401),
            });

            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("boş access token değerini reddeder", async () => {
            cookieGetMock.mockReturnValue({
                name: "rentacar_tenant_access",
                value: "",
            });

            const response = await GET(
                createRequest(),
                createContext(),
            );

            expect(response.status).toBe(401);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("doğru access token cookie'sini okur", async () => {
            mockBackendResponse(location);

            await GET(
                createRequest(),
                createContext(),
            );

            expect(cookieGetMock).toHaveBeenCalledWith(
                "rentacar_tenant_access",
            );
        });
    });

    describe("dynamic route parameters", () => {
        it.each([
            "location-123",
            "clxyz123",
            "LOCATION_123",
            "a",
            "a".repeat(128),
        ])(
            "geçerli lokasyon ID'sini kabul eder: %s",
            async (id) => {
                mockBackendResponse({
                    ...location,
                    id,
                });

                const response = await GET(
                    createRequest(id),
                    createContext(id),
                );

                expect(response.status).toBe(200);

                expect(fetchMock).toHaveBeenCalledWith(
                    new URL(
                        `http://localhost:3001/tenant/locations/${id}`,
                    ),
                    expect.any(Object),
                );
            },
        );

        it.each([
            "",
            ".",
            "..",
            "../admin",
            "location/123",
            "location\\123",
            "location?admin=true",
            "location#fragment",
            "location%2F123",
            "location 123",
            "lokasyon-şube",
            "a".repeat(129),
        ])(
            "geçersiz lokasyon ID'sini reddeder: %j",
            async (id) => {
                const response = await GET(
                    createRequest(id),
                    createContext(id),
                );

                expect(response.status).toBe(400);

                expect(await response.json()).toEqual({
                    message: getLocationErrorMessage(400),
                });

                expect(fetchMock).not.toHaveBeenCalled();
            },
        );

        it("params promise reddedildiğinde güvenli 502 döndürür", async () => {
            const response = await GET(
                createRequest(),
                {
                    params: Promise.reject(
                        new Error("Invalid route parameters"),
                    ),
                },
            );

            expect(response.status).toBe(502);
            expect(fetchMock).not.toHaveBeenCalled();
        });
    });

    describe("backend request", () => {
        it("doğru backend endpoint'ine GET isteği gönderir", async () => {
            mockBackendResponse(location);

            await GET(
                createRequest(),
                createContext(),
            );

            expect(fetchMock).toHaveBeenCalledTimes(1);

            expect(fetchMock).toHaveBeenCalledWith(
                new URL(
                    "http://localhost:3001/tenant/locations/location-1",
                ),
                expect.objectContaining({
                    method: "GET",
                }),
            );
        });

        it("doğru Authorization ve Accept header değerlerini gönderir", async () => {
            mockBackendResponse(location);

            await GET(
                createRequest(),
                createContext(),
            );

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

        it("cache ve redirect kullanımını engeller", async () => {
            mockBackendResponse(location);

            await GET(
                createRequest(),
                createContext(),
            );

            expect(fetchMock).toHaveBeenCalledWith(
                expect.any(URL),
                expect.objectContaining({
                    cache: "no-store",
                    redirect: "error",
                }),
            );
        });

        it("10 saniyelik timeout uygular", async () => {
            mockBackendResponse(location);

            const timeoutSpy = vi.spyOn(
                AbortSignal,
                "timeout",
            );

            try {
                await GET(
                    createRequest(),
                    createContext(),
                );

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

        it("API_INTERNAL_URL değerini kullanır", async () => {
            vi.stubEnv(
                "API_INTERNAL_URL",
                "http://internal-api:4000",
            );

            mockBackendResponse(location);

            await GET(
                createRequest(),
                createContext(),
            );

            expect(fetchMock).toHaveBeenCalledWith(
                new URL(
                    "http://internal-api:4000/tenant/locations/location-1",
                ),
                expect.any(Object),
            );
        });

        it("environment variable yoksa varsayılan adresi kullanır", async () => {
            vi.stubEnv("API_INTERNAL_URL", undefined);

            mockBackendResponse(location);

            await GET(
                createRequest(),
                createContext(),
            );

            expect(fetchMock).toHaveBeenCalledWith(
                new URL(
                    "http://localhost:3001/tenant/locations/location-1",
                ),
                expect.any(Object),
            );
        });

        it("geçersiz backend URL'sinde 502 döndürür", async () => {
            vi.stubEnv(
                "API_INTERNAL_URL",
                "invalid-url",
            );

            const response = await GET(
                createRequest(),
                createContext(),
            );

            expect(response.status).toBe(502);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("kullanıcıdan gelen query parametrelerini backend'e aktarmaz", async () => {
            mockBackendResponse(location);

            const request = new Request(
                "http://localhost:3000/api/tenant/locations/location-1?tenantId=another-tenant",
            );

            await GET(
                request,
                createContext(),
            );

            expect(fetchMock).toHaveBeenCalledWith(
                new URL(
                    "http://localhost:3001/tenant/locations/location-1",
                ),
                expect.any(Object),
            );
        });
    });

    describe("successful responses", () => {
        it("geçerli lokasyon detayını 200 ile döndürür", async () => {
            mockBackendResponse(location);

            const response = await GET(
                createRequest(),
                createContext(),
            );

            expect(response.status).toBe(200);

            expect(await response.json())
                .toEqual(location);
        });

        it("null adres değerini korur", async () => {
            const backendLocation = {
                ...location,
                address: null,
            };

            mockBackendResponse(backendLocation);

            const response = await GET(
                createRequest(),
                createContext(),
            );

            expect(await response.json())
                .toEqual(backendLocation);
        });

        it("pasif lokasyon ve false özelliklerini korur", async () => {
            const backendLocation = {
                ...location,
                isActive: false,
                allowsPickup: false,
                allowsReturn: false,
            };

            mockBackendResponse(backendLocation);

            const response = await GET(
                createRequest(),
                createContext(),
            );

            expect(await response.json())
                .toEqual(backendLocation);
        });

        it("fazladan backend alanlarını temizler", async () => {
            mockBackendResponse({
                ...location,
                tenantId: "tenant-1",
                deletedAt: null,
                timeZone: "Europe/Istanbul",
                internalField: "secret",
            });

            const response = await GET(
                createRequest(),
                createContext(),
            );

            expect(await response.json())
                .toEqual(location);
        });

        it("başarılı response için no-store header döndürür", async () => {
            mockBackendResponse(location);

            const response = await GET(
                createRequest(),
                createContext(),
            );

            expect(
                response.headers.get("Cache-Control"),
            ).toBe("no-store");
        });

        it("access token'ı response içerisinde döndürmez", async () => {
            mockBackendResponse(location);

            const response = await GET(
                createRequest(),
                createContext(),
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
                mockBackendResponse(body);

                const response = await GET(
                    createRequest(),
                    createContext(),
                );

                expect(response.status).toBe(502);

                expect(await response.json()).toEqual({
                    message: getLocationErrorMessage(502),
                });
            },
        );

        it("istenen ID ile response ID'si farklıysa 502 döndürür", async () => {
            mockBackendResponse({
                ...location,
                id: "another-location",
            });

            const response = await GET(
                createRequest(),
                createContext(),
            );

            expect(response.status).toBe(502);

            expect(await response.json()).toEqual({
                message: getLocationErrorMessage(502),
            });
        });

        it("JSON olmayan backend response'unu reddeder", async () => {
            fetchMock.mockResolvedValueOnce(
                new Response("invalid-json", {
                    status: 200,
                }),
            );

            const response = await GET(
                createRequest(),
                createContext(),
            );

            expect(response.status).toBe(502);
        });

        it.each([201, 202, 206])(
            "beklenmeyen başarılı %i durum kodunu reddeder",
            async (status) => {
                mockBackendResponse(location, status);

                const response = await GET(
                    createRequest(),
                    createContext(),
                );

                expect(response.status).toBe(502);
            },
        );

        it("204 No Content response'unu reddeder", async () => {
            fetchMock.mockResolvedValueOnce(
                new Response(null, {
                    status: 204,
                }),
            );

            const response = await GET(
                createRequest(),
                createContext(),
            );

            expect(response.status).toBe(502);
        });
    });

    describe("backend error handling", () => {
        it.each([400, 401, 403, 404])(
            "%i durum kodunu güvenli mesajla döndürür",
            async (status) => {
                mockBackendResponse({
                    message: "Internal backend error",
                    stack: "Sensitive stack trace",
                }, status);

                const response = await GET(
                    createRequest(),
                    createContext(),
                );

                expect(response.status).toBe(status);

                expect(await response.json()).toEqual({
                    message: getLocationErrorMessage(status),
                });
            },
        );

        it("başka tenant'a ait lokasyon için backend'in 404 yanıtını korur", async () => {
            mockBackendResponse({
                message: "Sensitive internal tenant information",
            }, 404);

            const response = await GET(
                createRequest("foreign-location"),
                createContext("foreign-location"),
            );

            expect(response.status).toBe(404);

            expect(await response.json()).toEqual({
                message: getLocationErrorMessage(404),
            });
        });

        it.each([409, 422, 429, 500, 503, 504])(
            "beklenmeyen %i backend hatasını 502 olarak döndürür",
            async (status) => {
                mockBackendResponse({
                    message: "Internal database error",
                }, status);

                const response = await GET(
                    createRequest(),
                    createContext(),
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

            const response = await GET(
                createRequest(),
                createContext(),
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

            const response = await GET(
                createRequest(),
                createContext(),
            );

            expect(response.status).toBe(502);
        });

        it("hata response'unda no-store header döndürür", async () => {
            mockBackendResponse({
                message: "Internal error",
            }, 500);

            const response = await GET(
                createRequest(),
                createContext(),
            );

            expect(
                response.headers.get("Cache-Control"),
            ).toBe("no-store");
        });

        it("401 response'unda no-store header döndürür", async () => {
            cookieGetMock.mockReturnValue(undefined);

            const response = await GET(
                createRequest(),
                createContext(),
            );

            expect(
                response.headers.get("Cache-Control"),
            ).toBe("no-store");
        });
    });
});

describe("PATCH /api/tenant/locations/[id]", () => {
    const validInput = {
        name: "Yeni Ofis",
        isActive: false,
    };

    const updatedLocation: Location = {
        ...location,
        ...validInput,
    };

    function createPatchRequest(
        body: unknown = validInput,
        headers: HeadersInit = {
            Origin: "http://localhost:3000",
            "Content-Type": "application/json",
        },
        id = location.id,
    ): Request {
        return new Request(
            `http://localhost:3000/api/tenant/locations/${encodeURIComponent(id)}`,
            {
                method: "PATCH",
                headers,
                body: JSON.stringify(body),
            },
        );
    }

    describe("authentication", () => {
        it("access token bulunmadığında 401 döndürür", async () => {
            cookieGetMock.mockReturnValue(undefined);

            const response = await PATCH(
                createPatchRequest(),
                createContext(),
            );

            expect(response.status).toBe(401);

            expect(await response.json()).toEqual({
                message: getLocationErrorMessage(401),
            });

            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("boş access token değerini reddeder", async () => {
            cookieGetMock.mockReturnValue({
                name: "rentacar_tenant_access",
                value: "",
            });

            const response = await PATCH(
                createPatchRequest(),
                createContext(),
            );

            expect(response.status).toBe(401);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("doğru access token cookie'sini okur", async () => {
            mockBackendResponse(updatedLocation);

            await PATCH(
                createPatchRequest(),
                createContext(),
            );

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
                const response = await PATCH(
                    createPatchRequest(validInput, {
                        Origin: origin,
                        "Content-Type": "application/json",
                    }),
                    createContext(),
                );

                expect(response.status).toBe(403);
                expect(fetchMock).not.toHaveBeenCalled();
            },
        );

        it("Origin header bulunmadığında 403 döndürür", async () => {
            const response = await PATCH(
                createPatchRequest(validInput, {
                    "Content-Type": "application/json",
                }),
                createContext(),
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
                const response = await PATCH(
                    createPatchRequest(validInput, {
                        Origin: "http://localhost:3000",
                        "Content-Type": contentType,
                    }),
                    createContext(),
                );

                expect(response.status).toBe(415);

                expect(await response.json()).toEqual({
                    message: getLocationErrorMessage(415),
                });

                expect(fetchMock).not.toHaveBeenCalled();
            },
        );

        it("Content-Type bulunmadığında 415 döndürür", async () => {
            const request = createPatchRequest();

            request.headers.delete("Content-Type");

            const response = await PATCH(
                request,
                createContext(),
            );

            expect(response.status).toBe(415);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("charset içeren JSON content type değerini kabul eder", async () => {
            mockBackendResponse(updatedLocation);

            const response = await PATCH(
                createPatchRequest(validInput, {
                    Origin: "http://localhost:3000",
                    "Content-Type":
                        "application/json; charset=utf-8",
                }),
                createContext(),
            );

            expect(response.status).toBe(200);
        });
    });

    describe("dynamic route parameters", () => {
        it.each([
            "location-123",
            "clxyz123",
            "LOCATION_123",
            "a",
            "a".repeat(128),
        ])(
            "geçerli lokasyon ID'sini kabul eder: %s",
            async (id) => {
                mockBackendResponse({
                    ...updatedLocation,
                    id,
                });

                const response = await PATCH(
                    createPatchRequest(validInput, undefined, id),
                    createContext(id),
                );

                expect(response.status).toBe(200);

                expect(fetchMock).toHaveBeenCalledWith(
                    new URL(
                        `http://localhost:3001/tenant/locations/${id}`,
                    ),
                    expect.objectContaining({
                        method: "PATCH",
                    }),
                );
            },
        );

        it.each([
            "",
            ".",
            "..",
            "../admin",
            "location/123",
            "location\\123",
            "location?admin=true",
            "location#fragment",
            "location%2F123",
            "location 123",
            "lokasyon-şube",
            "a".repeat(129),
        ])(
            "geçersiz lokasyon ID'sini reddeder: %j",
            async (id) => {
                const response = await PATCH(
                    createPatchRequest(validInput, undefined, id),
                    createContext(id),
                );

                expect(response.status).toBe(400);
                expect(fetchMock).not.toHaveBeenCalled();
            },
        );

        it("params promise reddedildiğinde 502 döndürür", async () => {
            const response = await PATCH(
                createPatchRequest(),
                {
                    params: Promise.reject(
                        new Error("Invalid route parameters"),
                    ),
                },
            );

            expect(response.status).toBe(502);
            expect(fetchMock).not.toHaveBeenCalled();
        });
    });

    describe("request body security", () => {
        it("izin verilen boyutu aşan isteği reddeder", async () => {
            const response = await PATCH(
                createPatchRequest({
                    address: "A".repeat(20_000),
                }),
                createContext(),
            );

            expect(response.status).toBe(413);

            expect(await response.json()).toEqual({
                message: getLocationErrorMessage(413),
            });

            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("geçersiz JSON isteğini reddeder", async () => {
            const request = new Request(
                "http://localhost:3000/api/tenant/locations/location-1",
                {
                    method: "PATCH",
                    headers: {
                        Origin: "http://localhost:3000",
                        "Content-Type": "application/json",
                    },
                    body: "{invalid-json",
                },
            );

            const response = await PATCH(
                request,
                createContext(),
            );

            expect(response.status).toBe(400);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("body bulunmadığında 400 döndürür", async () => {
            const request = new Request(
                "http://localhost:3000/api/tenant/locations/location-1",
                {
                    method: "PATCH",
                    headers: {
                        Origin: "http://localhost:3000",
                        "Content-Type": "application/json",
                    },
                },
            );

            const response = await PATCH(
                request,
                createContext(),
            );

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
                const response = await PATCH(
                    createPatchRequest({
                        ...validInput,
                        [field]: "invalid",
                    }),
                    createContext(),
                );

                expect(response.status).toBe(400);
                expect(fetchMock).not.toHaveBeenCalled();
            },
        );

        it.each([
            { body: null },
            { body: [] },
            { body: {} },
            { body: { name: "" } },
            { body: { name: null } },
            { body: { name: "A".repeat(121) } },
            { body: { type: "INVALID" } },
            { body: { type: null } },
            { body: { address: "A".repeat(501) } },
            { body: { isActive: null } },
            { body: { allowsPickup: "false" } },
            { body: { allowsReturn: 1 } },
        ])(
            "geçersiz güncelleme isteğini reddeder: %j",
            async ({ body }) => {
                const response = await PATCH(
                    createPatchRequest(body),
                    createContext(),
                );

                expect(response.status).toBe(400);
                expect(fetchMock).not.toHaveBeenCalled();
            },
        );

        it("undefined alanlar JSON dönüşümünde kaybolduğunda boş isteği reddeder", async () => {
            const response = await PATCH(
                createPatchRequest({
                    name: undefined,
                    isActive: undefined,
                }),
                createContext(),
            );

            expect(response.status).toBe(400);
            expect(fetchMock).not.toHaveBeenCalled();
        });
    });

    describe("backend request", () => {
        it("doğru backend endpoint'ine PATCH isteği gönderir", async () => {
            mockBackendResponse(updatedLocation);

            await PATCH(
                createPatchRequest(),
                createContext(),
            );

            expect(fetchMock).toHaveBeenCalledTimes(1);

            expect(fetchMock).toHaveBeenCalledWith(
                new URL(
                    "http://localhost:3001/tenant/locations/location-1",
                ),
                expect.objectContaining({
                    method: "PATCH",
                }),
            );
        });

        it("doğru request header değerlerini gönderir", async () => {
            mockBackendResponse(updatedLocation);

            await PATCH(
                createPatchRequest(),
                createContext(),
            );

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
            mockBackendResponse(updatedLocation);

            await PATCH(
                createPatchRequest(),
                createContext(),
            );

            expect(fetchMock).toHaveBeenCalledWith(
                expect.any(URL),
                expect.objectContaining({
                    body: JSON.stringify(validInput),
                }),
            );
        });

        it.each([
            { input: { name: "Yeni Ofis" } },
            { input: { type: "AIRPORT" } },
            { input: { address: null } },
            { input: { isActive: false } },
            { input: { allowsPickup: false } },
            { input: { allowsReturn: false } },
        ])(
            "tek alanlı güncellemeyi değiştirmeden aktarır: %j",
            async ({ input }) => {
                mockBackendResponse({
                    ...location,
                    ...input,
                });

                const response = await PATCH(
                    createPatchRequest(input),
                    createContext(),
                );

                expect(response.status).toBe(200);

                expect(fetchMock).toHaveBeenCalledWith(
                    expect.any(URL),
                    expect.objectContaining({
                        body: JSON.stringify(input),
                    }),
                );
            },
        );

        it("gönderilmeyen alanları request body'ye eklemez", async () => {
            mockBackendResponse({
                ...location,
                isActive: false,
            });

            await PATCH(
                createPatchRequest({
                    isActive: false,
                }),
                createContext(),
            );

            const requestOptions =
                fetchMock.mock.calls[0][1];

            expect(requestOptions?.body).toBe(
                '{"isActive":false}',
            );
        });

        it("bütün false boolean değerlerini korur", async () => {
            const input = {
                isActive: false,
                allowsPickup: false,
                allowsReturn: false,
            };

            mockBackendResponse({
                ...location,
                ...input,
            });

            await PATCH(
                createPatchRequest(input),
                createContext(),
            );

            expect(fetchMock).toHaveBeenCalledWith(
                expect.any(URL),
                expect.objectContaining({
                    body: JSON.stringify(input),
                }),
            );
        });

        it("cache ve redirect kullanımını engeller", async () => {
            mockBackendResponse(updatedLocation);

            await PATCH(
                createPatchRequest(),
                createContext(),
            );

            expect(fetchMock).toHaveBeenCalledWith(
                expect.any(URL),
                expect.objectContaining({
                    cache: "no-store",
                    redirect: "error",
                }),
            );
        });

        it("backend isteğine 10 saniyelik timeout ekler", async () => {
            mockBackendResponse(updatedLocation);

            const timeoutSpy = vi.spyOn(
                AbortSignal,
                "timeout",
            );

            try {
                await PATCH(
                    createPatchRequest(),
                    createContext(),
                );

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

            const response = await PATCH(
                createPatchRequest(),
                createContext(),
            );

            expect(response.status).toBe(502);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("query parametrelerini backend'e aktarmaz", async () => {
            mockBackendResponse(updatedLocation);

            const request = new Request(
                "http://localhost:3000/api/tenant/locations/location-1?tenantId=another-tenant",
                {
                    method: "PATCH",
                    headers: {
                        Origin: "http://localhost:3000",
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(validInput),
                },
            );

            await PATCH(
                request,
                createContext(),
            );

            expect(fetchMock).toHaveBeenCalledWith(
                new URL(
                    "http://localhost:3001/tenant/locations/location-1",
                ),
                expect.any(Object),
            );
        });
    });

    describe("successful responses", () => {
        it("güncellenen lokasyonu 200 ile döndürür", async () => {
            mockBackendResponse(updatedLocation);

            const response = await PATCH(
                createPatchRequest(),
                createContext(),
            );

            expect(response.status).toBe(200);

            expect(await response.json())
                .toEqual(updatedLocation);
        });

        it("güncellenmiş null adres değerini korur", async () => {
            const backendLocation = {
                ...location,
                address: null,
            };

            mockBackendResponse(backendLocation);

            const response = await PATCH(
                createPatchRequest({ address: null }),
                createContext(),
            );

            expect(await response.json())
                .toEqual(backendLocation);
        });

        it("pasif lokasyon durumunu korur", async () => {
            const backendLocation = {
                ...location,
                isActive: false,
            };

            mockBackendResponse(backendLocation);

            const response = await PATCH(
                createPatchRequest({ isActive: false }),
                createContext(),
            );

            expect(await response.json())
                .toEqual(backendLocation);
        });

        it("fazladan backend alanlarını temizler", async () => {
            mockBackendResponse({
                ...updatedLocation,
                tenantId: "tenant-1",
                deletedAt: null,
                timeZone: "Europe/Istanbul",
                internalField: "secret",
            });

            const response = await PATCH(
                createPatchRequest(),
                createContext(),
            );

            expect(await response.json())
                .toEqual(updatedLocation);
        });

        it("başarılı response için no-store header döndürür", async () => {
            mockBackendResponse(updatedLocation);

            const response = await PATCH(
                createPatchRequest(),
                createContext(),
            );

            expect(
                response.headers.get("Cache-Control"),
            ).toBe("no-store");
        });

        it("access token'ı response içerisinde döndürmez", async () => {
            mockBackendResponse(updatedLocation);

            const response = await PATCH(
                createPatchRequest(),
                createContext(),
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
            { body: { ...updatedLocation, type: "INVALID" } },
            { body: { ...updatedLocation, id: "" } },
            { body: { ...updatedLocation, isActive: "false" } },
        ])(
            "geçersiz backend response'unu reddeder: %j",
            async ({ body }) => {
                mockBackendResponse(body);

                const response = await PATCH(
                    createPatchRequest(),
                    createContext(),
                );

                expect(response.status).toBe(502);
            },
        );

        it("istenen ID ile response ID'si farklıysa 502 döndürür", async () => {
            mockBackendResponse({
                ...updatedLocation,
                id: "another-location",
            });

            const response = await PATCH(
                createPatchRequest(),
                createContext(),
            );

            expect(response.status).toBe(502);

            expect(await response.json()).toEqual({
                message: getLocationErrorMessage(502),
            });
        });

        it("JSON olmayan backend response'unu reddeder", async () => {
            fetchMock.mockResolvedValueOnce(
                new Response("invalid-json", {
                    status: 200,
                }),
            );

            const response = await PATCH(
                createPatchRequest(),
                createContext(),
            );

            expect(response.status).toBe(502);
        });

        it.each([201, 202, 206])(
            "beklenmeyen başarılı %i durum kodunu reddeder",
            async (status) => {
                mockBackendResponse(updatedLocation, status);

                const response = await PATCH(
                    createPatchRequest(),
                    createContext(),
                );

                expect(response.status).toBe(502);
            },
        );

        it("204 No Content response'unu reddeder", async () => {
            fetchMock.mockResolvedValueOnce(
                new Response(null, {
                    status: 204,
                }),
            );

            const response = await PATCH(
                createPatchRequest(),
                createContext(),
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

                const response = await PATCH(
                    createPatchRequest(),
                    createContext(),
                );

                expect(response.status).toBe(status);

                expect(await response.json()).toEqual({
                    message: getLocationErrorMessage(status),
                });
            },
        );

        it("başka tenant'a ait lokasyon için backend'in 404 yanıtını korur", async () => {
            mockBackendResponse({
                message: "Sensitive internal tenant information",
            }, 404);

            const response = await PATCH(
                createPatchRequest(
                    validInput,
                    undefined,
                    "foreign-location",
                ),
                createContext("foreign-location"),
            );

            expect(response.status).toBe(404);

            expect(await response.json()).toEqual({
                message: getLocationErrorMessage(404),
            });
        });

        it.each([422, 429, 500, 503, 504])(
            "beklenmeyen %i hatasını 502 olarak döndürür",
            async (status) => {
                mockBackendResponse({
                    message: "Internal database error",
                }, status);

                const response = await PATCH(
                    createPatchRequest(),
                    createContext(),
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

            const response = await PATCH(
                createPatchRequest(),
                createContext(),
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

            const response = await PATCH(
                createPatchRequest(),
                createContext(),
            );

            expect(response.status).toBe(502);
        });

        it("başarısız PATCH isteğini otomatik olarak tekrarlamaz", async () => {
            fetchMock.mockRejectedValueOnce(
                new Error("Connection lost"),
            );

            const response = await PATCH(
                createPatchRequest(),
                createContext(),
            );

            expect(response.status).toBe(502);
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        it("backend hata response'unda no-store header döndürür", async () => {
            mockBackendResponse({
                message: "Internal error",
            }, 500);

            const response = await PATCH(
                createPatchRequest(),
                createContext(),
            );

            expect(
                response.headers.get("Cache-Control"),
            ).toBe("no-store");
        });

        it("geçersiz güncelleme response'unda no-store header döndürür", async () => {
            const response = await PATCH(
                createPatchRequest({}),
                createContext(),
            );

            expect(response.status).toBe(400);

            expect(
                response.headers.get("Cache-Control"),
            ).toBe("no-store");
        });
    });
});

describe("DELETE /api/tenant/locations/[id]", () => {
    function createDeleteRequest(
        id = location.id,
        headers: HeadersInit = {
            Origin: "http://localhost:3000",
        },
    ): Request {
        return new Request(
            `http://localhost:3000/api/tenant/locations/${encodeURIComponent(id)}`,
            {
                method: "DELETE",
                headers,
            },
        );
    }

    function mockDeleteSuccess() {
        fetchMock.mockResolvedValueOnce(
            new Response(null, {
                status: 204,
            }),
        );
    }

    describe("authentication", () => {
        it("access token bulunmadığında 401 döndürür", async () => {
            cookieGetMock.mockReturnValue(undefined);

            const response = await DELETE(
                createDeleteRequest(),
                createContext(),
            );

            expect(response.status).toBe(401);

            expect(await response.json()).toEqual({
                message: getLocationErrorMessage(401),
            });

            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("boş access token değerini reddeder", async () => {
            cookieGetMock.mockReturnValue({
                name: "rentacar_tenant_access",
                value: "",
            });

            const response = await DELETE(
                createDeleteRequest(),
                createContext(),
            );

            expect(response.status).toBe(401);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("doğru access token cookie'sini okur", async () => {
            mockDeleteSuccess();

            await DELETE(
                createDeleteRequest(),
                createContext(),
            );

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
                const response = await DELETE(
                    createDeleteRequest(location.id, {
                        Origin: origin,
                    }),
                    createContext(),
                );

                expect(response.status).toBe(403);
                expect(fetchMock).not.toHaveBeenCalled();
            },
        );

        it("Origin header bulunmadığında 403 döndürür", async () => {
            const response = await DELETE(
                createDeleteRequest(location.id, {}),
                createContext(),
            );

            expect(response.status).toBe(403);
            expect(fetchMock).not.toHaveBeenCalled();
        });
    });

    describe("dynamic route parameters", () => {
        it.each([
            "location-123",
            "clxyz123",
            "LOCATION_123",
            "a",
            "a".repeat(128),
        ])(
            "geçerli lokasyon ID'sini kabul eder: %s",
            async (id) => {
                mockDeleteSuccess();

                const response = await DELETE(
                    createDeleteRequest(id),
                    createContext(id),
                );

                expect(response.status).toBe(204);

                expect(fetchMock).toHaveBeenCalledWith(
                    new URL(
                        `http://localhost:3001/tenant/locations/${id}`,
                    ),
                    expect.objectContaining({
                        method: "DELETE",
                    }),
                );
            },
        );

        it.each([
            "",
            ".",
            "..",
            "../admin",
            "location/123",
            "location\\123",
            "location?admin=true",
            "location#fragment",
            "location%2F123",
            "location 123",
            "lokasyon-şube",
            "a".repeat(129),
        ])(
            "geçersiz lokasyon ID'sini reddeder: %j",
            async (id) => {
                const response = await DELETE(
                    createDeleteRequest(id),
                    createContext(id),
                );

                expect(response.status).toBe(400);
                expect(fetchMock).not.toHaveBeenCalled();
            },
        );

        it("params promise reddedildiğinde 502 döndürür", async () => {
            const response = await DELETE(
                createDeleteRequest(),
                {
                    params: Promise.reject(
                        new Error("Invalid route parameters"),
                    ),
                },
            );

            expect(response.status).toBe(502);
            expect(fetchMock).not.toHaveBeenCalled();
        });
    });

    describe("backend request", () => {
        it("doğru backend endpoint'ine DELETE isteği gönderir", async () => {
            mockDeleteSuccess();

            await DELETE(
                createDeleteRequest(),
                createContext(),
            );

            expect(fetchMock).toHaveBeenCalledTimes(1);

            expect(fetchMock).toHaveBeenCalledWith(
                new URL(
                    "http://localhost:3001/tenant/locations/location-1",
                ),
                expect.objectContaining({
                    method: "DELETE",
                }),
            );
        });

        it("doğru Authorization ve Accept header değerlerini gönderir", async () => {
            mockDeleteSuccess();

            await DELETE(
                createDeleteRequest(),
                createContext(),
            );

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

        it("backend'e request body göndermez", async () => {
            mockDeleteSuccess();

            await DELETE(
                createDeleteRequest(),
                createContext(),
            );

            expect(
                fetchMock.mock.calls[0][1]?.body,
            ).toBeUndefined();
        });

        it("kullanıcıdan gelen request body'yi backend'e aktarmaz", async () => {
            mockDeleteSuccess();

            const request = new Request(
                "http://localhost:3000/api/tenant/locations/location-1",
                {
                    method: "DELETE",
                    headers: {
                        Origin: "http://localhost:3000",
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        tenantId: "another-tenant",
                        forceDelete: true,
                    }),
                },
            );

            await DELETE(request, createContext());

            expect(
                fetchMock.mock.calls[0][1]?.body,
            ).toBeUndefined();
        });

        it("cache ve redirect kullanımını engeller", async () => {
            mockDeleteSuccess();

            await DELETE(
                createDeleteRequest(),
                createContext(),
            );

            expect(fetchMock).toHaveBeenCalledWith(
                expect.any(URL),
                expect.objectContaining({
                    cache: "no-store",
                    redirect: "error",
                }),
            );
        });

        it("backend isteğine 10 saniyelik timeout ekler", async () => {
            mockDeleteSuccess();

            const timeoutSpy = vi.spyOn(
                AbortSignal,
                "timeout",
            );

            try {
                await DELETE(
                    createDeleteRequest(),
                    createContext(),
                );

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

        it("API_INTERNAL_URL değerini kullanır", async () => {
            vi.stubEnv(
                "API_INTERNAL_URL",
                "http://internal-api:4000",
            );

            mockDeleteSuccess();

            await DELETE(
                createDeleteRequest(),
                createContext(),
            );

            expect(fetchMock).toHaveBeenCalledWith(
                new URL(
                    "http://internal-api:4000/tenant/locations/location-1",
                ),
                expect.any(Object),
            );
        });

        it("environment variable yoksa varsayılan adresi kullanır", async () => {
            vi.stubEnv("API_INTERNAL_URL", undefined);

            mockDeleteSuccess();

            await DELETE(
                createDeleteRequest(),
                createContext(),
            );

            expect(fetchMock).toHaveBeenCalledWith(
                new URL(
                    "http://localhost:3001/tenant/locations/location-1",
                ),
                expect.any(Object),
            );
        });

        it("geçersiz backend URL'sinde 502 döndürür", async () => {
            vi.stubEnv(
                "API_INTERNAL_URL",
                "invalid-url",
            );

            const response = await DELETE(
                createDeleteRequest(),
                createContext(),
            );

            expect(response.status).toBe(502);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("query parametrelerini backend'e aktarmaz", async () => {
            mockDeleteSuccess();

            const request = new Request(
                "http://localhost:3000/api/tenant/locations/location-1?tenantId=another-tenant&forceDelete=true",
                {
                    method: "DELETE",
                    headers: {
                        Origin: "http://localhost:3000",
                    },
                },
            );

            await DELETE(request, createContext());

            expect(fetchMock).toHaveBeenCalledWith(
                new URL(
                    "http://localhost:3001/tenant/locations/location-1",
                ),
                expect.any(Object),
            );
        });
    });

    describe("successful responses", () => {
        it("başarılı silme işleminde 204 döndürür", async () => {
            mockDeleteSuccess();

            const response = await DELETE(
                createDeleteRequest(),
                createContext(),
            );

            expect(response.status).toBe(204);
        });

        it("başarılı response içerisinde body döndürmez", async () => {
            mockDeleteSuccess();

            const response = await DELETE(
                createDeleteRequest(),
                createContext(),
            );

            expect(response.body).toBeNull();
            expect(await response.text()).toBe("");
        });

        it("başarılı response için no-store header döndürür", async () => {
            mockDeleteSuccess();

            const response = await DELETE(
                createDeleteRequest(),
                createContext(),
            );

            expect(
                response.headers.get("Cache-Control"),
            ).toBe("no-store");
        });

        it("access token'ı response header içerisinde döndürmez", async () => {
            mockDeleteSuccess();

            const response = await DELETE(
                createDeleteRequest(),
                createContext(),
            );

            expect(
                response.headers.get("Authorization"),
            ).toBeNull();
        });
    });

    describe("invalid backend responses", () => {
        it.each([200, 201, 202, 205, 206])(
            "beklenmeyen başarılı %i durum kodunu reddeder",
            async (status) => {
                fetchMock.mockResolvedValueOnce(
                    new Response(null, { status }),
                );

                const response = await DELETE(
                    createDeleteRequest(),
                    createContext(),
                );

                expect(response.status).toBe(502);

                expect(await response.json()).toEqual({
                    message: getLocationErrorMessage(502),
                });
            },
        );
    });

    describe("backend error handling", () => {
        it.each([400, 401, 403, 404, 409])(
            "%i durum kodunu güvenli mesajla döndürür",
            async (status) => {
                mockBackendResponse({
                    message: "Internal backend error",
                    stack: "Sensitive stack trace",
                }, status);

                const response = await DELETE(
                    createDeleteRequest(),
                    createContext(),
                );

                expect(response.status).toBe(status);

                expect(await response.json()).toEqual({
                    message: getLocationErrorMessage(status),
                });
            },
        );

        it("başka tenant'a ait lokasyon için backend'in 404 yanıtını korur", async () => {
            mockBackendResponse({
                message: "Sensitive tenant information",
            }, 404);

            const response = await DELETE(
                createDeleteRequest("foreign-location"),
                createContext("foreign-location"),
            );

            expect(response.status).toBe(404);

            expect(await response.json()).toEqual({
                message: getLocationErrorMessage(404),
            });
        });

        it("silme çakışmasında 409 yanıtını korur", async () => {
            mockBackendResponse({
                message: "Foreign key constraint failed",
            }, 409);

            const response = await DELETE(
                createDeleteRequest(),
                createContext(),
            );

            expect(response.status).toBe(409);

            expect(await response.json()).toEqual({
                message: getLocationErrorMessage(409),
            });
        });

        it.each([422, 429, 500, 503, 504])(
            "beklenmeyen %i backend hatasını 502 olarak döndürür",
            async (status) => {
                mockBackendResponse({
                    message: "Internal database error",
                }, status);

                const response = await DELETE(
                    createDeleteRequest(),
                    createContext(),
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

            const response = await DELETE(
                createDeleteRequest(),
                createContext(),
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

            const response = await DELETE(
                createDeleteRequest(),
                createContext(),
            );

            expect(response.status).toBe(502);
        });

        it("başarısız DELETE isteğini otomatik olarak tekrarlamaz", async () => {
            fetchMock.mockRejectedValueOnce(
                new Error("Connection lost"),
            );

            const response = await DELETE(
                createDeleteRequest(),
                createContext(),
            );

            expect(response.status).toBe(502);
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        it("backend hata response'unda no-store header döndürür", async () => {
            mockBackendResponse({
                message: "Internal error",
            }, 500);

            const response = await DELETE(
                createDeleteRequest(),
                createContext(),
            );

            expect(
                response.headers.get("Cache-Control"),
            ).toBe("no-store");
        });

        it("401 response'unda no-store header döndürür", async () => {
            cookieGetMock.mockReturnValue(undefined);

            const response = await DELETE(
                createDeleteRequest(),
                createContext(),
            );

            expect(
                response.headers.get("Cache-Control"),
            ).toBe("no-store");
        });
    });
});