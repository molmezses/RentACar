import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import type {
    CreateExtraServiceInput,
    ExtraService,
    ExtraServiceListQuery,
    ExtraServiceListResponse,
    UpdateExtraServiceInput,
} from "@/types/extra-service";

import {
    fetchExtraServices,
    fetchExtraServiceById,
    createExtraService,
    updateExtraService,
    deleteExtraService,
} from "./api";

import {
    ExtraServiceApiError,
} from "./error-utils";

const API_URL = "/api/tenant/extra-services";

const SERVICE_ID = "service-123";

const fetchMock = vi.fn<typeof fetch>();

const validInput: CreateExtraServiceInput = {
    name: "GPS",
    description: "Navigasyon cihazı",
    pricingType: "PER_DAY",
    price: "250.00",
    currency: "TRY",
    maxQuantity: 2,
    isActive: true,
};

const validExtraService: ExtraService = {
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

const validListResponse: ExtraServiceListResponse = {
    items: [validExtraService],
    pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
    },
};

const validUpdateInput: UpdateExtraServiceInput = {
    price: "350.00",
    isActive: false,
};

const updatedExtraService = {
    ...validExtraService,
    ...validUpdateInput,
};

function getRequest() {
    const [url, init] =
        fetchMock.mock.calls[0];

    return {
        url: String(url),
        parsedUrl: new URL(
            String(url),
            "http://localhost:3000",
        ),
        init,
        headers: new Headers(init?.headers),
    };
}

