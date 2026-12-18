// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";

import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import type {
    ExtraService,
    ExtraServiceListResponse,
} from "@/types/extra-service";

import {
    fetchExtraServices,
    updateExtraService,
    deleteExtraService,
} from "@/lib/extra-services/api";

import {
    ExtraServiceApiError,
    getExtraServiceErrorMessage,
} from "@/lib/extra-services/error-utils";

import TenantExtraServiceListClient
    from "./extra-service-list-client";

const router = vi.hoisted(() => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => router,
}));

vi.mock("@/lib/extra-services/api", () => ({
    fetchExtraServices: vi.fn(),
    updateExtraService: vi.fn(),
    deleteExtraService: vi.fn(),
}));

const fetchMock = vi.mocked(fetchExtraServices);
const updateMock = vi.mocked(updateExtraService);
const deleteMock = vi.mocked(deleteExtraService);

const extraService: ExtraService = {
    id: "service-123",
    name: "GPS Navigasyon",
    description: "Navigasyon cihazı",
    pricingType: "PER_DAY",
    price: "250.00",
    currency: "TRY",
    maxQuantity: 2,
    isActive: true,
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-01-01T10:00:00.000Z",
};

const secondService: ExtraService = {
    ...extraService,
    id: "service-456",
    name: "Bebek Koltuğu",
    pricingType: "FIXED",
    price: "500.00",
    isActive: false,
};

function listResponse(
    items: ExtraService[] = [extraService],
    page = 1,
    total = items.length,
): ExtraServiceListResponse {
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

function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (reason?: unknown) => void;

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

function apiError(status: number) {
    return new ExtraServiceApiError(
        "Internal error details",
        status,
    );
}

const originalShowModal = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    "showModal",
);

const originalClose = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    "close",
);

beforeEach(() => {
    vi.resetAllMocks();

    fetchMock.mockResolvedValue(listResponse());

    updateMock.mockResolvedValue({
        ...extraService,
        isActive: false,
    });

    deleteMock.mockResolvedValue(undefined);

    Object.defineProperty(
        HTMLDialogElement.prototype,
        "showModal",
        {
            configurable: true,
            writable: true,
            value: function (this: HTMLDialogElement) {
                this.setAttribute("open", "");
            },
        },
    );

    Object.defineProperty(
        HTMLDialogElement.prototype,
        "close",
        {
            configurable: true,
            writable: true,
            value: function (this: HTMLDialogElement) {
                this.removeAttribute("open");
            },
        },
    );
});

afterEach(() => {
    cleanup();

    vi.useRealTimers();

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
});

async function renderLoadedList() {
    const result = render(
        <TenantExtraServiceListClient />,
    );

    await screen.findByRole("heading", {
        name: extraService.name,
    });

    return result;
}

function cardActions() {
    return within(screen.getByRole("article"));
}

function deactivateButton() {
    return cardActions().getByRole("button", {
        name: /pasife al/i,
    });
}

function createButton() {
    return screen.getByRole("button", {
        name: /\+ yeni ek hizmet/i,
    });
}

function openDeleteDialog() {
    fireEvent.click(
        cardActions().getByRole("button", {
            name: /sil/i,
        }),
    );

    return within(screen.getByRole("dialog"));
}

function confirmDelete() {
    return within(
        screen.getByRole("dialog"),
    ).getByRole("button", {
        name: /ek hizmeti sil/i,
    });
}

