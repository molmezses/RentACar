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
    PublicLocation,
    PublicTenant,
} from "@/types/public-catalog";

import type {
    PublicAvailabilityResponse,
} from "@/types/public-availability";

import type {
    BookingState,
} from "@/types/booking";

import {
    fetchPublicAvailabilityClient,
} from "@/lib/public-site/client-api";

import {
    AVAILABILITY_DEBOUNCE_MS,
} from "@/lib/public-site/use-availability";

import {
    PublicApiError,
} from "@/lib/public-site/error-utils";

import PublicAvailabilitySearch, {
    type PublicExtraServiceCatalog,
} from "./PublicAvailabilitySearch";

import BookingProvider, {
    useBooking,
} from "./BookingProvider";

import {
    createInitialBookingState,
} from "@/lib/public-site/booking-state";

vi.mock("@/lib/public-site/client-api", () => ({
    fetchPublicAvailabilityClient: vi.fn(),
    fetchPublicQuoteClient: vi.fn(),
}));

const fetchMock = vi.mocked(
    fetchPublicAvailabilityClient,
);

const tenant: PublicTenant = {
    slug: "test-rentacar",
    name: "Test RentACar",
    timeZone: "Europe/Istanbul",
};

const locations: PublicLocation[] = [
    {
        id: "cmxhvwimz0003t4vm0ui9ymko",
        name: "Ankara Ofis",
        address: null,
        type: "BRANCH",
        timeZone: null,
        allowsPickup: true,
        allowsReturn: false,
    },
    {
        id: "cmxhvx3lf0004t4vmb54ehq6c",
        name: "Berlin Ofis",
        address: null,
        type: "BRANCH",
        timeZone: "Europe/Berlin",
        allowsPickup: false,
        allowsReturn: true,
    },
];