beforeEach(() => {
    fetchMock.mockReset();

    vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("fetchExtraServices", () => {
    it("doğru API endpoint'ine GET isteği gönderir", async () => {
        fetchMock.mockResolvedValue(
            Response.json(validListResponse),
        );

        await fetchExtraServices();

        const { url, init } = getRequest();

        expect(url).toBe(API_URL);

        expect(init?.method)
            .toBe("GET");
    });

    it("ortak fetch güvenlik ayarlarını kullanır", async () => {
        fetchMock.mockResolvedValue(
            Response.json(validListResponse),
        );

        await fetchExtraServices();

        const { init, headers } =
            getRequest();

        expect(init?.credentials)
            .toBe("same-origin");

        expect(init?.cache)
            .toBe("no-store");

        expect(init?.redirect)
            .toBe("error");

        expect(headers.get("Accept"))
            .toBe("application/json");

        expect(headers.has("Content-Type"))
            .toBe(false);
    });

    it("AbortSignal değerini fetch fonksiyonuna aktarır", async () => {
        const controller =
            new AbortController();

        fetchMock.mockResolvedValue(
            Response.json(validListResponse),
        );

        await fetchExtraServices(
            {},
            controller.signal,
        );

        expect(getRequest().init?.signal)
            .toBe(controller.signal);
    });

    describe("query parameters", () => {
        const cases: Array<{
            query: ExtraServiceListQuery;
            key: string;
            expected: string;
        }> = [
            {
                query: { page: 2 },
                key: "page",
                expected: "2",
            },
            {
                query: { limit: 20 },
                key: "limit",
                expected: "20",
            },
            {
                query: { search: "GPS" },
                key: "search",
                expected: "GPS",
            },
            {
                query: { search: "  GPS  " },
                key: "search",
                expected: "GPS",
            },
            {
                query: { search: "Çocuk Koltuğu" },
                key: "search",
                expected: "Çocuk Koltuğu",
            },
            {
                query: { pricingType: "PER_DAY" },
                key: "pricingType",
                expected: "PER_DAY",
            },
            {
                query: { pricingType: "FIXED" },
                key: "pricingType",
                expected: "FIXED",
            },
            {
                query: { currency: "TRY" },
                key: "currency",
                expected: "TRY",
            },
            {
                query: { currency: "USD" },
                key: "currency",
                expected: "USD",
            },
            {
                query: { currency: "EUR" },
                key: "currency",
                expected: "EUR",
            },
            {
                query: { isActive: true },
                key: "isActive",
                expected: "true",
            },
            {
                query: { isActive: false },
                key: "isActive",
                expected: "false",
            },
            {
                query: { sortBy: "name" },
                key: "sortBy",
                expected: "name",
            },
            {
                query: { sortBy: "price" },
                key: "sortBy",
                expected: "price",
            },
            {
                query: { sortBy: "createdAt" },
                key: "sortBy",
                expected: "createdAt",
            },
            {
                query: { sortOrder: "asc" },
                key: "sortOrder",
                expected: "asc",
            },
            {
                query: { sortOrder: "desc" },
                key: "sortOrder",
                expected: "desc",
            },
        ];

        it.each(cases)(
            "$key parametresini doğru aktarır: $expected",
            async ({
                query,
                key,
                expected,
            }) => {
                fetchMock.mockResolvedValue(
                    Response.json(validListResponse),
                );

                await fetchExtraServices(query);

                expect(
                    getRequest()
                        .parsedUrl.searchParams.get(key),
                ).toBe(expected);
            },
        );

        it.each([
            "",
            " ",
            "   ",
            "\t",
        ])(
            "boş arama değerini query'ye eklemez: %j",
            async (search) => {
                fetchMock.mockResolvedValue(
                    Response.json(validListResponse),
                );

                await fetchExtraServices({
                    search,
                });

                expect(
                    getRequest()
                        .parsedUrl.searchParams.has("search"),
                ).toBe(false);
            },
        );

        it("birden fazla filtreyi birlikte aktarır", async () => {
            fetchMock.mockResolvedValue(
                Response.json(validListResponse),
            );

            await fetchExtraServices({
                page: 2,
                limit: 20,
                search: "GPS",
                currency: "TRY",
                pricingType: "PER_DAY",
                isActive: false,
                sortBy: "price",
                sortOrder: "desc",
            });

            const params =
                getRequest().parsedUrl.searchParams;

            expect(
                Object.fromEntries(params),
            ).toEqual({
                page: "2",
                limit: "20",
                search: "GPS",
                currency: "TRY",
                pricingType: "PER_DAY",
                isActive: "false",
                sortBy: "price",
                sortOrder: "desc",
            });
        });

        it("özel karakterleri query parametresi olarak encode eder", async () => {
            fetchMock.mockResolvedValue(
                Response.json(validListResponse),
            );

            const search =
                "GPS&tenantId=other-tenant";

            await fetchExtraServices({ search });

            const params =
                getRequest().parsedUrl.searchParams;

            expect(params.get("search"))
                .toBe(search);

            expect(params.has("tenantId"))
                .toBe(false);
        });

        it("izin verilmeyen query alanlarını aktarmaz", async () => {
            fetchMock.mockResolvedValue(
                Response.json(validListResponse),
            );

            const query = {
                page: 1,
                tenantId: "another-tenant",
                deletedAt: null,
                unknownField: true,
            };

            await fetchExtraServices(query);

            expect(
                Object.fromEntries(
                    getRequest().parsedUrl.searchParams,
                ),
            ).toEqual({
                page: "1",
            });
        });
    });

    describe("successful responses", () => {
        it("geçerli listeyi döndürür", async () => {
            fetchMock.mockResolvedValue(
                Response.json(validListResponse),
            );

            await expect(
                fetchExtraServices(),
            ).resolves.toEqual(
                validListResponse,
            );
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

            await expect(
                fetchExtraServices(),
            ).resolves.toEqual(data);
        });

        it("fazladan response alanlarını temizler", async () => {
            fetchMock.mockResolvedValue(
                Response.json({
                    ...validListResponse,
                    tenantId: "tenant-123",
                    items: [
                        {
                            ...validExtraService,
                            accessToken: "secret-token",
                        },
                    ],
                    pagination: {
                        ...validListResponse.pagination,
                        unknownField: true,
                    },
                }),
            );

            await expect(
                fetchExtraServices(),
            ).resolves.toEqual(
                validListResponse,
            );
        });
    });

    describe("invalid responses", () => {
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
        ])(
            "geçersiz liste response'unu reddeder",
            async (data) => {
                fetchMock.mockResolvedValue(
                    Response.json(data),
                );

                await expect(
                    fetchExtraServices(),
                ).rejects.toMatchObject({
                    status: 502,
                });
            },
        );
    });
});

