import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import type {
    Location,
    LocationListResponse,
    CreateLocationInput,
    UpdateLocationInput,
} from "@/types/location";

import {
    fetchLocations,
    fetchLocationById,
    createLocation,
    updateLocation,
    deleteLocation,
} from "./api";

import {
    LocationApiError,
    getLocationErrorMessage,
} from "./error-utils";

const BASE_URL = "/api/tenant/locations";

const fetchMock = vi.fn<typeof fetch>();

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

const createInput: CreateLocationInput = {
    name: "Merkez Ofis",
    type: "BRANCH",
    address: "Kırşehir, Türkiye",
    isActive: true,
    allowsPickup: true,
    allowsReturn: true,
};

const updateInput: UpdateLocationInput = {
    name: "Yeni Ofis",
    isActive: false,
};

const updatedLocation: Location = {
    ...location,
    ...updateInput,
};

function mockResponse(
    body: unknown,
    status = 200,
) {
    fetchMock.mockResolvedValueOnce(
        Response.json(body, { status }),
    );
}

function mockDeleteSuccess() {
    fetchMock.mockResolvedValueOnce(
        new Response(null, { status: 204 }),
    );
}

function getRequestedUrl(): URL {
    return new URL(
        String(fetchMock.mock.calls[0][0]),
        "http://localhost:3000",
    );
}