describe("TenantExtraServiceListClient initial load", () => {
    it("sayfa başlığını gösterir", () => {
        render(<TenantExtraServiceListClient />);

        expect(
            screen.getByRole("heading", {
                name: "Ek Hizmet Yönetimi",
            }),
        ).toBeInTheDocument();
    });

    it("varsayılan API parametrelerini kullanır", async () => {
        await renderLoadedList();

        expect(fetchMock).toHaveBeenCalledWith(
            {
                page: 1,
                limit: 20,
                search: undefined,
                pricingType: undefined,
                currency: undefined,
                isActive: undefined,
                sortBy: "createdAt",
                sortOrder: "desc",
            },
            expect.any(AbortSignal),
        );
    });

    it("API isteği devam ederken loading gösterir", () => {
        const pending = deferred<ExtraServiceListResponse>();

        fetchMock.mockReturnValue(pending.promise);

        render(<TenantExtraServiceListClient />);

        expect(
            screen.getByText("Ek hizmetler yükleniyor..."),
        ).toBeInTheDocument();
    });

    it("backend tarafından döndürülen ek hizmetleri gösterir", async () => {
        fetchMock.mockResolvedValue(
            listResponse([extraService, secondService]),
        );

        await renderLoadedList();

        expect(
            screen.getByRole("heading", {
                name: secondService.name,
            }),
        ).toBeInTheDocument();
    });

    it("boş liste durumunda empty state gösterir", async () => {
        fetchMock.mockResolvedValue(listResponse([]));

        render(<TenantExtraServiceListClient />);

        expect(
            await screen.findByRole("heading", {
                name: "Henüz ek hizmet bulunmuyor",
            }),
        ).toBeInTheDocument();
    });

    it("oluşturma ekranına yönlendirir", async () => {
        await renderLoadedList();

        fireEvent.click(createButton());

        expect(router.push).toHaveBeenCalledWith(
            "/tenant/extra-services/new",
        );
    });

    it("düzenleme ekranına doğru ID ile yönlendirir", async () => {
        await renderLoadedList();

        fireEvent.click(
            cardActions().getByRole("button", {
                name: /düzenle/i,
            }),
        );

        expect(router.push).toHaveBeenCalledWith(
            "/tenant/extra-services/service-123/edit",
        );
    });
});

describe("TenantExtraServiceListClient search", () => {
    it("debounce süresi dolmadan arama isteği göndermez", async () => {
        await renderLoadedList();

        vi.useFakeTimers();

        fireEvent.change(
            screen.getByRole("searchbox"),
            {
                target: { value: "GPS" },
            },
        );

        await act(async () => {
            await vi.advanceTimersByTimeAsync(299);
        });

        expect(fetchMock).toHaveBeenCalledTimes(1);

        await act(async () => {
            await vi.advanceTimersByTimeAsync(1);
        });

        expect(fetchMock).toHaveBeenCalledTimes(2);

        expect(fetchMock).toHaveBeenLastCalledWith(
            expect.objectContaining({
                search: "GPS",
                page: 1,
            }),
            expect.any(AbortSignal),
        );
    });

    it("hızlı yazılan aramada yalnızca son değeri gönderir", async () => {
        await renderLoadedList();

        vi.useFakeTimers();

        const search = screen.getByRole("searchbox");

        fireEvent.change(search, {
            target: { value: "G" },
        });

        await act(async () => {
            await vi.advanceTimersByTimeAsync(100);
        });

        fireEvent.change(search, {
            target: { value: "GP" },
        });

        await act(async () => {
            await vi.advanceTimersByTimeAsync(100);
        });

        fireEvent.change(search, {
            target: { value: "GPS" },
        });

        await act(async () => {
            await vi.advanceTimersByTimeAsync(300);
        });

        expect(fetchMock).toHaveBeenCalledTimes(2);

        expect(fetchMock).toHaveBeenLastCalledWith(
            expect.objectContaining({
                search: "GPS",
            }),
            expect.any(AbortSignal),
        );
    });

    it("arama değerinin başındaki ve sonundaki boşlukları temizler", async () => {
        await renderLoadedList();

        fireEvent.change(
            screen.getByRole("searchbox"),
            {
                target: { value: "  GPS  " },
            },
        );

        await waitFor(() => {
            expect(fetchMock).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    search: "GPS",
                }),
                expect.any(AbortSignal),
            );
        });
    });

    it("yalnızca boşluktan oluşan arama yeni istek başlatmaz", async () => {
        await renderLoadedList();

        vi.useFakeTimers();

        fireEvent.change(
            screen.getByRole("searchbox"),
            {
                target: { value: "   " },
            },
        );

        await act(async () => {
            await vi.advanceTimersByTimeAsync(500);
        });

        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("arama sonucu bulunamadığında filtreli empty state gösterir", async () => {
        await renderLoadedList();

        fetchMock.mockResolvedValue(listResponse([]));

        fireEvent.change(
            screen.getByRole("searchbox"),
            {
                target: { value: "Bulunmayan hizmet" },
            },
        );

        expect(
            await screen.findByRole("heading", {
                name: "Ek hizmet bulunamadı",
            }),
        ).toBeInTheDocument();
    });
});