describe("fetchExtraServiceById", () => {
    it("doğru endpoint'e GET isteği gönderir", async () => {
        fetchMock.mockResolvedValue(
            Response.json(validExtraService),
        );

        await fetchExtraServiceById(SERVICE_ID);

        expect(getRequest().url).toBe(
            `${API_URL}/${SERVICE_ID}`,
        );

        expect(getRequest().init?.method)
            .toBe("GET");
    });

    it("geçerli ek hizmeti döndürür", async () => {
        fetchMock.mockResolvedValue(
            Response.json(validExtraService),
        );

        await expect(
            fetchExtraServiceById(SERVICE_ID),
        ).resolves.toEqual(validExtraService);
    });

    it("Decimal string fiyatını korur", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                ...validExtraService,
                price: "9999999999.99",
            }),
        );

        const result =
            await fetchExtraServiceById(
                SERVICE_ID,
            );

        expect(result.price)
            .toBe("9999999999.99");
    });

    it("farklı ID içeren response'u reddeder", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                ...validExtraService,
                id: "different-service",
            }),
        );

        await expect(
            fetchExtraServiceById(SERVICE_ID),
        ).rejects.toMatchObject({
            status: 502,
        });
    });
});

describe("createExtraService", () => {
    it("doğru endpoint'e POST isteği gönderir", async () => {
        fetchMock.mockResolvedValue(
            Response.json(
                validExtraService,
                { status: 201 },
            ),
        );

        await createExtraService(validInput);

        const { url, init, headers } =
            getRequest();

        expect(url).toBe(API_URL);

        expect(init?.method)
            .toBe("POST");

        expect(
            headers.get("Content-Type"),
        ).toBe("application/json");

        expect(
            JSON.parse(String(init?.body)),
        ).toEqual(validInput);
    });

    it("başarılı oluşturma response'unu döndürür", async () => {
        fetchMock.mockResolvedValue(
            Response.json(
                validExtraService,
                { status: 201 },
            ),
        );

        await expect(
            createExtraService(validInput),
        ).resolves.toEqual(validExtraService);
    });

    it("false aktiflik ve null açıklama değerlerini korur", async () => {
        const input = {
            ...validInput,
            description: null,
            isActive: false,
        };

        fetchMock.mockResolvedValue(
            Response.json(
                {
                    ...validExtraService,
                    ...input,
                },
                { status: 201 },
            ),
        );

        await createExtraService(input);

        expect(
            JSON.parse(
                String(
                    getRequest().init?.body,
                ),
            ),
        ).toEqual(input);
    });

    it("fiyatı number tipine dönüştürmez", async () => {
        const input = {
            ...validInput,
            price: "9999999999.99",
        };

        fetchMock.mockResolvedValue(
            Response.json(
                {
                    ...validExtraService,
                    price: input.price,
                },
                { status: 201 },
            ),
        );

        await createExtraService(input);

        const body = JSON.parse(
            String(getRequest().init?.body),
        );

        expect(body.price)
            .toBe("9999999999.99");

        expect(typeof body.price)
            .toBe("string");
    });
});

describe("updateExtraService", () => {
    it("doğru endpoint'e PATCH isteği gönderir", async () => {
        fetchMock.mockResolvedValue(
            Response.json(updatedExtraService),
        );

        await updateExtraService(
            SERVICE_ID,
            validUpdateInput,
        );

        const { url, init, headers } =
            getRequest();

        expect(url).toBe(
            `${API_URL}/${SERVICE_ID}`,
        );

        expect(init?.method)
            .toBe("PATCH");

        expect(
            headers.get("Content-Type"),
        ).toBe("application/json");

        expect(
            JSON.parse(String(init?.body)),
        ).toEqual(validUpdateInput);
    });

    it.each([
        { name: "Yeni GPS" },
        { description: null },
        { pricingType: "FIXED" },
        { price: "350.00" },
        { currency: "EUR" },
        { maxQuantity: 5 },
        { isActive: false },
        { isActive: true },
    ] satisfies UpdateExtraServiceInput[])(
        "yalnızca verilen PATCH alanını gönderir: %j",
        async (input) => {
            fetchMock.mockResolvedValue(
                Response.json({
                    ...validExtraService,
                    ...input,
                }),
            );

            await updateExtraService(
                SERVICE_ID,
                input,
            );

            expect(
                JSON.parse(
                    String(
                        getRequest().init?.body,
                    ),
                ),
            ).toEqual(input);
        },
    );

    it("güncellenen ek hizmeti döndürür", async () => {
        fetchMock.mockResolvedValue(
            Response.json(updatedExtraService),
        );

        await expect(
            updateExtraService(
                SERVICE_ID,
                validUpdateInput,
            ),
        ).resolves.toEqual(updatedExtraService);
    });

    it("farklı ID içeren PATCH response'unu reddeder", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                ...updatedExtraService,
                id: "different-service",
            }),
        );

        await expect(
            updateExtraService(
                SERVICE_ID,
                validUpdateInput,
            ),
        ).rejects.toMatchObject({
            status: 502,
        });
    });
});

