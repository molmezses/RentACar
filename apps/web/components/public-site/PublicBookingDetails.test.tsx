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
    fireEvent,
    render,
    screen,
} from "@testing-library/react";

import type {
    PublicAvailableVehicle,
} from "@/types/public-availability";

import type {
    PublicExtraService,
} from "@/types/public-catalog";

import type {
    PublicQuoteResponse,
} from "@/types/public-quote";

import BookingProvider, {
    useBooking,
} from "./BookingProvider";

import PublicBookingDetails from "./PublicBookingDetails";

import {
    fetchPublicQuoteClient,
} from "@/lib/public-site/client-api";

import {
    PublicApiError,
} from "@/lib/public-site/error-utils";

vi.mock("@/lib/public-site/client-api", () => ({
    fetchPublicQuoteClient: vi.fn(),
}));

const fetchMock = vi.mocked(
    fetchPublicQuoteClient,
);

const tenant = {
    slug: "atlas",
    name: "Atlas Rent A Car",
    timeZone: "Europe/Istanbul",
};

const vehicle: PublicAvailableVehicle = {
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

const services: PublicExtraService[] = [
    {
        id: "extra-1",
        name: "GPS",
        description: null,
        pricingType: "PER_DAY",
        price: "200.00",
        currency: "TRY",
        maxQuantity: 3,
    },
];

const quote: PublicQuoteResponse = {
    rentalDays: 3,
    dailyPrice: "1500.00",
    vehicleTotal: "4500.00",
    extrasTotal: "0.00",
    rentalTotal: "4500.00",
    depositAmount: "3000.00",
    currency: "TRY",
    quoteToken: "examplePayload.exampleSignature",
};

function TestHarness() {

    const { state, dispatch } = useBooking();

    return (
        <>
            <button
                type="button"
                onClick={() => {

                    dispatch({
                        type: "SET_RENTAL_DETAILS",
                        payload: {
                            pickupLocationId: "location-1",
                            returnLocationId: "location-2",
                            pickupAt: "2027-01-10T10:00:00+03:00",
                            returnAt: "2027-01-13T10:00:00+03:00",
                        },
                    });

                    dispatch({
                        type: "SET_VEHICLE",
                        payload: vehicle.id,
                    });
                }}
            >
                Seçimleri hazırla
            </button>

            <button
                type="button"
                onClick={() => {

                    dispatch({
                        type: "SET_CUSTOMER_DETAILS",
                        payload: {
                            firstName: "Ahmet",
                            lastName: "Yılmaz",
                            phone: "+905551112233",
                            email: "ahmet@example.com",
                            emailConfirmation: "ahmet@example.com",
                            dateOfBirth: "1998-05-10",
                            flightNumber: "",
                        },
                    });
                }}
            >
                Müşteri bilgilerini hazırla
            </button>

            <button
                type="button"
                onClick={() => {

                    dispatch({
                        type: "SET_EXTRAS",
                        payload: [
                            {
                                extraServiceId: "extra-1",
                                quantity: 1,
                            },
                        ],
                    });
                }}
            >
                Ek hizmet ekle
            </button>

            <span data-testid="confirmed-quote-token">
                {state.quote?.response.quoteToken ?? ""}
            </span>

            {state.vehicleId === vehicle.id && (

                <PublicBookingDetails
                    vehicle={vehicle}
                    services={services}
                    pickupTimeZone="Europe/Istanbul"
                />
            )}
        </>
    );
}

function renderDetails() {

    render(
        <BookingProvider
            tenant={tenant}
            tenantKey={tenant.slug}
        >
            <TestHarness />
        </BookingProvider>,
    );

    fireEvent.click(
        screen.getByRole("button", {
            name: "Seçimleri hazırla",
        }),
    );
}

function prepareCustomer() {

    fireEvent.click(
        screen.getByRole("button", {
            name: "Müşteri bilgilerini hazırla",
        }),
    );
}

async function getQuote() {

    await act(async () => {

        fireEvent.click(
            screen.getByRole("button", {
                name: "Fiyat teklifini al",
            }),
        );
    });
}

beforeEach(() => {

    vi.resetAllMocks();

    vi.useFakeTimers();

    vi.setSystemTime(
        new Date("2027-01-01T10:00:00Z"),
    );
});

afterEach(() => {

    cleanup();

    vi.useRealTimers();
});

describe("PublicBookingDetails", () => {

    it("seçilen araç ve rezervasyon bileşenlerini gösterir", () => {

        renderDetails();

        expect(
            screen.getByText("Renault Clio · 2025"),
        ).toBeTruthy();

        expect(
            screen.getByText("GPS"),
        ).toBeTruthy();

        expect(
            screen.getByRole("button", {
                name: "Fiyat teklifini al",
            }),
        ).toBeTruthy();
    });

    it("otomatik fiyat teklifi isteği göndermez", () => {

        renderDetails();

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("manuel fiyat isteğinde fiyat özetini gösterir", async () => {

        fetchMock.mockResolvedValue(quote);

        renderDetails();

        await getQuote();

        expect(
            screen.getByRole("heading", {
                name: "Fiyat özeti",
            }),
        ).toBeTruthy();

        expect(fetchMock).toHaveBeenCalledWith(
            "atlas",
            {
                vehicleId: "vehicle-1",
                pickupLocationId: "location-1",
                returnLocationId: "location-2",
                pickupAt: "2027-01-10T10:00:00+03:00",
                returnAt: "2027-01-13T10:00:00+03:00",
                extras: [],
            },
            expect.any(AbortSignal),
        );
    });

    it("müşteri bilgileri eksikse fiyatın onaylanmasını engeller", async () => {

        fetchMock.mockResolvedValue(quote);

        renderDetails();

        await getQuote();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Fiyatı onayla",
            }),
        );

        expect(
            screen.getByTestId(
                "confirmed-quote-token",
            ).textContent,
        ).toBe("");

        expect(
            screen.getByText(
                "Lütfen müşteri bilgilerinizi eksiksiz ve doğru şekilde giriniz.",
            ),
        ).toBeTruthy();
    });

    it("geçerli müşteri bilgileriyle fiyatı onaylar", async () => {

        fetchMock.mockResolvedValue(quote);

        renderDetails();

        prepareCustomer();

        await getQuote();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Fiyatı onayla",
            }),
        );

        expect(
            screen.getByTestId(
                "confirmed-quote-token",
            ).textContent,
        ).toBe(quote.quoteToken);

        expect(
            screen.getByText(
                /Rezervasyon bilgileriniz hazır/,
            ),
        ).toBeTruthy();
    });

    it("ek hizmet değiştiğinde fiyat onayını temizler", async () => {

        fetchMock.mockResolvedValue(quote);

        renderDetails();

        prepareCustomer();

        await getQuote();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Fiyatı onayla",
            }),
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Ek hizmet ekle",
            }),
        );

        expect(
            screen.getByTestId(
                "confirmed-quote-token",
            ).textContent,
        ).toBe("");

        expect(
            screen.queryByRole("heading", {
                name: "Fiyat özeti",
            }),
        ).toBeNull();
    });

    it("yenilenen farklı fiyat için tekrar onay ister", async () => {

        fetchMock
            .mockResolvedValueOnce(quote)
            .mockResolvedValueOnce({
                ...quote,
                dailyPrice: "1600.00",
                vehicleTotal: "4800.00",
                rentalTotal: "4800.00",
                quoteToken:
                    "newPayload.newSignature",
            });

        renderDetails();

        prepareCustomer();

        await getQuote();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Fiyatı onayla",
            }),
        );

        await act(async () => {

            fireEvent.click(
                screen.getByRole("button", {
                    name: "Fiyat teklifini yenile",
                }),
            );
        });

        expect(
            screen.getByTestId(
                "confirmed-quote-token",
            ).textContent,
        ).toBe("");

        expect(
            screen.getByRole("button", {
                name: "Yeni fiyatı onayla",
            }),
        ).toBeTruthy();
    });

    it("teklif süresi dolduğunda merkezi fiyat onayını temizler", async () => {

        fetchMock.mockResolvedValue(quote);

        renderDetails();

        prepareCustomer();

        await getQuote();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Fiyatı onayla",
            }),
        );

        await act(async () => {

            await vi.advanceTimersByTimeAsync(
                10 * 60 * 1000,
            );
        });

        expect(
            screen.getByText(
                "Fiyat teklifinin süresi doldu",
            ),
        ).toBeTruthy();

        expect(
            screen.getByTestId(
                "confirmed-quote-token",
            ).textContent,
        ).toBe("");
    });

    it("API hatasında güvenli hata mesajını gösterir", async () => {

        fetchMock.mockRejectedValue(
            new PublicApiError(
                502,
                "INTERNAL_ERROR",
            ),
        );

        renderDetails();

        await getQuote();

        expect(
            screen.getByRole("heading", {
                name: "Fiyat teklifi alınamadı",
            }),
        ).toBeTruthy();

        expect(
            screen.getByRole("button", {
                name: "Tekrar dene",
            }),
        ).toBeTruthy();
    });

    it("farklı para birimiyle dönen teklifin onaylanmasını engeller", async () => {

        fetchMock.mockResolvedValue({
            ...quote,
            currency: "EUR",
        });

        renderDetails();

        await getQuote();

        expect(
            screen.getByText(
                /Aracın para birimi değişmiş olabilir/,
            ),
        ).toBeTruthy();

        expect(
            screen.queryByRole("button", {
                name: "Fiyatı onayla",
            }),
        ).toBeNull();
    });
});