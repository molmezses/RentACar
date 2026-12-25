import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import {
    fetchPublicAvailabilityClient,
} from "./client-api";

const fetchMock = vi.fn();

const query = {
    pickupLocationId: "location-1",
    returnLocationId: "location-2",
    pickupAt: "2026-12-25T10:00:00+03:00",
    returnAt: "2026-12-27T10:00:00+03:00",
};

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

const availability = {
    items: [vehicle],
    pagination: {
        page: 1,
        limit: 20,
        hasNextPage: false,
    },
};

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("fetchPublicAvailabilityClient", () => {

    it("doğru BFF endpoint üzerinden müsait araçları getirir", async () => {
        fetchMock.mockResolvedValue(
            Response.json(availability),
        );

        const result = await fetchPublicAvailabilityClient(
            "atlas",
            query,
        );

        const params = new URLSearchParams(query);

        expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
            `/api/public/atlas/vehicles/availability?${params.toString()}`,
            {
                method: "GET",
                headers: {
                    Accept: "application/json",
                },
                credentials: "omit",
                cache: "no-store",
                redirect: "error",
                signal: undefined,
            },
        );

        expect(result).toEqual(availability);
    });

    it("geçersiz slug için istek göndermez", async () => {
        await expect(
            fetchPublicAvailabilityClient("../admin", query),
        ).rejects.toMatchObject({ status: 404 });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("AbortSignal değerini fetch fonksiyonuna aktarır", async () => {
        const controller = new AbortController();

        fetchMock.mockResolvedValue(
            Response.json(availability),
        );

        await fetchPublicAvailabilityClient(
            "atlas",
            query,
            controller.signal,
        );

        expect(fetchMock).toHaveBeenCalledWith(
            expect.any(String),
            expect.objectContaining({
                signal: controller.signal,
            }),
        );
    });

    it("önceden iptal edilmiş isteği göndermez", async () => {
        const controller = new AbortController();

        controller.abort();

        await expect(
            fetchPublicAvailabilityClient(
                "atlas",
                query,
                controller.signal,
            ),
        ).rejects.toMatchObject({
            name: "AbortError",
        });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("AbortError hatasını değiştirmeden iletir", async () => {
        const error = new DOMException(
            "Request aborted",
            "AbortError",
        );

        fetchMock.mockRejectedValue(error);

        await expect(
            fetchPublicAvailabilityClient("atlas", query),
        ).rejects.toBe(error);
    });

    it("bağlantı hatasını güvenli API hatasına dönüştürür", async () => {
        fetchMock.mockRejectedValue(
            new Error("Network error"),
        );

        await expect(
            fetchPublicAvailabilityClient("atlas", query),
        ).rejects.toMatchObject({
            status: 502,
            code: "INTERNAL_ERROR",
        });
    });

    it("429 ve Retry-After bilgisini korur", async () => {
        fetchMock.mockResolvedValue(
            Response.json(
                { error: { code: "RATE_LIMITED" } },
                {
                    status: 429,
                    headers: { "Retry-After": "30" },
                },
            ),
        );

        await expect(
            fetchPublicAvailabilityClient("atlas", query),
        ).rejects.toMatchObject({
            status: 429,
            code: "RATE_LIMITED",
            retryAfter: "30",
        });
    });

    it("geçersiz response verisini reddeder", async () => {
        fetchMock.mockResolvedValue(
            Response.json({}),
        );

        await expect(
            fetchPublicAvailabilityClient("atlas", query),
        ).rejects.toMatchObject({
            status: 502,
            code: "INTERNAL_ERROR",
        });
    });

    it("hassas araç alanlarını temizler", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                ...availability,
                items: [
                    {
                        ...vehicle,
                        plate: "34 ABC 123",
                        notes: "Private information",
                    },
                ],
            }),
        );

        expect(
            await fetchPublicAvailabilityClient("atlas", query),
        ).toEqual(availability);
    });

    it("istenenden farklı pagination bilgisini reddeder", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                ...availability,
                pagination: {
                    ...availability.pagination,
                    page: 2,
                },
            }),
        );

        await expect(
            fetchPublicAvailabilityClient("atlas", query),
        ).rejects.toMatchObject({
            status: 502,
        });
    });
});
