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
    within,
} from "@testing-library/react";

import type {
    Location,
    LocationListResponse,
} from "@/types/location";

import {
    LocationApiError,
    getLocationErrorMessage,
} from "@/lib/locations/error-utils";

import {
    fetchLocations,
    updateLocation,
    deleteLocation,
} from "@/lib/locations/api";

import TenantLocationListClient
    from "./location-list-client";

import { Activity } from "react";

const { replace } = vi.hoisted(() => ({
    replace: vi.fn(),
}));

vi.mock("next/navigation", () => {
    const router = {
        replace,
    };

    return {
        useRouter: () => router,
    };
});

vi.mock("@/lib/locations/api", () => ({
    fetchLocations: vi.fn(),
    updateLocation: vi.fn(),
    deleteLocation: vi.fn(),
}));

const fetchLocationsMock =
    vi.mocked(fetchLocations);

const updateLocationMock =
    vi.mocked(updateLocation);

const deleteLocationMock =
    vi.mocked(deleteLocation);

const location: Location = {
    id: "location-1",
    name: "Merkez Ofis",
    type: "BRANCH",
    address: "Kırşehir, Türkiye",
    isActive: true,
    allowsPickup: true,
    allowsReturn: true,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
};

const secondLocation: Location = {
    ...location,
    id: "location-2",
    name: "Ankara Havalimanı",
    type: "AIRPORT",
    isActive: false,
};

const defaultQuery = {
    page: 1,
    limit: 20,
    search: undefined,
    type: undefined,
    isActive: undefined,
    sortBy: "createdAt",
    sortOrder: "desc",
};

function createListResponse(
    items: Location[] = [location],
    overrides: Partial<
        LocationListResponse["pagination"]
    > = {},
): LocationListResponse {
    return {
        items,
        pagination: {
            page: 1,
            limit: 20,
            total: items.length,
            totalPages: items.length > 0 ? 1 : 0,
            ...overrides,
        },
    };
}

function deferred<T>() {
    let resolve!: (value: T) => void;

    let reject!: (reason: unknown) => void;

    const promise = new Promise<T>(
        (resolvePromise, rejectPromise) => {
            resolve = resolvePromise;
            reject = rejectPromise;
        },
    );

    return {
        promise,
        resolve,
        reject,
    };
}

async function renderLoadedList() {
    const result = render(
        <TenantLocationListClient />,
    );

    await screen.findByRole("heading", {
        name: location.name,
    });

    return result;
}

function getSearchInput() {
    return screen.getByRole<HTMLInputElement>(
        "searchbox",
        { name: "Lokasyon ara" },
    );
}

function getTypeSelect() {
    return screen.getByRole("combobox", {
        name: "Lokasyon türü",
    });
}

function getStatusSelect() {
    return screen.getByRole("combobox", {
        name: "Durum",
    });
}

function getSortSelect() {
    return screen.getByRole("combobox", {
        name: "Sıralama",
    });
}

const originalShowModal =
    Object.getOwnPropertyDescriptor(
        HTMLDialogElement.prototype,
        "showModal",
    );

const originalClose =
    Object.getOwnPropertyDescriptor(
        HTMLDialogElement.prototype,
        "close",
    );

function installDialogMocks() {
    Object.defineProperty(
        HTMLDialogElement.prototype,
        "showModal",
        {
            configurable: true,
            writable: true,
            value: vi.fn(function (
                this: HTMLDialogElement,
            ) {
                this.setAttribute("open", "");
            }),
        },
    );

    Object.defineProperty(
        HTMLDialogElement.prototype,
        "close",
        {
            configurable: true,
            writable: true,
            value: vi.fn(function (
                this: HTMLDialogElement,
            ) {
                this.removeAttribute("open");
            }),
        },
    );
}

function restoreDialogMocks() {
    if (originalShowModal) {
        Object.defineProperty(
            HTMLDialogElement.prototype,
            "showModal",
            originalShowModal,
        );
    } else {
        Reflect.deleteProperty(
            HTMLDialogElement.prototype,
            "showModal",
        );
    }

    if (originalClose) {
        Object.defineProperty(
            HTMLDialogElement.prototype,
            "close",
            originalClose,
        );
    } else {
        Reflect.deleteProperty(
            HTMLDialogElement.prototype,
            "close",
        );
    }
}

beforeEach(() => {
    vi.resetAllMocks();

    installDialogMocks();

    fetchLocationsMock.mockResolvedValue(
        createListResponse(),
    );

    updateLocationMock.mockResolvedValue({
        ...location,
        isActive: false,
    });

    deleteLocationMock.mockResolvedValue(
        undefined,
    );
});

afterEach(() => {
    cleanup();

    restoreDialogMocks();

    vi.useRealTimers();
});

describe("TenantLocationListClient initial load", () => {
    it("ilk açılışta varsayılan query parametrelerini kullanır", async () => {
        await renderLoadedList();

        expect(fetchLocationsMock)
            .toHaveBeenCalledExactlyOnceWith(
                defaultQuery,
                expect.any(AbortSignal),
            );
    });

    it("API isteği devam ederken loading state gösterir", () => {
        const request =
            deferred<LocationListResponse>();

        fetchLocationsMock.mockReturnValueOnce(
            request.promise,
        );

        render(<TenantLocationListClient />);

        expect(
            screen.getByRole("status", {
                name: "Lokasyonlar yükleniyor",
            }),
        ).toBeTruthy();
    });

    it("API tarafından döndürülen lokasyonları gösterir", async () => {
        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([
                location,
                secondLocation,
            ]),
        );

        render(<TenantLocationListClient />);

        expect(
            await screen.findByRole("heading", {
                name: location.name,
            }),
        ).toBeTruthy();

        expect(
            screen.getByRole("heading", {
                name: secondLocation.name,
            }),
        ).toBeTruthy();
    });

    it("boş API yanıtında empty state gösterir", async () => {
        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([]),
        );

        render(<TenantLocationListClient />);

        expect(
            await screen.findByRole("heading", {
                name: "Henüz lokasyon bulunmuyor",
            }),
        ).toBeTruthy();
    });

    it("Yeni lokasyon bağlantısını doğru route ile gösterir", async () => {
        await renderLoadedList();

        expect(
            screen.getByRole("link", {
                name: "Yeni lokasyon",
            }).getAttribute("href"),
        ).toBe("/tenant/locations/new");
    });

    it("toplam kayıt sayısını backend response'undan alır", async () => {
        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([location], {
                total: 45,
                totalPages: 3,
            }),
        );

        await renderLoadedList();

        expect(
            screen.getByText("1 / 3"),
        ).toBeTruthy();

        expect(
            screen.getByText(
                /kayıttan 1–20 arası gösteriliyor/,
            ),
        ).toBeTruthy();
    });
});

