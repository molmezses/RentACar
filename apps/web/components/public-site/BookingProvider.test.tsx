// @vitest-environment jsdom

import {
    afterEach,
    describe,
    expect,
    it,
} from "vitest";

import {
    cleanup,
    fireEvent,
    render,
    renderHook,
    screen,
    within,
} from "@testing-library/react";

import BookingProvider, {
    useBooking,
} from "./BookingProvider";

import {
    createInitialBookingState,
} from "@/lib/public-site/booking-state";

const atlas = {
    slug: "atlas",
    name: "Atlas Rent A Car",
    timeZone: "Europe/Istanbul",
};

const mustafa = {
    slug: "mustafa",
    name: "Mustafa Rent A Car",
    timeZone: "Europe/Istanbul",
};

afterEach(() => {
    cleanup();
});

// Context içerisindeki bilgileri okuyan bileşen.
function BookingReader() {
    const { tenant, tenantKey, state } = useBooking();

    return (
        <div>
            <span data-testid="tenant">
                {tenant.name}
            </span>

            <span data-testid="tenant-key">
                {tenantKey}
            </span>

            <span data-testid="vehicle">
                {state.vehicleId ?? "Seçilmedi"}
            </span>

            <pre data-testid="booking-state">
                {JSON.stringify(state)}
            </pre>
        </div>
    );
}

// Context içerisindeki state'i güncelleyen bileşen.
function BookingActions() {
    const { dispatch } = useBooking();

    return (
        <div>
            <button
                onClick={() =>
                    dispatch({
                        type: "SET_VEHICLE",
                        payload: "vehicle-123",
                    })
                }
            >
                Araç Seç
            </button>

            <button
                onClick={() =>
                    dispatch({
                        type: "RESET",
                    })
                }
            >
                Sıfırla
            </button>
        </div>
    );
}

describe("BookingProvider", () => {

    it("doğru tenant bilgilerini sağlar", () => {
        render(
            <BookingProvider
                tenant={atlas}
                tenantKey="tenant:atlas"
            >
                <BookingReader />
            </BookingProvider>,
        );

        expect(
            screen.getByTestId("tenant").textContent,
        ).toBe("Atlas Rent A Car");

        expect(
            screen.getByTestId("tenant-key").textContent,
        ).toBe("tenant:atlas");
    });

    it("başlangıçta boş rezervasyon state'i sağlar", () => {
        render(
            <BookingProvider
                tenant={atlas}
                tenantKey="tenant:atlas"
            >
                <BookingReader />
            </BookingProvider>,
        );

        expect(
            screen.getByTestId("booking-state").textContent,
        ).toBe(
            JSON.stringify(createInitialBookingState()),
        );
    });

    it("farklı alt bileşenler aynı state'i paylaşır", () => {
        render(
            <BookingProvider
                tenant={atlas}
                tenantKey="tenant:atlas"
            >
                <BookingReader />
                <BookingActions />
            </BookingProvider>,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Araç Seç",
            }),
        );

        expect(
            screen.getByTestId("vehicle").textContent,
        ).toBe("vehicle-123");
    });

    it("RESET action ile rezervasyonu sıfırlar", () => {
        render(
            <BookingProvider
                tenant={atlas}
                tenantKey="tenant:atlas"
            >
                <BookingReader />
                <BookingActions />
            </BookingProvider>,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Araç Seç",
            }),
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Sıfırla",
            }),
        );

        expect(
            screen.getByTestId("booking-state").textContent,
        ).toBe(
            JSON.stringify({
                ...createInitialBookingState(),
                quoteVersion: 2,
            }),
        );
    });

    it("aynı tenant yeniden render edildiğinde state'i korur", () => {
        const { rerender } = render(
            <BookingProvider
                tenant={atlas}
                tenantKey="tenant:atlas"
            >
                <BookingReader />
                <BookingActions />
            </BookingProvider>,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Araç Seç",
            }),
        );

        rerender(
            <BookingProvider
                tenant={atlas}
                tenantKey="tenant:atlas"
            >
                <BookingReader />
                <BookingActions />
            </BookingProvider>,
        );

        expect(
            screen.getByTestId("vehicle").textContent,
        ).toBe("vehicle-123");
    });

    it("tenant değiştiğinde önceki rezervasyon state'ini temizler", () => {
        const { rerender } = render(
            <BookingProvider
                tenant={atlas}
                tenantKey="tenant:atlas"
            >
                <BookingReader />
                <BookingActions />
            </BookingProvider>,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Araç Seç",
            }),
        );

        rerender(
            <BookingProvider
                tenant={mustafa}
                tenantKey="tenant:mustafa"
            >
                <BookingReader />
                <BookingActions />
            </BookingProvider>,
        );

        expect(
            screen.getByTestId("tenant").textContent,
        ).toBe("Mustafa Rent A Car");

        expect(
            screen.getByTestId("booking-state").textContent,
        ).toBe(
            JSON.stringify(createInitialBookingState()),
        );
    });

    it("farklı provider'lar birbirinden bağımsız state tutar", () => {
        render(
            <>
                <div data-testid="atlas-provider">
                    <BookingProvider
                        tenant={atlas}
                        tenantKey="tenant:atlas"
                    >
                        <BookingReader />
                        <BookingActions />
                    </BookingProvider>
                </div>

                <div data-testid="mustafa-provider">
                    <BookingProvider
                        tenant={mustafa}
                        tenantKey="tenant:mustafa"
                    >
                        <BookingReader />
                        <BookingActions />
                    </BookingProvider>
                </div>
            </>,
        );

        const atlasScope = within(
            screen.getByTestId("atlas-provider"),
        );

        const mustafaScope = within(
            screen.getByTestId("mustafa-provider"),
        );

        fireEvent.click(
            atlasScope.getByRole("button", {
                name: "Araç Seç",
            }),
        );

        expect(
            atlasScope.getByTestId("vehicle").textContent,
        ).toBe("vehicle-123");

        expect(
            mustafaScope.getByTestId("vehicle").textContent,
        ).toBe("Seçilmedi");
    });

    it("provider dışında useBooking kullanımını reddeder", () => {
        expect(() => {
            renderHook(() => useBooking());
        }).toThrow(
            "useBooking, BookingProvider içerisinde kullanılmalıdır.",
        );
    });
});