describe("TenantExtraServiceListClient filters", () => {
    it.each([
        "PER_DAY",
        "FIXED",
    ])("ücretlendirme filtresini API'ye aktarır: %s", async (pricingType) => {
        await renderLoadedList();

        fireEvent.change(
            screen.getByLabelText("Ücretlendirme"),
            {
                target: { value: pricingType },
            },
        );

        await waitFor(() => {
            expect(fetchMock).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    pricingType,
                    page: 1,
                }),
                expect.any(AbortSignal),
            );
        });
    });

    it.each([
        "TRY",
        "USD",
        "EUR",
    ])("para birimi filtresini API'ye aktarır: %s", async (currency) => {
        await renderLoadedList();

        fireEvent.change(
            screen.getByLabelText("Para birimi"),
            {
                target: { value: currency },
            },
        );

        await waitFor(() => {
            expect(fetchMock).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    currency,
                }),
                expect.any(AbortSignal),
            );
        });
    });

    it.each([
        ["active", true],
        ["inactive", false],
    ] as const)(
        "%s durumunu doğru boolean değerine dönüştürür",
        async (status, isActive) => {
            await renderLoadedList();

            fireEvent.change(
                screen.getByLabelText("Durum"),
                {
                    target: { value: status },
                },
            );

            await waitFor(() => {
                expect(fetchMock).toHaveBeenLastCalledWith(
                    expect.objectContaining({
                        isActive,
                    }),
                    expect.any(AbortSignal),
                );
            });
        },
    );

    it.each([
        ["oldest", "createdAt", "asc"],
        ["name-asc", "name", "asc"],
        ["name-desc", "name", "desc"],
        ["price-asc", "price", "asc"],
        ["price-desc", "price", "desc"],
    ])(
        "%s sıralamasını API parametrelerine dönüştürür",
        async (sort, sortBy, sortOrder) => {
            await renderLoadedList();

            fireEvent.change(
                screen.getByLabelText("Sıralama"),
                {
                    target: { value: sort },
                },
            );

            await waitFor(() => {
                expect(fetchMock).toHaveBeenLastCalledWith(
                    expect.objectContaining({
                        sortBy,
                        sortOrder,
                    }),
                    expect.any(AbortSignal),
                );
            });
        },
    );

    it("birden fazla filtreyi birlikte API'ye gönderir", async () => {
        await renderLoadedList();

        fireEvent.change(
            screen.getByLabelText("Ücretlendirme"),
            {
                target: { value: "FIXED" },
            },
        );

        fireEvent.change(
            screen.getByLabelText("Para birimi"),
            {
                target: { value: "EUR" },
            },
        );

        fireEvent.change(
            screen.getByLabelText("Durum"),
            {
                target: { value: "inactive" },
            },
        );

        await waitFor(() => {
            expect(fetchMock).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    pricingType: "FIXED",
                    currency: "EUR",
                    isActive: false,
                }),
                expect.any(AbortSignal),
            );
        });
    });

    it("temizlenen filtreyi API query değerlerinden kaldırır", async () => {
        await renderLoadedList();

        const currency = screen.getByLabelText("Para birimi");

        fireEvent.change(currency, {
            target: { value: "USD" },
        });

        await waitFor(() => {
            expect(fetchMock).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    currency: "USD",
                }),
                expect.any(AbortSignal),
            );
        });

        fireEvent.change(currency, {
            target: { value: "" },
        });

        await waitFor(() => {
            expect(fetchMock).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    currency: undefined,
                }),
                expect.any(AbortSignal),
            );
        });
    });

    it("filtreleri temizle butonuyla varsayılan değerlere döner", async () => {
        await renderLoadedList();

        fireEvent.change(
            screen.getByLabelText("Para birimi"),
            {
                target: { value: "USD" },
            },
        );

        fireEvent.change(
            screen.getByLabelText("Sıralama"),
            {
                target: { value: "price-desc" },
            },
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: /filtreleri temizle/i,
            }),
        );

        await waitFor(() => {
            expect(fetchMock).toHaveBeenLastCalledWith(
                {
                    page: 1,
                    limit: 20,
                    search: undefined,
                    pricingType: undefined,
                    currency: undefined,
                    isActive: undefined,
                    sortBy: "createdAt",
                    sortOrder: "desc",
                },
                expect.any(AbortSignal),
            );
        });
    });
});