describe("TenantLocationListClient search", () => {
    it("arama değerini debounce süresi dolmadan API'ye göndermez", async () => {
        vi.useFakeTimers();

        render(<TenantLocationListClient />);

        await act(async () => {
            await Promise.resolve();
        });

        fireEvent.change(getSearchInput(), {
            target: {
                value: "Ankara",
            },
        });

        await act(async () => {
            await vi.advanceTimersByTimeAsync(349);
        });

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(1);

        await act(async () => {
            await vi.advanceTimersByTimeAsync(1);
        });

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(2);

        expect(fetchLocationsMock)
            .toHaveBeenLastCalledWith(
                {
                    ...defaultQuery,
                    search: "Ankara",
                },
                expect.any(AbortSignal),
            );
    });

    it("hızlı yazılan aramada yalnızca son değeri API'ye gönderir", async () => {
        vi.useFakeTimers();

        render(<TenantLocationListClient />);

        await act(async () => {
            await Promise.resolve();
        });

        fireEvent.change(getSearchInput(), {
            target: { value: "A" },
        });

        await act(async () => {
            await vi.advanceTimersByTimeAsync(100);
        });

        fireEvent.change(getSearchInput(), {
            target: { value: "An" },
        });

        await act(async () => {
            await vi.advanceTimersByTimeAsync(100);
        });

        fireEvent.change(getSearchInput(), {
            target: { value: "Ankara" },
        });

        await act(async () => {
            await vi.advanceTimersByTimeAsync(350);
        });

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(2);

        expect(fetchLocationsMock)
            .toHaveBeenLastCalledWith(
                {
                    ...defaultQuery,
                    search: "Ankara",
                },
                expect.any(AbortSignal),
            );
    });

    it("arama değerinin başındaki ve sonundaki boşlukları temizler", async () => {
        await renderLoadedList();

        fireEvent.change(getSearchInput(), {
            target: {
                value: "  Merkez  ",
            },
        });

        await waitFor(() => {
            expect(fetchLocationsMock)
                .toHaveBeenLastCalledWith(
                    {
                        ...defaultQuery,
                        search: "Merkez",
                    },
                    expect.any(AbortSignal),
                );
        });
    });

    it("yalnızca boşluktan oluşan arama için yeni istek göndermez", async () => {
        vi.useFakeTimers();

        render(<TenantLocationListClient />);

        await act(async () => {
            await Promise.resolve();
        });

        fireEvent.change(getSearchInput(), {
            target: { value: "   " },
        });

        await act(async () => {
            await vi.advanceTimersByTimeAsync(350);
        });

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(1);
    });

    it("arama sonucu boş olduğunda filtreli empty state gösterir", async () => {
        await renderLoadedList();

        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([]),
        );

        fireEvent.change(getSearchInput(), {
            target: {
                value: "Bulunmayan lokasyon",
            },
        });

        expect(
            await screen.findByRole("heading", {
                name: "Aramanıza uygun lokasyon bulunamadı",
            }),
        ).toBeTruthy();
    });
});

describe("TenantLocationListClient filters", () => {
    it.each([
        "BRANCH",
        "AIRPORT",
        "HOTEL",
        "OTHER",
    ])(
        "%s tür filtresini API'ye aktarır",
        async (type) => {
            await renderLoadedList();

            fireEvent.change(getTypeSelect(), {
                target: {
                    value: type,
                },
            });

            await waitFor(() => {
                expect(fetchLocationsMock)
                    .toHaveBeenLastCalledWith(
                        {
                            ...defaultQuery,
                            type,
                        },
                        expect.any(AbortSignal),
                    );
            });
        },
    );

    it.each([
        {
            status: "active",
            isActive: true,
        },
        {
            status: "inactive",
            isActive: false,
        },
    ])(
        "$status filtresini doğru boolean değerine dönüştürür",
        async ({ status, isActive }) => {
            await renderLoadedList();

            fireEvent.change(getStatusSelect(), {
                target: {
                    value: status,
                },
            });

            await waitFor(() => {
                expect(fetchLocationsMock)
                    .toHaveBeenLastCalledWith(
                        {
                            ...defaultQuery,
                            isActive,
                        },
                        expect.any(AbortSignal),
                    );
            });
        },
    );

    it.each([
        {
            sort: "oldest",
            sortBy: "createdAt",
            sortOrder: "asc",
        },
        {
            sort: "name-asc",
            sortBy: "name",
            sortOrder: "asc",
        },
        {
            sort: "name-desc",
            sortBy: "name",
            sortOrder: "desc",
        },
    ])(
        "$sort sıralamasını API query değerlerine dönüştürür",
        async ({ sort, sortBy, sortOrder }) => {
            await renderLoadedList();

            fireEvent.change(getSortSelect(), {
                target: {
                    value: sort,
                },
            });

            await waitFor(() => {
                expect(fetchLocationsMock)
                    .toHaveBeenLastCalledWith(
                        {
                            ...defaultQuery,
                            sortBy,
                            sortOrder,
                        },
                        expect.any(AbortSignal),
                    );
            });
        },
    );

    it("birden fazla filtreyi birlikte API'ye gönderir", async () => {
        await renderLoadedList();

        fireEvent.change(getTypeSelect(), {
            target: {
                value: "AIRPORT",
            },
        });

        fireEvent.change(getStatusSelect(), {
            target: {
                value: "inactive",
            },
        });

        fireEvent.change(getSortSelect(), {
            target: {
                value: "name-asc",
            },
        });

        await waitFor(() => {
            expect(fetchLocationsMock)
                .toHaveBeenLastCalledWith(
                    {
                        ...defaultQuery,
                        type: "AIRPORT",
                        isActive: false,
                        sortBy: "name",
                        sortOrder: "asc",
                    },
                    expect.any(AbortSignal),
                );
        });
    });

    it("tür filtresi temizlendiğinde type parametresini kaldırır", async () => {
        await renderLoadedList();

        fireEvent.change(getTypeSelect(), {
            target: {
                value: "HOTEL",
            },
        });

        await waitFor(() => {
            expect(fetchLocationsMock)
                .toHaveBeenCalledTimes(2);
        });

        fireEvent.change(getTypeSelect(), {
            target: {
                value: "",
            },
        });

        await waitFor(() => {
            expect(fetchLocationsMock)
                .toHaveBeenLastCalledWith(
                    defaultQuery,
                    expect.any(AbortSignal),
                );
        });
    });

    it("Filtreleri temizle butonuyla varsayılan değerlere döner", async () => {
        await renderLoadedList();

        fireEvent.change(getTypeSelect(), {
            target: {
                value: "HOTEL",
            },
        });

        fireEvent.change(getStatusSelect(), {
            target: {
                value: "inactive",
            },
        });

        fireEvent.change(getSortSelect(), {
            target: {
                value: "name-desc",
            },
        });

        fireEvent.click(
            screen.getByRole("button", {
                name: "Filtreleri temizle",
            }),
        );

        await waitFor(() => {
            expect(fetchLocationsMock)
                .toHaveBeenLastCalledWith(
                    defaultQuery,
                    expect.any(AbortSignal),
                );
        });

        expect(
            (getTypeSelect() as HTMLSelectElement)
                .value,
        ).toBe("");

        expect(
            (getStatusSelect() as HTMLSelectElement)
                .value,
        ).toBe("");

        expect(
            (getSortSelect() as HTMLSelectElement)
                .value,
        ).toBe("newest");
    });
});

