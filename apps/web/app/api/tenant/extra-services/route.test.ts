import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import { GET, POST } from "./route";

const { cookieGet } = vi.hoisted(() => ({
    cookieGet: vi.fn(),
}));

vi.mock("next/headers", () => ({
    cookies: async () => ({
        get: cookieGet,
    }),
}));

const fetchMock = vi.fn<typeof fetch>();

const ACCESS_TOKEN = "test-tenant-access-token";

const FRONTEND_URL =
    "http://localhost:3000/api/tenant/extra-services";

const BACKEND_URL =
    "http://localhost:3001";

const validInput = {
    name: "GPS",
    description: "Navigasyon cihazı",
    pricingType: "PER_DAY",
    price: "250.00",
    currency: "TRY",
    maxQuantity: 2,
    isActive: true,
};

const validExtraService = {
    id: "service-123",
    ...validInput,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
};

const validListResponse = {
    items: [validExtraService],
    pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
    },
};

function createGetRequest(
    query = "",
): Request {
    return new Request(
        `${FRONTEND_URL}${query}`,
        {
            method: "GET",
        },
    );
}

function createPostRequest(
    body: unknown = validInput,
): Request {
    return new Request(
        FRONTEND_URL,
        {
            method: "POST",
            headers: {
                Origin: "http://localhost:3000",
                "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
        },
    );
}

function getBackendRequest() {
    const [url, init] =
        fetchMock.mock.calls[0];

    return {
        url: new URL(String(url)),
        init,
        headers: new Headers(init?.headers),
    };
}

async function expectSafeError(
    response: Response,
    status: number,
) {
    expect(response.status).toBe(status);

    expect(
        response.headers.get("Cache-Control"),
    ).toBe("no-store");

    const data = await response.json();

    expect(data).toEqual({
        message: expect.any(String),
    });

    expect(JSON.stringify(data))
        .not.toContain("secret-backend-error");

    expect(JSON.stringify(data))
        .not.toContain(ACCESS_TOKEN);
}

beforeEach(() => {
    cookieGet.mockReset();

    cookieGet.mockReturnValue({
        value: ACCESS_TOKEN,
    });

    fetchMock.mockReset();

    vi.stubGlobal("fetch", fetchMock);

    vi.stubEnv(
        "API_INTERNAL_URL",
        BACKEND_URL,
    );
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe("GET /api/tenant/extra-services", () => {
    describe("authentication", () => {
        it.each([
            undefined,
            { value: "" },
        ])(
            "access token bulunmadığında 401 döndürür",
            async (cookie) => {
                cookieGet.mockReturnValue(cookie);

                const response = await GET(
                    createGetRequest(),
                );

                await expectSafeError(
                    response,
                    401,
                );

                expect(fetchMock)
                    .not.toHaveBeenCalled();
            },
        );

        it("doğru cookie ismini kullanır", async () => {
            fetchMock.mockResolvedValue(
                Response.json(validListResponse),
            );

            await GET(createGetRequest());

            expect(cookieGet)
                .toHaveBeenCalledWith(
                    "rentacar_tenant_access",
                );
        });
    });

    describe("backend request", () => {
        it("doğru endpoint'e GET isteği gönderir", async () => {
            fetchMock.mockResolvedValue(
                Response.json(validListResponse),
            );

            await GET(createGetRequest());

            const { url, init } =
                getBackendRequest();

            expect(url.toString()).toBe(
                `${BACKEND_URL}/tenant/extra-services`,
            );

            expect(init?.method)
                .toBe("GET");
        });

        it("Authorization header içerisinde access token gönderir", async () => {
            fetchMock.mockResolvedValue(
                Response.json(validListResponse),
            );

            await GET(createGetRequest());

            expect(
                getBackendRequest().headers.get(
                    "Authorization",
                ),
            ).toBe(`Bearer ${ACCESS_TOKEN}`);
        });

        it("cache, redirect ve timeout ayarlarını uygular", async () => {
            fetchMock.mockResolvedValue(
                Response.json(validListResponse),
            );

            await GET(createGetRequest());

            const { init } = getBackendRequest();

            expect(init?.cache).toBe("no-store");
            expect(init?.redirect).toBe("error");
            expect(init?.signal)
                .toBeInstanceOf(AbortSignal);
        });

        it("API_INTERNAL_URL değerini kullanır", async () => {
            vi.stubEnv(
                "API_INTERNAL_URL",
                "http://backend:8080",
            );

            fetchMock.mockResolvedValue(
                Response.json(validListResponse),
            );

            await GET(createGetRequest());

            expect(
                getBackendRequest().url.origin,
            ).toBe("http://backend:8080");
        });

        it("geçersiz backend URL'sinde 502 döndürür", async () => {
            vi.stubEnv(
                "API_INTERNAL_URL",
                "invalid-url",
            );

            await expectSafeError(
                await GET(createGetRequest()),
                502,
            );

            expect(fetchMock)
                .not.toHaveBeenCalled();
        });
    });

    describe("query parameters", () => {
        it.each([
            ["page", "2"],
            ["limit", "20"],
            ["search", "Bebek Koltuğu"],
            ["pricingType", "PER_DAY"],
            ["pricingType", "FIXED"],
            ["currency", "EUR"],
            ["isActive", "true"],
            ["isActive", "false"],
            ["sortBy", "price"],
            ["sortOrder", "asc"],
        ])(
            "izin verilen %s parametresini aktarır",
            async (key, value) => {
                fetchMock.mockResolvedValue(
                    Response.json(validListResponse),
                );

                const params =
                    new URLSearchParams({
                        [key]: value,
                    });

                await GET(
                    createGetRequest(
                        `?${params.toString()}`,
                    ),
                );

                expect(
                    getBackendRequest()
                        .url.searchParams.get(key),
                ).toBe(value);
            },
        );

        it.each([
            "tenantId",
            "deletedAt",
            "includeDeleted",
            "accessToken",
            "unknownParam",
        ])(
            "izin verilmeyen %s parametresini aktarmaz",
            async (key) => {
                fetchMock.mockResolvedValue(
                    Response.json(validListResponse),
                );

                await GET(
                    createGetRequest(
                        `?${key}=unexpected`,
                    ),
                );

                expect(
                    getBackendRequest()
                        .url.searchParams.has(key),
                ).toBe(false);
            },
        );

        it.each([
            "page",
            "limit",
            "search",
            "pricingType",
            "currency",
            "isActive",
            "sortBy",
            "sortOrder",
        ])(
            "tekrarlanan %s parametresini reddeder",
            async (key) => {
                const response = await GET(
                    createGetRequest(
                        `?${key}=1&${key}=2`,
                    ),
                );

                await expectSafeError(
                    response,
                    400,
                );

                expect(fetchMock)
                    .not.toHaveBeenCalled();
            },
        );

        it("tenantId parametresini kaldırırken geçerli filtreleri korur", async () => {
            fetchMock.mockResolvedValue(
                Response.json(validListResponse),
            );

            await GET(
                createGetRequest(
                    "?tenantId=other-tenant&currency=TRY&isActive=false",
                ),
            );

            const params =
                getBackendRequest().url.searchParams;

            expect(params.has("tenantId"))
                .toBe(false);

            expect(params.get("currency"))
                .toBe("TRY");

            expect(params.get("isActive"))
                .toBe("false");
        });
    });

    describe("successful responses", () => {
        it("geçerli listeyi 200 ile döndürür", async () => {
            fetchMock.mockResolvedValue(
                Response.json(validListResponse),
            );

            const response = await GET(
                createGetRequest(),
            );

            expect(response.status).toBe(200);

            expect(
                response.headers.get("Cache-Control"),
            ).toBe("no-store");

            expect(await response.json())
                .toEqual(validListResponse);
        });

        it("boş listeyi destekler", async () => {
            const data = {
                items: [],
                pagination: {
                    page: 1,
                    limit: 20,
                    total: 0,
                    totalPages: 0,
                },
            };

            fetchMock.mockResolvedValue(
                Response.json(data),
            );

            const response = await GET(
                createGetRequest(),
            );

            expect(response.status).toBe(200);
            expect(await response.json())
                .toEqual(data);
        });

        it("hassas veya fazladan response alanlarını temizler", async () => {
            fetchMock.mockResolvedValue(
                Response.json({
                    ...validListResponse,
                    accessToken: ACCESS_TOKEN,
                    items: [
                        {
                            ...validExtraService,
                            tenantId: "tenant-123",
                            deletedAt: null,
                        },
                    ],
                    pagination: {
                        ...validListResponse.pagination,
                        unknownField: true,
                    },
                }),
            );

            const response = await GET(
                createGetRequest(),
            );

            expect(await response.json())
                .toEqual(validListResponse);
        });
    });

    describe("invalid backend responses", () => {
        it.each([
            null,
            {},
            { items: null },
            { items: [], pagination: null },
            {
                ...validListResponse,
                items: [
                    {
                        ...validExtraService,
                        price: 250,
                    },
                ],
            },
            {
                ...validListResponse,
                items: [
                    {
                        ...validExtraService,
                        currency: "INVALID",
                    },
                ],
            },
        ])(
            "geçersiz backend response'unu reddeder",
            async (body) => {
                fetchMock.mockResolvedValue(
                    Response.json(body),
                );

                await expectSafeError(
                    await GET(createGetRequest()),
                    502,
                );
            },
        );

        it.each([
            201,
            202,
            206,
        ])(
            "beklenmeyen başarılı %s durumunu reddeder",
            async (status) => {
                fetchMock.mockResolvedValue(
                    Response.json(
                        validListResponse,
                        { status },
                    ),
                );

                await expectSafeError(
                    await GET(createGetRequest()),
                    502,
                );
            },
        );

        it("204 response'unu reddeder", async () => {
            fetchMock.mockResolvedValue(
                new Response(null, {
                    status: 204,
                }),
            );

            await expectSafeError(
                await GET(createGetRequest()),
                502,
            );
        });

        it("JSON olmayan response'u reddeder", async () => {
            fetchMock.mockResolvedValue(
                new Response("invalid-json"),
            );

            await expectSafeError(
                await GET(createGetRequest()),
                502,
            );
        });
    });

    describe("error handling", () => {
        it.each([
            400,
            401,
            403,
            404,
        ])(
            "%s hatasını güvenli mesajla döndürür",
            async (status) => {
                fetchMock.mockResolvedValue(
                    Response.json(
                        {
                            message:
                                "secret-backend-error",
                        },
                        { status },
                    ),
                );

                await expectSafeError(
                    await GET(createGetRequest()),
                    status,
                );
            },
        );

        it.each([
            409,
            422,
            429,
            500,
            503,
            504,
        ])(
            "beklenmeyen %s hatasını 502 olarak döndürür",
            async (status) => {
                fetchMock.mockResolvedValue(
                    Response.json(
                        {
                            message:
                                "secret-backend-error",
                        },
                        { status },
                    ),
                );

                await expectSafeError(
                    await GET(createGetRequest()),
                    502,
                );
            },
        );

        it("bağlantı hatasında 502 döndürür", async () => {
            fetchMock.mockRejectedValue(
                new Error("secret-backend-error"),
            );

            await expectSafeError(
                await GET(createGetRequest()),
                502,
            );
        });
    });
});

describe("POST /api/tenant/extra-services", () => {
    it("access token yoksa 401 döndürür", async () => {
        cookieGet.mockReturnValue(undefined);

        await expectSafeError(
            await POST(createPostRequest()),
            401,
        );

        expect(fetchMock)
            .not.toHaveBeenCalled();
    });

    it.each([
        "",
        "null",
        "https://evil.example.com",
        "http://localhost:4000",
    ])(
        "geçersiz origin'i reddeder: %j",
        async (origin) => {
            const request = new Request(
                FRONTEND_URL,
                {
                    method: "POST",
                    headers: {
                        Origin: origin,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(validInput),
                },
            );

            await expectSafeError(
                await POST(request),
                403,
            );

            expect(fetchMock)
                .not.toHaveBeenCalled();
        },
    );

    it("Origin bulunmadığında isteği reddeder", async () => {
        const request = new Request(
            FRONTEND_URL,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(validInput),
            },
        );

        await expectSafeError(
            await POST(request),
            403,
        );
    });

    it.each([
        "text/plain",
        "multipart/form-data",
        "application/xml",
    ])(
        "geçersiz content type için 415 döndürür",
        async (contentType) => {
            const request = new Request(
                FRONTEND_URL,
                {
                    method: "POST",
                    headers: {
                        Origin: "http://localhost:3000",
                        "Content-Type": contentType,
                    },
                    body: JSON.stringify(validInput),
                },
            );

            await expectSafeError(
                await POST(request),
                415,
            );
        },
    );

    it("geçersiz JSON için 400 döndürür", async () => {
        const request = new Request(
            FRONTEND_URL,
            {
                method: "POST",
                headers: {
                    Origin: "http://localhost:3000",
                    "Content-Type": "application/json",
                },
                body: "{invalid-json",
            },
        );

        await expectSafeError(
            await POST(request),
            400,
        );

        expect(fetchMock)
            .not.toHaveBeenCalled();
    });

    it("boyut sınırını aşan body için 413 döndürür", async () => {
        await expectSafeError(
            await POST(
                createPostRequest({
                    ...validInput,
                    description: "a".repeat(16384),
                }),
            ),
            413,
        );

        expect(fetchMock)
            .not.toHaveBeenCalled();
    });

    it.each([
        null,
        {},
        {
            ...validInput,
            tenantId: "other-tenant",
        },
        {
            ...validInput,
            price: 250,
        },
        {
            ...validInput,
            price: "-1.00",
        },
        {
            ...validInput,
            maxQuantity: 0,
        },
        {
            ...validInput,
            currency: "INVALID",
        },
    ])(
        "geçersiz oluşturma isteğini reddeder",
        async (body) => {
            await expectSafeError(
                await POST(
                    createPostRequest(body),
                ),
                400,
            );

            expect(fetchMock)
                .not.toHaveBeenCalled();
        },
    );

    it("doğru endpoint'e POST gönderir", async () => {
        fetchMock.mockResolvedValue(
            Response.json(
                validExtraService,
                { status: 201 },
            ),
        );

        await POST(createPostRequest());

        const {
            url,
            init,
            headers,
        } = getBackendRequest();

        expect(url.toString()).toBe(
            `${BACKEND_URL}/tenant/extra-services`,
        );

        expect(init?.method).toBe("POST");

        expect(headers.get("Authorization"))
            .toBe(`Bearer ${ACCESS_TOKEN}`);

        expect(headers.get("Content-Type"))
            .toBe("application/json");

        expect(init?.cache).toBe("no-store");
        expect(init?.redirect).toBe("error");

        expect(init?.signal)
            .toBeInstanceOf(AbortSignal);

        expect(
            JSON.parse(String(init?.body)),
        ).toEqual(validInput);
    });

    it("false aktiflik değerini backend'e gönderir", async () => {
        fetchMock.mockResolvedValue(
            Response.json(
                {
                    ...validExtraService,
                    isActive: false,
                },
                { status: 201 },
            ),
        );

        await POST(
            createPostRequest({
                ...validInput,
                isActive: false,
            }),
        );

        expect(
            JSON.parse(
                String(
                    getBackendRequest().init?.body,
                ),
            ).isActive,
        ).toBe(false);
    });

    it("başarılı response'u 201 ile döndürür", async () => {
        fetchMock.mockResolvedValue(
            Response.json(
                validExtraService,
                { status: 201 },
            ),
        );

        const response = await POST(
            createPostRequest(),
        );

        expect(response.status).toBe(201);

        expect(
            response.headers.get("Cache-Control"),
        ).toBe("no-store");

        expect(await response.json())
            .toEqual(validExtraService);
    });

    it("response içerisindeki fazladan alanları temizler", async () => {
        fetchMock.mockResolvedValue(
            Response.json(
                {
                    ...validExtraService,
                    tenantId: "tenant-123",
                    accessToken: ACCESS_TOKEN,
                },
                { status: 201 },
            ),
        );

        const response = await POST(
            createPostRequest(),
        );

        expect(await response.json())
            .toEqual(validExtraService);
    });

    it.each([
        200,
        202,
        206,
    ])(
        "beklenmeyen başarılı %s durumunu reddeder",
        async (status) => {
            fetchMock.mockResolvedValue(
                Response.json(
                    validExtraService,
                    { status },
                ),
            );

            await expectSafeError(
                await POST(createPostRequest()),
                502,
            );
        },
    );

    it("geçersiz backend response'unu reddeder", async () => {
        fetchMock.mockResolvedValue(
            Response.json(
                {
                    ...validExtraService,
                    price: 250,
                },
                { status: 201 },
            ),
        );

        await expectSafeError(
            await POST(createPostRequest()),
            502,
        );
    });

    it("JSON olmayan başarılı response'u reddeder", async () => {
        fetchMock.mockResolvedValue(
            new Response("invalid-json", {
                status: 201,
            }),
        );

        await expectSafeError(
            await POST(createPostRequest()),
            502,
        );
    });

    it.each([
        400,
        401,
        403,
        409,
    ])(
        "%s durumunu güvenli mesajla döndürür",
        async (status) => {
            fetchMock.mockResolvedValue(
                Response.json(
                    {
                        message:
                            "secret-backend-error",
                    },
                    { status },
                ),
            );

            await expectSafeError(
                await POST(createPostRequest()),
                status,
            );
        },
    );

    it.each([
        422,
        429,
        500,
        503,
    ])(
        "beklenmeyen %s hatasını 502 olarak döndürür",
        async (status) => {
            fetchMock.mockResolvedValue(
                Response.json(
                    {
                        message:
                            "secret-backend-error",
                    },
                    { status },
                ),
            );

            await expectSafeError(
                await POST(createPostRequest()),
                502,
            );
        },
    );

    it("bağlantı hatasında güvenli 502 döndürür", async () => {
        fetchMock.mockRejectedValue(
            new Error("secret-backend-error"),
        );

        await expectSafeError(
            await POST(createPostRequest()),
            502,
        );
    });
});