describe("TenantExtraServiceListClient pagination", () => {
    it("sonraki sayfayı API üzerinden getirir", async () => {
        fetchMock.mockResolvedValueOnce(
            listResponse([extraService], 1, 45),
        );

        fetchMock.mockResolvedValue(
            listResponse([secondService], 2, 45),
        );

        await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /sonraki/i,
            }),
        );

        await waitFor(() => {
            expect(fetchMock).toHaveBeenLastCalledWith(
                expect.objectContaining({ page: 2 }),
                expect.any(AbortSignal),
            );
        });

        expect(
            await screen.findByRole("heading", {
                name: secondService.name,
            }),
        ).toBeInTheDocument();
    });

    it("filtre değiştiğinde ilk sayfaya döner", async () => {
        fetchMock.mockImplementation(async (query) => {
            return listResponse(
                [extraService],
                query?.page ?? 1,
                45,
            );
        });

        await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /sonraki/i,
            }),
        );

        await screen.findByText("2 / 3");

        fireEvent.change(
            screen.getByLabelText("Para birimi"),
            {
                target: { value: "EUR" },
            },
        );

        await waitFor(() => {
            expect(fetchMock).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    page: 1,
                    currency: "EUR",
                }),
                expect.any(AbortSignal),
            );
        });
    });

    it("mevcut sayfa toplam sayfa sayısını aştığında ilk geçerli sayfaya döner", async () => {
        fetchMock
            .mockResolvedValueOnce(
                listResponse([extraService], 1, 21),
            )
            .mockResolvedValueOnce(
                listResponse([], 2, 20),
            )
            .mockResolvedValueOnce(
                listResponse([extraService], 1, 20),
            );

        await renderLoadedList();

        fireEvent.click(
            screen.getByRole("button", {
                name: /sonraki/i,
            }),
        );

        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledTimes(3);
        });

        expect(fetchMock).toHaveBeenLastCalledWith(
            expect.objectContaining({ page: 1 }),
            expect.any(AbortSignal),
        );
    });
});

describe("TenantExtraServiceListClient GET errors", () => {
    it("401 hatasında session sayfasına yönlendirir", async () => {
        fetchMock.mockRejectedValue(apiError(401));

        render(<TenantExtraServiceListClient />);

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalledWith(
                "/tenant/session",
            );
        });
    });

    it.each([
        400,
        403,
        404,
        502,
        0,
    ])("%s hatasında güvenli mesaj gösterir", async (status) => {
        fetchMock.mockRejectedValue(apiError(status));

        render(<TenantExtraServiceListClient />);

        expect(
            await screen.findByRole("alert"),
        ).toHaveTextContent(
            getExtraServiceErrorMessage(status),
        );

        expect(
            screen.queryByText("Internal error details"),
        ).not.toBeInTheDocument();
    });

    it("beklenmeyen hata içeriğini kullanıcıya göstermez", async () => {
        fetchMock.mockRejectedValue(
            new Error("Sensitive backend information"),
        );

        render(<TenantExtraServiceListClient />);

        expect(
            await screen.findByRole("alert"),
        ).toHaveTextContent(/beklenmeyen bir hata/i);

        expect(
            screen.queryByText("Sensitive backend information"),
        ).not.toBeInTheDocument();
    });

    it("Tekrar Dene butonuyla listeyi yeniden getirir", async () => {
        fetchMock.mockRejectedValueOnce(apiError(502));

        render(<TenantExtraServiceListClient />);

        fireEvent.click(
            await screen.findByRole("button", {
                name: /tekrar dene/i,
            }),
        );

        expect(
            await screen.findByRole("heading", {
                name: extraService.name,
            }),
        ).toBeInTheDocument();

        expect(fetchMock).toHaveBeenCalledTimes(2);
    });
});