describe("TenantLocationListClient pagination", () => {
    it("Sonraki butonuyla ikinci sayfayı API'den getirir", async () => {
        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([location], {
                total: 45,
                totalPages: 3,
            }),
        );

        await renderLoadedList();

        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([secondLocation], {
                page: 2,
                total: 45,
                totalPages: 3,
            }),
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Sonraki",
            }),
        );

        expect(
            await screen.findByRole("heading", {
                name: secondLocation.name,
            }),
        ).toBeTruthy();

        expect(fetchLocationsMock)
            .toHaveBeenLastCalledWith(
                {
                    ...defaultQuery,
                    page: 2,
                },
                expect.any(AbortSignal),
            );
    });

    it("filtre değiştiğinde ilk sayfaya döner", async () => {
        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([location], {
                total: 45,
                totalPages: 3,
            }),
        );

        await renderLoadedList();

        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([secondLocation], {
                page: 2,
                total: 45,
                totalPages: 3,
            }),
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Sonraki",
            }),
        );

        await screen.findByRole("heading", {
            name: secondLocation.name,
        });

        fireEvent.change(getTypeSelect(), {
            target: {
                value: "BRANCH",
            },
        });

        await waitFor(() => {
            expect(fetchLocationsMock)
                .toHaveBeenLastCalledWith(
                    {
                        ...defaultQuery,
                        page: 1,
                        type: "BRANCH",
                    },
                    expect.any(AbortSignal),
                );
        });
    });

    it("mevcut sayfa toplam sayfa sayısını aştığında son geçerli sayfaya döner", async () => {
        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([location], {
                total: 21,
                totalPages: 2,
            }),
        );

        await renderLoadedList();

        fetchLocationsMock
            .mockResolvedValueOnce(
                createListResponse([], {
                    page: 2,
                    total: 20,
                    totalPages: 1,
                }),
            )
            .mockResolvedValueOnce(
                createListResponse([location], {
                    page: 1,
                    total: 20,
                    totalPages: 1,
                }),
            );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Sonraki",
            }),
        );

        await waitFor(() => {
            expect(fetchLocationsMock)
                .toHaveBeenCalledTimes(3);

            expect(fetchLocationsMock)
                .toHaveBeenLastCalledWith(
                    defaultQuery,
                    expect.any(AbortSignal),
                );
        });

        expect(
            await screen.findByRole("heading", {
                name: location.name,
            }),
        ).toBeTruthy();
    });
});

describe("TenantLocationListClient error handling", () => {
    it("401 hatasında session sayfasına yönlendirir", async () => {
        fetchLocationsMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(401),
                401,
            ),
        );

        render(<TenantLocationListClient />);

        await waitFor(() => {
            expect(replace)
                .toHaveBeenCalledWith(
                    "/tenant/session",
                );
        });
    });

    it.each([400, 403, 404, 502, 0])(
        "%i durumunda güvenli hata mesajını gösterir",
        async (status) => {
            const message =
                getLocationErrorMessage(status);

            fetchLocationsMock.mockRejectedValueOnce(
                new LocationApiError(
                    message,
                    status,
                ),
            );

            render(<TenantLocationListClient />);

            const alert =
                await screen.findByRole("alert");

            expect(alert.textContent)
                .toContain(message);

            expect(
                screen.queryByText(
                    "Henüz lokasyon bulunmuyor",
                ),
            ).toBeNull();

            expect(replace)
                .not.toHaveBeenCalled();
        },
    );

    it("beklenmeyen hatada güvenli genel hata mesajını gösterir", async () => {
        fetchLocationsMock.mockRejectedValueOnce(
            new Error("Sensitive internal error"),
        );

        render(<TenantLocationListClient />);

        const alert =
            await screen.findByRole("alert");

        expect(alert.textContent)
            .toContain(
                getLocationErrorMessage(502),
            );

        expect(alert.textContent)
            .not.toContain(
                "Sensitive internal error",
            );
    });

    it("Tekrar dene butonuyla listeyi yeniden yükler", async () => {
        fetchLocationsMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(502),
                502,
            ),
        );

        render(<TenantLocationListClient />);

        await screen.findByRole("alert");

        fireEvent.click(
            screen.getByRole("button", {
                name: "Tekrar dene",
            }),
        );

        expect(
            await screen.findByRole("heading", {
                name: location.name,
            }),
        ).toBeTruthy();

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(2);
    });
});

describe("TenantLocationListClient request lifecycle", () => {
    it("sayfadan ayrılırken devam eden GET isteğini iptal eder", () => {
        const request =
            deferred<LocationListResponse>();

        fetchLocationsMock.mockReturnValueOnce(
            request.promise,
        );

        const { unmount } = render(
            <TenantLocationListClient />,
        );

        const signal =
            fetchLocationsMock.mock.calls[0][1];

        expect(signal?.aborted)
            .toBe(false);

        unmount();

        expect(signal?.aborted)
            .toBe(true);
    });

    it("filtre değiştiğinde önceki GET isteğini iptal eder", async () => {
        const request =
            deferred<LocationListResponse>();

        fetchLocationsMock.mockReturnValueOnce(
            request.promise,
        );

        render(<TenantLocationListClient />);

        const oldSignal =
            fetchLocationsMock.mock.calls[0][1];

        fireEvent.change(getTypeSelect(), {
            target: {
                value: "BRANCH",
            },
        });

        await waitFor(() => {
            expect(oldSignal?.aborted)
                .toBe(true);
        });
    });

    it("eski API yanıtının güncel listeyi ezmesini engeller", async () => {
        const oldRequest =
            deferred<LocationListResponse>();

        fetchLocationsMock
            .mockReturnValueOnce(
                oldRequest.promise,
            )
            .mockResolvedValueOnce(
                createListResponse([
                    secondLocation,
                ]),
            );

        render(<TenantLocationListClient />);

        fireEvent.change(getTypeSelect(), {
            target: {
                value: "AIRPORT",
            },
        });

        await screen.findByRole("heading", {
            name: secondLocation.name,
        });

        await act(async () => {
            oldRequest.resolve(
                createListResponse([location]),
            );
        });

        expect(
            screen.getByRole("heading", {
                name: secondLocation.name,
            }),
        ).toBeTruthy();

        expect(
            screen.queryByRole("heading", {
                name: location.name,
            }),
        ).toBeNull();
    });

    it("iptal edilen eski isteğin 401 hatasında yönlendirme yapmaz", async () => {
        const oldRequest =
            deferred<LocationListResponse>();

        fetchLocationsMock
            .mockReturnValueOnce(
                oldRequest.promise,
            )
            .mockResolvedValueOnce(
                createListResponse([
                    secondLocation,
                ]),
            );

        render(<TenantLocationListClient />);

        fireEvent.change(getTypeSelect(), {
            target: {
                value: "AIRPORT",
            },
        });

        await screen.findByRole("heading", {
            name: secondLocation.name,
        });

        await act(async () => {
            oldRequest.reject(
                new LocationApiError(
                    getLocationErrorMessage(401),
                    401,
                ),
            );
        });

        expect(replace)
            .not.toHaveBeenCalled();

        expect(
            screen.queryByRole("alert"),
        ).toBeNull();
    });
});

