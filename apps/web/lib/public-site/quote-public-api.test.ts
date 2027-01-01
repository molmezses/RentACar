import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import {
    fetchPublicQuote,
} from "./public-api";

import type {
    PublicQuoteRequest,
    PublicQuoteResponse,
} from "@/types/public-quote";

vi.mock("server-only", () => ({}));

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

    vi.stubEnv(
        "API_INTERNAL_URL",
        "http://localhost:3001",
    );

    vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {

    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe("fetchPublicQuote", () => {

    it("doğru endpoint üzerinden POST isteği gönderir", async () => {

        fetchMock.mockResolvedValue(
            Response.json(quoteResponse),
        );

        const result = await fetchPublicQuote(
            "atlas",
            quoteRequest,
        );

        expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
            new URL(
                "http://localhost:3001/public/atlas/reservations/quote",
            ),
            {
                method: "POST",
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(quoteRequest),
                cache: "no-store",
                redirect: "error",
                signal: expect.any(AbortSignal),
            },
        );

        expect(result).toEqual(quoteResponse);
    });

    it("farklı tenant için doğru endpoint kullanır", async () => {

        fetchMock.mockResolvedValue(
            Response.json(quoteResponse),
        );

        await fetchPublicQuote(
            "another-company",
            quoteRequest,
        );

        expect(fetchMock).toHaveBeenCalledWith(
            new URL(
                "http://localhost:3001/public/another-company/reservations/quote",
            ),
            expect.any(Object),
        );
    });

    it("geçersiz slug için istek göndermez", async () => {

        await expect(
            fetchPublicQuote("../admin", quoteRequest),
        ).rejects.toMatchObject({
            status: 404,
            code: "RESOURCE_NOT_FOUND",
        });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("geçersiz request için backend isteği göndermez", async () => {

        await expect(
            fetchPublicQuote("atlas", {
                ...quoteRequest,
                vehicleId: "",
            }),
        ).rejects.toMatchObject({
            status: 400,
            code: "VALIDATION_ERROR",
        });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("izinsiz fiyat alanlarını backende göndermez", async () => {

        const invalidRequest = {
            ...quoteRequest,
            rentalTotal: "1.00",
        };

        await expect(
            fetchPublicQuote("atlas", invalidRequest),
        ).rejects.toMatchObject({
            status: 400,
            code: "VALIDATION_ERROR",
        });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("fazladan gelen hassas alanları kaldırır", async () => {

        fetchMock.mockResolvedValue(
            Response.json({
                ...quoteResponse,
                tenantId: "private-tenant-id",
                internalNotes: "Private information",
            }),
        );

        expect(
            await fetchPublicQuote("atlas", quoteRequest),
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
            await fetchPublicQuote("atlas", quoteRequest),
        ).toEqual(response);
    });

    it("geçersiz quote response değerini reddeder", async () => {

        fetchMock.mockResolvedValue(
            Response.json({
                ...quoteResponse,
                rentalTotal: 5100,
            }),
        );

        await expect(
            fetchPublicQuote("atlas", quoteRequest),
        ).rejects.toMatchObject({
            status: 502,
            code: "INTERNAL_ERROR",
        });
    });

    it("beklenmeyen 201 response değerini reddeder", async () => {

        fetchMock.mockResolvedValue(
            Response.json(quoteResponse, {
                status: 201,
            }),
        );

        await expect(
            fetchPublicQuote("atlas", quoteRequest),
        ).rejects.toMatchObject({
            status: 502,
        });
    });

    it("JSON olmayan başarılı response değerini reddeder", async () => {

        fetchMock.mockResolvedValue(
            new Response("Invalid JSON"),
        );

        await expect(
            fetchPublicQuote("atlas", quoteRequest),
        ).rejects.toMatchObject({
            status: 502,
        });
    });

    it("bağlantı hatasını güvenli API hatasına dönüştürür", async () => {

        fetchMock.mockRejectedValue(
            new Error("Connection failed"),
        );

        await expect(
            fetchPublicQuote("atlas", quoteRequest),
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
        [413, "PAYLOAD_TOO_LARGE"],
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
                fetchPublicQuote("atlas", quoteRequest),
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
            fetchPublicQuote("atlas", quoteRequest),
        ).rejects.toMatchObject({
            status: 429,
            code: "RATE_LIMITED",
            retryAfter: "30",
        });
    });
});