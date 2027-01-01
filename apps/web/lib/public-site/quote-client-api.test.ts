import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import {
    fetchPublicQuoteClient,
} from "./client-api";

import type {
    PublicQuoteRequest,
    PublicQuoteResponse,
} from "@/types/public-quote";

const fetchMock = vi.fn();

const quoteRequest: PublicQuoteRequest = {
    vehicleId: "vehicle-1",
    pickupLocationId: "location-1",
    returnLocationId: "location-2",
    pickupAt: "2027-01-10T10:00:00+03:00",
    returnAt: "2027-01-13T10:00:00+03:00",
    extras: [
        {
            extraServiceId: "extra-1",
            quantity: 2,
        },
    ],
};

const quoteResponse: PublicQuoteResponse = {
    rentalDays: 3,
    dailyPrice: "1500.00",
    vehicleTotal: "4500.00",
    extrasTotal: "600.00",
    rentalTotal: "5100.00",
    depositAmount: "3000.00",
    currency: "TRY",
    quoteToken: "examplePayload.exampleSignature",
};

beforeEach(() => {

    vi.resetAllMocks();

    vi.useFakeTimers({
        toFake: ["Date"],
    });

    vi.setSystemTime(
        new Date("2027-01-01T10:00:00Z"),
    );

    vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {

    vi.useRealTimers();

    vi.unstubAllGlobals();
});

describe("fetchPublicQuoteClient", () => {

    it("doğru BFF endpoint üzerinden POST isteği gönderir", async () => {

        fetchMock.mockResolvedValue(
            Response.json(quoteResponse),
        );

        const result = await fetchPublicQuoteClient(
            "atlas",
            quoteRequest,
        );

        expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
            "/api/public/atlas/reservations/quote",
            {
                method: "POST",
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(quoteRequest),
                credentials: "omit",
                cache: "no-store",
                redirect: "error",
                signal: undefined,
            },
        );

        expect(result).toEqual(quoteResponse);
    });

    it("farklı tenant için doğru endpoint kullanır", async () => {

        fetchMock.mockResolvedValue(
            Response.json(quoteResponse),
        );

        await fetchPublicQuoteClient(
            "another-company",
            quoteRequest,
        );

        expect(fetchMock).toHaveBeenCalledWith(
            "/api/public/another-company/reservations/quote",
            expect.any(Object),
        );
    });

    it("geçersiz slug için istek göndermez", async () => {

        await expect(
            fetchPublicQuoteClient(
                "../admin",
                quoteRequest,
            ),
        ).rejects.toMatchObject({
            status: 404,
            code: "RESOURCE_NOT_FOUND",
        });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("geçersiz request değerini reddeder", async () => {

        await expect(
            fetchPublicQuoteClient("atlas", {
                ...quoteRequest,
                vehicleId: "",
            }),
        ).rejects.toMatchObject({
            status: 400,
            code: "VALIDATION_ERROR",
        });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("müşteri bilgilerini quote endpointine göndermez", async () => {

        const invalidRequest = {
            ...quoteRequest,
            customer: {
                email: "customer@example.com",
            },
        };

        await expect(
            fetchPublicQuoteClient(
                "atlas",
                invalidRequest,
            ),
        ).rejects.toMatchObject({
            status: 400,
            code: "VALIDATION_ERROR",
        });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("AbortSignal değerini fetch fonksiyonuna aktarır", async () => {

        const controller = new AbortController();

        fetchMock.mockResolvedValue(
            Response.json(quoteResponse),
        );

        await fetchPublicQuoteClient(
            "atlas",
            quoteRequest,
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
            fetchPublicQuoteClient(
                "atlas",
                quoteRequest,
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
            fetchPublicQuoteClient(
                "atlas",
                quoteRequest,
            ),
        ).rejects.toBe(error);
    });

    it("fetch tamamlanırken iptal edilen isteği reddeder", async () => {

        const controller = new AbortController();

        fetchMock.mockImplementation(async () => {

            controller.abort();

            return Response.json(quoteResponse);
        });

        await expect(
            fetchPublicQuoteClient(
                "atlas",
                quoteRequest,
                controller.signal,
            ),
        ).rejects.toMatchObject({
            name: "AbortError",
        });
    });

    it("response okunurken iptal edilen isteği reddeder", async () => {

        const controller = new AbortController();

        fetchMock.mockResolvedValue({
            ok: true,
            status: 200,
            json: async () => {

                controller.abort();

                return quoteResponse;
            },
        });

        await expect(
            fetchPublicQuoteClient(
                "atlas",
                quoteRequest,
                controller.signal,
            ),
        ).rejects.toMatchObject({
            name: "AbortError",
        });
    });

    it("bağlantı hatasını güvenli API hatasına dönüştürür", async () => {

        fetchMock.mockRejectedValue(
            new Error("Network failed"),
        );

        await expect(
            fetchPublicQuoteClient("atlas", quoteRequest),
        ).rejects.toMatchObject({
            status: 502,
            code: "INTERNAL_ERROR",
        });
    });

    it.each([
        [400, "VALIDATION_ERROR"],
        [400, "INVALID_DATE_RANGE"],
        [404, "RESOURCE_NOT_FOUND"],
        [409, "CONFLICT"],
        [409, "RESERVATION_CONFLICT"],
        [429, "RATE_LIMITED"],
        [500, "INTERNAL_ERROR"],
    ])(
        "%s ve %s hatasını doğru yönetir",
        async (status, code) => {

            fetchMock.mockResolvedValue(
                Response.json(
                    {
                        error: { code },
                    },
                    { status },
                ),
            );

            await expect(
                fetchPublicQuoteClient(
                    "atlas",
                    quoteRequest,
                ),
            ).rejects.toMatchObject({
                status,
                code,
            });
        },
    );

    it("429 ve Retry-After bilgisini korur", async () => {

        fetchMock.mockResolvedValue(
            Response.json(
                {
                    error: {
                        code: "RATE_LIMITED",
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

        await expect(
            fetchPublicQuoteClient("atlas", quoteRequest),
        ).rejects.toMatchObject({
            status: 429,
            code: "RATE_LIMITED",
            retryAfter: "30",
        });
    });

    it("geçersiz Retry-After değerini reddeder", async () => {

        fetchMock.mockResolvedValue(
            Response.json(
                {},
                {
                    status: 429,
                    headers: {
                        "Retry-After": "-10",
                    },
                },
            ),
        );

        await expect(
            fetchPublicQuoteClient("atlas", quoteRequest),
        ).rejects.toMatchObject({
            status: 429,
            retryAfter: null,
        });
    });

    it("geçersiz fiyat teklifini reddeder", async () => {

        fetchMock.mockResolvedValue(
            Response.json({
                ...quoteResponse,
                rentalTotal: "1.00",
            }),
        );

        await expect(
            fetchPublicQuoteClient("atlas", quoteRequest),
        ).rejects.toMatchObject({
            status: 502,
            code: "INTERNAL_ERROR",
        });
    });

    it("JSON olmayan başarılı yanıtı reddeder", async () => {

        fetchMock.mockResolvedValue(
            new Response("Invalid JSON"),
        );

        await expect(
            fetchPublicQuoteClient("atlas", quoteRequest),
        ).rejects.toMatchObject({
            status: 502,
        });
    });

    it("beklenmeyen 201 yanıtını reddeder", async () => {

        fetchMock.mockResolvedValue(
            Response.json(quoteResponse, {
                status: 201,
            }),
        );

        await expect(
            fetchPublicQuoteClient("atlas", quoteRequest),
        ).rejects.toMatchObject({
            status: 502,
        });
    });

    it("fazladan hassas response alanlarını kaldırır", async () => {

        fetchMock.mockResolvedValue(
            Response.json({
                ...quoteResponse,
                tenantId: "private-id",
                internalNotes: "Private information",
            }),
        );

        expect(
            await fetchPublicQuoteClient(
                "atlas",
                quoteRequest,
            ),
        ).toEqual(quoteResponse);
    });

    it("depozito null olduğunda kabul eder", async () => {

        const response = {
            ...quoteResponse,
            depositAmount: null,
        };

        fetchMock.mockResolvedValue(
            Response.json(response),
        );

        expect(
            await fetchPublicQuoteClient(
                "atlas",
                quoteRequest,
            ),
        ).toEqual(response);
    });
});