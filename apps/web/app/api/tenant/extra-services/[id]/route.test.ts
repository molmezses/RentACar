import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import {
    GET,
    PATCH,
    DELETE,
} from "./route";

const { cookieGet } = vi.hoisted(() => ({
    cookieGet: vi.fn(),
}));

vi.mock("next/headers", () => ({
    cookies: async () => ({
        get: cookieGet,
    }),
}));

const fetchMock = vi.fn<typeof fetch>();

const ACCESS_TOKEN =
    "test-tenant-access-token";

const SERVICE_ID = "service-123";

const FRONTEND_URL =
    `http://localhost:3000/api/tenant/extra-services/${SERVICE_ID}`;

const BACKEND_URL =
    "http://localhost:3001";

const validExtraService = {
    id: SERVICE_ID,
    name: "GPS",
    description: "Navigasyon cihazı",
    pricingType: "PER_DAY",
    price: "250.00",
    currency: "TRY",
    maxQuantity: 2,
    isActive: true,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
};

const validPatchInput = {
    price: "350.00",
    isActive: false,
};

const updatedExtraService = {
    ...validExtraService,
    ...validPatchInput,
};

type Method = "GET" | "PATCH" | "DELETE";

const handlers = {
    GET,
    PATCH,
    DELETE,
};

function createContext(
    id = SERVICE_ID,
) {
    return {
        params: Promise.resolve({ id }),
    };
}

function createRequest(
    method: Method,
    body: unknown = validPatchInput,
    headers: HeadersInit = {
        Origin: "http://localhost:3000",
        "Content-Type": "application/json",
    },
): Request {
    return new Request(
        FRONTEND_URL,
        {
            method,
            headers,
            body:
                method === "PATCH"
                    ? JSON.stringify(body)
                    : undefined,
        },
    );
}

function mockSuccessfulResponse(
    method: Method,
) {
    if (method === "DELETE") {
        fetchMock.mockResolvedValue(
            new Response(null, {
                status: 204,
            }),
        );

        return;
    }

    fetchMock.mockResolvedValue(
        Response.json(
            method === "PATCH"
                ? updatedExtraService
                : validExtraService,
            { status: 200 },
        ),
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
    expect(response.status)
        .toBe(status);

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

describe.each([
    "GET",
    "PATCH",
    "DELETE",
] as const)(
    "%s /api/tenant/extra-services/[id] common behavior",
    (method) => {
        const handler = handlers[method];

        it.each([
            undefined,
            { value: "" },
        ])(
            "access token yoksa 401 döndürür",
            async (cookie) => {
                cookieGet.mockReturnValue(cookie);

                const response = await handler(
                    createRequest(method),
                    createContext(),
                );

                await expectSafeError(
                    response,
                    401,
                );

                expect(fetchMock)
                    .not.toHaveBeenCalled();
            },
        );

        it("doğru access token cookie'sini okur", async () => {
            mockSuccessfulResponse(method);

            await handler(
                createRequest(method),
                createContext(),
            );

            expect(cookieGet)
                .toHaveBeenCalledWith(
                    "rentacar_tenant_access",
                );
        });

        it.each([
            "",
            " ",
            "../service",
            "service/123",
            "service\\123",
            "service?test=1",
            "service#123",
            "service%2F123",
            "service@123",
            "service\n",
            "🚗",
            "a".repeat(129),
        ])(
            "geçersiz ID değerini reddeder: %j",
            async (id) => {
                const response = await handler(
                    createRequest(method),
                    createContext(id),
                );

                await expectSafeError(
                    response,
                    400,
                );

                expect(fetchMock)
                    .not.toHaveBeenCalled();
            },
        );

        it("doğru backend endpoint'ine istek gönderir", async () => {
            mockSuccessfulResponse(method);

            await handler(
                createRequest(method),
                createContext(),
            );

            const request =
                getBackendRequest();

            expect(request.url.toString())
                .toBe(
                    `${BACKEND_URL}/tenant/extra-services/${SERVICE_ID}`,
                );

            expect(request.init?.method)
                .toBe(method);
        });

        it("Authorization header içerisinde access token gönderir", async () => {
            mockSuccessfulResponse(method);

            await handler(
                createRequest(method),
                createContext(),
            );

            expect(
                getBackendRequest().headers.get(
                    "Authorization",
                ),
            ).toBe(`Bearer ${ACCESS_TOKEN}`);
        });

        it("cache, timeout ve redirect ayarlarını uygular", async () => {
            mockSuccessfulResponse(method);

            await handler(
                createRequest(method),
                createContext(),
            );

            const { init } =
                getBackendRequest();

            expect(init?.cache)
                .toBe("no-store");

            expect(init?.redirect)
                .toBe("error");

            expect(init?.signal)
                .toBeInstanceOf(AbortSignal);
        });

        it("API_INTERNAL_URL değerini kullanır", async () => {
            vi.stubEnv(
                "API_INTERNAL_URL",
                "http://backend:8080",
            );

            mockSuccessfulResponse(method);

            await handler(
                createRequest(method),
                createContext(),
            );

            expect(
                getBackendRequest().url.origin,
            ).toBe("http://backend:8080");
        });

        it("geçersiz backend URL'sinde güvenli 502 döndürür", async () => {
            vi.stubEnv(
                "API_INTERNAL_URL",
                "invalid-url",
            );

            await expectSafeError(
                await handler(
                    createRequest(method),
                    createContext(),
                ),
                502,
            );

            expect(fetchMock)
                .not.toHaveBeenCalled();
        });

        it.each([
            400,
            401,
            403,
            404,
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
                    await handler(
                        createRequest(method),
                        createContext(),
                    ),
                    status,
                );
            },
        );

        it.each([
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
                    await handler(
                        createRequest(method),
                        createContext(),
                    ),
                    502,
                );
            },
        );

        it("bağlantı hatasında güvenli 502 döndürür", async () => {
            fetchMock.mockRejectedValue(
                new Error("secret-backend-error"),
            );

            await expectSafeError(
                await handler(
                    createRequest(method),
                    createContext(),
                ),
                502,
            );
        });

        it("timeout hatasında güvenli 502 döndürür", async () => {
            fetchMock.mockRejectedValue(
                new DOMException(
                    "Request timeout",
                    "TimeoutError",
                ),
            );

            await expectSafeError(
                await handler(
                    createRequest(method),
                    createContext(),
                ),
                502,
            );
        });
    },
);