describe("TenantLocationListClient status mutations", () => {
    it("aktif lokasyonu pasife almak için PATCH isteği gönderir", async () => {
        await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Merkez Ofis lokasyonunu pasife al",
            }),
        );

        await waitFor(() => {
            expect(updateLocationMock)
                .toHaveBeenCalledExactlyOnceWith(
                    location.id,
                    {
                        isActive: false,
                    },
                    expect.any(AbortSignal),
                );
        });
    });

    it("pasif lokasyonu aktif etmek için PATCH isteği gönderir", async () => {
        fetchLocationsMock.mockResolvedValue(
            createListResponse([
                secondLocation,
            ]),
        );

        updateLocationMock.mockResolvedValue({
            ...secondLocation,
            isActive: true,
        });

        render(<TenantLocationListClient />);

        await screen.findByRole("heading", {
            name: secondLocation.name,
        });

        fireEvent.click(
            screen.getByRole("button", {
                name: "Ankara Havalimanı lokasyonunu aktif et",
            }),
        );

        await waitFor(() => {
            expect(updateLocationMock)
                .toHaveBeenCalledExactlyOnceWith(
                    secondLocation.id,
                    {
                        isActive: true,
                    },
                    expect.any(AbortSignal),
                );
        });
    });

    it("başarılı PATCH sonrasında listeyi yeniden yükler", async () => {
        await renderLoadedList();

        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([
                {
                    ...location,
                    isActive: false,
                },
            ]),
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu pasife al/,
            }),
        );

        expect(
            await screen.findByText(
                "Lokasyon pasife alındı.",
            ),
        ).toBeTruthy();

        expect(
            await screen.findByRole("button", {
                name: /lokasyonunu aktif et/,
            }),
        ).toBeTruthy();

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(2);
    });

    it("başarılı aktif etme işleminde doğru başarı mesajını gösterir", async () => {
        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([
                {
                    ...location,
                    isActive: false,
                },
            ]),
        );

        updateLocationMock.mockResolvedValueOnce(
            location,
        );

        await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu aktif et/,
            }),
        );

        expect(
            await screen.findByText(
                "Lokasyon aktif edildi.",
            ),
        ).toBeTruthy();
    });

    it("PATCH sonucu gelmeden aktiflik durumunu değiştirmez", async () => {
        const request = deferred<Location>();

        updateLocationMock.mockReturnValueOnce(
            request.promise,
        );

        await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu pasife al/,
            }),
        );

        expect(
            within(
                screen.getByRole("article"),
            ).getByText("Aktif", {
                exact: true,
            }),
        ).toBeTruthy();

        expect(
            screen.queryByText(
                "Lokasyon pasife alındı.",
            ),
        ).toBeNull();

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(1);

        await act(async () => {
            request.resolve({
                ...location,
                isActive: false,
            });
        });
    });

    it("PATCH devam ederken bütün kartların işlem butonlarını kilitler", async () => {
        fetchLocationsMock.mockResolvedValue(
            createListResponse([
                location,
                secondLocation,
            ]),
        );

        updateLocationMock.mockReturnValueOnce(
            deferred<Location>().promise,
        );

        await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /Merkez Ofis lokasyonunu pasife al/,
            }),
        );

        const buttons =
            screen.getAllByRole<HTMLButtonElement>(
                "button",
                {
                    name: /lokasyonunu (sil|aktif et|pasife al)/,
                },
            );

        expect(buttons).toHaveLength(4);

        expect(
            buttons.every(
                (button) => button.disabled,
            ),
        ).toBe(true);
    });

    it("PATCH devam ederken filtre alanlarını kilitler", async () => {
        updateLocationMock.mockReturnValueOnce(
            deferred<Location>().promise,
        );

        await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu pasife al/,
            }),
        );

        expect(getSearchInput().disabled)
            .toBe(true);

        expect(
            (getTypeSelect() as HTMLSelectElement)
                .disabled,
        ).toBe(true);

        expect(
            (getStatusSelect() as HTMLSelectElement)
                .disabled,
        ).toBe(true);

        expect(
            (getSortSelect() as HTMLSelectElement)
                .disabled,
        ).toBe(true);
    });

    it("PATCH devam ederken pagination butonlarını kilitler", async () => {
        fetchLocationsMock.mockResolvedValue(
            createListResponse([location], {
                total: 45,
                totalPages: 3,
            }),
        );

        updateLocationMock.mockReturnValueOnce(
            deferred<Location>().promise,
        );

        await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu pasife al/,
            }),
        );

        expect(
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: "Sonraki" },
            ).disabled,
        ).toBe(true);
    });

    it("PATCH devam ederken oluşturma bağlantısını devre dışı bırakır", async () => {
        updateLocationMock.mockReturnValueOnce(
            deferred<Location>().promise,
        );

        await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu pasife al/,
            }),
        );

        const link = screen.getByRole(
            "link",
            { name: "Yeni lokasyon" },
        );

        expect(
            link.getAttribute("aria-disabled"),
        ).toBe("true");

        expect(fireEvent.click(link))
            .toBe(false);
    });

    it("aynı anda birden fazla PATCH isteği gönderilmesini engeller", async () => {
        const request = deferred<Location>();

        updateLocationMock.mockReturnValueOnce(
            request.promise,
        );

        await renderLoadedList();

        const button = screen.getByRole(
            "button",
            { name: /lokasyonunu pasife al/ },
        );

        act(() => {
            fireEvent.click(button);
            fireEvent.click(button);
            fireEvent.click(button);
        });

        expect(updateLocationMock)
            .toHaveBeenCalledTimes(1);

        await act(async () => {
            request.resolve({
                ...location,
                isActive: false,
            });
        });
    });

    it("aktif filtreye artık uymayan lokasyonu yeniden yüklemede kaldırır", async () => {
        await renderLoadedList();

        fireEvent.change(getStatusSelect(), {
            target: {
                value: "active",
            },
        });

        await waitFor(() => {
            expect(fetchLocationsMock)
                .toHaveBeenLastCalledWith(
                    {
                        ...defaultQuery,
                        isActive: true,
                    },
                    expect.any(AbortSignal),
                );
        });

        const button =
            await screen.findByRole("button", {
                name: /lokasyonunu pasife al/,
            });

        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([]),
        );

        fireEvent.click(button);

        expect(
            await screen.findByRole("heading", {
                name: "Aramanıza uygun lokasyon bulunamadı",
            }),
        ).toBeTruthy();

        expect(
            screen.queryByRole("heading", {
                name: location.name,
            }),
        ).toBeNull();
    });

    it("401 PATCH hatasında session sayfasına yönlendirir", async () => {
        updateLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(401),
                401,
            ),
        );

        await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu pasife al/,
            }),
        );

        await waitFor(() => {
            expect(replace)
                .toHaveBeenCalledWith(
                    "/tenant/session",
                );
        });
    });

    it.each([400, 403, 409])(
        "%i PATCH hatasında güvenli mesaj gösterir",
        async (status) => {
            updateLocationMock.mockRejectedValueOnce(
                new LocationApiError(
                    getLocationErrorMessage(status),
                    status,
                ),
            );

            await renderLoadedList();

            fireEvent.click(
                screen.getByRole("button", {
                    name: /lokasyonunu pasife al/,
                }),
            );

            expect(
                (await screen.findByRole("alert"))
                    .textContent,
            ).toContain(
                getLocationErrorMessage(status),
            );

            expect(
                within(
                    screen.getByRole("article"),
                ).getByText("Aktif", {
                    exact: true,
                }),
            ).toBeTruthy();

            expect(fetchLocationsMock)
                .toHaveBeenCalledTimes(1);

            expect(replace)
                .not.toHaveBeenCalled();
        },
    );

    it("404 PATCH hatasında listeyi yeniden yükler", async () => {
        updateLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(404),
                404,
            ),
        );

        await renderLoadedList();

        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([]),
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu pasife al/,
            }),
        );

        expect(
            await screen.findByRole("heading", {
                name: "Henüz lokasyon bulunmuyor",
            }),
        ).toBeTruthy();

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(2);
    });

    it.each([0, 500, 502, 503])(
        "%i PATCH hatasında tekrar işlem yapmadan önce listeyi yenilemeyi zorunlu kılar",
        async (status) => {
            updateLocationMock.mockRejectedValueOnce(
                new LocationApiError(
                    getLocationErrorMessage(status),
                    status,
                ),
            );

            await renderLoadedList();

            fireEvent.click(
                screen.getByRole("button", {
                    name: /lokasyonunu pasife al/,
                }),
            );

            expect(
                (await screen.findByRole("alert"))
                    .textContent,
            ).toContain(
                "Durum değiştirme işleminin sonucu doğrulanamadı.",
            );

            const button =
                screen.getByRole<HTMLButtonElement>(
                    "button",
                    { name: /lokasyonunu pasife al/ },
                );

            expect(button.disabled)
                .toBe(true);

            fireEvent.click(button);

            expect(updateLocationMock)
                .toHaveBeenCalledTimes(1);

            expect(
                screen.getByRole("button", {
                    name: "Lokasyon listesini yenile",
                }),
            ).toBeTruthy();
        },
    );

    it("belirsiz PATCH sonucundan sonra liste yenilenince güncel durumu gösterir", async () => {
        updateLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(502),
                502,
            ),
        );

        await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu pasife al/,
            }),
        );

        await screen.findByRole("alert");

        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([
                {
                    ...location,
                    isActive: false,
                },
            ]),
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Lokasyon listesini yenile",
            }),
        );

        const button =
            await screen.findByRole<HTMLButtonElement>(
                "button",
                { name: /lokasyonunu aktif et/ },
            );

        expect(button.disabled)
            .toBe(false);

        expect(
            screen.queryByRole("alert"),
        ).toBeNull();

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(2);
    });

    it("beklenmeyen PATCH hatasında hassas hata içeriğini göstermez", async () => {
        updateLocationMock.mockRejectedValueOnce(
            new Error("Sensitive database details"),
        );

        await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu pasife al/,
            }),
        );

        const alert =
            await screen.findByRole("alert");

        expect(alert.textContent)
            .not.toContain(
                "Sensitive database details",
            );

        expect(alert.textContent)
            .toContain(
                "Durum değiştirme işleminin sonucu doğrulanamadı.",
            );
    });
});