describe("TenantExtraServiceListClient request lifecycle", () => {
    it("sayfadan ayrılırken devam eden GET isteğini iptal eder", () => {
        const pending = deferred<ExtraServiceListResponse>();

        fetchMock.mockReturnValue(pending.promise);

        const { unmount } = render(
            <TenantExtraServiceListClient />,
        );

        const signal = fetchMock.mock.calls[0][1];

        expect(signal?.aborted).toBe(false);

        unmount();

        expect(signal?.aborted).toBe(true);
    });

    it("filtre değiştiğinde önceki isteği iptal eder", async () => {
        const pending = deferred<ExtraServiceListResponse>();

        fetchMock.mockReturnValueOnce(pending.promise);

        render(<TenantExtraServiceListClient />);

        const oldSignal = fetchMock.mock.calls[0][1];

        fireEvent.change(
            screen.getByLabelText("Para birimi"),
            {
                target: { value: "USD" },
            },
        );

        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        expect(oldSignal?.aborted).toBe(true);
    });

    it("eski API yanıtının güncel listeyi ezmesini engeller", async () => {
        const oldRequest = deferred<ExtraServiceListResponse>();

        fetchMock.mockReturnValueOnce(oldRequest.promise);

        fetchMock.mockResolvedValueOnce(
            listResponse([secondService]),
        );

        render(<TenantExtraServiceListClient />);

        fireEvent.change(
            screen.getByLabelText("Para birimi"),
            {
                target: { value: "EUR" },
            },
        );

        await screen.findByRole("heading", {
            name: secondService.name,
        });

        await act(async () => {
            oldRequest.resolve(listResponse([extraService]));
        });

        expect(
            screen.queryByRole("heading", {
                name: extraService.name,
            }),
        ).not.toBeInTheDocument();

        expect(
            screen.getByRole("heading", {
                name: secondService.name,
            }),
        ).toBeInTheDocument();
    });

    it("iptal edilen eski GET isteğinin 401 yanıtıyla yönlendirme yapmaz", async () => {
        const oldRequest = deferred<ExtraServiceListResponse>();

        fetchMock.mockReturnValueOnce(oldRequest.promise);

        render(<TenantExtraServiceListClient />);

        fireEvent.change(
            screen.getByLabelText("Durum"),
            {
                target: { value: "active" },
            },
        );

        await screen.findByRole("heading", {
            name: extraService.name,
        });

        await act(async () => {
            oldRequest.reject(apiError(401));
        });

        expect(router.replace).not.toHaveBeenCalled();
    });
});

describe("TenantExtraServiceListClient status mutations", () => {
    it("aktif ek hizmeti pasife almak için PATCH gönderir", async () => {
        await renderLoadedList();

        fireEvent.click(deactivateButton());

        expect(updateMock).toHaveBeenCalledWith(
            extraService.id,
            { isActive: false },
            expect.any(AbortSignal),
        );

        await screen.findByText("Ek hizmet pasife alındı.");
    });

    it("pasif ek hizmeti aktif etmek için PATCH gönderir", async () => {
        fetchMock.mockResolvedValue(
            listResponse([secondService]),
        );

        updateMock.mockResolvedValue({
            ...secondService,
            isActive: true,
        });

        render(<TenantExtraServiceListClient />);

        await screen.findByRole("heading", {
            name: secondService.name,
        });

        fireEvent.click(
            cardActions().getByRole("button", {
                name: /aktif et/i,
            }),
        );

        expect(updateMock).toHaveBeenCalledWith(
            secondService.id,
            { isActive: true },
            expect.any(AbortSignal),
        );

        await screen.findByText("Ek hizmet aktif edildi.");
    });

    it("başarılı PATCH sonrasında listeyi yeniden yükler", async () => {
        await renderLoadedList();

        fetchMock.mockResolvedValue(
            listResponse([
                {
                    ...extraService,
                    isActive: false,
                },
            ]),
        );

        fireEvent.click(deactivateButton());

        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        expect(
            await screen.findByRole("button", {
                name: /aktif et/i,
            }),
        ).toBeInTheDocument();
    });

    it("PATCH devam ederken filtreleri ve oluşturma butonunu kilitler", async () => {
        const pending = deferred<ExtraService>();

        updateMock.mockReturnValue(pending.promise);

        await renderLoadedList();

        fireEvent.click(deactivateButton());

        expect(createButton()).toBeDisabled();

        expect(
            screen.getByRole("searchbox"),
        ).toBeDisabled();

        for (const select of screen.getAllByRole("combobox")) {
            expect(select).toBeDisabled();
        }
    });

    it("PATCH devam ederken tekrar işlem yapılmasını engeller", async () => {
        const pending = deferred<ExtraService>();

        updateMock.mockReturnValue(pending.promise);

        await renderLoadedList();

        const button = deactivateButton();

        fireEvent.click(button);
        fireEvent.click(button);

        expect(updateMock).toHaveBeenCalledTimes(1);
    });

    it("PATCH sonucu gelmeden aktiflik durumunu değiştirmez", async () => {
        const pending = deferred<ExtraService>();

        updateMock.mockReturnValue(pending.promise);

        await renderLoadedList();

        fireEvent.click(deactivateButton());

        expect(
            cardActions().getByText("Aktif"),
        ).toBeInTheDocument();

        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("401 PATCH hatasında session sayfasına yönlendirir", async () => {
        updateMock.mockRejectedValue(apiError(401));

        await renderLoadedList();

        fireEvent.click(deactivateButton());

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalledWith(
                "/tenant/session",
            );
        });
    });

    it.each([
        400,
        403,
        409,
    ])("%s PATCH hatasında güvenli mesaj gösterir", async (status) => {
        updateMock.mockRejectedValue(apiError(status));

        await renderLoadedList();

        fireEvent.click(deactivateButton());

        expect(
            await screen.findByRole("alert"),
        ).toHaveTextContent(
            getExtraServiceErrorMessage(status),
        );

        expect(deactivateButton()).toBeEnabled();
    });

    it("404 PATCH hatasında güncel listeyi getirir", async () => {
        updateMock.mockRejectedValue(apiError(404));

        await renderLoadedList();

        fetchMock.mockResolvedValue(listResponse([]));

        fireEvent.click(deactivateButton());

        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        expect(
            await screen.findByText(/ek hizmet artık mevcut değil/i),
        ).toBeInTheDocument();
    });

    it.each([
        0,
        500,
        502,
        503,
    ])("%s PATCH hatasında liste yenilemesini zorunlu kılar", async (status) => {
        updateMock.mockRejectedValue(apiError(status));

        await renderLoadedList();

        fireEvent.click(deactivateButton());

        expect(
            await screen.findByRole("alert"),
        ).toHaveTextContent(
            "İşlemin sonucu doğrulanamadı. Tekrar işlem yapmadan önce listeyi yenileyiniz.",
        );

        expect(deactivateButton()).toBeDisabled();
        expect(createButton()).toBeDisabled();

        expect(
            screen.getByRole("button", {
                name: /listeyi yenile/i,
            }),
        ).toBeEnabled();
    });

    it("belirsiz PATCH sonucundan sonra liste yenilenince işlemleri açar", async () => {
        updateMock.mockRejectedValue(apiError(502));

        await renderLoadedList();

        fireEvent.click(deactivateButton());

        const reloadButton = await screen.findByRole(
            "button",
            {
                name: /listeyi yenile/i,
            },
        );

        fireEvent.click(reloadButton);

        await waitFor(() => {
            expect(deactivateButton()).toBeEnabled();
        });

        expect(
            screen.queryByRole("button", {
                name: /listeyi yenile/i,
            }),
        ).not.toBeInTheDocument();
    });
});