describe("GET /api/tenant/extra-services/[id]", () => {
    it("geçerli tekil response'u 200 ile döndürür", async () => {
        fetchMock.mockResolvedValue(
            Response.json(validExtraService),
        );

        const response = await GET(
            createRequest("GET"),
            createContext(),
        );

        expect(response.status)
            .toBe(200);

        expect(await response.json())
            .toEqual(validExtraService);

        expect(
            response.headers.get("Cache-Control"),
        ).toBe("no-store");
    });

    it("response içerisindeki fazladan alanları temizler", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                ...validExtraService,
                tenantId: "tenant-123",
                deletedAt: null,
                accessToken: ACCESS_TOKEN,
            }),
        );

        const response = await GET(
            createRequest("GET"),
            createContext(),
        );

        expect(await response.json())
            .toEqual(validExtraService);
    });

    it("farklı ID içeren backend response'unu reddeder", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                ...validExtraService,
                id: "different-service",
            }),
        );

        await expectSafeError(
            await GET(
                createRequest("GET"),
                createContext(),
            ),
            502,
        );
    });

    it.each([
        null,
        {},
        {
            ...validExtraService,
            price: 250,
        },
        {
            ...validExtraService,
            pricingType: "INVALID",
        },
        {
            ...validExtraService,
            maxQuantity: 0,
        },
    ])(
        "geçersiz backend response'unu reddeder",
        async (body) => {
            fetchMock.mockResolvedValue(
                Response.json(body),
            );

            await expectSafeError(
                await GET(
                    createRequest("GET"),
                    createContext(),
                ),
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
                    validExtraService,
                    { status },
                ),
            );

            await expectSafeError(
                await GET(
                    createRequest("GET"),
                    createContext(),
                ),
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
            await GET(
                createRequest("GET"),
                createContext(),
            ),
            502,
        );
    });

    it("JSON olmayan response'u reddeder", async () => {
        fetchMock.mockResolvedValue(
            new Response("invalid-json"),
        );

        await expectSafeError(
            await GET(
                createRequest("GET"),
                createContext(),
            ),
            502,
        );
    });

    it("beklenmeyen 409 hatasını 502 olarak döndürür", async () => {
        fetchMock.mockResolvedValue(
            Response.json(
                {
                    message: "secret-backend-error",
                },
                { status: 409 },
            ),
        );

        await expectSafeError(
            await GET(
                createRequest("GET"),
                createContext(),
            ),
            502,
        );
    });
});

