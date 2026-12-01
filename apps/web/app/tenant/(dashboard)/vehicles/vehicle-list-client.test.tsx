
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
    waitFor,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";

import TenantVehicleListClient from "./vehicle-list-client";

import {
    fetchVehicles,
    VehicleApiError,
    type VehicleListResponse,
} from "@/lib/vehicles/api";

import type { VehicleDisplayData } from "@/types/vehicle";

const { pushMock, replaceMock } = vi.hoisted(() => ({
    pushMock: vi.fn(),
    replaceMock: vi.fn(),
}));

vi.mock("next/navigation", () => {
    const router = {
        push: pushMock,
        replace: replaceMock,
    };

    return {
        useRouter: () => router,
    };
});

vi.mock("@/lib/vehicles/api", async (importOriginal) => {
    const actual =
        await importOriginal<typeof import("@/lib/vehicles/api")>();

    return {
        ...actual,
        fetchVehicles: vi.fn(),
    };
});

const toyota: VehicleDisplayData = {
    id: "vehicle-1",
    plate: "38 ABC 123",
    make: "Toyota",
    model: "Corolla",
    modelYear: 2024,
    category: "SEDAN",
    transmission: "AUTOMATIC",
    fuelType: "PETROL",
    dailyPrice: "1500.00",
    currency: "TRY",
    fleetStatus: "ACTIVE",
};

const renault: VehicleDisplayData = {
    id: "vehicle-2",
    plate: "38 XYZ 456",
    make: "Renault",
    model: "Clio",
    modelYear: 2023,
    category: "COMPACT",
    transmission: "MANUAL",
    fuelType: "DIESEL",
    dailyPrice: "1200.00",
    currency: "TRY",
    fleetStatus: "INACTIVE",
};

function createListResponse(
    items: VehicleDisplayData[],
    page = 1,
    total = items.length,
): VehicleListResponse {
    return {
        items,
        pagination: {
            page,
            limit: 20,
            total,
            totalPages: Math.ceil(total / 20),
        },
    };
}

beforeEach(() => {
    window.history.replaceState(
        null,
        "",
        "/tenant/vehicles",
    );

    vi.mocked(fetchVehicles).mockResolvedValue(
        createListResponse([toyota, renault]),
    );
});

afterEach(() => {
    cleanup();

    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.resetAllMocks();

    window.history.replaceState(
        null,
        "",
        "/tenant/vehicles",
    );
});

async function renderLoadedList() {
    const result = render(<TenantVehicleListClient />);

    await screen.findByText("Toyota Corolla");

    return result;
}

function getSearchInput() {
    return screen.getByRole("searchbox", {
        name: "Araç, plaka veya model ara",
    });
}

async function selectFilter(
    user: ReturnType<typeof userEvent.setup>,
    filterName: string,
    optionName: string,
) {
    const filterButton = screen.getByRole("button", {
        name: /^Filtreler(?: \(\d+\))?$/,
    });

    if (
        filterButton.getAttribute("aria-expanded") === "false"
    ) {
        await user.click(filterButton);
    }

    await user.click(
        screen.getByRole("button", {
            name: filterName,
        }),
    );

    await user.click(
        screen.getByRole("button", {
            name: optionName,
        }),
    );
}

