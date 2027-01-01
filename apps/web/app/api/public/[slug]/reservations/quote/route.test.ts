
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import { POST } from "./route";

import type {
    PublicQuoteRequest,
    PublicQuoteResponse,
} from "@/types/public-quote";

vi.mock("server-only", () => ({}));

const fetchMock = vi.fn();

const MAX_BODY_BYTES = 100 * 1024;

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

const routeUrl =
    "http://localhost:3000/api/public/atlas/reservations/quote";

function createContext(slug = "atlas") {

    return {
        params: Promise.resolve({ slug }),
    };
}

function createRequest(
    body: unknown = quoteRequest,
    url = routeUrl,
): Request {

    return new Request(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
    });
}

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

describe("Public quote route", () => {

    it("geçerli istekte güvenli fiyat teklifi döndürür", async () => {

        fetchMock.mockResolvedValue(
            Response.json(quoteResponse),
        );

        const response = await POST(
            createRequest(),
            createContext(),
        );

        expect(response.status).toBe(200);

        expect(await response.json()).toEqual(
            quoteResponse,
        );

        expect(
            response.headers.get("Cache-Control"),
        ).toBe("no-store");
    });

    it("backende doğru URL ve POST body gönderir", async () => {

        fetchMock.mockResolvedValue(
            Response.json(quoteResponse),
        );

        await POST(
            createRequest(),
            createContext(),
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
    });

    it("hassas request header değerlerini backende aktarmaz", async () => {

        fetchMock.mockResolvedValue(
            Response.json(quoteResponse),
        );

        const request = new Request(routeUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: "Bearer private-token",
                Cookie: "session=private-session",
                "X-Forwarded-For": "192.0.2.10",
                "X-Tenant-Id": "private-tenant",
            },
            body: JSON.stringify(quoteRequest),
        });

        const response = await POST(
            request,
            createContext(),
        );

        expect(response.status).toBe(200);

        expect(fetchMock).toHaveBeenCalledWith(
            expect.any(URL),
            expect.objectContaining({
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json",
                },
            }),
        );
    });

    it("geçersiz slug için backend isteği göndermez", async () => {

        const response = await POST(
            createRequest(),
            createContext("../admin"),
        );

        expect(response.status).toBe(404);

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("URL query parametrelerini reddeder", async () => {

        const response = await POST(
            createRequest(
                quoteRequest,
                `${routeUrl}?tenantId=another-tenant`,
            ),
            createContext(),
        );

        expect(response.status).toBe(400);

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([
        "tenantId",
        "dailyPrice",
        "rentalTotal",
        "currency",
        "customer",
        "email",
    ])(
        "izinsiz request alanını reddeder: %s",
        async (field) => {

            const response = await POST(
                createRequest({
                    ...quoteRequest,
                    [field]: "unauthorized-value",
                }),
                createContext(),
            );

            expect(response.status).toBe(400);

            expect(await response.json()).toMatchObject({
                error: {
                    code: "VALIDATION_ERROR",
                },
            });

            expect(fetchMock).not.toHaveBeenCalled();
        },
    );

    it("eksik araç kimliğini reddeder", async () => {

        const response = await POST(
            createRequest({
                ...quoteRequest,
                vehicleId: "",
            }),
            createContext(),
        );

        expect(response.status).toBe(400);

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("geçersiz tarih aralığını reddeder", async () => {

        const response = await POST(
            createRequest({
                ...quoteRequest,
                returnAt: quoteRequest.pickupAt,
            }),
            createContext(),
        );

        expect(response.status).toBe(400);

        expect(await response.json()).toMatchObject({
            error: {
                code: "INVALID_DATE_RANGE",
            },
        });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("geçersiz JSON değerini reddeder", async () => {

        const request = new Request(routeUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: '{"vehicleId":',
        });

        const response = await POST(
            request,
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

    it("boş request body değerini reddeder", async () => {

        const request = new Request(routeUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
        });

        const response = await POST(
            request,
            createContext(),
        );

        expect(response.status).toBe(400);

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([
        "text/plain",
        "application/xml",
        "application/x-www-form-urlencoded",
        "multipart/form-data",
    ])(
        "desteklenmeyen Content-Type değerini reddeder: %s",
        async (contentType) => {

            const request = new Request(routeUrl, {
                method: "POST",
                headers: {
                    "Content-Type": contentType,
                },
                body: JSON.stringify(quoteRequest),
            });

            const response = await POST(
                request,
                createContext(),
            );

            expect(response.status).toBe(415);

            expect(fetchMock).not.toHaveBeenCalled();
        },
    );

    it("Content-Type bulunmadığında isteği reddeder", async () => {

        const request = new Request(routeUrl, {
            method: "POST",
        });

        const response = await POST(
            request,
            createContext(),
        );

        expect(response.status).toBe(415);

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("charset içeren JSON Content-Type değerini kabul eder", async () => {

        fetchMock.mockResolvedValue(
            Response.json(quoteResponse),
        );

        const request = new Request(routeUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json; charset=utf-8",
            },
            body: JSON.stringify(quoteRequest),
        });

        const response = await POST(
            request,
            createContext(),
        );

        expect(response.status).toBe(200);
    });

    it("geçersiz Content-Length değerini reddeder", async () => {

        const request = new Request(routeUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Content-Length": "invalid",
            },
            body: JSON.stringify(quoteRequest),
        });

        const response = await POST(
            request,
            createContext(),
        );

        expect(response.status).toBe(400);

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("Content-Length sınırı aşıldığında 413 döndürür", async () => {

        const request = new Request(routeUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Content-Length": String(
                    MAX_BODY_BYTES + 1,
                ),
            },
            body: JSON.stringify(quoteRequest),
        });

        const response = await POST(
            request,
            createContext(),
        );

        expect(response.status).toBe(413);

        expect(await response.json()).toMatchObject({
            error: {
                code: "PAYLOAD_TOO_LARGE",
            },
        });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("Content-Length olmadan büyük body gönderildiğinde 413 döndürür", async () => {

        const request = new Request(routeUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: "a".repeat(MAX_BODY_BYTES + 1),
        });

        expect(
            request.headers.get("Content-Length"),
        ).toBeNull();

        const response = await POST(
            request,
            createContext(),
        );

        expect(response.status).toBe(413);

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("küçük Content-Length ile büyük body gönderilmesini engeller", async () => {

        const request = new Request(routeUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Content-Length": "10",
            },
            body: "a".repeat(MAX_BODY_BYTES + 1),
        });

        const response = await POST(
            request,
            createContext(),
        );

        expect(response.status).toBe(413);

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("100 KB sınırındaki geçerli JSON isteğini kabul eder", async () => {

        fetchMock.mockResolvedValue(
            Response.json(quoteResponse),
        );

        const json = JSON.stringify(quoteRequest);

        const byteLength =
            new TextEncoder().encode(json).byteLength;

        const body =
            json + " ".repeat(MAX_BODY_BYTES - byteLength);

        const request = new Request(routeUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body,
        });

        const response = await POST(
            request,
            createContext(),
        );

        expect(response.status).toBe(200);
    });

    it("geçersiz UTF-8 verisini reddeder", async () => {

        const request = new Request(routeUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: new Uint8Array([0xff, 0xff]),
        });

        const response = await POST(
            request,
            createContext(),
        );

        expect(response.status).toBe(400);

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("hassas backend response alanlarını kaldırır", async () => {

        fetchMock.mockResolvedValue(
            Response.json({
                ...quoteResponse,
                tenantId: "private-id",
                internalNotes: "Private information",
            }),
        );

        const response = await POST(
            createRequest(),
            createContext(),
        );

        expect(await response.json()).toEqual(
            quoteResponse,
        );
    });

    it("geçersiz backend fiyat teklifini reddeder", async () => {

        fetchMock.mockResolvedValue(
            Response.json({
                ...quoteResponse,
                rentalTotal: "1.00",
            }),
        );

        const response = await POST(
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

    it("409 rezervasyon çakışması bilgisini korur", async () => {

        fetchMock.mockResolvedValue(
            Response.json(
                {
                    error: {
                        code: "RESERVATION_CONFLICT",
                    },
                },
                { status: 409 },
            ),
        );

        const response = await POST(
            createRequest(),
            createContext(),
        );

        expect(response.status).toBe(409);

        expect(await response.json()).toMatchObject({
            error: {
                code: "RESERVATION_CONFLICT",
            },
        });
    });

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

        const response = await POST(
            createRequest(),
            createContext(),
        );

        expect(response.status).toBe(429);

        expect(
            response.headers.get("Retry-After"),
        ).toBe("30");

        expect(
            response.headers.get("Cache-Control"),
        ).toBe("no-store");
    });

    it("backend bağlantı hatasını güvenli yanıta dönüştürür", async () => {

        fetchMock.mockRejectedValue(
            new Error("Private connection information"),
        );

        const response = await POST(
            createRequest(),
            createContext(),
        );

        expect(response.status).toBe(502);

        expect(await response.text()).not.toContain(
            "Private connection information",
        );
    });
});