describe.each([
    "PATCH",
    "DELETE",
] as const)(
    "%s request origin security",
    (method) => {
        const handler = handlers[method];

        it.each([
            "",
            "null",
            "https://evil.example.com",
            "http://localhost:4000",
            "https://localhost:3000",
        ])(
            "geçersiz origin'i reddeder: %j",
            async (origin) => {
                const request = createRequest(
                    method,
                    validPatchInput,
                    {
                        Origin: origin,
                        "Content-Type": "application/json",
                    },
                );

                await expectSafeError(
                    await handler(
                        request,
                        createContext(),
                    ),
                    403,
                );

                expect(fetchMock)
                    .not.toHaveBeenCalled();
            },
        );

        it("Origin bulunmadığında isteği reddeder", async () => {
            const request = createRequest(
                method,
                validPatchInput,
                {
                    "Content-Type": "application/json",
                },
            );

            await expectSafeError(
                await handler(
                    request,
                    createContext(),
                ),
                403,
            );

            expect(fetchMock)
                .not.toHaveBeenCalled();
        });

        it("409 backend hatasını güvenli mesajla döndürür", async () => {
            fetchMock.mockResolvedValue(
                Response.json(
                    {
                        message: "secret-backend-error",
                    },
                    { status: 409 },
                ),
            );

            await expectSafeError(
                await handler(
                    createRequest(method),
                    createContext(),
                ),
                409,
            );
        });
    },
);

describe("PATCH /api/tenant/extra-services/[id]", () => {
    it.each([
        "text/plain",
        "text/html",
        "multipart/form-data",
        "application/xml",
    ])(
        "geçersiz content type değerini reddeder: %s",
        async (contentType) => {
            const request = createRequest(
                "PATCH",
                validPatchInput,
                {
                    Origin: "http://localhost:3000",
                    "Content-Type": contentType,
                },
            );

            await expectSafeError(
                await PATCH(
                    request,
                    createContext(),
                ),
                415,
            );

            expect(fetchMock)
                .not.toHaveBeenCalled();
        },
    );

    it("geçersiz JSON isteğini reddeder", async () => {
        const request = new Request(
            FRONTEND_URL,
            {
                method: "PATCH",
                headers: {
                    Origin: "http://localhost:3000",
                    "Content-Type": "application/json",
                },
                body: "{invalid-json",
            },
        );

        await expectSafeError(
            await PATCH(
                request,
                createContext(),
            ),
            400,
        );

        expect(fetchMock)
            .not.toHaveBeenCalled();
    });

    it("boyut sınırını aşan body için 413 döndürür", async () => {
        const request = createRequest(
            "PATCH",
            {
                description: "a".repeat(16384),
            },
        );

        await expectSafeError(
            await PATCH(
                request,
                createContext(),
            ),
            413,
        );

        expect(fetchMock)
            .not.toHaveBeenCalled();
    });

    it.each([
        null,
        {},
        { id: "other-service" },
        { tenantId: "other-tenant" },
        { deletedAt: null },
        { createdAt: "invalid" },
        { name: "" },
        { description: 123 },
        { pricingType: "INVALID" },
        { price: 250 },
        { price: "-1.00" },
        { price: "1.001" },
        { currency: "GBP" },
        { maxQuantity: 0 },
        { maxQuantity: 1.5 },
        { isActive: "false" },
    ])(
        "geçersiz PATCH isteğini reddeder: %j",
        async (body) => {
            await expectSafeError(
                await PATCH(
                    createRequest(
                        "PATCH",
                        body,
                    ),
                    createContext(),
                ),
                400,
            );

            expect(fetchMock)
                .not.toHaveBeenCalled();
        },
    );

    it.each([
        { name: "Yeni GPS" },
        { description: null },
        { pricingType: "FIXED" },
        { price: "350.00" },
        { currency: "EUR" },
        { maxQuantity: 5 },
        { isActive: false },
        { isActive: true },
    ])(
        "yalnızca gönderilen alanı backend'e aktarır: %j",
        async (body) => {
            fetchMock.mockResolvedValue(
                Response.json({
                    ...validExtraService,
                    ...body,
                }),
            );

            const response = await PATCH(
                createRequest("PATCH", body),
                createContext(),
            );

            expect(response.status).toBe(200);

            expect(
                JSON.parse(
                    String(
                        getBackendRequest().init?.body,
                    ),
                ),
            ).toEqual(body);
        },
    );

    it("birden fazla güncellenen alanı aktarır", async () => {
        mockSuccessfulResponse("PATCH");

        await PATCH(
            createRequest("PATCH"),
            createContext(),
        );

        const { init, headers } =
            getBackendRequest();

        expect(
            JSON.parse(
                String(init?.body),
            ),
        ).toEqual(validPatchInput);

        expect(
            headers.get("Content-Type"),
        ).toBe("application/json");
    });

    it("başarılı PATCH response'unu 200 ile döndürür", async () => {
        mockSuccessfulResponse("PATCH");

        const response = await PATCH(
            createRequest("PATCH"),
            createContext(),
        );

        expect(response.status)
            .toBe(200);

        expect(await response.json())
            .toEqual(updatedExtraService);

        expect(
            response.headers.get("Cache-Control"),
        ).toBe("no-store");
    });

    it("response içerisindeki fazladan alanları temizler", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                ...updatedExtraService,
                tenantId: "tenant-123",
                accessToken: ACCESS_TOKEN,
            }),
        );

        const response = await PATCH(
            createRequest("PATCH"),
            createContext(),
        );

        expect(await response.json())
            .toEqual(updatedExtraService);
    });

    it("farklı ID içeren response'u reddeder", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                ...updatedExtraService,
                id: "different-service",
            }),
        );

        await expectSafeError(
            await PATCH(
                createRequest("PATCH"),
                createContext(),
            ),
            502,
        );
    });

    it.each([
        null,
        {},
        {
            ...updatedExtraService,
            price: 350,
        },
        {
            ...updatedExtraService,
            maxQuantity: -1,
        },
    ])(
        "geçersiz backend response'unu reddeder",
        async (body) => {
            fetchMock.mockResolvedValue(
                Response.json(body),
            );

            await expectSafeError(
                await PATCH(
                    createRequest("PATCH"),
                    createContext(),
                ),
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
                    updatedExtraService,
                    { status },
                ),
            );

            await expectSafeError(
                await PATCH(
                    createRequest("PATCH"),
                    createContext(),
                ),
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
            await PATCH(
                createRequest("PATCH"),
                createContext(),
            ),
            502,
        );
    });

    it("JSON olmayan response'u reddeder", async () => {
        fetchMock.mockResolvedValue(
            new Response("invalid-json"),
        );

        await expectSafeError(
            await PATCH(
                createRequest("PATCH"),
                createContext(),
            ),
            502,
        );
    });
});