describe("deleteExtraService", () => {
    it("doğru endpoint'e DELETE isteği gönderir", async () => {
        fetchMock.mockResolvedValue(
            new Response(null, {
                status: 204,
            }),
        );

        await deleteExtraService(SERVICE_ID);

        const { url, init, headers } =
            getRequest();

        expect(url).toBe(
            `${API_URL}/${SERVICE_ID}`,
        );

        expect(init?.method)
            .toBe("DELETE");

        expect(init?.body)
            .toBeUndefined();

        expect(headers.has("Content-Type"))
            .toBe(false);
    });

    it("204 yanıtında undefined döndürür", async () => {
        fetchMock.mockResolvedValue(
            new Response(null, {
                status: 204,
            }),
        );

        await expect(
            deleteExtraService(SERVICE_ID),
        ).resolves.toBeUndefined();
    });

    it("204 response'unda JSON okumaz", async () => {
        const response = new Response(null, {
            status: 204,
        });

        const jsonSpy = vi.spyOn(
            response,
            "json",
        );

        fetchMock.mockResolvedValue(response);

        await deleteExtraService(SERVICE_ID);

        expect(jsonSpy)
            .not.toHaveBeenCalled();
    });
});

describe.each([
    {
        name: "fetchExtraServiceById",
        execute: (id: string) =>
            fetchExtraServiceById(id),
    },
    {
        name: "updateExtraService",
        execute: (id: string) =>
            updateExtraService(
                id,
                validUpdateInput,
            ),
    },
    {
        name: "deleteExtraService",
        execute: (id: string) =>
            deleteExtraService(id),
    },
])(
    "$name ID validation",
    ({ execute }) => {
        it.each([
            "",
            " ",
            "../service",
            "service/123",
            "service?test=1",
            "service#123",
            "service%2F123",
            "service\n",
            "a".repeat(129),
        ])(
            "geçersiz ID için 400 hatası fırlatır: %j",
            async (id) => {
                await expect(
                    execute(id),
                ).rejects.toMatchObject({
                    status: 400,
                });

                expect(fetchMock)
                    .not.toHaveBeenCalled();
            },
        );
    },
);

const operations = [
    {
        name: "fetchExtraServices",
        expectedStatus: 200,
        execute: (signal?: AbortSignal) =>
            fetchExtraServices({}, signal),
        responseBody: validListResponse,
    },
    {
        name: "fetchExtraServiceById",
        expectedStatus: 200,
        execute: (signal?: AbortSignal) =>
            fetchExtraServiceById(
                SERVICE_ID,
                signal,
            ),
        responseBody: validExtraService,
    },
    {
        name: "createExtraService",
        expectedStatus: 201,
        execute: (signal?: AbortSignal) =>
            createExtraService(
                validInput,
                signal,
            ),
        responseBody: validExtraService,
    },
    {
        name: "updateExtraService",
        expectedStatus: 200,
        execute: (signal?: AbortSignal) =>
            updateExtraService(
                SERVICE_ID,
                validUpdateInput,
                signal,
            ),
        responseBody: updatedExtraService,
    },
    {
        name: "deleteExtraService",
        expectedStatus: 204,
        execute: (signal?: AbortSignal) =>
            deleteExtraService(
                SERVICE_ID,
                signal,
            ),
        responseBody: null,
    },
];

