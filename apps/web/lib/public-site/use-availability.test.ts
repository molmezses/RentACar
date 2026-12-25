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
    PublicAvailabilityQuery,
    PublicAvailabilityResponse,
} from "@/types/public-availability";

import {
    useAvailability,
    AVAILABILITY_DEBOUNCE_MS,
} from "./use-availability";

import {
    fetchPublicAvailabilityClient,
} from "./client-api";

import { PublicApiError } from "./error-utils";

vi.mock("./client-api", () => ({
    fetchPublicAvailabilityClient: vi.fn(),
}));

const fetchMock = vi.mocked(
    fetchPublicAvailabilityClient,
);

const query: PublicAvailabilityQuery = {
    pickupLocationId: "location-1",
    returnLocationId: "location-2",
    pickupAt: "2026-12-25T10:00:00+03:00",
    returnAt: "2026-12-27T10:00:00+03:00",
};

const secondQuery: PublicAvailabilityQuery = {
    ...query,
    returnAt: "2026-12-29T10:00:00+03:00",
};

const availability: PublicAvailabilityResponse = {
    items: [
        {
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
        },
    ],
    pagination: {
        page: 1,
        limit: 20,
        hasNextPage: false,
    },
};

const secondAvailability: PublicAvailabilityResponse = {
    ...availability,
    items: [
        {
            ...availability.items[0],
            id: "vehicle-2",
            make: "Toyota",
            model: "Corolla",
        },
    ],
};

type HookProps = {
    slug: string;
    query: PublicAvailabilityQuery | null;
};

function renderAvailability(
    initialQuery: PublicAvailabilityQuery | null = query,
    slug = "atlas",
) {
    return renderHook(
        (props: HookProps) =>
            useAvailability(props.slug, props.query),
        {
            initialProps: {
                slug,
                query: initialQuery,
            },
        },
    );
}

async function advanceTime(
    milliseconds = AVAILABILITY_DEBOUNCE_MS,
) {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(milliseconds);
    });
}