const response: PublicAvailabilityResponse = {
    items: [
        {
            id: "vehicle-1",
            make: "Renault",
            model: "Clio",
            modelYear: 2024,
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

beforeEach(() => {
    vi.useFakeTimers();

    vi.setSystemTime(
        new Date("2026-12-25T10:00:00Z"),
    );

    fetchMock.mockReset();
    fetchMock.mockResolvedValue(response);
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

function BookingProbe() {
    const { state, dispatch } = useBooking();

    return (
        <>
            <div data-testid="booking-state">
                {JSON.stringify(state)}
            </div>

            <button
                type="button"
                onClick={() =>
                    dispatch({
                        type: "SET_EXTRAS",
                        payload: [
                            {
                                extraServiceId: "extra-1",
                                quantity: 1,
                            },
                        ],
                    })
                }
            >
                Test ek hizmet seç
            </button>
        </>
    );
}

function renderSearch(
    extraServicesCatalog?: PublicExtraServiceCatalog,
) {

    return render(
        <BookingProvider
            tenant={tenant}
            tenantKey={tenant.slug}
        >

            <PublicAvailabilitySearch
                locations={locations}
                extraServicesCatalog={extraServicesCatalog}
            />

            <BookingProbe />

        </BookingProvider>,
    );
}

function readBookingState(): BookingState {
    const content =
        screen.getByTestId("booking-state").textContent;

    return JSON.parse(content ?? "{}") as BookingState;
}

function fillValidForm() {
    fireEvent.change(
        screen.getByRole("combobox", {
            name: "Alış lokasyonu",
        }),
        {
            target: {
                value: locations[0].id,
            },
        },
    );

    fireEvent.change(
        screen.getByRole("combobox", {
            name: "İade lokasyonu",
        }),
        {
            target: {
                value: locations[1].id,
            },
        },
    );

    fireEvent.change(
        screen.getByLabelText(
            "Alış tarihi ve saati",
        ),
        {
            target: {
                value: "2027-01-05T10:00",
            },
        },
    );

    fireEvent.change(
        screen.getByLabelText(
            "İade tarihi ve saati",
        ),
        {
            target: {
                value: "2027-01-07T10:00",
            },
        },
    );
}

async function finishAvailabilityRequest() {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(
            AVAILABILITY_DEBOUNCE_MS,
        );
    });
}

describe("PublicAvailabilitySearch", () => {
    it("form boş veya eksik olduğunda availability isteği göndermez", async () => {
        renderSearch();

        expect(
            screen.getByText(
                "Kiralama bilgilerinizi seçiniz",
            ),
        ).toBeTruthy();

        fireEvent.change(
            screen.getByRole("combobox", {
                name: "Alış lokasyonu",
            }),
            {
                target: {
                    value: locations[0].id,
                },
            },
        );

        await finishAvailabilityRequest();

        expect(fetchMock).not.toHaveBeenCalled();

        expect(
            readBookingState().pickupAt,
        ).toBeNull();
    });

    it("geçerli form için farklı timezone değerleriyle doğru sorguyu gönderir", async () => {
        renderSearch();

        fillValidForm();

        expect(fetchMock).not.toHaveBeenCalled();

        expect(
            screen.getByText(
                "Müsait araçlar aranıyor",
            ),
        ).toBeTruthy();

        await finishAvailabilityRequest();

        expect(fetchMock).toHaveBeenCalledTimes(1);

        expect(fetchMock).toHaveBeenCalledWith(
            tenant.slug,
            {
                pickupLocationId: locations[0].id,
                returnLocationId: locations[1].id,
                pickupAt: "2027-01-05T10:00:00+03:00",
                returnAt: "2027-01-07T10:00:00+01:00",
                page: 1,
                limit: 20,
            },
            expect.any(AbortSignal),
        );

        expect(
            screen.getByText("Renault Clio"),
        ).toBeTruthy();
    });

    it("araç seçildiğinde BookingProvider güncellenir", async () => {
        renderSearch();

        fillValidForm();

        await finishAvailabilityRequest();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Aracı seç: Renault Clio",
            }),
        );

        expect(readBookingState()).toMatchObject({
            pickupLocationId: locations[0].id,
            returnLocationId: locations[1].id,
            pickupAt: "2027-01-05T10:00:00+03:00",
            returnAt: "2027-01-07T10:00:00+01:00",
            vehicleId: "vehicle-1",
        });

        expect(
            screen.getByRole("button", {
                name: "Aracı seç: Renault Clio",
            }).getAttribute("aria-pressed"),
        ).toBe("true");
    });

    it("kiralama tarihi değiştiğinde önceki araç ve ek hizmet seçimlerini temizler", async () => {
        renderSearch();

        fillValidForm();

        await finishAvailabilityRequest();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Aracı seç: Renault Clio",
            }),
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Test ek hizmet seç",
            }),
        );

        expect(
            readBookingState().extras,
        ).toHaveLength(1);

        fireEvent.change(
            screen.getByLabelText(
                "İade tarihi ve saati",
            ),
            {
                target: {
                    value: "2027-01-08T10:00",
                },
            },
        );

        expect(
            readBookingState().vehicleId,
        ).toBeNull();

        expect(
            readBookingState().extras,
        ).toEqual([]);

        expect(
            screen.queryByText("Renault Clio"),
        ).toBeNull();

        await finishAvailabilityRequest();

        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("form geçersiz hale geldiğinde sorguyu ve merkezi kiralama bilgilerini temizler", async () => {
        renderSearch();

        fillValidForm();

        await finishAvailabilityRequest();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Aracı seç: Renault Clio",
            }),
        );

        fireEvent.change(
            screen.getByLabelText(
                "İade tarihi ve saati",
            ),
            {
                target: {
                    value: "",
                },
            },
        );

        expect(
            screen.queryByText("Renault Clio"),
        ).toBeNull();

        expect(readBookingState()).toEqual({
            ...createInitialBookingState(),
            quoteVersion: 3,
        });

        await finishAvailabilityRequest();

        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("sayfa değişikliğinde yeni sayfayı sorgular ve form değişince ilk sayfaya döner", async () => {
        const firstPage: PublicAvailabilityResponse = {
            items: Array.from(
                { length: 20 },
                (_, index) => ({
                    ...response.items[0],
                    id: `vehicle-${index + 1}`,
                    model:
                        index === 0
                            ? "Clio"
                            : `Model ${index + 1}`,
                }),
            ),
            pagination: {
                page: 1,
                limit: 20,
                hasNextPage: true,
            },
        };

        const secondPage: PublicAvailabilityResponse = {
            ...response,
            pagination: {
                page: 2,
                limit: 20,
                hasNextPage: false,
            },
        };

        fetchMock
            .mockResolvedValueOnce(firstPage)
            .mockResolvedValueOnce(secondPage)
            .mockResolvedValueOnce(firstPage);

        renderSearch();

        fillValidForm();

        await finishAvailabilityRequest();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Aracı seç: Renault Clio",
            }),
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Sonraki",
            }),
        );

        expect(
            readBookingState().vehicleId,
        ).toBeNull();

        await finishAvailabilityRequest();

        expect(fetchMock).toHaveBeenLastCalledWith(
            tenant.slug,
            expect.objectContaining({
                page: 2,
                limit: 20,
            }),
            expect.any(AbortSignal),
        );

        fireEvent.change(
            screen.getByLabelText(
                "İade tarihi ve saati",
            ),
            {
                target: {
                    value: "2027-01-09T10:00",
                },
            },
        );

        await finishAvailabilityRequest();

        expect(fetchMock).toHaveBeenLastCalledWith(
            tenant.slug,
            expect.objectContaining({
                page: 1,
                limit: 20,
            }),
            expect.any(AbortSignal),
        );
    });

    it("sonuçlar yenilendiğinde eski seçimi temizler ve aynı sorguyu gönderir", async () => {
        renderSearch();

        fillValidForm();

        await finishAvailabilityRequest();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Aracı seç: Renault Clio",
            }),
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Sonuçları yenile",
            }),
        );

        expect(
            readBookingState().vehicleId,
        ).toBeNull();

        await finishAvailabilityRequest();

        expect(fetchMock).toHaveBeenCalledTimes(2);

        expect(
            fetchMock.mock.calls[1][1],
        ).toEqual(fetchMock.mock.calls[0][1]);
    });

    it("API hatasından sonra tekrar deneme ile araçları getirir", async () => {
        fetchMock.mockRejectedValueOnce(
            new PublicApiError(
                502,
                "INTERNAL_ERROR",
            ),
        );

        renderSearch();

        fillValidForm();

        await finishAvailabilityRequest();

        expect(
            screen.getByText("Araçlar getirilemedi"),
        ).toBeTruthy();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Tekrar dene",
            }),
        );

        await finishAvailabilityRequest();

        expect(fetchMock).toHaveBeenCalledTimes(2);

        expect(
            screen.getByText("Renault Clio"),
        ).toBeTruthy();
    });

    it("tenant değiştiğinde eski form ve araç seçimini temizler", async () => {
        const { rerender } = renderSearch();

        fillValidForm();

        await finishAvailabilityRequest();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Aracı seç: Renault Clio",
            }),
        );

        const nextTenant: PublicTenant = {
            slug: "another-rentacar",
            name: "Another RentACar",
            timeZone: "Europe/Berlin",
        };

        rerender(
            <BookingProvider
                tenant={nextTenant}
                tenantKey={nextTenant.slug}
            >
                <PublicAvailabilitySearch
                    locations={[]}
                />

                <BookingProbe />
            </BookingProvider>,
        );

        expect(
            screen.queryByText("Renault Clio"),
        ).toBeNull();

        expect(
            readBookingState().vehicleId,
        ).toBeNull();

        expect(
            screen.getByText(
                "Kiralama bilgilerinizi seçiniz",
            ),
        ).toBeTruthy();

        await finishAvailabilityRequest();

        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("alış tarihi sonradan geçmişte kaldığında araç seçimine izin vermez", async () => {
        renderSearch();

        fillValidForm();

        await finishAvailabilityRequest();

        vi.setSystemTime(
            new Date("2027-01-05T12:00:00Z"),
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Aracı seç: Renault Clio",
            }),
        );

        expect(
            readBookingState().vehicleId,
        ).toBeNull();

        expect(
            readBookingState().pickupAt,
        ).toBeNull();

        expect(
            screen.queryByText("Renault Clio"),
        ).toBeNull();
    });
});

