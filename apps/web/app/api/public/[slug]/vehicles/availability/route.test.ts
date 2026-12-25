import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import { GET } from "./route";

vi.mock("server-only", () => ({}));

const fetchMock = vi.fn();

const vehicle = {
    id: "vehicle-1",
    make: "Renault",
    model: "Clio",
    modelYear: 2025,
    category: "ECONOMY",
    transmission: "AUTOMATIC",
    fuelType: "PETROL",
    seatCount: 5,
    hasAirConditioning: true,
    dailyPrice: "1500.00",
    currency: "TRY",
};

const availabilityResponse = {
    items: [vehicle],
    pagination: {
        page: 1,
        limit: 20,
        hasNextPage: false,
    },
};

function createValidParams(): URLSearchParams {
    return new URLSearchParams({
        pickupLocationId: "location-1",
        returnLocationId: "location-2",
        pickupAt: "2026-12-25T10:00:00+03:00",
        returnAt: "2026-12-27T10:00:00+03:00",
    });
}

function createRequest(
    params: URLSearchParams = createValidParams(),
): Request {

    const url = new URL(
        "http://localhost:3000/api/public/atlas/vehicles/availability",
    );

    url.search = params.toString();

    return new Request(url, {
        method: "GET",
        headers: {
            Cookie: "admin-session=private-token",
            Authorization: "Bearer private-token",
            "X-Forwarded-For": "192.0.2.1",
        },
    });
}

function createContext(slug = "atlas") {
    return {
        params: Promise.resolve({ slug }),
    };
}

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

describe("Public availability route", () => {

    it.each([
        { dailyPrice: 1500 },
        { currency: "GBP" },
        { dailyPrice: undefined },
    ])("geçersiz fiyat bilgisinde 502 döndürür: %o", async (patch) => {
        fetchMock.mockResolvedValue(
            Response.json({
                ...availabilityResponse,
                items: [{ ...vehicle, ...patch }],
            }),
        );

        const response = await GET(createRequest(), createContext());

        expect(response.status).toBe(502);
        expect(await response.json()).toMatchObject({
            error: { code: "INTERNAL_ERROR" },
        });
    });

    it("geçerli istekte 200 ve güvenli response döndürür", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                ...availabilityResponse,
                items: [
                    {
                        ...vehicle,
                        plate: "34 ABC 123",
                        tenantId: "private-tenant",
                        notes: "Internal notes",
                    },
                ],
            }),
        );

        const response = await GET(
            createRequest(),
            createContext(),
        );

        expect(response.status).toBe(200);

        expect(response.headers.get("Cache-Control"))
            .toBe("no-store");

        expect(await response.json())
            .toEqual(availabilityResponse);
    });

    it("backend'e doğru URL gönderir ve hassas header aktarmadan çalışır", async () => {
        fetchMock.mockResolvedValue(
            Response.json(availabilityResponse),
        );

        await GET(createRequest(), createContext());

        const expectedUrl = new URL(
            "http://localhost:3001/public/atlas/vehicles/availability",
        );

        const params = createValidParams();

        params.set("page", "1");
        params.set("limit", "20");

        expectedUrl.search = params.toString();

        expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
            expectedUrl,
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

    it("zorunlu parametre eksikse backend'e gitmeden 400 döndürür", async () => {
        const params = createValidParams();

        params.delete("pickupAt");

        const response = await GET(
            createRequest(params),
            createContext(),
        );

        expect(response.status).toBe(400);

        expect(await response.json()).toMatchObject({
            error: {
                code: "VALIDATION_ERROR",
            },
        });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("client tarafından gönderilen tenantId parametresini reddeder", async () => {
        const params = createValidParams();

        params.set("tenantId", "other-tenant");

        const response = await GET(
            createRequest(params),
            createContext(),
        );

        expect(response.status).toBe(400);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("geçersiz slug değerini reddeder", async () => {
        const response = await GET(
            createRequest(),
            createContext("../admin"),
        );

        expect(response.status).toBe(404);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("boş müsait araç listesini kabul eder", async () => {
        const emptyResponse = {
            ...availabilityResponse,
            items: [],
        };

        fetchMock.mockResolvedValue(
            Response.json(emptyResponse),
        );

        const response = await GET(
            createRequest(),
            createContext(),
        );

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual(emptyResponse);
    });

    it("429 durumunu ve Retry-After header değerini korur", async () => {
        fetchMock.mockResolvedValue(
            Response.json(
                {
                    error: {
                        code: "RATE_LIMITED",
                        message: "Internal backend message",
                    },
                },
                {
                    status: 429,
                    headers: {
                        "Retry-After": "30",
                    },
                },
            ),
        );

        const response = await GET(
            createRequest(),
            createContext(),
        );

        expect(response.status).toBe(429);

        expect(response.headers.get("Retry-After"))
            .toBe("30");

        expect(response.headers.get("Cache-Control"))
            .toBe("no-store");

        expect(await response.json()).toEqual({
            error: {
                code: "RATE_LIMITED",
                message: "Çok fazla istek gönderdiniz. Lütfen daha sonra tekrar deneyiniz.",
            },
        });
    });

    it("geçersiz backend response için 502 döndürür", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                items: [{}],
                pagination: availabilityResponse.pagination,
            }),
        );

        const response = await GET(
            createRequest(),
            createContext(),
        );

        expect(response.status).toBe(502);

        expect(await response.json()).toMatchObject({
            error: {
                code: "INTERNAL_ERROR",
            },
        });
    });
});