describe("TenantLocationListClient delete mutations", () => {
    async function openDeleteDialog() {
        await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /Merkez Ofis lokasyonunu sil/,
            }),
        );
    }

    function getConfirmButton() {
        return screen.getByRole<HTMLButtonElement>(
            "button",
            { name: "Lokasyonu sil" },
        );
    }

    it("silme butonuyla onay dialogunu açar", async () => {
        await openDeleteDialog();

        expect(
            screen.getByRole("dialog", {
                name: "Lokasyonu sil",
            }),
        ).toBeTruthy();

        expect(deleteLocationMock)
            .not.toHaveBeenCalled();
    });

    it("doğru lokasyonun adını dialog içerisinde gösterir", async () => {
        await openDeleteDialog();

        expect(
            screen.getByRole("dialog").textContent,
        ).toContain(location.name);
    });

    it("Vazgeç butonuyla dialogu kapatır ve DELETE isteği göndermez", async () => {
        await openDeleteDialog();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Vazgeç",
            }),
        );

        expect(
            screen.queryByRole("dialog"),
        ).toBeNull();

        expect(deleteLocationMock)
            .not.toHaveBeenCalled();

        expect(
            screen.getByRole("heading", {
                name: location.name,
            }),
        ).toBeTruthy();
    });

    it("cancel eventiyle dialogu kapatır", async () => {
        await openDeleteDialog();

        fireEvent(
            screen.getByRole("dialog"),
            new Event("cancel", {
                cancelable: true,
            }),
        );

        expect(
            screen.queryByRole("dialog"),
        ).toBeNull();

        expect(deleteLocationMock)
            .not.toHaveBeenCalled();
    });

    it("onay verildiğinde doğru ID ile DELETE isteği gönderir", async () => {
        await openDeleteDialog();

        fireEvent.click(getConfirmButton());

        await waitFor(() => {
            expect(deleteLocationMock)
                .toHaveBeenCalledExactlyOnceWith(
                    location.id,
                    expect.any(AbortSignal),
                );
        });
    });

    it("ikinci lokasyon seçildiğinde doğru lokasyonu siler", async () => {
        fetchLocationsMock.mockResolvedValue(
            createListResponse([
                location,
                secondLocation,
            ]),
        );

        await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Ankara Havalimanı lokasyonunu sil",
            }),
        );

        expect(
            screen.getByRole("dialog").textContent,
        ).toContain(secondLocation.name);

        fireEvent.click(getConfirmButton());

        await waitFor(() => {
            expect(deleteLocationMock)
                .toHaveBeenCalledExactlyOnceWith(
                    secondLocation.id,
                    expect.any(AbortSignal),
                );
        });
    });

    it("başarılı DELETE sonrasında dialogu kapatır", async () => {
        await openDeleteDialog();

        fireEvent.click(getConfirmButton());

        await waitFor(() => {
            expect(
                screen.queryByRole("dialog"),
            ).toBeNull();
        });
    });

    it("başarılı DELETE sonrasında başarı mesajını gösterir", async () => {
        await openDeleteDialog();

        fireEvent.click(getConfirmButton());

        expect(
            await screen.findByText(
                "Lokasyon başarıyla silindi.",
            ),
        ).toBeTruthy();
    });

    it("başarılı DELETE sonrasında listeyi yeniden yükler", async () => {
        await openDeleteDialog();

        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([]),
        );

        fireEvent.click(getConfirmButton());

        expect(
            await screen.findByRole("heading", {
                name: "Henüz lokasyon bulunmuyor",
            }),
        ).toBeTruthy();

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(2);

        expect(
            screen.queryByRole("heading", {
                name: location.name,
            }),
        ).toBeNull();
    });

    it("DELETE tamamlanmadan kaydı listeden kaldırmaz", async () => {
        const request = deferred<void>();

        deleteLocationMock.mockReturnValueOnce(
            request.promise,
        );

        await openDeleteDialog();

        fireEvent.click(getConfirmButton());

        expect(
            screen.getByRole("heading", {
                name: location.name,
            }),
        ).toBeTruthy();

        expect(
            screen.queryByText(
                "Lokasyon başarıyla silindi.",
            ),
        ).toBeNull();

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(1);

        await act(async () => {
            request.resolve(undefined);
        });
    });

    it("DELETE devam ederken onay ve iptal butonlarını kilitler", async () => {
        deleteLocationMock.mockReturnValueOnce(
            deferred<void>().promise,
        );

        await openDeleteDialog();

        fireEvent.click(getConfirmButton());

        expect(
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: "Siliniyor..." },
            ).disabled,
        ).toBe(true);

        expect(
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: "Vazgeç" },
            ).disabled,
        ).toBe(true);
    });

    it("DELETE devam ederken cancel eventiyle dialogun kapanmasını engeller", async () => {
        deleteLocationMock.mockReturnValueOnce(
            deferred<void>().promise,
        );

        await openDeleteDialog();

        fireEvent.click(getConfirmButton());

        const dialog = screen.getByRole(
            "dialog",
        );

        fireEvent(
            dialog,
            new Event("cancel", {
                cancelable: true,
            }),
        );

        expect(
            screen.getByRole("dialog"),
        ).toBe(dialog);
    });

    it("aynı anda birden fazla DELETE isteği gönderilmesini engeller", async () => {
        const request = deferred<void>();

        deleteLocationMock.mockReturnValueOnce(
            request.promise,
        );

        await openDeleteDialog();

        const button = getConfirmButton();

        act(() => {
            fireEvent.click(button);
            fireEvent.click(button);
            fireEvent.click(button);
        });

        expect(deleteLocationMock)
            .toHaveBeenCalledTimes(1);

        await act(async () => {
            request.resolve(undefined);
        });
    });

    it("dialog açıkken filtreleri kilitler", async () => {
        await openDeleteDialog();

        expect(getSearchInput().disabled)
            .toBe(true);

        expect(
            (getTypeSelect() as HTMLSelectElement)
                .disabled,
        ).toBe(true);
    });

    it("dialog kapatıldığında filtreleri tekrar açar", async () => {
        await openDeleteDialog();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Vazgeç",
            }),
        );

        expect(getSearchInput().disabled)
            .toBe(false);
    });

    it("401 DELETE hatasında dialogu kapatır ve session sayfasına yönlendirir", async () => {
        deleteLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(401),
                401,
            ),
        );

        await openDeleteDialog();

        fireEvent.click(getConfirmButton());

        await waitFor(() => {
            expect(replace)
                .toHaveBeenCalledWith(
                    "/tenant/session",
                );

            expect(
                screen.queryByRole("dialog"),
            ).toBeNull();
        });
    });

    it.each([400, 403])(
        "%i DELETE hatasında dialogu açık tutar ve güvenli mesaj gösterir",
        async (status) => {
            deleteLocationMock.mockRejectedValueOnce(
                new LocationApiError(
                    getLocationErrorMessage(status),
                    status,
                ),
            );

            await openDeleteDialog();

            fireEvent.click(getConfirmButton());

            expect(
                (await screen.findByRole("alert"))
                    .textContent,
            ).toContain(
                getLocationErrorMessage(status),
            );

            expect(
                screen.getByRole("dialog"),
            ).toBeTruthy();

            expect(getConfirmButton().disabled)
                .toBe(false);

            expect(fetchLocationsMock)
                .toHaveBeenCalledTimes(1);
        },
    );

    it("409 DELETE hatasında özel çakışma mesajını gösterir", async () => {
        deleteLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(409),
                409,
            ),
        );

        await openDeleteDialog();

        fireEvent.click(getConfirmButton());

        expect(
            (await screen.findByRole("alert"))
                .textContent,
        ).toContain(
            "Lokasyon mevcut kayıtlarla çakıştığı için silinemedi.",
        );

        expect(
            screen.getByRole("dialog"),
        ).toBeTruthy();

        expect(
            screen.getByRole("heading", {
                name: location.name,
            }),
        ).toBeTruthy();
    });

    it("normal DELETE hatasından sonra tekrar silmeye izin verir", async () => {
        deleteLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(409),
                409,
            ),
        );

        await openDeleteDialog();

        fireEvent.click(getConfirmButton());

        await screen.findByRole("alert");

        fireEvent.click(getConfirmButton());

        expect(
            await screen.findByText(
                "Lokasyon başarıyla silindi.",
            ),
        ).toBeTruthy();

        expect(deleteLocationMock)
            .toHaveBeenCalledTimes(2);
    });

    it("404 DELETE hatasında dialogu kapatır ve listeyi yeniler", async () => {
        deleteLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(404),
                404,
            ),
        );

        await openDeleteDialog();

        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([]),
        );

        fireEvent.click(getConfirmButton());

        expect(
            await screen.findByRole("heading", {
                name: "Henüz lokasyon bulunmuyor",
            }),
        ).toBeTruthy();

        expect(
            screen.queryByRole("dialog"),
        ).toBeNull();

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(2);
    });

    it.each([0, 500, 502, 503])(
        "%i DELETE hatasında tekrar silmeyi engeller",
        async (status) => {
            deleteLocationMock.mockRejectedValueOnce(
                new LocationApiError(
                    getLocationErrorMessage(status),
                    status,
                ),
            );

            await openDeleteDialog();

            fireEvent.click(getConfirmButton());

            expect(
                await screen.findByText(
                    /Silme işleminin sonucu doğrulanamadı/,
                ),
            ).toBeTruthy();

            expect(getConfirmButton().disabled)
                .toBe(true);

            fireEvent.click(getConfirmButton());

            expect(deleteLocationMock)
                .toHaveBeenCalledTimes(1);

            expect(
                screen.getByRole<HTMLButtonElement>(
                    "button",
                    { name: "Vazgeç" },
                ).disabled,
            ).toBe(false);
        },
    );

    it("belirsiz DELETE sonucundan sonra liste yenilemesini zorunlu kılar", async () => {
        deleteLocationMock.mockRejectedValueOnce(
            new LocationApiError(
                getLocationErrorMessage(502),
                502,
            ),
        );

        await openDeleteDialog();

        fireEvent.click(getConfirmButton());

        await screen.findByText(
            /Silme işleminin sonucu doğrulanamadı/,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Vazgeç",
            }),
        );

        expect(
            screen.queryByRole("dialog"),
        ).toBeNull();

        expect(
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: /lokasyonunu sil/ },
            ).disabled,
        ).toBe(true);

        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([]),
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Lokasyon listesini yenile",
            }),
        );

        expect(
            await screen.findByRole("heading", {
                name: "Henüz lokasyon bulunmuyor",
            }),
        ).toBeTruthy();

        expect(deleteLocationMock)
            .toHaveBeenCalledTimes(1);
    });

    it("son sayfadaki son kayıt silindiğinde önceki sayfaya döner", async () => {
        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([location], {
                total: 21,
                totalPages: 2,
            }),
        );

        await renderLoadedList();

        fetchLocationsMock.mockResolvedValueOnce(
            createListResponse([secondLocation], {
                page: 2,
                total: 21,
                totalPages: 2,
            }),
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Sonraki",
            }),
        );

        await screen.findByRole("heading", {
            name: secondLocation.name,
        });

        fireEvent.click(
            screen.getByRole("button", {
                name: "Ankara Havalimanı lokasyonunu sil",
            }),
        );

        fetchLocationsMock
            .mockResolvedValueOnce(
                createListResponse([], {
                    page: 2,
                    total: 20,
                    totalPages: 1,
                }),
            )
            .mockResolvedValueOnce(
                createListResponse([location], {
                    page: 1,
                    total: 20,
                    totalPages: 1,
                }),
            );

        fireEvent.click(getConfirmButton());

        await screen.findByRole("heading", {
            name: location.name,
        });

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(4);

        expect(fetchLocationsMock)
            .toHaveBeenLastCalledWith(
                defaultQuery,
                expect.any(AbortSignal),
            );

        expect(
            screen.queryByRole("heading", {
                name: secondLocation.name,
            }),
        ).toBeNull();
    });

    it("beklenmeyen DELETE hatasının içeriğini kullanıcıya göstermez", async () => {
        deleteLocationMock.mockRejectedValueOnce(
            new Error("Sensitive database details"),
        );

        await openDeleteDialog();

        fireEvent.click(getConfirmButton());

        expect(
            await screen.findByText(
                /Silme işleminin sonucu doğrulanamadı/,
            ),
        ).toBeTruthy();

        expect(
            screen.queryByText(
                /Sensitive database details/,
            ),
        ).toBeNull();

        expect(getConfirmButton().disabled)
            .toBe(true);
    });
});