describe("Public booking details integration", () => {

    const catalog: PublicExtraServiceCatalog = {
        status: "success",
        services: [
            {
                id: "extra-1",
                name: "GPS",
                description: null,
                pricingType: "PER_DAY",
                price: "200.00",
                currency: "TRY",
                maxQuantity: 3,
            },
        ],
    };

    it("araç seçilmeden rezervasyon detaylarını göstermez", async () => {

        renderSearch(catalog);

        fillValidForm();

        await finishAvailabilityRequest();

        expect(
            screen.queryByRole("button", {
                name: "Fiyat teklifini al",
            }),
        ).toBeNull();
    });

    it("araç seçildiğinde ek hizmet ve fiyat bölümlerini gösterir", async () => {

        renderSearch(catalog);

        fillValidForm();

        await finishAvailabilityRequest();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Aracı seç: Renault Clio",
            }),
        );

        expect(
            screen.getByText("GPS"),
        ).toBeTruthy();

        expect(
            screen.getByRole("button", {
                name: "Fiyat teklifini al",
            }),
        ).toBeTruthy();
    });

    it("boş ek hizmet kataloğuyla rezervasyon detaylarını gösterir", async () => {

        renderSearch({
            status: "success",
            services: [],
        });

        fillValidForm();

        await finishAvailabilityRequest();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Aracı seç: Renault Clio",
            }),
        );

        expect(
            screen.getByRole("button", {
                name: "Fiyat teklifini al",
            }),
        ).toBeTruthy();
    });

    it("ek hizmet kataloğu başarısız olduğunda güvenli hata gösterir", async () => {

        renderSearch({
            status: "error",
            error: {
                status: 502,
                code: "INTERNAL_ERROR",
                retryAfter: null,
            },
        });

        fillValidForm();

        await finishAvailabilityRequest();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Aracı seç: Renault Clio",
            }),
        );

        expect(
            screen.getByRole("heading", {
                name: "Ek hizmetler getirilemedi",
            }),
        ).toBeTruthy();

        expect(
            screen.queryByRole("button", {
                name: "Fiyat teklifini al",
            }),
        ).toBeNull();
    });

    it("kiralama tarihi değiştiğinde rezervasyon detaylarını kaldırır", async () => {

        renderSearch(catalog);

        fillValidForm();

        await finishAvailabilityRequest();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Aracı seç: Renault Clio",
            }),
        );

        expect(
            screen.getByRole("button", {
                name: "Fiyat teklifini al",
            }),
        ).toBeTruthy();

        fireEvent.change(
            screen.getByLabelText(
                "İade tarihi ve saati",
            ),
            {
                target: {
                    value: "2027-01-08T10:00",
                },
            },
        );

        expect(
            screen.queryByRole("button", {
                name: "Fiyat teklifini al",
            }),
        ).toBeNull();

        expect(
            readBookingState().vehicleId,
        ).toBeNull();

        expect(
            readBookingState().quote,
        ).toBeNull();
    });
});