beforeEach(() => {
    vi.resetAllMocks();

    vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("fetchLocations", () => {
    it("varsayılan URL üzerinden listeleme isteği gönderir", async () => {
        mockResponse(listResponse);

        await fetchLocations();

        expect(fetchMock).toHaveBeenCalledTimes(1);

        expect(fetchMock).toHaveBeenCalledWith(
            BASE_URL,
            expect.objectContaining({
                method: "GET",
            }),
        );
    });

    it("geçerli lokasyon listesini döndürür", async () => {
        mockResponse(listResponse);

        await expect(
            fetchLocations(),
        ).resolves.toEqual(listResponse);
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

        mockResponse(emptyResponse);

        await expect(
            fetchLocations(),
        ).resolves.toEqual(emptyResponse);
    });

    it("bütün query parametrelerini URL'ye ekler", async () => {
        mockResponse(listResponse);

        await fetchLocations({
            page: 2,
            limit: 10,
            search: "Merkez Ofis",
            type: "BRANCH",
            isActive: false,
            sortBy: "name",
            sortOrder: "asc",
        });

        expect(
            Object.fromEntries(
                getRequestedUrl().searchParams,
            ),
        ).toEqual({
            page: "2",
            limit: "10",
            search: "Merkez Ofis",
            type: "BRANCH",
            isActive: "false",
            sortBy: "name",
            sortOrder: "asc",
        });
    });

    it.each([true, false])(
        "isActive=%s parametresini korur",
        async (isActive) => {
            mockResponse(listResponse);

            await fetchLocations({ isActive });

            expect(
                getRequestedUrl().searchParams.get(
                    "isActive",
                ),
            ).toBe(String(isActive));
        },
    );

    it.each([
        "BRANCH",
        "AIRPORT",
        "HOTEL",
        "OTHER",
    ] as const)(
        "%s lokasyon türünü filtre olarak gönderir",
        async (type) => {
            mockResponse(listResponse);

            await fetchLocations({ type });

            expect(
                getRequestedUrl().searchParams.get(
                    "type",
                ),
            ).toBe(type);
        },
    );

    it("arama değerinin başındaki ve sonundaki boşlukları temizler", async () => {
        mockResponse(listResponse);

        await fetchLocations({
            search: "  Merkez Ofis  ",
        });

        expect(
            getRequestedUrl().searchParams.get("search"),
        ).toBe("Merkez Ofis");
    });

    it.each(["", " ", "   ", "\t", "\n"])(
        "boş arama değerini URL'ye eklemez: %j",
        async (search) => {
            mockResponse(listResponse);

            await fetchLocations({ search });

            expect(
                getRequestedUrl().searchParams.has(
                    "search",
                ),
            ).toBe(false);
        },
    );

    it("Türkçe karakterleri ve özel URL karakterlerini doğru kodlar", async () => {
        const search = "Çeşme & İzmir + Ankara?";

        mockResponse(listResponse);

        await fetchLocations({ search });

        expect(
            getRequestedUrl().searchParams.get("search"),
        ).toBe(search);
    });

    it("arama içindeki özel karakterleri ayrı query parametresi olarak yorumlamaz", async () => {
        mockResponse(listResponse);

        await fetchLocations({
            search: "Ofis&tenantId=another-tenant",
        });

        const params =
            getRequestedUrl().searchParams;

        expect(params.get("search")).toBe(
            "Ofis&tenantId=another-tenant",
        );

        expect(params.has("tenantId")).toBe(false);
    });

    it("undefined query alanlarını URL'ye eklemez", async () => {
        mockResponse(listResponse);

        await fetchLocations({
            page: undefined,
            limit: undefined,
            search: undefined,
            type: undefined,
            isActive: undefined,
            sortBy: undefined,
            sortOrder: undefined,
        });

        expect(fetchMock.mock.calls[0][0])
            .toBe(BASE_URL);
    });

    it("izin verilmeyen query alanlarını aktarmaz", async () => {
        const query = {
            page: 1,
            tenantId: "another-tenant",
            deletedAt: null,
        };

        mockResponse(listResponse);

        await fetchLocations(query);

        expect(
            Object.fromEntries(
                getRequestedUrl().searchParams,
            ),
        ).toEqual({
            page: "1",
        });
    });

    it("GET isteğinde body ve Content-Type göndermez", async () => {
        mockResponse(listResponse);

        await fetchLocations();

        const options = fetchMock.mock.calls[0][1];

        expect(options?.body).toBeUndefined();

        const headers = new Headers(options?.headers);

        expect(headers.has("Content-Type")).toBe(false);

        expect(headers.get("Accept"))
            .toBe("application/json");
    });

    it("same-origin credentials ve no-store kullanır", async () => {
        mockResponse(listResponse);

        await fetchLocations();

        expect(fetchMock).toHaveBeenCalledWith(
            BASE_URL,
            expect.objectContaining({
                credentials: "same-origin",
                cache: "no-store",
                redirect: "error",
            }),
        );
    });

    it("AbortSignal değerini fetch'e aktarır", async () => {
        const controller = new AbortController();

        mockResponse(listResponse);

        await fetchLocations({}, controller.signal);

        expect(fetchMock).toHaveBeenCalledWith(
            BASE_URL,
            expect.objectContaining({
                signal: controller.signal,
            }),
        );
    });

    it("response içerisindeki fazladan alanları temizler", async () => {
        mockResponse({
            ...listResponse,
            tenantId: "tenant-1",
            items: [
                {
                    ...location,
                    tenantId: "tenant-1",
                    deletedAt: null,
                    internalField: "secret",
                },
            ],
            pagination: {
                ...listResponse.pagination,
                internalCount: 100,
            },
        });

        await expect(
            fetchLocations(),
        ).resolves.toEqual(listResponse);
    });

    it.each([
        { body: null },
        { body: [] },
        { body: {} },
        { body: { items: null } },
        {
            body: {
                ...listResponse,
                items: [
                    {
                        ...location,
                        type: "INVALID",
                    },
                ],
            },
        },
        {
            body: {
                ...listResponse,
                pagination: {
                    ...listResponse.pagination,
                    page: -1,
                },
            },
        },
    ])(
        "geçersiz liste response'unu reddeder: %j",
        async ({ body }) => {
            mockResponse(body);

            await expect(
                fetchLocations(),
            ).rejects.toMatchObject({
                name: "LocationApiError",
                status: 502,
            });
        },
    );

    it.each([201, 202, 206])(
        "beklenmeyen başarılı %i durum kodunu reddeder",
        async (status) => {
            mockResponse(listResponse, status);

            await expect(
                fetchLocations(),
            ).rejects.toMatchObject({
                status: 502,
            });
        },
    );
});

describe("fetchLocationById", () => {
    it("doğru detay endpoint'ine GET isteği gönderir", async () => {
        mockResponse(location);

        await fetchLocationById(location.id);

        expect(fetchMock).toHaveBeenCalledWith(
            `${BASE_URL}/${location.id}`,
            expect.objectContaining({
                method: "GET",
                credentials: "same-origin",
                cache: "no-store",
            }),
        );
    });

    it("geçerli lokasyon detayını döndürür", async () => {
        mockResponse(location);

        await expect(
            fetchLocationById(location.id),
        ).resolves.toEqual(location);
    });

    it("null adres ve false boolean değerlerini korur", async () => {
        const result = {
            ...location,
            address: null,
            isActive: false,
            allowsPickup: false,
            allowsReturn: false,
        };

        mockResponse(result);

        await expect(
            fetchLocationById(location.id),
        ).resolves.toEqual(result);
    });

    it("fazladan response alanlarını temizler", async () => {
        mockResponse({
            ...location,
            tenantId: "tenant-1",
            deletedAt: null,
            timeZone: "Europe/Istanbul",
        });

        await expect(
            fetchLocationById(location.id),
        ).resolves.toEqual(location);
    });

    it("response ID uyuşmazlığını reddeder", async () => {
        mockResponse({
            ...location,
            id: "another-location",
        });

        await expect(
            fetchLocationById(location.id),
        ).rejects.toMatchObject({
            status: 502,
        });
    });

    it.each([
        "location-123",
        "clxyz123",
        "LOCATION_123",
        "a",
        "a".repeat(128),
    ])(
        "geçerli ID değerini kabul eder: %s",
        async (id) => {
            mockResponse({
                ...location,
                id,
            });

            await expect(
                fetchLocationById(id),
            ).resolves.toMatchObject({ id });

            expect(fetchMock).toHaveBeenCalledWith(
                `${BASE_URL}/${id}`,
                expect.any(Object),
            );
        },
    );

    it("AbortSignal değerini fetch'e aktarır", async () => {
        const controller = new AbortController();

        mockResponse(location);

        await fetchLocationById(
            location.id,
            controller.signal,
        );

        expect(fetchMock).toHaveBeenCalledWith(
            `${BASE_URL}/${location.id}`,
            expect.objectContaining({
                signal: controller.signal,
            }),
        );
    });

    it("404 yanıtında LocationApiError oluşturur", async () => {
        mockResponse(
            { message: "Internal error" },
            404,
        );

        await expect(
            fetchLocationById(location.id),
        ).rejects.toMatchObject({
            name: "LocationApiError",
            status: 404,
            message: getLocationErrorMessage(404),
        });
    });
});

describe("createLocation", () => {
    it("doğru endpoint'e POST isteği gönderir", async () => {
        mockResponse(location, 201);

        await createLocation(createInput);

        expect(fetchMock).toHaveBeenCalledWith(
            BASE_URL,
            expect.objectContaining({
                method: "POST",
                credentials: "same-origin",
                cache: "no-store",
                redirect: "error",
            }),
        );
    });

    it("JSON header değerlerini gönderir", async () => {
        mockResponse(location, 201);

        await createLocation(createInput);

        expect(fetchMock).toHaveBeenCalledWith(
            BASE_URL,
            expect.objectContaining({
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json",
                },
            }),
        );
    });

    it("create input değerini JSON olarak gönderir", async () => {
        mockResponse(location, 201);

        await createLocation(createInput);

        expect(fetchMock).toHaveBeenCalledWith(
            BASE_URL,
            expect.objectContaining({
                body: JSON.stringify(createInput),
            }),
        );
    });

    it("oluşturulan lokasyonu döndürür", async () => {
        mockResponse(location, 201);

        await expect(
            createLocation(createInput),
        ).resolves.toEqual(location);
    });

    it("yalnızca zorunlu alanların gönderilmesini destekler", async () => {
        const input: CreateLocationInput = {
            name: "Merkez Ofis",
            type: "BRANCH",
        };

        mockResponse(location, 201);

        await createLocation(input);

        expect(fetchMock.mock.calls[0][1]?.body)
            .toBe(JSON.stringify(input));
    });

    it("null adres ve false boolean değerlerini korur", async () => {
        const input: CreateLocationInput = {
            ...createInput,
            address: null,
            isActive: false,
            allowsPickup: false,
            allowsReturn: false,
        };

        const result = {
            ...location,
            ...input,
        };

        mockResponse(result, 201);

        await expect(
            createLocation(input),
        ).resolves.toEqual(result);

        expect(fetchMock.mock.calls[0][1]?.body)
            .toBe(JSON.stringify(input));
    });

    it("response içerisindeki fazladan alanları temizler", async () => {
        mockResponse({
            ...location,
            tenantId: "tenant-1",
            internalField: "secret",
        }, 201);

        await expect(
            createLocation(createInput),
        ).resolves.toEqual(location);
    });

    it("AbortSignal değerini fetch'e aktarır", async () => {
        const controller = new AbortController();

        mockResponse(location, 201);

        await createLocation(
            createInput,
            controller.signal,
        );

        expect(fetchMock).toHaveBeenCalledWith(
            BASE_URL,
            expect.objectContaining({
                signal: controller.signal,
            }),
        );
    });

    it.each([200, 202, 206])(
        "beklenmeyen başarılı %i durum kodunu reddeder",
        async (status) => {
            mockResponse(location, status);

            await expect(
                createLocation(createInput),
            ).rejects.toMatchObject({
                status: 502,
            });
        },
    );

    it("204 yanıtını reddeder", async () => {
        mockDeleteSuccess();

        await expect(
            createLocation(createInput),
        ).rejects.toMatchObject({
            status: 502,
        });
    });
});

describe("updateLocation", () => {
    it("doğru endpoint'e PATCH isteği gönderir", async () => {
        mockResponse(updatedLocation);

        await updateLocation(
            location.id,
            updateInput,
        );

        expect(fetchMock).toHaveBeenCalledWith(
            `${BASE_URL}/${location.id}`,
            expect.objectContaining({
                method: "PATCH",
                credentials: "same-origin",
                cache: "no-store",
                redirect: "error",
            }),
        );
    });

    it("JSON header değerlerini gönderir", async () => {
        mockResponse(updatedLocation);

        await updateLocation(
            location.id,
            updateInput,
        );

        expect(fetchMock).toHaveBeenCalledWith(
            `${BASE_URL}/${location.id}`,
            expect.objectContaining({
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json",
                },
            }),
        );
    });

    it("update input değerini JSON olarak gönderir", async () => {
        mockResponse(updatedLocation);

        await updateLocation(
            location.id,
            updateInput,
        );

        expect(fetchMock.mock.calls[0][1]?.body)
            .toBe(JSON.stringify(updateInput));
    });

    it("güncellenen lokasyonu döndürür", async () => {
        mockResponse(updatedLocation);

        await expect(
            updateLocation(
                location.id,
                updateInput,
            ),
        ).resolves.toEqual(updatedLocation);
    });

    it.each([
        { input: { name: "Yeni Ofis" } },
        { input: { type: "AIRPORT" } },
        { input: { address: null } },
        { input: { isActive: false } },
        { input: { allowsPickup: false } },
        { input: { allowsReturn: false } },
    ] satisfies { input: UpdateLocationInput }[])(
        "kısmi güncellemeyi değiştirmeden gönderir: %j",
        async ({ input }) => {
            mockResponse({
                ...location,
                ...input,
            });

            await updateLocation(
                location.id,
                input,
            );

            expect(fetchMock.mock.calls[0][1]?.body)
                .toBe(JSON.stringify(input));
        },
    );

    it("gönderilmeyen alanlara varsayılan değer eklemez", async () => {
        mockResponse({
            ...location,
            isActive: false,
        });

        await updateLocation(
            location.id,
            { isActive: false },
        );

        expect(fetchMock.mock.calls[0][1]?.body)
            .toBe('{"isActive":false}');
    });

    it("response ID uyuşmazlığını reddeder", async () => {
        mockResponse({
            ...updatedLocation,
            id: "another-location",
        });

        await expect(
            updateLocation(
                location.id,
                updateInput,
            ),
        ).rejects.toMatchObject({
            status: 502,
        });
    });

    it("response içerisindeki fazladan alanları temizler", async () => {
        mockResponse({
            ...updatedLocation,
            tenantId: "tenant-1",
            deletedAt: null,
        });

        await expect(
            updateLocation(
                location.id,
                updateInput,
            ),
        ).resolves.toEqual(updatedLocation);
    });

    it("AbortSignal değerini fetch'e aktarır", async () => {
        const controller = new AbortController();

        mockResponse(updatedLocation);

        await updateLocation(
            location.id,
            updateInput,
            controller.signal,
        );

        expect(fetchMock).toHaveBeenCalledWith(
            `${BASE_URL}/${location.id}`,
            expect.objectContaining({
                signal: controller.signal,
            }),
        );
    });

    it.each([201, 202, 206])(
        "beklenmeyen başarılı %i durum kodunu reddeder",
        async (status) => {
            mockResponse(
                updatedLocation,
                status,
            );

            await expect(
                updateLocation(
                    location.id,
                    updateInput,
                ),
            ).rejects.toMatchObject({
                status: 502,
            });
        },
    );

    it("204 yanıtını reddeder", async () => {
        mockDeleteSuccess();

        await expect(
            updateLocation(
                location.id,
                updateInput,
            ),
        ).rejects.toMatchObject({
            status: 502,
        });
    });
});