describe("TenantExtraServiceListClient delete mutations", () => {
    it("silme butonuyla onay dialogunu açar", async () => {
        await renderLoadedList();

        openDeleteDialog();

        expect(
            screen.getByRole("dialog"),
        ).toBeInTheDocument();

        expect(deleteMock).not.toHaveBeenCalled();
    });

    it("onay dialogunda doğru ek hizmet adını gösterir", async () => {
        await renderLoadedList();

        openDeleteDialog();

        expect(
            screen.getByRole("dialog"),
        ).toHaveTextContent(extraService.name);
    });

    it("Vazgeç butonuyla dialogu kapatır ve DELETE göndermez", async () => {
        await renderLoadedList();

        const dialog = openDeleteDialog();

        fireEvent.click(
            dialog.getByRole("button", {
                name: /vazgeç/i,
            }),
        );

        expect(
            screen.queryByRole("dialog"),
        ).not.toBeInTheDocument();

        expect(deleteMock).not.toHaveBeenCalled();
    });

    it("cancel eventiyle dialogu kapatır", async () => {
        await renderLoadedList();

        openDeleteDialog();

        fireEvent(
            screen.getByRole("dialog"),
            new Event("cancel", {
                cancelable: true,
            }),
        );

        expect(
            screen.queryByRole("dialog"),
        ).not.toBeInTheDocument();

        expect(deleteMock).not.toHaveBeenCalled();
    });

    it("onay verildiğinde doğru ID ile DELETE gönderir", async () => {
        await renderLoadedList();

        openDeleteDialog();

        fireEvent.click(confirmDelete());

        expect(deleteMock).toHaveBeenCalledWith(
            extraService.id,
            expect.any(AbortSignal),
        );

        await screen.findByText("Ek hizmet başarıyla silindi.");
    });

    it("başarılı DELETE sonrasında dialogu kapatır ve listeyi yeniler", async () => {
        await renderLoadedList();

        fetchMock.mockResolvedValue(listResponse([]));

        openDeleteDialog();

        fireEvent.click(confirmDelete());

        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        expect(
            screen.queryByRole("dialog"),
        ).not.toBeInTheDocument();

        expect(
            await screen.findByText(/henüz ek hizmet bulunmuyor/i),
        ).toBeInTheDocument();
    });

    it("DELETE tamamlanmadan kaydı listeden kaldırmaz", async () => {
        const pending = deferred<void>();

        deleteMock.mockReturnValue(pending.promise);

        await renderLoadedList();

        openDeleteDialog();

        fireEvent.click(confirmDelete());

        expect(
            screen.getByRole("heading", {
                name: extraService.name,
            }),
        ).toBeInTheDocument();

        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("DELETE devam ederken onay ve iptal butonlarını kilitler", async () => {
        const pending = deferred<void>();

        deleteMock.mockReturnValue(pending.promise);

        await renderLoadedList();

        const dialog = openDeleteDialog();

        fireEvent.click(confirmDelete());

        expect(
            dialog.getByRole("button", {
                name: /siliniyor/i,
            }),
        ).toBeDisabled();

        expect(
            dialog.getByRole("button", {
                name: /vazgeç/i,
            }),
        ).toBeDisabled();
    });

    it("aynı anda birden fazla DELETE isteği göndermez", async () => {
        const pending = deferred<void>();

        deleteMock.mockReturnValue(pending.promise);

        await renderLoadedList();

        openDeleteDialog();

        const button = confirmDelete();

        fireEvent.click(button);
        fireEvent.click(button);

        expect(deleteMock).toHaveBeenCalledTimes(1);
    });

    it("dialog açıkken filtreleri kilitler", async () => {
        await renderLoadedList();

        openDeleteDialog();

        expect(
            screen.getByRole("searchbox"),
        ).toBeDisabled();
    });

    it("dialog kapatıldığında filtreleri tekrar açar", async () => {
        await renderLoadedList();

        const dialog = openDeleteDialog();

        fireEvent.click(
            dialog.getByRole("button", {
                name: /vazgeç/i,
            }),
        );

        expect(
            screen.getByRole("searchbox"),
        ).toBeEnabled();
    });

    it("401 DELETE hatasında session sayfasına yönlendirir", async () => {
        deleteMock.mockRejectedValue(apiError(401));

        await renderLoadedList();

        openDeleteDialog();

        fireEvent.click(confirmDelete());

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalledWith(
                "/tenant/session",
            );
        });

        expect(
            screen.queryByRole("dialog"),
        ).not.toBeInTheDocument();
    });

    it.each([
        400,
        403,
        409,
    ])("%s DELETE hatasında dialogu açık tutar", async (status) => {
        deleteMock.mockRejectedValue(apiError(status));

        await renderLoadedList();

        const dialog = openDeleteDialog();

        fireEvent.click(confirmDelete());

        expect(
            await dialog.findByRole("alert"),
        ).toHaveTextContent(
            getExtraServiceErrorMessage(status),
        );

        expect(confirmDelete()).toBeEnabled();
    });

    it("normal DELETE hatasından sonra yeniden silmeye izin verir", async () => {
        deleteMock.mockRejectedValueOnce(apiError(409));

        await renderLoadedList();

        const dialog = openDeleteDialog();

        fireEvent.click(confirmDelete());

        await dialog.findByRole("alert");

        fireEvent.click(confirmDelete());

        await waitFor(() => {
            expect(deleteMock).toHaveBeenCalledTimes(2);
        });

        expect(
            await screen.findByText("Ek hizmet başarıyla silindi."),
        ).toBeInTheDocument();
    });

    it("404 DELETE hatasında dialogu kapatır ve listeyi yeniler", async () => {
        deleteMock.mockRejectedValue(apiError(404));

        await renderLoadedList();

        fetchMock.mockResolvedValue(listResponse([]));

        openDeleteDialog();

        fireEvent.click(confirmDelete());

        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        expect(
            screen.queryByRole("dialog"),
        ).not.toBeInTheDocument();
    });

    it.each([
        0,
        500,
        502,
        503,
    ])("%s DELETE hatasında tekrar silmeyi engeller", async (status) => {
        deleteMock.mockRejectedValue(apiError(status));

        await renderLoadedList();

        const dialog = openDeleteDialog();

        fireEvent.click(confirmDelete());

        expect(
            await dialog.findByRole("alert"),
        ).toHaveTextContent(
            /silme işleminin sonucu doğrulanamadı/i,
        );

        expect(confirmDelete()).toBeDisabled();

        expect(
            dialog.getByRole("button", {
                name: /vazgeç/i,
            }),
        ).toBeEnabled();
    });

    it("belirsiz DELETE sonucundan sonra liste yenilemesini zorunlu kılar", async () => {
        deleteMock.mockRejectedValue(apiError(502));

        await renderLoadedList();

        const dialog = openDeleteDialog();

        fireEvent.click(confirmDelete());

        await dialog.findByRole("alert");

        fireEvent.click(
            dialog.getByRole("button", {
                name: /vazgeç/i,
            }),
        );

        expect(createButton()).toBeDisabled();

        fireEvent.click(
            screen.getByRole("button", {
                name: /listeyi yenile/i,
            }),
        );

        await waitFor(() => {
            expect(createButton()).toBeEnabled();
        });
    });

    it("son sayfadaki son kayıt silindiğinde önceki sayfaya döner", async () => {
        fetchMock
            .mockResolvedValueOnce(
                listResponse([secondService], 1, 21),
            )
            .mockResolvedValueOnce(
                listResponse([extraService], 2, 21),
            )
            .mockResolvedValueOnce(
                listResponse([], 2, 20),
            )
            .mockResolvedValueOnce(
                listResponse([secondService], 1, 20),
            );

        render(<TenantExtraServiceListClient />);

        await screen.findByRole("heading", {
            name: secondService.name,
        });

        fireEvent.click(
            screen.getByRole("button", {
                name: /sonraki/i,
            }),
        );

        await screen.findByRole("heading", {
            name: extraService.name,
        });

        openDeleteDialog();

        fireEvent.click(confirmDelete());

        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledTimes(4);
        });

        expect(fetchMock).toHaveBeenLastCalledWith(
            expect.objectContaining({ page: 1 }),
            expect.any(AbortSignal),
        );

        expect(
            await screen.findByRole("heading", {
                name: secondService.name,
            }),
        ).toBeInTheDocument();
    });
});

