// @vitest-environment jsdom

import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from "@testing-library/react";

import {
    PublicApiError,
} from "@/lib/public-site/error-utils";

import AvailabilityErrorState from "./AvailabilityErrorState";

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe("AvailabilityErrorState", () => {
    it("güvenli hata mesajını gösterir", () => {
        render(
            <AvailabilityErrorState
                error={new PublicApiError(
                    500,
                    "INTERNAL_ERROR",
                )}
                onRetry={vi.fn()}
            />,
        );

        expect(
            screen.getByRole("alert").textContent,
        ).toBe(
            "Beklenmeyen bir hata oluştu. Lütfen tekrar deneyiniz.",
        );
    });

    it("sunucu hatasında tekrar denemeye izin verir", () => {
        const onRetry = vi.fn();

        render(
            <AvailabilityErrorState
                error={new PublicApiError(
                    502,
                    "INTERNAL_ERROR",
                )}
                onRetry={onRetry}
            />,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Tekrar dene",
            }),
        );

        expect(onRetry).toHaveBeenCalledTimes(1);
    });

    it("400 hatasında aynı sorgunun tekrar gönderilmesini önermez", () => {
        render(
            <AvailabilityErrorState
                error={new PublicApiError(
                    400,
                    "VALIDATION_ERROR",
                )}
                onRetry={vi.fn()}
            />,
        );

        expect(
            screen.queryByRole("button", {
                name: /Tekrar dene/,
            }),
        ).toBeNull();

        expect(
            screen.getByText(
                "Lokasyon ve tarih seçimlerinizi kontrol ediniz.",
            ),
        ).toBeTruthy();
    });

    it("429 hatasında Retry-After süresince butonu devre dışı bırakır", () => {
        vi.useFakeTimers();

        const onRetry = vi.fn();

        render(
            <AvailabilityErrorState
                error={new PublicApiError(
                    429,
                    "RATE_LIMITED",
                    "10",
                )}
                onRetry={onRetry}
            />,
        );

        const button =
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: "Tekrar dene (10 sn)" },
            );

        expect(button.disabled).toBe(true);

        fireEvent.click(button);

        expect(onRetry).not.toHaveBeenCalled();

        act(() => {
            vi.advanceTimersByTime(3000);
        });

        expect(button.textContent).toBe(
            "Tekrar dene (7 sn)",
        );

        expect(button.disabled).toBe(true);
    });

    it("bekleme süresi dolduğunda tekrar denemeye izin verir", () => {
        vi.useFakeTimers();

        const onRetry = vi.fn();

        render(
            <AvailabilityErrorState
                error={new PublicApiError(
                    429,
                    "RATE_LIMITED",
                    "5",
                )}
                onRetry={onRetry}
            />,
        );

        act(() => {
            vi.advanceTimersByTime(5000);
        });

        const button =
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: "Tekrar dene" },
            );

        expect(button.disabled).toBe(false);

        expect(onRetry).not.toHaveBeenCalled();

        fireEvent.click(button);

        expect(onRetry).toHaveBeenCalledTimes(1);
    });

    it("Retry-After bulunmadığında varsayılan bekleme süresini kullanır", () => {
        vi.useFakeTimers();

        render(
            <AvailabilityErrorState
                error={new PublicApiError(
                    429,
                    "RATE_LIMITED",
                )}
                onRetry={vi.fn()}
            />,
        );

        expect(
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: "Tekrar dene (30 sn)" },
            ).disabled,
        ).toBe(true);
    });

    it("geçersiz Retry-After için varsayılan bekleme süresini kullanır", () => {
        vi.useFakeTimers();

        render(
            <AvailabilityErrorState
                error={new PublicApiError(
                    429,
                    "RATE_LIMITED",
                    "invalid",
                )}
                onRetry={vi.fn()}
            />,
        );

        expect(
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: "Tekrar dene (30 sn)" },
            ).disabled,
        ).toBe(true);
    });

    it("Retry-After sıfırsa tekrar denemeye izin verir", () => {
        render(
            <AvailabilityErrorState
                error={new PublicApiError(
                    429,
                    "RATE_LIMITED",
                    "0",
                )}
                onRetry={vi.fn()}
            />,
        );

        expect(
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: "Tekrar dene" },
            ).disabled,
        ).toBe(false);
    });

    it("bileşen kaldırıldığında geri sayım timer işlemini temizler", () => {
        vi.useFakeTimers();

        const { unmount } = render(
            <AvailabilityErrorState
                error={new PublicApiError(
                    429,
                    "RATE_LIMITED",
                    "10",
                )}
                onRetry={vi.fn()}
            />,
        );

        expect(vi.getTimerCount()).toBe(1);

        unmount();

        expect(vi.getTimerCount()).toBe(0);
    });
});