describe("TenantLocationListClient mutation lifecycle", () => {
    it("sayfadan ayrılırken devam eden PATCH isteğini iptal eder", async () => {
        updateLocationMock.mockReturnValueOnce(
            deferred<Location>().promise,
        );

        const { unmount } =
            await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu pasife al/,
            }),
        );

        const signal =
            updateLocationMock.mock.calls[0][2];

        expect(signal?.aborted)
            .toBe(false);

        unmount();

        expect(signal?.aborted)
            .toBe(true);
    });

    it("iptal edilen PATCH başarı yanıtıyla listeyi yeniden yüklemez", async () => {
        const request = deferred<Location>();

        updateLocationMock.mockReturnValueOnce(
            request.promise,
        );

        const { unmount } =
            await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu pasife al/,
            }),
        );

        unmount();

        await act(async () => {
            request.resolve({
                ...location,
                isActive: false,
            });
        });

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(1);

        expect(replace)
            .not.toHaveBeenCalled();
    });

    it("iptal edilen PATCH 401 yanıtıyla yönlendirme yapmaz", async () => {
        const request = deferred<Location>();

        updateLocationMock.mockReturnValueOnce(
            request.promise,
        );

        const { unmount } =
            await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu pasife al/,
            }),
        );

        unmount();

        await act(async () => {
            request.reject(
                new LocationApiError(
                    getLocationErrorMessage(401),
                    401,
                ),
            );
        });

        expect(replace)
            .not.toHaveBeenCalled();
    });

    it("sayfadan ayrılırken devam eden DELETE isteğini iptal eder", async () => {
        deleteLocationMock.mockReturnValueOnce(
            deferred<void>().promise,
        );

        const { unmount } =
            await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu sil/,
            }),
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Lokasyonu sil",
            }),
        );

        const signal =
            deleteLocationMock.mock.calls[0][1];

        expect(signal?.aborted)
            .toBe(false);

        unmount();

        expect(signal?.aborted)
            .toBe(true);
    });

    it("iptal edilen DELETE başarı yanıtıyla listeyi yeniden yüklemez", async () => {
        const request = deferred<void>();

        deleteLocationMock.mockReturnValueOnce(
            request.promise,
        );

        const { unmount } =
            await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu sil/,
            }),
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Lokasyonu sil",
            }),
        );

        unmount();

        await act(async () => {
            request.resolve(undefined);
        });

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(1);

        expect(replace)
            .not.toHaveBeenCalled();
    });

    it("iptal edilen DELETE 401 yanıtıyla yönlendirme yapmaz", async () => {
        const request = deferred<void>();

        deleteLocationMock.mockReturnValueOnce(
            request.promise,
        );

        const { unmount } =
            await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu sil/,
            }),
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Lokasyonu sil",
            }),
        );

        unmount();

        await act(async () => {
            request.reject(
                new LocationApiError(
                    getLocationErrorMessage(401),
                    401,
                ),
            );
        });

        expect(replace)
            .not.toHaveBeenCalled();
    });
});