describe("TenantExtraServiceListClient mutation lifecycle", () => {
    it("sayfadan ayrılırken PATCH isteğini iptal eder", async () => {
        const pending = deferred<ExtraService>();

        updateMock.mockReturnValue(pending.promise);

        const { unmount } = await renderLoadedList();

        fireEvent.click(deactivateButton());

        const signal = updateMock.mock.calls[0][2];

        unmount();

        expect(signal?.aborted).toBe(true);
    });

    it("iptal edilen PATCH başarı yanıtıyla listeyi yeniden yüklemez", async () => {
        const pending = deferred<ExtraService>();

        updateMock.mockReturnValue(pending.promise);

        const { unmount } = await renderLoadedList();

        fireEvent.click(deactivateButton());

        unmount();

        await act(async () => {
            pending.resolve({
                ...extraService,
                isActive: false,
            });
        });

        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("iptal edilen PATCH 401 yanıtıyla yönlendirme yapmaz", async () => {
        const pending = deferred<ExtraService>();

        updateMock.mockReturnValue(pending.promise);

        const { unmount } = await renderLoadedList();

        fireEvent.click(deactivateButton());

        unmount();

        await act(async () => {
            pending.reject(apiError(401));
        });

        expect(router.replace).not.toHaveBeenCalled();
    });

    it("sayfadan ayrılırken DELETE isteğini iptal eder", async () => {
        const pending = deferred<void>();

        deleteMock.mockReturnValue(pending.promise);

        const { unmount } = await renderLoadedList();

        openDeleteDialog();

        fireEvent.click(confirmDelete());

        const signal = deleteMock.mock.calls[0][1];

        unmount();

        expect(signal?.aborted).toBe(true);
    });

    it("iptal edilen DELETE başarı yanıtıyla listeyi yeniden yüklemez", async () => {
        const pending = deferred<void>();

        deleteMock.mockReturnValue(pending.promise);

        const { unmount } = await renderLoadedList();

        openDeleteDialog();

        fireEvent.click(confirmDelete());

        unmount();

        await act(async () => {
            pending.resolve(undefined);
        });

        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("iptal edilen DELETE 401 yanıtıyla yönlendirme yapmaz", async () => {
        const pending = deferred<void>();

        deleteMock.mockReturnValue(pending.promise);

        const { unmount } = await renderLoadedList();

        openDeleteDialog();

        fireEvent.click(confirmDelete());

        unmount();

        await act(async () => {
            pending.reject(apiError(401));
        });

        expect(router.replace).not.toHaveBeenCalled();
    });
});