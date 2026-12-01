
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import { cookies } from "next/headers";

import { GET, POST } from "./route";

import type {
    CreateVehicleInput,
    Vehicle,
} from "@/types/vehicle";

import type { VehicleListResponse } from "@/lib/vehicles/api";

vi.mock("next/headers", () => ({
    cookies: vi.fn(),
}));

const fetchMock = vi.fn();

const createInput: CreateVehicleInput = {
    plate: "38ABC123",
    make: "Toyota",
    model: "Corolla",
    modelYear: 2024,
    category: "SEDAN",
    transmission: "AUTOMATIC",
    fuelType: "PETROL",
    seatCount: 5,
    odometerKm: 25000,
    dailyPrice: "1500.00",
    currency: "TRY",
};

const vehicle: Omit<Vehicle, "tenantId"> = {
    ...createInput,
    id: "vehicle-123",
    vin: null,
    internalCode: null,
    trim: null,
    color: null,
    doorCount: null,
    hasAirConditioning: null,
    currentLocationLabel: null,
    notes: null,
    depositAmount: null,
    includedMileageKm: null,
    extraKmPrice: null,
    fleetStatus: "ACTIVE",
    deactivatedAt: null,
    createdAt: "2026-11-30T10:00:00.000Z",
    updatedAt: "2026-11-30T10:00:00.000Z",
};

const listResponse: VehicleListResponse = {
    items: [
        {
            id: vehicle.id,
            plate: vehicle.plate,
            make: vehicle.make,
            model: vehicle.model,
            modelYear: vehicle.modelYear,
            category: vehicle.category,
            transmission: vehicle.transmission,
            fuelType: vehicle.fuelType,
            dailyPrice: vehicle.dailyPrice,
            currency: vehicle.currency,
            fleetStatus: vehicle.fleetStatus,
        },
    ],
    pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
    },
};

function mockSession(token?: string) {
    vi.mocked(cookies).mockResolvedValue({
        get: vi.fn((name: string) => {
            if (
                name === "rentacar_tenant_access" &&
                token
            ) {
                return {
                    name,
                    value: token,
                };
            }

            return undefined;
        }),
    } as unknown as Awaited<ReturnType<typeof cookies>>);
}

function createGetRequest(query = "") {
    return new Request(
        `http://localhost:3000/api/tenant/vehicles${query}`,
    );
}

function createPostRequest(body: unknown = createInput) {
    return new Request(
        "http://localhost:3000/api/tenant/vehicles",
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
        },
    );
}

async function expectErrorResponse(
    response: Response,
    status: number,
    message: string | string[],
) {
    expect(response.status).toBe(status);

    expect(await response.json()).toEqual({
        message,
    });

    expect(
        response.headers.get("Cache-Control"),
    ).toBe("no-store");
}

beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);

    vi.stubEnv(
        "API_INTERNAL_URL",
        "http://localhost:3001",
    );

    mockSession("test-access-token");
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.resetAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe("GET /api/tenant/vehicles", () => {
    it("access token bulunmadığında 401 döndürür", async () => {
        mockSession();

        const response = await GET(createGetRequest());

        await expectErrorResponse(
            response,
            401,
            "Oturum bulunamadı. Lütfen tekrar giriş yapın.",
        );

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("araç listesini güvenli şekilde backend üzerinden getirir", async () => {
        fetchMock.mockResolvedValue(
            Response.json(listResponse),
        );

        const response = await GET(createGetRequest());

        expect(fetchMock).toHaveBeenCalledTimes(1);

        expect(fetchMock).toHaveBeenCalledWith(
            new URL(
                "http://localhost:3001/tenant/vehicles",
            ),
            expect.objectContaining({
                method: "GET",
                headers: {
                    Authorization: "Bearer test-access-token",
                },
                cache: "no-store",
                signal: expect.any(AbortSignal),
            }),
        );

        expect(response.status).toBe(200);

        expect(await response.json()).toEqual(
            listResponse,
        );

        expect(
            response.headers.get("Cache-Control"),
        ).toBe("no-store");
    });

    it("izin verilen tüm query parametrelerini backend'e iletir", async () => {
        fetchMock.mockResolvedValue(
            Response.json(listResponse),
        );

        const query = new URLSearchParams({
            page: "2",
            limit: "20",
            search: "Toyota Corolla",
            category: "SEDAN",
            fleetStatus: "ACTIVE",
            transmission: "AUTOMATIC",
            fuelType: "PETROL",
            sortBy: "dailyPrice",
            sortOrder: "desc",
        });

        const response = await GET(
            createGetRequest(`?${query.toString()}`),
        );

        expect(response.status).toBe(200);

        expect(fetchMock).toHaveBeenCalledTimes(1);

        const [url] = fetchMock.mock.calls[0];

        const backendUrl = new URL(String(url));

        expect(backendUrl.origin).toBe(
            "http://localhost:3001",
        );

        expect(backendUrl.pathname).toBe(
            "/tenant/vehicles",
        );

        expect(
            Object.fromEntries(backendUrl.searchParams),
        ).toEqual(Object.fromEntries(query));
    });

    it("tenantId ve desteklenmeyen query parametrelerini backend'e iletmez", async () => {
        fetchMock.mockResolvedValue(
            Response.json(listResponse),
        );

        const response = await GET(
            createGetRequest(
                "?page=1&tenantId=another-tenant&unknown=value",
            ),
        );

        expect(response.status).toBe(200);

        const [url] = fetchMock.mock.calls[0];

        const backendUrl = new URL(String(url));

        expect(
            Object.fromEntries(backendUrl.searchParams),
        ).toEqual({
            page: "1",
        });

        expect(
            backendUrl.searchParams.has("tenantId"),
        ).toBe(false);

        expect(
            backendUrl.searchParams.has("unknown"),
        ).toBe(false);
    });

    it.each([
        "?page=1&page=2",
        "?limit=20&limit=50",
        "?search=Toyota&search=Renault",
        "?category=SEDAN&category=SUV",
        "?fleetStatus=ACTIVE&fleetStatus=INACTIVE",
    ])(
        "tekrarlanan query parametrelerini reddeder: %s",
        async (query) => {
            const response = await GET(
                createGetRequest(query),
            );

            await expectErrorResponse(
                response,
                400,
                "Tekrarlanan sorgu parametresi.",
            );

            expect(fetchMock).not.toHaveBeenCalled();
        },
    );

    it("boş araç listesini geçerli yanıt olarak döndürür", async () => {
        const emptyResponse: VehicleListResponse = {
            items: [],
            pagination: {
                page: 1,
                limit: 20,
                total: 0,
                totalPages: 0,
            },
        };

        fetchMock.mockResolvedValue(
            Response.json(emptyResponse),
        );

        const response = await GET(createGetRequest());

        expect(response.status).toBe(200);

        expect(await response.json()).toEqual(
            emptyResponse,
        );
    });

    it("her istekte ilgili Tenant access token değerini kullanır", async () => {
        mockSession("tenant-a-token");

        fetchMock.mockResolvedValueOnce(
            Response.json(listResponse),
        );

        await GET(createGetRequest());

        mockSession("tenant-b-token");

        fetchMock.mockResolvedValueOnce(
            Response.json(listResponse),
        );

        await GET(createGetRequest());

        expect(fetchMock).toHaveBeenCalledTimes(2);

        expect(fetchMock).toHaveBeenNthCalledWith(
            1,
            expect.any(URL),
            expect.objectContaining({
                headers: {
                    Authorization: "Bearer tenant-a-token",
                },
            }),
        );

        expect(fetchMock).toHaveBeenNthCalledWith(
            2,
            expect.any(URL),
            expect.objectContaining({
                headers: {
                    Authorization: "Bearer tenant-b-token",
                },
            }),
        );
    });

    it.each([
        {
            backendStatus: 400,
            expectedStatus: 400,
            message:
                "Araç listeleme parametreleri geçersiz.",
        },
        {
            backendStatus: 401,
            expectedStatus: 401,
            message:
                "Oturum süresi dolmuş. Lütfen tekrar giriş yapın.",
        },
        {
            backendStatus: 403,
            expectedStatus: 403,
            message:
                "Araçları görüntüleme yetkiniz bulunmuyor.",
        },
        {
            backendStatus: 404,
            expectedStatus: 502,
            message:
                "Araçlar yüklenirken bir hata oluştu.",
        },
        {
            backendStatus: 500,
            expectedStatus: 502,
            message:
                "Araçlar yüklenirken bir hata oluştu.",
        },
        {
            backendStatus: 503,
            expectedStatus: 502,
            message:
                "Araçlar yüklenirken bir hata oluştu.",
        },
    ])(
        "backend $backendStatus hatasında güvenli $expectedStatus yanıtı döndürür",
        async ({
            backendStatus,
            expectedStatus,
            message,
        }) => {
            fetchMock.mockResolvedValue(
                Response.json(
                    {
                        message: "Internal backend details",
                    },
                    {
                        status: backendStatus,
                    },
                ),
            );

            const response = await GET(
                createGetRequest(),
            );

            await expectErrorResponse(
                response,
                expectedStatus,
                message,
            );
        },
    );

    it("backend bağlantı hatasında 502 döndürür", async () => {
        fetchMock.mockRejectedValue(
            new Error("Connection refused"),
        );

        const response = await GET(createGetRequest());

        await expectErrorResponse(
            response,
            502,
            "Araç servisine ulaşılamadı. Lütfen tekrar deneyin.",
        );
    });

    it("backend isteği zaman aşımına uğradığında 502 döndürür", async () => {
        fetchMock.mockRejectedValue(
            new DOMException(
                "Request timed out",
                "TimeoutError",
            ),
        );

        const response = await GET(createGetRequest());

        await expectErrorResponse(
            response,
            502,
            "Araç servisine ulaşılamadı. Lütfen tekrar deneyin.",
        );
    });

    it("backend isteği için 10 saniyelik timeout kullanır", async () => {
        const timeoutSpy = vi.spyOn(
            AbortSignal,
            "timeout",
        );

        fetchMock.mockResolvedValue(
            Response.json(listResponse),
        );

        await GET(createGetRequest());

        expect(timeoutSpy).toHaveBeenCalledWith(
            10000,
        );
    });

    it("backend geçersiz JSON döndürdüğünde 502 döndürür", async () => {
        fetchMock.mockResolvedValue(
            new Response("invalid-json", {
                status: 200,
            }),
        );

        const response = await GET(createGetRequest());

        await expectErrorResponse(
            response,
            502,
            "Araç servisinden geçersiz yanıt alındı.",
        );
    });

    it.each([
        { body: null },
        { body: [] },
        { body: {} },
        {
            body: {
                items: [],
            },
        },
        {
            body: {
                items: "invalid",
                pagination: {},
            },
        },
        {
            body: {
                items: [],
                pagination: null,
            },
        },
        {
            body: {
                items: [],
                pagination: "invalid",
            },
        },
    ])(
        "beklenmeyen liste yanıtında 502 döndürür: $body",
        async ({ body }) => {
            fetchMock.mockResolvedValue(
                Response.json(body),
            );

            const response = await GET(
                createGetRequest(),
            );

            await expectErrorResponse(
                response,
                502,
                "Araç listesi beklenen biçimde değil.",
            );
        },
    );
});

describe("POST /api/tenant/vehicles", () => {
    it("access token bulunmadığında 401 döndürür", async () => {
        mockSession();

        const response = await POST(
            createPostRequest(),
        );

        await expectErrorResponse(
            response,
            401,
            "Oturum bulunamadı. Lütfen tekrar giriş yapın.",
        );

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("geçersiz JSON gönderildiğinde 400 döndürür", async () => {
        const request = new Request(
            "http://localhost:3000/api/tenant/vehicles",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: "invalid-json",
            },
        );

        const response = await POST(request);

        await expectErrorResponse(
            response,
            400,
            "Gönderilen araç bilgileri geçersiz JSON formatında.",
        );

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([
        { body: null },
        { body: [] },
        { body: "Toyota" },
        { body: 123 },
        { body: true },
    ])(
        "geçersiz request body için 400 döndürür: $body",
        async ({ body }) => {
            const response = await POST(
                createPostRequest(body),
            );

            await expectErrorResponse(
                response,
                400,
                "Gönderilen araç bilgileri geçersiz.",
            );

            expect(fetchMock).not.toHaveBeenCalled();
        },
    );

    it("araç oluşturma isteğini güvenli şekilde backend'e iletir", async () => {
        fetchMock.mockResolvedValue(
            Response.json(vehicle, {
                status: 201,
            }),
        );

        const response = await POST(
            createPostRequest(),
        );

        expect(fetchMock).toHaveBeenCalledTimes(1);

        expect(fetchMock).toHaveBeenCalledWith(
            new URL(
                "http://localhost:3001/tenant/vehicles",
            ),
            expect.objectContaining({
                method: "POST",
                headers: {
                    Authorization:
                        "Bearer test-access-token",
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(createInput),
                cache: "no-store",
                signal: expect.any(AbortSignal),
            }),
        );

        expect(response.status).toBe(201);

        expect(await response.json()).toEqual(
            vehicle,
        );

        expect(
            response.headers.get("Cache-Control"),
        ).toBe("no-store");
    });

    it("opsiyonel null ve false değerlerini backend'e iletir", async () => {
        const input: CreateVehicleInput = {
            ...createInput,
            color: null,
            hasAirConditioning: false,
            depositAmount: null,
        };

        fetchMock.mockResolvedValue(
            Response.json(
                {
                    ...vehicle,
                    hasAirConditioning: false,
                },
                {
                    status: 201,
                },
            ),
        );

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

    it.each([
        {
            status: 401,
            message:
                "Oturum süresi dolmuş. Lütfen tekrar giriş yapın.",
        },
        {
            status: 403,
            message:
                "Araç oluşturma yetkiniz bulunmuyor.",
        },
    ])(
        "backend $status hatasında güvenli mesaj döndürür",
        async ({ status, message }) => {
            fetchMock.mockResolvedValue(
                Response.json(
                    {
                        message: "Internal authorization details",
                    },
                    {
                        status,
                    },
                ),
            );

            const response = await POST(
                createPostRequest(),
            );

            await expectErrorResponse(
                response,
                status,
                message,
            );
        },
    );

    it("400 validasyon hata mesajını korur", async () => {
        const message = "plate must be a string";

        fetchMock.mockResolvedValue(
            Response.json(
                { message },
                { status: 400 },
            ),
        );

        const response = await POST(
            createPostRequest(),
        );

        await expectErrorResponse(
            response,
            400,
            message,
        );
    });

    it("400 validasyon hata dizisini korur", async () => {
        const messages = [
            "plate must be a string",
            "dailyPrice must be a decimal number",
        ];

        fetchMock.mockResolvedValue(
            Response.json(
                {
                    message: messages,
                },
                {
                    status: 400,
                },
            ),
        );

        const response = await POST(
            createPostRequest(),
        );

        await expectErrorResponse(
            response,
            400,
            messages,
        );
    });

    it.each([
        "A vehicle with this identifier already exists in your fleet",
        "A vehicle with the same unique information already exists.",
    ])(
        "409 duplicate vehicle mesajını korur: %s",
        async (message) => {
            fetchMock.mockResolvedValue(
                Response.json(
                    { message },
                    { status: 409 },
                ),
            );

            const response = await POST(
                createPostRequest(),
            );

            await expectErrorResponse(
                response,
                409,
                message,
            );
        },
    );

    it.each([
        {
            status: 400,
            message:
                "Gönderilen araç bilgileri geçersiz.",
        },
        {
            status: 409,
            message:
                "Araç bilgileri mevcut bir araçla çakışıyor.",
        },
    ])(
        "$status yanıtı JSON değilse varsayılan mesajı kullanır",
        async ({ status, message }) => {
            fetchMock.mockResolvedValue(
                new Response("invalid-json", {
                    status,
                }),
            );

            const response = await POST(
                createPostRequest(),
            );

            await expectErrorResponse(
                response,
                status,
                message,
            );
        },
    );

    it.each([
        { message: null },
        { message: 123 },
        { message: {} },
        { message: ["plate is invalid", 123] },
    ])(
        "geçersiz backend hata mesajında varsayılan mesajı kullanır",
        async (body) => {
            fetchMock.mockResolvedValue(
                Response.json(body, {
                    status: 400,
                }),
            );

            const response = await POST(
                createPostRequest(),
            );

            await expectErrorResponse(
                response,
                400,
                "Gönderilen araç bilgileri geçersiz.",
            );
        },
    );

    it.each([404, 500, 503])(
        "beklenmeyen backend %i hatasını güvenli 502 yanıtına dönüştürür",
        async (status) => {
            fetchMock.mockResolvedValue(
                Response.json(
                    {
                        message: "Internal database details",
                    },
                    {
                        status,
                    },
                ),
            );

            const response = await POST(
                createPostRequest(),
            );

            await expectErrorResponse(
                response,
                502,
                "Araç oluşturulurken bir hata oluştu.",
            );
        },
    );

    it("backend bağlantı hatasında 502 döndürür", async () => {
        fetchMock.mockRejectedValue(
            new Error("Connection refused"),
        );

        const response = await POST(
            createPostRequest(),
        );

        await expectErrorResponse(
            response,
            502,
            "Araç servisine ulaşılamadı. Lütfen tekrar deneyin.",
        );
    });

    it("backend isteği zaman aşımına uğradığında 502 döndürür", async () => {
        fetchMock.mockRejectedValue(
            new DOMException(
                "Request timed out",
                "TimeoutError",
            ),
        );

        const response = await POST(
            createPostRequest(),
        );

        await expectErrorResponse(
            response,
            502,
            "Araç servisine ulaşılamadı. Lütfen tekrar deneyin.",
        );
    });

    it("backend isteği için 10 saniyelik timeout kullanır", async () => {
        const timeoutSpy = vi.spyOn(
            AbortSignal,
            "timeout",
        );

        fetchMock.mockResolvedValue(
            Response.json(vehicle, {
                status: 201,
            }),
        );

        await POST(createPostRequest());

        expect(timeoutSpy).toHaveBeenCalledWith(
            10000,
        );
    });

    it("backend geçersiz JSON döndürdüğünde 502 döndürür", async () => {
        fetchMock.mockResolvedValue(
            new Response("invalid-json", {
                status: 201,
            }),
        );

        const response = await POST(
            createPostRequest(),
        );

        await expectErrorResponse(
            response,
            502,
            "Araç servisinden geçersiz yanıt alındı.",
        );
    });

    it.each([
        { body: null },
        { body: [] },
        { body: {} },
        { body: { id: null } },
        { body: { id: 123 } },
    ])(
        "oluşturulan araç yanıtı geçersizse 502 döndürür: $body",
        async ({ body }) => {
            fetchMock.mockResolvedValue(
                Response.json(body, {
                    status: 201,
                }),
            );

            const response = await POST(
                createPostRequest(),
            );

            await expectErrorResponse(
                response,
                502,
                "Oluşturulan araç bilgileri beklenen biçimde değil.",
            );
        },
    );
});