describe("TenantLocationListClient Activity lifecycle", () => {
    it("tekrar görünür olduğunda eski liste yerine güncel veriyi yükler", async () => {
        const { rerender } = render(
            <Activity mode="visible">
                <TenantLocationListClient />
            </Activity>,
        );

        await screen.findByRole("heading", {
            name: location.name,
        });

        rerender(
            <Activity mode="hidden">
                <TenantLocationListClient />
            </Activity>,
        );

        const request =
            deferred<LocationListResponse>();

        fetchLocationsMock.mockReturnValueOnce(
            request.promise,
        );

        rerender(
            <Activity mode="visible">
                <TenantLocationListClient />
            </Activity>,
        );

        expect(
            screen.queryByRole("heading", {
                name: location.name,
            }),
        ).toBeNull();

        expect(
            screen.getByRole("status", {
                name: "Lokasyonlar yükleniyor",
            }),
        ).toBeTruthy();

        await act(async () => {
            request.resolve(
                createListResponse([
                    secondLocation,
                ]),
            );
        });

        expect(
            screen.getByRole("heading", {
                name: secondLocation.name,
            }),
        ).toBeTruthy();
    });

    it("ekran gizlendiğinde devam eden PATCH isteğini iptal eder ve işlemleri kilitler", async () => {
        const request = deferred<Location>();

        updateLocationMock.mockReturnValueOnce(
            request.promise,
        );

        const { rerender } = render(
            <Activity mode="visible">
                <TenantLocationListClient />
            </Activity>,
        );

        await screen.findByRole("heading", {
            name: location.name,
        });

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu pasife al/,
            }),
        );

        const signal =
            updateLocationMock.mock.calls[0][2];

        rerender(
            <Activity mode="hidden">
                <TenantLocationListClient />
            </Activity>,
        );

        expect(signal?.aborted).toBe(true);

        rerender(
            <Activity mode="visible">
                <TenantLocationListClient />
            </Activity>,
        );

        expect(
            (await screen.findByRole("alert"))
                .textContent,
        ).toContain(
            "Önceki işlemin sonucu doğrulanamadı.",
        );

        const button =
            await screen.findByRole<HTMLButtonElement>(
                "button",
                {
                    name: /lokasyonunu pasife al/,
                },
            );

        expect(button.disabled).toBe(true);

        await act(async () => {
            request.resolve({
                ...location,
                isActive: false,
            });
        });

        expect(
            screen.queryByText(
                "Lokasyon pasife alındı.",
            ),
        ).toBeNull();
    });
});