describe("deleteLocation", () => {
    it("doğru endpoint'e DELETE isteği gönderir", async () => {
        mockDeleteSuccess();

        await deleteLocation(location.id);

        expect(fetchMock).toHaveBeenCalledWith(
            `${BASE_URL}/${location.id}`,
            expect.objectContaining({
                method: "DELETE",
                credentials: "same-origin",
                cache: "no-store",
                redirect: "error",
            }),
        );
    });

    it("204 yanıtında undefined döndürür", async () => {
        mockDeleteSuccess();

        await expect(
            deleteLocation(location.id),
        ).resolves.toBeUndefined();
    });

    it("başarılı DELETE response'unu JSON olarak okumaz", async () => {
        const response = new Response(
            null,
            { status: 204 },
        );

        const jsonSpy = vi.spyOn(
            response,
            "json",
        );

        fetchMock.mockResolvedValueOnce(response);

        await deleteLocation(location.id);

        expect(jsonSpy).not.toHaveBeenCalled();
    });

    it("request body ve Content-Type göndermez", async () => {
        mockDeleteSuccess();

        await deleteLocation(location.id);

        const options = fetchMock.mock.calls[0][1];

        expect(options?.body).toBeUndefined();

        const headers = new Headers(options?.headers);

        expect(headers.has("Content-Type")).toBe(false);
    });

    it("AbortSignal değerini fetch'e aktarır", async () => {
        const controller = new AbortController();

        mockDeleteSuccess();

        await deleteLocation(
            location.id,
            controller.signal,
        );

        expect(fetchMock).toHaveBeenCalledWith(
            `${BASE_URL}/${location.id}`,
            expect.objectContaining({
                signal: controller.signal,
            }),
        );
    });

    it.each([200, 201, 202, 205, 206])(
        "beklenmeyen başarılı %i durum kodunu reddeder",
        async (status) => {
            fetchMock.mockResolvedValueOnce(
                new Response(null, { status }),
            );

            await expect(
                deleteLocation(location.id),
            ).rejects.toMatchObject({
                status: 502,
            });
        },
    );

    it("silme çakışmasında 409 durumunu korur", async () => {
        mockResponse({
            message: "Foreign key constraint failed",
        }, 409);

        await expect(
            deleteLocation(location.id),
        ).rejects.toMatchObject({
            status: 409,
            message: getLocationErrorMessage(409),
        });
    });
});