describe("DELETE /api/tenant/extra-services/[id]", () => {
    it("başarılı silme işleminde 204 döndürür", async () => {
        mockSuccessfulResponse("DELETE");

        const response = await DELETE(
            createRequest("DELETE"),
            createContext(),
        );

        expect(response.status)
            .toBe(204);

        expect(await response.text())
            .toBe("");

        expect(
            response.headers.get("Cache-Control"),
        ).toBe("no-store");
    });

    it("backend'e DELETE body göndermez", async () => {
        mockSuccessfulResponse("DELETE");

        await DELETE(
            createRequest("DELETE"),
            createContext(),
        );

        const { init } =
            getBackendRequest();

        expect(init?.body)
            .toBeUndefined();
    });

    it("Content-Type header olmadan DELETE işlemini destekler", async () => {
        mockSuccessfulResponse("DELETE");

        const request = createRequest(
            "DELETE",
            undefined,
            {
                Origin: "http://localhost:3000",
            },
        );

        const response = await DELETE(
            request,
            createContext(),
        );

        expect(response.status)
            .toBe(204);
    });

    it.each([
        200,
        201,
        202,
        205,
        206,
    ])(
        "beklenmeyen başarılı %s durumunu reddeder",
        async (status) => {
            fetchMock.mockResolvedValue(
                new Response(null, {
                    status,
                }),
            );

            await expectSafeError(
                await DELETE(
                    createRequest("DELETE"),
                    createContext(),
                ),
                502,
            );
        },
    );

    it("404 durumunda backend hata içeriğini frontend'e göndermez", async () => {
        fetchMock.mockResolvedValue(
            Response.json(
                {
                    message: "secret-backend-error",
                    tenantId: "another-tenant",
                },
                { status: 404 },
            ),
        );

        await expectSafeError(
            await DELETE(
                createRequest("DELETE"),
                createContext(),
            ),
            404,
        );
    });
});