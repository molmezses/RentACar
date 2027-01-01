// @vitest-environment jsdom

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import {
    act,
    cleanup,
    renderHook,
} from "@testing-library/react";

import type {
    PublicQuoteRequest,
    PublicQuoteResponse,
} from "@/types/public-quote";

import {
    useQuote,
    QUOTE_LIFETIME_MS,
    QUOTE_EXPIRY_SAFETY_MS,
} from "./use-quote";

import {
    fetchPublicQuoteClient,
} from "./client-api";

import {
    PublicApiError,
} from "./error-utils";

vi.mock("./client-api", () => ({
    fetchPublicQuoteClient: vi.fn(),
}));

const fetchMock = vi.mocked(
    fetchPublicQuoteClient,
);

const initialTime =
    new Date("2027-01-01T10:00:00Z").getTime();

const effectiveLifetime =
    QUOTE_LIFETIME_MS - QUOTE_EXPIRY_SAFETY_MS;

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

const secondRequest: PublicQuoteRequest = {
    ...quoteRequest,
    extras: [
        {
            extraServiceId: "extra-1",
            quantity: 3,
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

const secondResponse: PublicQuoteResponse = {
    ...quoteResponse,
    extrasTotal: "900.00",
    rentalTotal: "5400.00",
    quoteToken: "secondPayload.secondSignature",
};

type HookProps = {
    slug: string;
    request: PublicQuoteRequest | null;
    quoteVersion: number;
};

function renderQuote(
    request: PublicQuoteRequest | null = quoteRequest,
    slug = "atlas",
    quoteVersion = 1,
) {

    return renderHook(
        (props: HookProps) =>
            useQuote(
                props.slug,
                props.request,
                props.quoteVersion,
            ),
        {
            initialProps: {
                slug,
                request,
                quoteVersion,
            },
        },
    );
}

function createDeferred<T>() {

    let resolve!: (value: T) => void;

    let reject!: (reason: unknown) => void;

    const promise = new Promise<T>(
        (res, rej) => {
            resolve = res;
            reject = rej;
        },
    );

    return {
        promise,
        resolve,
        reject,
    };
}

async function advanceTime(milliseconds: number) {

    await act(async () => {

        await vi.advanceTimersByTimeAsync(
            milliseconds,
        );
    });
}

beforeEach(() => {

    vi.resetAllMocks();

    vi.useFakeTimers();

    vi.setSystemTime(initialTime);
});

afterEach(() => {

    cleanup();

    vi.useRealTimers();
});

describe("useQuote", () => {

    it("başlangıçta otomatik fiyat isteği göndermez", async () => {

        const { result } = renderQuote();

        await advanceTime(1000);

        expect(result.current.state).toEqual({
            status: "idle",
        });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("request null olduğunda fiyat isteği göndermez", async () => {

        const { result } = renderQuote(null);

        await act(async () => {

            await result.current.requestQuote();
        });

        expect(result.current.state).toEqual({
            status: "idle",
        });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("manuel istek sırasında loading durumuna geçer", async () => {

        const deferred =
            createDeferred<PublicQuoteResponse>();

        fetchMock.mockReturnValue(deferred.promise);

        const { result } = renderQuote();

        act(() => {

            void result.current.requestQuote();
        });

        expect(result.current.state).toEqual({
            status: "loading",
        });

        expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
            "atlas",
            quoteRequest,
            expect.any(AbortSignal),
        );

        await act(async () => {

            deferred.resolve(quoteResponse);
        });

        expect(result.current.state.status).toBe(
            "success",
        );
    });

    it("başarılı teklifi ve geçerlilik süresini saklar", async () => {

        fetchMock.mockResolvedValue(quoteResponse);

        const { result } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        expect(result.current.state).toEqual({
            status: "success",
            quote: {
                response: quoteResponse,
                expiresAt:
                    initialTime + effectiveLifetime,
            },
        });
    });

    it("API hatasını error state olarak döndürür", async () => {

        const error = new PublicApiError(
            429,
            "RATE_LIMITED",
            "30",
        );

        fetchMock.mockRejectedValue(error);

        const { result } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        expect(result.current.state).toEqual({
            status: "error",
            error,
        });
    });

    it("beklenmeyen hatayı güvenli API hatasına dönüştürür", async () => {

        fetchMock.mockRejectedValue(
            new Error("Private error"),
        );

        const { result } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        expect(result.current.state).toMatchObject({
            status: "error",
            error: {
                status: 502,
                code: "INTERNAL_ERROR",
            },
        });
    });

    it("retry ile aynı fiyat isteğini tekrar gönderir", async () => {

        fetchMock
            .mockRejectedValueOnce(
                new PublicApiError(
                    502,
                    "INTERNAL_ERROR",
                ),
            )
            .mockResolvedValueOnce(quoteResponse);

        const { result } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        expect(result.current.state.status).toBe(
            "error",
        );

        await act(async () => {

            await result.current.retry();
        });

        expect(fetchMock).toHaveBeenCalledTimes(2);

        expect(result.current.state.status).toBe(
            "success",
        );
    });

    it("aynı request değerleriyle yeniden render edildiğinde sonucu korur", async () => {

        fetchMock.mockResolvedValue(quoteResponse);

        const { result, rerender } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        rerender({
            slug: "atlas",
            request: {
                ...quoteRequest,
            },
            quoteVersion: 1,
        });

        expect(result.current.state.status).toBe(
            "success",
        );

        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("ek hizmet seçimi değiştiğinde eski teklifi temizler", async () => {

        fetchMock.mockResolvedValue(quoteResponse);

        const { result, rerender } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        rerender({
            slug: "atlas",
            request: secondRequest,
            quoteVersion: 2,
        });

        expect(result.current.state).toEqual({
            status: "idle",
        });

        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("quoteVersion değiştiğinde eski teklifi temizler", async () => {

        fetchMock.mockResolvedValue(quoteResponse);

        const { result, rerender } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        rerender({
            slug: "atlas",
            request: quoteRequest,
            quoteVersion: 2,
        });

        expect(result.current.state).toEqual({
            status: "idle",
        });
    });

    it("request değişikliğinde eski isteği iptal eder", async () => {

        const deferred =
            createDeferred<PublicQuoteResponse>();

        fetchMock.mockReturnValue(deferred.promise);

        const { result, rerender } = renderQuote();

        act(() => {

            void result.current.requestQuote();
        });

        const signal =
            fetchMock.mock.calls[0][2];

        rerender({
            slug: "atlas",
            request: secondRequest,
            quoteVersion: 2,
        });

        expect(signal?.aborted).toBe(true);

        await act(async () => {

            deferred.resolve(quoteResponse);
        });

        expect(result.current.state).toEqual({
            status: "idle",
        });
    });

    it("yeni istekten sonra gelen eski yanıtı yok sayar", async () => {

        const first =
            createDeferred<PublicQuoteResponse>();

        const second =
            createDeferred<PublicQuoteResponse>();

        fetchMock
            .mockReturnValueOnce(first.promise)
            .mockReturnValueOnce(second.promise);

        const { result } = renderQuote();

        act(() => {

            void result.current.requestQuote();

            void result.current.requestQuote();
        });

        expect(
            fetchMock.mock.calls[0][2]?.aborted,
        ).toBe(true);

        await act(async () => {

            second.resolve(secondResponse);
        });

        await act(async () => {

            first.resolve(quoteResponse);
        });

        expect(result.current.state).toMatchObject({
            status: "success",
            quote: {
                response: secondResponse,
            },
        });
    });

    it("eski istekten geç gelen hatayı yok sayar", async () => {

        const first =
            createDeferred<PublicQuoteResponse>();

        fetchMock
            .mockReturnValueOnce(first.promise)
            .mockResolvedValueOnce(secondResponse);

        const { result } = renderQuote();

        act(() => {

            void result.current.requestQuote();
        });

        await act(async () => {

            await result.current.requestQuote();
        });

        await act(async () => {

            first.reject(
                new PublicApiError(
                    502,
                    "INTERNAL_ERROR",
                ),
            );
        });

        expect(result.current.state).toMatchObject({
            status: "success",
            quote: {
                response: secondResponse,
            },
        });
    });

    it("tenant değişiminde önceki fiyat teklifini göstermez", async () => {

        fetchMock.mockResolvedValue(quoteResponse);

        const { result, rerender } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        rerender({
            slug: "another-company",
            request: quoteRequest,
            quoteVersion: 1,
        });

        expect(result.current.state).toEqual({
            status: "idle",
        });
    });

    it("request null olduğunda önceki teklifi göstermez", async () => {

        fetchMock.mockResolvedValue(quoteResponse);

        const { result, rerender } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        rerender({
            slug: "atlas",
            request: null,
            quoteVersion: 1,
        });

        expect(result.current.state).toEqual({
            status: "idle",
        });
    });

    it("A-B-A değişiminde önceki A teklifini tekrar göstermez", async () => {

        fetchMock.mockResolvedValue(quoteResponse);

        const { result, rerender } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        rerender({
            slug: "atlas",
            request: secondRequest,
            quoteVersion: 2,
        });

        rerender({
            slug: "atlas",
            request: quoteRequest,
            quoteVersion: 3,
        });

        expect(result.current.state).toEqual({
            status: "idle",
        });
    });

    it("geçerlilik süresi dolana kadar teklifi korur", async () => {

        fetchMock.mockResolvedValue(quoteResponse);

        const { result } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        await advanceTime(effectiveLifetime - 1);

        expect(result.current.state.status).toBe(
            "success",
        );
    });

    it("geçerlilik süresi dolduğunda expired durumuna geçer", async () => {

        fetchMock.mockResolvedValue(quoteResponse);

        const { result } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        await advanceTime(effectiveLifetime);

        expect(result.current.state).toEqual({
            status: "expired",
        });
    });

    it("süresi dolduktan sonra yeni fiyat teklifi alabilir", async () => {

        fetchMock
            .mockResolvedValueOnce(quoteResponse)
            .mockResolvedValueOnce(secondResponse);

        const { result } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        await advanceTime(effectiveLifetime);

        await act(async () => {

            await result.current.requestQuote();
        });

        expect(result.current.state).toMatchObject({
            status: "success",
            quote: {
                response: secondResponse,
            },
        });
    });

    it("çok geç gelen fiyat teklifini geçerli kabul etmez", async () => {

        const deferred =
            createDeferred<PublicQuoteResponse>();

        fetchMock.mockReturnValue(deferred.promise);

        const { result } = renderQuote();

        act(() => {

            void result.current.requestQuote();
        });

        await advanceTime(effectiveLifetime);

        await act(async () => {

            deferred.resolve(quoteResponse);
        });

        expect(result.current.state).toEqual({
            status: "expired",
        });
    });

    it("sekme tekrar odaklandığında süresi dolan teklifi temizler", async () => {

        fetchMock.mockResolvedValue(quoteResponse);

        const { result } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        vi.setSystemTime(
            initialTime + effectiveLifetime + 1000,
        );

        act(() => {

            window.dispatchEvent(
                new Event("focus"),
            );
        });

        expect(result.current.state).toEqual({
            status: "expired",
        });
    });

    it("component kaldırıldığında devam eden isteği iptal eder", async () => {

        const deferred =
            createDeferred<PublicQuoteResponse>();

        fetchMock.mockReturnValue(deferred.promise);

        const { result, unmount } = renderQuote();

        act(() => {

            void result.current.requestQuote();
        });

        const signal =
            fetchMock.mock.calls[0][2];

        unmount();

        expect(signal?.aborted).toBe(true);

        await act(async () => {

            deferred.resolve(quoteResponse);
        });
    });
});

describe("Quote price reconfirmation", () => {

    it("ilk fiyat teklifini değişmiş fiyat olarak işaretlemez", async () => {

        fetchMock.mockResolvedValue(
            quoteResponse,
        );

        const { result } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        expect(
            result.current.priceChanged,
        ).toBe(false);
    });

    it("aynı rezervasyon için değişen fiyatı tespit eder", async () => {

        fetchMock
            .mockResolvedValueOnce(quoteResponse)
            .mockResolvedValueOnce(secondResponse);

        const { result } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        await act(async () => {

            await result.current.requestQuote();
        });

        expect(
            result.current.priceChanged,
        ).toBe(true);
    });

    it("yalnızca quote token değiştiğinde fiyat değişikliği göstermez", async () => {

        fetchMock
            .mockResolvedValueOnce(quoteResponse)
            .mockResolvedValueOnce({
                ...quoteResponse,
                quoteToken: "newPayload.newSignature",
            });

        const { result } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        await act(async () => {

            await result.current.requestQuote();
        });

        expect(
            result.current.priceChanged,
        ).toBe(false);
    });

    it("depozito değişikliğini tespit eder", async () => {

        fetchMock
            .mockResolvedValueOnce(quoteResponse)
            .mockResolvedValueOnce({
                ...quoteResponse,
                depositAmount: "4000.00",
            });

        const { result } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        await act(async () => {

            await result.current.requestQuote();
        });

        expect(
            result.current.priceChanged,
        ).toBe(true);
    });

    it("farklı rezervasyon seçimlerinin fiyatlarını karşılaştırmaz", async () => {

        fetchMock
            .mockResolvedValueOnce(quoteResponse)
            .mockResolvedValueOnce(secondResponse);

        const { result, rerender } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        rerender({
            slug: "atlas",
            request: secondRequest,
            quoteVersion: 2,
        });

        await act(async () => {

            await result.current.requestQuote();
        });

        expect(
            result.current.priceChanged,
        ).toBe(false);
    });

    it("tenant değişiminde önceki tenant fiyatıyla karşılaştırma yapmaz", async () => {

        fetchMock
            .mockResolvedValueOnce(quoteResponse)
            .mockResolvedValueOnce(secondResponse);

        const { result, rerender } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        rerender({
            slug: "another-company",
            request: quoteRequest,
            quoteVersion: 1,
        });

        await act(async () => {

            await result.current.requestQuote();
        });

        expect(
            result.current.priceChanged,
        ).toBe(false);
    });

    it("süresi dolan teklif yeniden alındığında fiyat değişimini tespit eder", async () => {

        fetchMock
            .mockResolvedValueOnce(quoteResponse)
            .mockResolvedValueOnce(secondResponse);

        const { result } = renderQuote();

        await act(async () => {

            await result.current.requestQuote();
        });

        await advanceTime(effectiveLifetime);

        expect(
            result.current.state.status,
        ).toBe("expired");

        await act(async () => {

            await result.current.requestQuote();
        });

        expect(
            result.current.priceChanged,
        ).toBe(true);
    });
});