describe("TenantLocationListClient immediate request cancellation", () => {
    it("arama değiştiğinde debounce süresini beklemeden eski GET isteğini iptal eder", async () => {
        vi.useFakeTimers();

        const oldRequest =
            deferred<LocationListResponse>();

        fetchLocationsMock.mockReturnValueOnce(
            oldRequest.promise,
        );

        render(<TenantLocationListClient />);

        const oldSignal =
            fetchLocationsMock.mock.calls[0][1];

        fireEvent.change(getSearchInput(), {
            target: {
                value: "Ankara",
            },
        });

        expect(oldSignal?.aborted)
            .toBe(true);

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(1);

        await act(async () => {
            oldRequest.resolve(
                createListResponse([
                    location,
                ]),
            );
        });

        expect(
            screen.queryByRole("heading", {
                name: location.name,
            }),
        ).toBeNull();

        await act(async () => {
            await vi.advanceTimersByTimeAsync(350);
        });

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(2);

        expect(fetchLocationsMock)
            .toHaveBeenLastCalledWith(
                {
                    ...defaultQuery,
                    search: "Ankara",
                },
                expect.any(AbortSignal),
            );
    });

    it("arama debounce süresinde eski isteğin 401 yanıtıyla yönlendirme yapmaz", async () => {
        vi.useFakeTimers();

        const oldRequest =
            deferred<LocationListResponse>();

        fetchLocationsMock.mockReturnValueOnce(
            oldRequest.promise,
        );

        render(<TenantLocationListClient />);

        fireEvent.change(getSearchInput(), {
            target: {
                value: "Ankara",
            },
        });

        await act(async () => {
            oldRequest.reject(
                new LocationApiError(
                    getLocationErrorMessage(401),
                    401,
                ),
            );
        });

        expect(replace)
            .not.toHaveBeenCalled();

        expect(
            screen.queryByRole("alert"),
        ).toBeNull();
    });

    it("filtreler temizlendiğinde önceki GET isteğini iptal eder", async () => {
        const oldRequest =
            deferred<LocationListResponse>();

        fetchLocationsMock.mockReturnValueOnce(
            oldRequest.promise,
        );

        render(<TenantLocationListClient />);

        const oldSignal =
            fetchLocationsMock.mock.calls[0][1];

        fireEvent.click(
            screen.getByRole("button", {
                name: "Filtreleri temizle",
            }),
        );

        expect(oldSignal?.aborted)
            .toBe(true);

        await waitFor(() => {
            expect(fetchLocationsMock)
                .toHaveBeenCalledTimes(2);
        });

        await act(async () => {
            oldRequest.resolve(
                createListResponse([
                    secondLocation,
                ]),
            );
        });

        expect(
            screen.getByRole("heading", {
                name: location.name,
            }),
        ).toBeTruthy();

        expect(
            screen.queryByRole("heading", {
                name: secondLocation.name,
            }),
        ).toBeNull();
    });

    it("normalize edilmiş arama değeri değişmediğinde mevcut isteği iptal etmez", () => {
        const request =
            deferred<LocationListResponse>();

        fetchLocationsMock.mockReturnValueOnce(
            request.promise,
        );

        render(<TenantLocationListClient />);

        const signal =
            fetchLocationsMock.mock.calls[0][1];

        fireEvent.change(getSearchInput(), {
            target: {
                value: "   ",
            },
        });

        expect(signal?.aborted)
            .toBe(false);

        expect(fetchLocationsMock)
            .toHaveBeenCalledTimes(1);
    });
});