function createDeferred<T>() {

    let resolve!: (value: T) => void;

    let reject!: (reason: unknown) => void;

    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });

    return {
        promise,
        resolve,
        reject,
    };
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe("useAvailability", () => {

    it("query null olduğunda idle durumunda kalır", async () => {

        const { result } = renderAvailability(null);

        await advanceTime();

        expect(result.current.state).toEqual({
            status: "idle",
        });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("debounce süresi dolmadan istek göndermez", async () => {

        fetchMock.mockResolvedValue(availability);

        const { result } = renderAvailability();

        expect(result.current.state).toEqual({
            status: "loading",
        });

        await advanceTime(AVAILABILITY_DEBOUNCE_MS - 1);

        expect(fetchMock).not.toHaveBeenCalled();

        await advanceTime(1);

        expect(fetchMock).toHaveBeenCalledTimes(1);

        expect(result.current.state).toEqual({
            status: "success",
            data: availability,
        });
    });

    it("debounce sırasında değişen query için yalnızca son isteği gönderir", async () => {

        fetchMock.mockResolvedValue(secondAvailability);

        const { result, rerender } = renderAvailability();

        await advanceTime(200);

        rerender({
            slug: "atlas",
            query: secondQuery,
        });

        await advanceTime(349);

        expect(fetchMock).not.toHaveBeenCalled();

        await advanceTime(1);

        expect(fetchMock).toHaveBeenCalledTimes(1);

        expect(fetchMock).toHaveBeenCalledWith(
            "atlas",
            expect.objectContaining({
                returnAt: secondQuery.returnAt,
            }),
            expect.any(AbortSignal),
        );

        expect(result.current.state).toEqual({
            status: "success",
            data: secondAvailability,
        });
    });

    it("API hatasını error state olarak döndürür", async () => {

        const error = new PublicApiError(
            429,
            "RATE_LIMITED",
            "30",
        );

        fetchMock.mockRejectedValue(error);

        const { result } = renderAvailability();

        await advanceTime();

        expect(result.current.state).toEqual({
            status: "error",
            error,
        });
    });

    it("retry fonksiyonu ile aynı sorguyu yeniden gönderir", async () => {

        fetchMock
            .mockRejectedValueOnce(
                new PublicApiError(502, "INTERNAL_ERROR"),
            )
            .mockResolvedValueOnce(availability);

        const { result } = renderAvailability();

        await advanceTime();

        expect(result.current.state.status).toBe("error");

        act(() => {
            result.current.retry();
        });

        expect(result.current.state.status).toBe("loading");

        await advanceTime();

        expect(fetchMock).toHaveBeenCalledTimes(2);

        expect(result.current.state).toEqual({
            status: "success",
            data: availability,
        });
    });

    it("aynı query değerleriyle yeniden render edildiğinde yeni istek göndermez", async () => {

        fetchMock.mockResolvedValue(availability);

        const { rerender } = renderAvailability();

        await advanceTime();

        rerender({
            slug: "atlas",
            query: { ...query },
        });

        await advanceTime();

        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("eski isteği iptal eder ve geç gelen sonucu yok sayar", async () => {

        const firstRequest =
            createDeferred<PublicAvailabilityResponse>();

        const secondRequest =
            createDeferred<PublicAvailabilityResponse>();

        fetchMock
            .mockReturnValueOnce(firstRequest.promise)
            .mockReturnValueOnce(secondRequest.promise);

        const { result, rerender } = renderAvailability();

        await advanceTime();

        const firstSignal = fetchMock.mock.calls[0][2];

        rerender({
            slug: "atlas",
            query: secondQuery,
        });

        expect(firstSignal?.aborted).toBe(true);

        await advanceTime();

        await act(async () => {
            secondRequest.resolve(secondAvailability);
        });

        expect(result.current.state).toEqual({
            status: "success",
            data: secondAvailability,
        });

        await act(async () => {
            firstRequest.resolve(availability);
        });

        expect(result.current.state).toEqual({
            status: "success",
            data: secondAvailability,
        });
    });

    it("eski sorgudan geç gelen hatayı yok sayar", async () => {

        const firstRequest =
            createDeferred<PublicAvailabilityResponse>();

        fetchMock
            .mockReturnValueOnce(firstRequest.promise)
            .mockResolvedValueOnce(secondAvailability);

        const { result, rerender } = renderAvailability();

        await advanceTime();

        rerender({
            slug: "atlas",
            query: secondQuery,
        });

        await advanceTime();

        await act(async () => {
            firstRequest.reject(
                new PublicApiError(502, "INTERNAL_ERROR"),
            );
        });

        expect(result.current.state).toEqual({
            status: "success",
            data: secondAvailability,
        });
    });

    it("tenant değiştiğinde önceki tenant araçlarını göstermez", async () => {

        fetchMock
            .mockResolvedValueOnce(availability)
            .mockResolvedValueOnce(secondAvailability);

        const { result, rerender } = renderAvailability();

        await advanceTime();

        rerender({
            slug: "mustafa",
            query,
        });

        expect(result.current.state).toEqual({
            status: "loading",
        });

        await advanceTime();

        expect(fetchMock).toHaveBeenLastCalledWith(
            "mustafa",
            expect.any(Object),
            expect.any(AbortSignal),
        );

        expect(result.current.state).toEqual({
            status: "success",
            data: secondAvailability,
        });
    });

    it("query null olduğunda eski araç listesini göstermez", async () => {

        fetchMock.mockResolvedValue(availability);

        const { result, rerender } = renderAvailability();

        await advanceTime();

        rerender({
            slug: "atlas",
            query: null,
        });

        expect(result.current.state).toEqual({
            status: "idle",
        });

        await advanceTime();

        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("component kaldırıldığında devam eden isteği iptal eder", async () => {

        const pendingRequest =
            createDeferred<PublicAvailabilityResponse>();

        fetchMock.mockReturnValue(pendingRequest.promise);

        const { unmount } = renderAvailability();

        await advanceTime();

        const signal = fetchMock.mock.calls[0][2];

        unmount();

        expect(signal?.aborted).toBe(true);

        await act(async () => {
            pendingRequest.resolve(availability);
        });
    });

    it("A-B-A query değişiminde önceki A sonucunu güncel kabul etmez", async () => {

        fetchMock
            .mockResolvedValueOnce(availability)
            .mockResolvedValueOnce(secondAvailability);

        const { result, rerender } = renderAvailability();

        await advanceTime();

        expect(result.current.state.status).toBe("success");

        rerender({
            slug: "atlas",
            query: secondQuery,
        });

        rerender({
            slug: "atlas",
            query,
        });

        expect(result.current.state).toEqual({
            status: "loading",
        });

        await advanceTime();

        expect(fetchMock).toHaveBeenCalledTimes(2);

        expect(result.current.state).toEqual({
            status: "success",
            data: secondAvailability,
        });
    });
});