describe("TenantVehicleListClient", () => {
    it("ilk açılışta loading durumunu gösterir", () => {
        render(<TenantVehicleListClient />);

        expect(
            screen.getByText("Araçlar yükleniyor..."),
        ).toBeInTheDocument();

        expect(
            screen.queryByText("Henüz araç eklenmedi"),
        ).not.toBeInTheDocument();
    });

    it("ilk açılışta varsayılan API parametrelerini kullanır", async () => {
        await renderLoadedList();

        expect(fetchVehicles).toHaveBeenCalledTimes(1);

        expect(fetchVehicles).toHaveBeenCalledWith(
            {
                page: 1,
                limit: 20,
                search: undefined,
                category: undefined,
                fleetStatus: undefined,
                transmission: undefined,
                fuelType: undefined,
                sortBy: "createdAt",
                sortOrder: "desc",
            },
            expect.any(AbortSignal),
        );
    });

    it("API üzerinden gelen araçları gösterir", async () => {
        await renderLoadedList();

        expect(
            screen.getByText("Toyota Corolla"),
        ).toBeInTheDocument();

        expect(
            screen.getByText("Renault Clio"),
        ).toBeInTheDocument();

        expect(
            screen.queryByText("Araçlar yükleniyor..."),
        ).not.toBeInTheDocument();
    });

    it("boş API yanıtında boş filo mesajını gösterir", async () => {
        vi.mocked(fetchVehicles).mockResolvedValue(
            createListResponse([]),
        );

        render(<TenantVehicleListClient />);

        expect(
            await screen.findByText("Henüz araç eklenmedi"),
        ).toBeInTheDocument();

        expect(
            screen.queryByText("Toyota Corolla"),
        ).not.toBeInTheDocument();
    });

    it("300 ms debounce ile gereksiz API isteklerini engeller", async () => {
        vi.useFakeTimers();

        render(<TenantVehicleListClient />);

        await act(async () => {
            await vi.advanceTimersByTimeAsync(299);
        });

        expect(fetchVehicles).not.toHaveBeenCalled();

        await act(async () => {
            await vi.advanceTimersByTimeAsync(1);
        });

        expect(fetchVehicles).toHaveBeenCalledTimes(1);

        fireEvent.change(getSearchInput(), {
            target: { value: "T" },
        });

        await act(async () => {
            await vi.advanceTimersByTimeAsync(150);
        });

        fireEvent.change(getSearchInput(), {
            target: { value: "Toyota" },
        });

        await act(async () => {
            await vi.advanceTimersByTimeAsync(299);
        });

        expect(fetchVehicles).toHaveBeenCalledTimes(1);

        await act(async () => {
            await vi.advanceTimersByTimeAsync(1);
        });

        expect(fetchVehicles).toHaveBeenCalledTimes(2);

        expect(fetchVehicles).toHaveBeenLastCalledWith(
            expect.objectContaining({
                search: "Toyota",
                page: 1,
            }),
            expect.any(AbortSignal),
        );
    });

    it("arama değerini normalize ederek API ve URL'ye aktarır", async () => {
        await renderLoadedList();

        vi.mocked(fetchVehicles).mockResolvedValue(
            createListResponse([toyota]),
        );

        fireEvent.change(getSearchInput(), {
            target: { value: "  Toyota  " },
        });

        await waitFor(() => {
            expect(fetchVehicles).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    search: "Toyota",
                    page: 1,
                }),
                expect.any(AbortSignal),
            );
        });

        await waitFor(() => {
            expect(
                screen.queryByText("Renault Clio"),
            ).not.toBeInTheDocument();
        });

        expect(
            new URLSearchParams(window.location.search).get(
                "search",
            ),
        ).toBe("Toyota");
    });

    it("arama sonucunda araç bulunamadığında filtre mesajını gösterir", async () => {
        await renderLoadedList();

        vi.mocked(fetchVehicles).mockResolvedValue(
            createListResponse([]),
        );

        fireEvent.change(getSearchInput(), {
            target: { value: "Ferrari" },
        });

        expect(
            await screen.findByText("Araç bulunamadı"),
        ).toBeInTheDocument();

        expect(
            screen.queryByText("Henüz araç eklenmedi"),
        ).not.toBeInTheDocument();
    });

    it("aktif araç filtresini API'ye ve URL'ye aktarır", async () => {
        const user = userEvent.setup();

        await renderLoadedList();

        vi.mocked(fetchVehicles).mockResolvedValue(
            createListResponse([toyota]),
        );

        const activeButton = screen.getByRole("button", {
            name: "Aktif",
        });

        await user.click(activeButton);

        expect(activeButton).toHaveAttribute(
            "aria-pressed",
            "true",
        );

        await waitFor(() => {
            expect(fetchVehicles).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    fleetStatus: "ACTIVE",
                    page: 1,
                }),
                expect.any(AbortSignal),
            );
        });

        expect(
            new URLSearchParams(window.location.search).get(
                "fleetStatus",
            ),
        ).toBe("ACTIVE");

        await waitFor(() => {
            expect(
                screen.queryByText("Renault Clio"),
            ).not.toBeInTheDocument();
        });
    });

    it("kategori filtresini API'ye ve URL'ye aktarır", async () => {
        const user = userEvent.setup();

        await renderLoadedList();

        await selectFilter(
            user,
            "Araç kategorisi",
            "Sedan",
        );

        await waitFor(() => {
            expect(fetchVehicles).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    category: "SEDAN",
                    page: 1,
                }),
                expect.any(AbortSignal),
            );
        });

        expect(
            new URLSearchParams(window.location.search).get(
                "category",
            ),
        ).toBe("SEDAN");
    });

    it("kategori filtresini aktif filtre sayısına dahil eder", async () => {
        const user = userEvent.setup();

        await renderLoadedList();

        await selectFilter(
            user,
            "Araç kategorisi",
            "Sedan",
        );

        expect(
            screen.getByRole("button", {
                name: "Filtreler (1)",
            }),
        ).toBeInTheDocument();
    });

    it("kategori filtresi tek başına seçildiğinde filtreleri temizleyebilir", async () => {
        const user = userEvent.setup();

        await renderLoadedList();

        await selectFilter(
            user,
            "Araç kategorisi",
            "Sedan",
        );

        const resetButton = screen.getByRole("button", {
            name: "Filtreleri Temizle",
        });

        expect(resetButton).toBeEnabled();

        await waitFor(() => {
            expect(fetchVehicles).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    category: "SEDAN",
                }),
                expect.any(AbortSignal),
            );
        });

        await user.click(resetButton);

        expect(
            new URLSearchParams(window.location.search).has(
                "category",
            ),
        ).toBe(false);

        await waitFor(() => {
            expect(fetchVehicles).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    category: undefined,
                    page: 1,
                }),
                expect.any(AbortSignal),
            );
        });

        expect(resetButton).toBeDisabled();
    });

    it("kategori filtresinde sonuç yoksa filoyu boş olarak değerlendirmez", async () => {
        const user = userEvent.setup();

        await renderLoadedList();

        vi.mocked(fetchVehicles).mockResolvedValue(
            createListResponse([]),
        );

        await selectFilter(
            user,
            "Araç kategorisi",
            "SUV",
        );

        expect(
            await screen.findByText("Araç bulunamadı"),
        ).toBeInTheDocument();

        expect(
            screen.queryByText("Henüz araç eklenmedi"),
        ).not.toBeInTheDocument();
    });

    it("vites ve yakıt filtrelerini birlikte API'ye aktarır", async () => {
        const user = userEvent.setup();

        await renderLoadedList();

        await selectFilter(
            user,
            "Vites türü",
            "Otomatik",
        );

        await selectFilter(
            user,
            "Yakıt türü",
            "Benzin",
        );

        await waitFor(() => {
            expect(fetchVehicles).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    transmission: "AUTOMATIC",
                    fuelType: "PETROL",
                    page: 1,
                }),
                expect.any(AbortSignal),
            );
        });

        const params = new URLSearchParams(
            window.location.search,
        );

        expect(params.get("transmission")).toBe("AUTOMATIC");
        expect(params.get("fuelType")).toBe("PETROL");
    });

    it.each([
        ["Marka (A → Z)", "make", "asc"],
        ["Fiyat (Artan)", "dailyPrice", "asc"],
        ["Fiyat (Azalan)", "dailyPrice", "desc"],
    ] as const)(
        "%s sıralamasını doğru API parametrelerine dönüştürür",
        async (optionName, sortBy, sortOrder) => {
            const user = userEvent.setup();

            await renderLoadedList();

            await selectFilter(
                user,
                "Sıralama",
                optionName,
            );

            await waitFor(() => {
                expect(fetchVehicles).toHaveBeenLastCalledWith(
                    expect.objectContaining({
                        sortBy,
                        sortOrder,
                        page: 1,
                    }),
                    expect.any(AbortSignal),
                );
            });

            const params = new URLSearchParams(
                window.location.search,
            );

            expect(params.get("sortBy")).toBe(sortBy);
            expect(params.get("sortOrder")).toBe(sortOrder);
        },
    );

    it("ikinci sayfaya geçildiğinde doğru API isteğini gönderir", async () => {
        const user = userEvent.setup();

        vi.mocked(fetchVehicles)
            .mockResolvedValueOnce(
                createListResponse([toyota], 1, 35),
            )
            .mockResolvedValueOnce(
                createListResponse([renault], 2, 35),
            );

        await renderLoadedList();

        await user.click(
            screen.getByRole("button", {
                name: "Sonraki",
            }),
        );

        expect(
            await screen.findByText("Renault Clio"),
        ).toBeInTheDocument();

        expect(fetchVehicles).toHaveBeenLastCalledWith(
            expect.objectContaining({
                page: 2,
                limit: 20,
            }),
            expect.any(AbortSignal),
        );

        expect(
            screen.getByRole("button", { name: "Sayfa 2" }),
        ).toHaveAttribute("aria-current", "page");

        expect(
            screen.getByRole("button", { name: "Sonraki" }),
        ).toBeDisabled();

        expect(
            screen.queryByText("Toyota Corolla"),
        ).not.toBeInTheDocument();

        expect(
            new URLSearchParams(window.location.search).get(
                "page",
            ),
        ).toBe("2");
    });

    it("filtre değiştiğinde sayfa numarasını bire sıfırlar", async () => {
        const user = userEvent.setup();

        window.history.replaceState(
            null,
            "",
            "/tenant/vehicles?page=2",
        );

        vi.mocked(fetchVehicles).mockResolvedValue(
            createListResponse([toyota], 2, 35),
        );

        await renderLoadedList();

        expect(
            screen.getByRole("button", { name: "Sayfa 2" }),
        ).toHaveAttribute("aria-current", "page");

        vi.mocked(fetchVehicles).mockResolvedValue(
            createListResponse([toyota], 1, 1),
        );

        await user.click(
            screen.getByRole("button", {
                name: "Aktif",
            }),
        );

        await waitFor(() => {
            expect(fetchVehicles).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    page: 1,
                    fleetStatus: "ACTIVE",
                }),
                expect.any(AbortSignal),
            );
        });

        expect(
            new URLSearchParams(window.location.search).has(
                "page",
            ),
        ).toBe(false);
    });

    it("URL'deki geçerli filtreleri ilk açılışta yükler", async () => {
        window.history.replaceState(
            null,
            "",
            "/tenant/vehicles?search=Toyota&category=SEDAN&fleetStatus=ACTIVE&transmission=AUTOMATIC&fuelType=PETROL&sortBy=dailyPrice&sortOrder=desc&page=3",
        );

        await renderLoadedList();

        expect(fetchVehicles).toHaveBeenCalledWith(
            {
                page: 3,
                limit: 20,
                search: "Toyota",
                category: "SEDAN",
                fleetStatus: "ACTIVE",
                transmission: "AUTOMATIC",
                fuelType: "PETROL",
                sortBy: "dailyPrice",
                sortOrder: "desc",
            },
            expect.any(AbortSignal),
        );

        expect(getSearchInput()).toHaveValue("Toyota");

        expect(
            screen.getByRole("button", {
                name: "Aktif",
            }),
        ).toHaveAttribute("aria-pressed", "true");
    });

    it("geçersiz URL filtrelerini API'ye göndermez", async () => {
        window.history.replaceState(
            null,
            "",
            "/tenant/vehicles?category=INVALID&fleetStatus=UNKNOWN&transmission=INVALID&fuelType=INVALID&sortBy=INVALID&sortOrder=INVALID&page=-5",
        );

        await renderLoadedList();

        expect(fetchVehicles).toHaveBeenCalledWith(
            {
                page: 1,
                limit: 20,
                search: undefined,
                category: undefined,
                fleetStatus: undefined,
                transmission: undefined,
                fuelType: undefined,
                sortBy: "createdAt",
                sortOrder: "desc",
            },
            expect.any(AbortSignal),
        );
    });

    it("tarayıcı geçmişi değiştiğinde filtreleri URL'den tekrar yükler", async () => {
        await renderLoadedList();

        await act(async () => {
            window.history.pushState(
                null,
                "",
                "/tenant/vehicles?search=Renault&page=2",
            );

            window.dispatchEvent(
                new PopStateEvent("popstate"),
            );
        });

        expect(getSearchInput()).toHaveValue("Renault");

        await waitFor(() => {
            expect(fetchVehicles).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    search: "Renault",
                    page: 2,
                }),
                expect.any(AbortSignal),
            );
        });
    });

    it("eski API yanıtının güncel araç listesini ezmesini engeller", async () => {
        let resolveOldRequest!: (
            value: VehicleListResponse,
        ) => void;

        vi.mocked(fetchVehicles)
            .mockImplementationOnce(
                () =>
                    new Promise((resolve) => {
                        resolveOldRequest = resolve;
                    }),
            )
            .mockResolvedValueOnce(
                createListResponse([renault]),
            );

        render(<TenantVehicleListClient />);

        await waitFor(() => {
            expect(fetchVehicles).toHaveBeenCalledTimes(1);
        });

        const oldSignal =
            vi.mocked(fetchVehicles).mock.calls[0][1];

        expect(oldSignal?.aborted).toBe(false);

        fireEvent.change(getSearchInput(), {
            target: { value: "Renault" },
        });

        expect(oldSignal?.aborted).toBe(true);

        expect(
            await screen.findByText("Renault Clio"),
        ).toBeInTheDocument();

        await act(async () => {
            resolveOldRequest(
                createListResponse([toyota]),
            );
        });

        expect(
            screen.getByText("Renault Clio"),
        ).toBeInTheDocument();

        expect(
            screen.queryByText("Toyota Corolla"),
        ).not.toBeInTheDocument();

        expect(fetchVehicles).toHaveBeenCalledTimes(2);
    });

    it("sayfadan ayrılırken devam eden API isteğini iptal eder", async () => {
        let resolveRequest!: (
            value: VehicleListResponse,
        ) => void;

        vi.mocked(fetchVehicles).mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolveRequest = resolve;
                }),
        );

        const { unmount } = render(
            <TenantVehicleListClient />,
        );

        await waitFor(() => {
            expect(fetchVehicles).toHaveBeenCalledTimes(1);
        });

        const signal =
            vi.mocked(fetchVehicles).mock.calls[0][1];

        expect(signal?.aborted).toBe(false);

        unmount();

        expect(signal?.aborted).toBe(true);

        await act(async () => {
            resolveRequest(
                createListResponse([toyota]),
            );
        });

        expect(pushMock).not.toHaveBeenCalled();
        expect(replaceMock).not.toHaveBeenCalled();
    });

    it("401 hatasında session sayfasına yönlendirir", async () => {
        vi.mocked(fetchVehicles).mockRejectedValue(
            new VehicleApiError("Unauthorized", 401),
        );

        render(<TenantVehicleListClient />);

        await waitFor(() => {
            expect(replaceMock).toHaveBeenCalledWith(
                "/tenant/session",
            );
        });

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("403 hatasında güvenli yetki mesajını gösterir", async () => {
        vi.mocked(fetchVehicles).mockRejectedValue(
            new VehicleApiError(
                "Internal authorization details",
                403,
            ),
        );

        render(<TenantVehicleListClient />);

        expect(
            await screen.findByText(
                "Araçları görüntüleme yetkiniz bulunmuyor.",
            ),
        ).toBeInTheDocument();

        expect(
            screen.queryByText(
                "Internal authorization details",
            ),
        ).not.toBeInTheDocument();

        expect(replaceMock).not.toHaveBeenCalled();
    });

    it("400 hatasında listeleme parametresi hatasını gösterir", async () => {
        vi.mocked(fetchVehicles).mockRejectedValue(
            new VehicleApiError(
                "Araç listeleme parametreleri geçersiz.",
                400,
            ),
        );

        render(<TenantVehicleListClient />);

        expect(
            await screen.findByText(
                "Araç listeleme parametreleri geçersiz.",
            ),
        ).toBeInTheDocument();
    });

    it("bağlantı hatasında empty state yerine hata gösterir", async () => {
        vi.mocked(fetchVehicles).mockRejectedValue(
            new VehicleApiError(
                "Araç servisine bağlanılamadı. Lütfen tekrar deneyin.",
                0,
            ),
        );

        render(<TenantVehicleListClient />);

        expect(
            await screen.findByText(
                "Araç servisine bağlanılamadı. Lütfen tekrar deneyin.",
            ),
        ).toBeInTheDocument();

        expect(
            screen.queryByText("Henüz araç eklenmedi"),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByText("Araçlar yükleniyor..."),
        ).not.toBeInTheDocument();
    });

    it("başarısız istekten sonra filtre değişince listeyi yeniden yükler", async () => {
        vi.mocked(fetchVehicles)
            .mockRejectedValueOnce(
                new VehicleApiError(
                    "Araç servisine bağlanılamadı.",
                    0,
                ),
            )
            .mockResolvedValueOnce(
                createListResponse([toyota]),
            );

        render(<TenantVehicleListClient />);

        expect(
            await screen.findByText(
                "Araç servisine bağlanılamadı.",
            ),
        ).toBeInTheDocument();

        fireEvent.change(getSearchInput(), {
            target: { value: "Toyota" },
        });

        expect(
            await screen.findByText("Toyota Corolla"),
        ).toBeInTheDocument();

        expect(
            screen.queryByText(
                "Araç servisine bağlanılamadı.",
            ),
        ).not.toBeInTheDocument();

        expect(fetchVehicles).toHaveBeenCalledTimes(2);
    });

    it("Araç Ekle butonuyla gerçek Tenant create sayfasına yönlendirir", async () => {
        const user = userEvent.setup();

        await renderLoadedList();

        await user.click(
            screen.getByRole("button", {
                name: "Araç Ekle",
            }),
        );

        expect(pushMock).toHaveBeenCalledWith(
            "/tenant/vehicles/new",
        );
    });

    it("araç kartıyla gerçek Tenant detay sayfasına yönlendirir", async () => {
        const user = userEvent.setup();

        await renderLoadedList();

        await user.click(
            screen.getByRole("button", {
                name: /Toyota Corolla.*38 ABC 123.*detaylarını görüntüle/i,
            }),
        );

        expect(pushMock).toHaveBeenCalledWith(
            "/tenant/vehicles/vehicle-1",
        );
    });

    it("araç kimliğini detay adresinde encode eder", async () => {
        const user = userEvent.setup();

        vi.mocked(fetchVehicles).mockResolvedValue(
            createListResponse([
                {
                    ...toyota,
                    id: "vehicle/1",
                },
            ]),
        );

        await renderLoadedList();

        await user.click(
            screen.getByRole("button", {
                name: /Toyota Corolla.*38 ABC 123.*detaylarını görüntüle/i,
            }),
        );

        expect(pushMock).toHaveBeenCalledWith(
            "/tenant/vehicles/vehicle%2F1",
        );
    });
});