describe("location ID validation", () => {
    const operations = [
        {
            name: "GET detail",
            execute: (id: string) =>
                fetchLocationById(id),
        },
        {
            name: "PATCH",
            execute: (id: string) =>
                updateLocation(id, updateInput),
        },
        {
            name: "DELETE",
            execute: (id: string) =>
                deleteLocation(id),
        },
    ];

    describe.each(operations)(
        "$name",
        ({ execute }) => {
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
                "geçersiz ID değerini reddeder: %j",
                async (id) => {
                    await expect(
                        execute(id),
                    ).rejects.toMatchObject({
                        name: "LocationApiError",
                        status: 400,
                    });

                    expect(fetchMock)
                        .not.toHaveBeenCalled();
                },
            );
        },
    );
});

describe("shared API error handling", () => {
    const operations = [
        {
            name: "GET list",
            execute: () => fetchLocations(),
        },
        {
            name: "GET detail",
            execute: () =>
                fetchLocationById(location.id),
        },
        {
            name: "POST",
            execute: () =>
                createLocation(createInput),
        },
        {
            name: "PATCH",
            execute: () =>
                updateLocation(
                    location.id,
                    updateInput,
                ),
        },
        {
            name: "DELETE",
            execute: () =>
                deleteLocation(location.id),
        },
    ];

    describe.each(operations)(
        "$name",
        ({ execute }) => {
            it.each([
                400,
                401,
                403,
                404,
                409,
                413,
                415,
                429,
                500,
                502,
                503,
            ])(
                "%i durum kodunda güvenli hata mesajı döndürür",
                async (status) => {
                    mockResponse({
                        message: "Sensitive backend error",
                        stack: "Internal stack trace",
                    }, status);

                    await expect(
                        execute(),
                    ).rejects.toMatchObject({
                        name: "LocationApiError",
                        status,
                        message:
                            getLocationErrorMessage(status),
                    });
                },
            );

            it("ağ bağlantısı hatasında status 0 döndürür", async () => {
                fetchMock.mockRejectedValueOnce(
                    new Error("ECONNREFUSED"),
                );

                await expect(
                    execute(),
                ).rejects.toMatchObject({
                    name: "LocationApiError",
                    status: 0,
                    message:
                        getLocationErrorMessage(0),
                });
            });

            it("başarısız isteği otomatik olarak tekrarlamaz", async () => {
                fetchMock.mockRejectedValueOnce(
                    new Error("Connection lost"),
                );

                await expect(
                    execute(),
                ).rejects.toBeInstanceOf(
                    LocationApiError,
                );

                expect(fetchMock)
                    .toHaveBeenCalledTimes(1);
            });

            it("JSON olmayan hata response'unu güvenli şekilde işler", async () => {
                fetchMock.mockResolvedValueOnce(
                    new Response(
                        "<html>Internal Error</html>",
                        { status: 502 },
                    ),
                );

                await expect(
                    execute(),
                ).rejects.toMatchObject({
                    status: 502,
                    message:
                        getLocationErrorMessage(502),
                });
            });

            it("AbortError değerini değiştirmeden iletir", async () => {
                const error = new DOMException(
                    "Request aborted",
                    "AbortError",
                );

                fetchMock.mockRejectedValueOnce(error);

                await expect(
                    execute(),
                ).rejects.toBe(error);
            });
        },
    );

    it("iptal edilmiş signal durumunda orijinal hatayı korur", async () => {
        const controller = new AbortController();

        const error = new Error(
            "Custom abort reason",
        );

        controller.abort(error);

        fetchMock.mockRejectedValueOnce(error);

        await expect(
            fetchLocations({}, controller.signal),
        ).rejects.toBe(error);
    });

    it("LocationApiError sınıfını kullanır", async () => {
        mockResponse(
            { message: "Unauthorized" },
            401,
        );

        await expect(
            fetchLocations(),
        ).rejects.toBeInstanceOf(
            LocationApiError,
        );
    });
});