describe.each(operations)(
    "$name common error handling",
    ({
        execute,
        expectedStatus,
        responseBody,
    }) => {
        it.each([
            400,
            401,
            403,
            404,
            409,
            413,
            415,
            422,
            429,
            500,
            502,
            503,
        ])(
            "%s durum kodunu ExtraServiceApiError olarak döndürür",
            async (status) => {
                fetchMock.mockResolvedValue(
                    Response.json(
                        {
                            message: "secret-backend-error",
                        },
                        { status },
                    ),
                );

                const promise = execute();

                await expect(promise)
                    .rejects.toBeInstanceOf(
                        ExtraServiceApiError,
                    );

                await expect(promise)
                    .rejects.toMatchObject({
                        status,
                    });

                await expect(promise)
                    .rejects.not.toMatchObject({
                        message:
                            "secret-backend-error",
                    });
            },
        );

        it.each([
            200,
            201,
            202,
            204,
            206,
        ].filter(
            (status) => status !== expectedStatus,
        ))(
            "beklenmeyen başarılı %s durumunu reddeder",
            async (status) => {
                fetchMock.mockResolvedValue(
                    status === 204
                        ? new Response(null, {
                            status,
                        })
                        : Response.json(
                            responseBody,
                            { status },
                        ),
                );

                await expect(
                    execute(),
                ).rejects.toMatchObject({
                    status: 502,
                });
            },
        );

        it("bağlantı hatasını status 0 olarak döndürür", async () => {
            fetchMock.mockRejectedValue(
                new TypeError("Network error"),
            );

            await expect(
                execute(),
            ).rejects.toMatchObject({
                name: "ExtraServiceApiError",
                status: 0,
            });
        });

        it("AbortError değerini değiştirmeden fırlatır", async () => {
            const error = new DOMException(
                "Aborted",
                "AbortError",
            );

            fetchMock.mockRejectedValue(error);

            await expect(
                execute(),
            ).rejects.toBe(error);
        });

        it("AbortSignal değerini fetch'e aktarır", async () => {
            const controller =
                new AbortController();

            fetchMock.mockResolvedValue(
                expectedStatus === 204
                    ? new Response(null, {
                        status: 204,
                    })
                    : Response.json(
                        responseBody,
                        {
                            status: expectedStatus,
                        },
                    ),
            );

            await execute(controller.signal);

            expect(
                getRequest().init?.signal,
            ).toBe(controller.signal);
        });

        it("iptal edilmiş signal hatasını bağlantı hatasına dönüştürmez", async () => {
            const controller =
                new AbortController();

            controller.abort();

            const error =
                new Error("Request cancelled");

            fetchMock.mockRejectedValue(error);

            await expect(
                execute(controller.signal),
            ).rejects.toBe(error);
        });
    },
);

describe.each(
    operations.filter(
        (operation) =>
            operation.name !== "deleteExtraService",
    ),
)(
    "$name JSON response validation",
    ({
        execute,
        expectedStatus,
        responseBody,
    }) => {
        it("JSON olmayan başarılı response'u reddeder", async () => {
            fetchMock.mockResolvedValue(
                new Response(
                    "invalid-json",
                    {
                        status: expectedStatus,
                    },
                ),
            );

            await expect(
                execute(),
            ).rejects.toMatchObject({
                status: 502,
            });
        });

        it.each([
            null,
            {},
            "invalid-data",
            123,
        ])(
            "geçersiz JSON response'u reddeder: %j",
            async (body) => {
                fetchMock.mockResolvedValue(
                    Response.json(
                        body,
                        {
                            status: expectedStatus,
                        },
                    ),
                );

                await expect(
                    execute(),
                ).rejects.toMatchObject({
                    status: 502,
                });
            },
        );

        it("JSON okuma sırasında AbortError oluşursa hatayı korur", async () => {
            const error = new DOMException(
                "Aborted",
                "AbortError",
            );

            const response = Response.json(
                responseBody,
                {
                    status: expectedStatus,
                },
            );

            vi.spyOn(
                response,
                "json",
            ).mockRejectedValue(error);

            fetchMock.mockResolvedValue(response);

            await expect(
                execute(),
            ).rejects.toBe(error);
        });
    },
);