describe("shared response validation", () => {
    const operations = [
        {
            name: "GET list",
            status: 200,
            execute: () => fetchLocations(),
        },
        {
            name: "GET detail",
            status: 200,
            execute: () =>
                fetchLocationById(location.id),
        },
        {
            name: "POST",
            status: 201,
            execute: () =>
                createLocation(createInput),
        },
        {
            name: "PATCH",
            status: 200,
            execute: () =>
                updateLocation(
                    location.id,
                    updateInput,
                ),
        },
    ];

    describe.each(operations)(
        "$name",
        ({ status, execute }) => {
            it("geçersiz JSON response'unu reddeder", async () => {
                fetchMock.mockResolvedValueOnce(
                    new Response(
                        "invalid-json",
                        { status },
                    ),
                );

                await expect(
                    execute(),
                ).rejects.toMatchObject({
                    name: "LocationApiError",
                    status: 502,
                });
            });

            it("response okuma sırasında oluşan AbortError değerini korur", async () => {
                const response = Response.json(
                    {},
                    { status },
                );

                const error = new DOMException(
                    "Request aborted",
                    "AbortError",
                );

                vi.spyOn(response, "json")
                    .mockRejectedValueOnce(error);

                fetchMock.mockResolvedValueOnce(
                    response,
                );

                await expect(
                    execute(),
                ).rejects.toBe(error);
            });
        },
    );

    const singleLocationOperations = [
        {
            name: "GET detail",
            status: 200,
            execute: () =>
                fetchLocationById(location.id),
        },
        {
            name: "POST",
            status: 201,
            execute: () =>
                createLocation(createInput),
        },
        {
            name: "PATCH",
            status: 200,
            execute: () =>
                updateLocation(
                    location.id,
                    updateInput,
                ),
        },
    ];

    describe.each(singleLocationOperations)(
        "$name location response",
        ({ status, execute }) => {
            it.each([
                { body: null },
                { body: {} },
                { body: [] },
                {
                    body: {
                        ...location,
                        id: "",
                    },
                },
                {
                    body: {
                        ...location,
                        type: "INVALID",
                    },
                },
                {
                    body: {
                        ...location,
                        isActive: "true",
                    },
                },
            ])(
                "geçersiz lokasyon response'unu reddeder: %j",
                async ({ body }) => {
                    mockResponse(body, status);

                    await expect(
                        execute(),
                    ).rejects.toMatchObject({
                        status: 502,
                    });
                },
            );
        },
    );
});