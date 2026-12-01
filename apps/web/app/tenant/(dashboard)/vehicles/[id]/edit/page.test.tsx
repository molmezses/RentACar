
// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";

import TenantVehicleEditPage from "./page";

import {
    fetchVehicle,
    updateVehicle,
    VehicleApiError,
} from "@/lib/vehicles/api";

import type { Vehicle } from "@/types/vehicle";
import { Activity } from "react";


const { pushMock, replaceMock, paramsMock } = vi.hoisted(() => ({
    pushMock: vi.fn(),
    replaceMock: vi.fn(),
    paramsMock: { id: "vehicle-123" },
}));

vi.mock("next/navigation", () => {
    const router = {
        push: pushMock,
        replace: replaceMock,
    };

    return {
        useParams: () => ({
            id: paramsMock.id,
        }),
        useRouter: () => router,
    };
});

vi.mock("@/lib/vehicles/api", async (importOriginal) => {
    const actual =
        await importOriginal<typeof import("@/lib/vehicles/api")>();

    return {
        ...actual,
        fetchVehicle: vi.fn(),
        updateVehicle: vi.fn(),
    };
});

const vehicle: Omit<Vehicle, "tenantId"> = {
    id: "vehicle-123",
    plate: "38 ABC 123",
    make: "Toyota",
    model: "Corolla",
    modelYear: 2024,
    category: "SEDAN",
    trim: null,
    color: "Beyaz",
    vin: null,
    internalCode: null,
    transmission: "AUTOMATIC",
    fuelType: "PETROL",
    seatCount: 5,
    doorCount: 4,
    odometerKm: 25000,
    hasAirConditioning: true,
    dailyPrice: "1500.00",
    currency: "TRY",
    depositAmount: null,
    includedMileageKm: 200,
    extraKmPrice: null,
    fleetStatus: "ACTIVE",
    currentLocationLabel: null,
    notes: null,
    createdAt: "2026-11-27T10:00:00.000Z",
    updatedAt: "2026-11-27T10:00:00.000Z",
    deactivatedAt: null,
};

beforeEach(() => {
    paramsMock.id = "vehicle-123";

    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
        configurable: true,
        writable: true,
        value: function (this: HTMLDialogElement) {
            this.setAttribute("open", "");
        },
    });

    Object.defineProperty(HTMLDialogElement.prototype, "close", {
        configurable: true,
        writable: true,
        value: function (this: HTMLDialogElement) {
            this.removeAttribute("open");
        },
    });

    vi.mocked(fetchVehicle).mockResolvedValue(vehicle);

    vi.mocked(updateVehicle).mockResolvedValue({
        ...vehicle,
        color: "Siyah",
    });
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.resetAllMocks();
});

async function renderEditPage() {
    const result = render(<TenantVehicleEditPage />);

    await screen.findByRole("heading", {
        name: "Araç Düzenle",
    });

    return result;
}

async function changeVehicleColor(
    user: ReturnType<typeof userEvent.setup>,
) {
    const colorInput = screen.getByRole("textbox", {
        name: /renk/i,
    });

    await user.clear(colorInput);
    await user.type(colorInput, "Siyah");

    return colorInput;
}

async function openConfirmationDialog(
    user: ReturnType<typeof userEvent.setup>,
) {
    await user.click(
        screen.getByRole("button", {
            name: "Değişiklikleri Kaydet",
        }),
    );

    return screen.findByRole("dialog", {
        name: "Araç bilgilerini güncelle",
    });
}

describe("TenantVehicleEditPage", () => {
    it("mevcut araç bilgilerini düzenleme formuna yükler", async () => {
        await renderEditPage();

        expect(
            screen.getByRole("textbox", {
                name: /renk/i,
            }),
        ).toHaveValue("Beyaz");

        expect(fetchVehicle).toHaveBeenCalledWith(
            "vehicle-123",
            expect.any(AbortSignal),
        );
    });

    it("değişiklik yoksa onay penceresini açmaz ve PATCH göndermez", async () => {
        const user = userEvent.setup();

        await renderEditPage();

        await user.click(
            screen.getByRole("button", {
                name: "Değişiklikleri Kaydet",
            }),
        );

        expect(
            screen.getByText(
                "Güncellenecek herhangi bir değişiklik bulunmuyor.",
            ),
        ).toBeInTheDocument();

        expect(
            screen.queryByRole("dialog"),
        ).not.toBeInTheDocument();

        expect(updateVehicle).not.toHaveBeenCalled();
    });

    it("değişiklik yapıldığında onay penceresini açar ancak PATCH göndermez", async () => {
        const user = userEvent.setup();

        await renderEditPage();
        await changeVehicleColor(user);

        const dialog = await openConfirmationDialog(user);

        expect(dialog).toBeVisible();

        expect(
            within(dialog).getByText("Toyota Corolla"),
        ).toBeInTheDocument();

        expect(
            within(dialog).getByText("38 ABC 123"),
        ).toBeInTheDocument();

        expect(updateVehicle).not.toHaveBeenCalled();
    });

    it("onay iptal edildiğinde form değerlerini korur ve PATCH göndermez", async () => {
        const user = userEvent.setup();

        await renderEditPage();

        const colorInput = await changeVehicleColor(user);
        const dialog = await openConfirmationDialog(user);

        await user.click(
            within(dialog).getByRole("button", {
                name: /düzenlemeye dön/i,
            }),
        );

        await waitFor(() => {
            expect(dialog).not.toBeVisible();
        });

        expect(colorInput).toHaveValue("Siyah");

        expect(updateVehicle).not.toHaveBeenCalled();

        expect(
            screen.getByRole("button", {
                name: "Değişiklikleri Kaydet",
            }),
        ).toBeEnabled();
    });

    it("kullanıcı onay verdiğinde yalnızca değiştirilen alanları gönderir", async () => {
        const user = userEvent.setup();

        await renderEditPage();
        await changeVehicleColor(user);

        const dialog = await openConfirmationDialog(user);

        await user.click(
            within(dialog).getByRole("button", {
                name: "Evet, Güncelle",
            }),
        );

        expect(updateVehicle).toHaveBeenCalledTimes(1);

        expect(updateVehicle).toHaveBeenCalledWith(
            "vehicle-123",
            {
                color: "Siyah",
            },
        );
    });

    it("PATCH isteği devam ederken tekrar gönderimi engeller", async () => {
        const user = userEvent.setup();

        let resolveUpdate!: (
            value: Omit<Vehicle, "tenantId">,
        ) => void;

        vi.mocked(updateVehicle).mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolveUpdate = resolve;
                }),
        );

        await renderEditPage();
        await changeVehicleColor(user);

        const dialog = await openConfirmationDialog(user);

        await user.click(
            within(dialog).getByRole("button", {
                name: "Evet, Güncelle",
            }),
        );

        const loadingButton = within(dialog).getByRole(
            "button",
            {
                name: "İşleniyor...",
            },
        );

        expect(loadingButton).toBeDisabled();

        expect(
            within(dialog).getByRole("button", {
                name: /düzenlemeye dön/i,
            }),
        ).toBeDisabled();

        await user.click(loadingButton);

        expect(updateVehicle).toHaveBeenCalledTimes(1);

        await act(async () => {
            resolveUpdate({
                ...vehicle,
                color: "Siyah",
            });
        });

        expect(
            screen.getByText("Araç başarıyla güncellendi."),
        ).toBeInTheDocument();
    });

    it("başarılı güncellemeden sonra bildirim gösterir ve formu pasifleştirir", async () => {
        const user = userEvent.setup();

        await renderEditPage();
        await changeVehicleColor(user);

        const dialog = await openConfirmationDialog(user);

        await user.click(
            within(dialog).getByRole("button", {
                name: "Evet, Güncelle",
            }),
        );

        expect(
            await screen.findByText(
                "Araç başarıyla güncellendi.",
            ),
        ).toBeInTheDocument();

        expect(dialog).not.toBeVisible();

        expect(
            screen.getByRole("textbox", {
                name: /renk/i,
            }),
        ).toBeDisabled();

        expect(
            screen.getByRole("button", {
                name: "İptal",
            }),
        ).toBeDisabled();

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("başarılı güncellemeden üç saniye sonra detay sayfasına yönlendirir", async () => {
        const user = userEvent.setup();

        await renderEditPage();
        await changeVehicleColor(user);

        const dialog = await openConfirmationDialog(user);

        vi.useFakeTimers();

        await act(async () => {
            fireEvent.click(
                within(dialog).getByRole("button", {
                    name: "Evet, Güncelle",
                }),
            );
        });

        expect(
            screen.getByText("Araç başarıyla güncellendi."),
        ).toBeInTheDocument();

        await act(async () => {
            vi.advanceTimersByTime(2999);
        });

        expect(pushMock).not.toHaveBeenCalled();

        await act(async () => {
            vi.advanceTimersByTime(1);
        });

        expect(pushMock).toHaveBeenCalledTimes(1);

        expect(pushMock).toHaveBeenCalledWith(
            "/tenant/vehicles/vehicle-123",
        );
    });

    it("başarısız güncellemede hata gösterir ve formu tekrar aktif hale getirir", async () => {
        const user = userEvent.setup();

        vi.mocked(updateVehicle).mockRejectedValue(
            new VehicleApiError("Forbidden", 403),
        );

        await renderEditPage();

        const colorInput = await changeVehicleColor(user);
        const dialog = await openConfirmationDialog(user);

        await user.click(
            within(dialog).getByRole("button", {
                name: "Evet, Güncelle",
            }),
        );

        expect(
            await screen.findByText(
                "Bu aracı güncelleme yetkiniz bulunmuyor.",
            ),
        ).toBeInTheDocument();

        expect(dialog).not.toBeVisible();
        expect(colorInput).toBeEnabled();
        expect(colorInput).toHaveValue("Siyah");

        expect(
            screen.getByRole("button", {
                name: "Değişiklikleri Kaydet",
            }),
        ).toBeEnabled();

        expect(
            screen.queryByText("Araç başarıyla güncellendi."),
        ).not.toBeInTheDocument();

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("oturum geçersiz olduğunda session sayfasına yönlendirir", async () => {
        const user = userEvent.setup();

        vi.mocked(updateVehicle).mockRejectedValue(
            new VehicleApiError("Unauthorized", 401),
        );

        await renderEditPage();
        await changeVehicleColor(user);

        const dialog = await openConfirmationDialog(user);

        await user.click(
            within(dialog).getByRole("button", {
                name: "Evet, Güncelle",
            }),
        );

        await waitFor(() => {
            expect(replaceMock).toHaveBeenCalledWith(
                "/tenant/session",
            );
        });

        expect(
            screen.queryByText("Araç başarıyla güncellendi."),
        ).not.toBeInTheDocument();

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("başarı bildirimi sırasında sayfadan ayrılırsa zamanlayıcıyı temizler", async () => {
        const user = userEvent.setup();

        const { unmount } = await renderEditPage();

        await changeVehicleColor(user);

        const dialog = await openConfirmationDialog(user);

        vi.useFakeTimers();

        await act(async () => {
            fireEvent.click(
                within(dialog).getByRole("button", {
                    name: "Evet, Güncelle",
                }),
            );
        });

        expect(
            screen.getByText("Araç başarıyla güncellendi."),
        ).toBeInTheDocument();

        unmount();

        await act(async () => {
            vi.advanceTimersByTime(3000);
        });

        expect(pushMock).not.toHaveBeenCalled();
    });
});


describe("TenantVehicleEditPage regression", () => {
    it("araç bilgileri yüklenirken loading durumunu gösterir", async () => {
        let resolveRequest!: (
            value: Omit<Vehicle, "tenantId">,
        ) => void;

        vi.mocked(fetchVehicle).mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolveRequest = resolve;
                }),
        );

        render(<TenantVehicleEditPage />);

        expect(screen.getByRole("status")).toHaveTextContent(
            "Araç bilgileri yükleniyor...",
        );

        expect(
            screen.queryByRole("heading", {
                name: "Araç Düzenle",
            }),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByRole("button", {
                name: "Değişiklikleri Kaydet",
            }),
        ).not.toBeInTheDocument();

        expect(updateVehicle).not.toHaveBeenCalled();

        await act(async () => {
            resolveRequest(vehicle);
        });

        expect(
            screen.getByRole("heading", {
                name: "Araç Düzenle",
            }),
        ).toBeInTheDocument();

        expect(
            screen.queryByText("Araç bilgileri yükleniyor..."),
        ).not.toBeInTheDocument();
    });

    it("ilk yüklemede 401 hatası alınırsa session sayfasına yönlendirir", async () => {
        vi.mocked(fetchVehicle).mockRejectedValue(
            new VehicleApiError("Unauthorized", 401),
        );

        render(<TenantVehicleEditPage />);

        await waitFor(() => {
            expect(replaceMock).toHaveBeenCalledWith(
                "/tenant/session",
            );
        });

        expect(
            screen.queryByRole("heading", {
                name: "Araç Düzenle",
            }),
        ).not.toBeInTheDocument();

        expect(updateVehicle).not.toHaveBeenCalled();
    });

    it.each([
        {
            status: 403,
            apiMessage: "Internal authorization details",
            expectedMessage:
                "Bu aracı görüntüleme yetkiniz bulunmuyor.",
        },
        {
            status: 404,
            apiMessage: "Vehicle not found",
            expectedMessage:
                "Düzenlemek istediğiniz araç bulunamadı.",
        },
        {
            status: 0,
            apiMessage:
                "Araç servisine bağlanılamadı. Lütfen tekrar deneyin.",
            expectedMessage:
                "Araç servisine bağlanılamadı. Lütfen tekrar deneyin.",
        },
        {
            status: 502,
            apiMessage:
                "Araç servisine ulaşılamadı. Lütfen tekrar deneyin.",
            expectedMessage:
                "Araç servisine ulaşılamadı. Lütfen tekrar deneyin.",
        },
    ])(
        "ilk yüklemede HTTP $status hatasını yönetir",
        async ({
            status,
            apiMessage,
            expectedMessage,
        }) => {
            vi.mocked(fetchVehicle).mockRejectedValue(
                new VehicleApiError(
                    apiMessage,
                    status,
                ),
            );

            render(<TenantVehicleEditPage />);

            expect(
                await screen.findByRole("alert"),
            ).toHaveTextContent(expectedMessage);

            expect(
                screen.queryByRole("heading", {
                    name: "Araç Düzenle",
                }),
            ).not.toBeInTheDocument();

            expect(
                screen.queryByRole("button", {
                    name: "Değişiklikleri Kaydet",
                }),
            ).not.toBeInTheDocument();

            expect(
                screen.getByRole("button", {
                    name: "Araç Listesine Dön",
                }),
            ).toBeEnabled();

            expect(updateVehicle).not.toHaveBeenCalled();
            expect(replaceMock).not.toHaveBeenCalled();
        },
    );

    it("beklenmeyen yükleme hatasında güvenli mesaj gösterir", async () => {
        vi.mocked(fetchVehicle).mockRejectedValue(
            new Error("Sensitive internal error"),
        );

        render(<TenantVehicleEditPage />);

        expect(
            await screen.findByRole("alert"),
        ).toHaveTextContent(
            "Araç bilgileri yüklenirken beklenmeyen bir hata oluştu.",
        );

        expect(
            screen.queryByText("Sensitive internal error"),
        ).not.toBeInTheDocument();

        expect(updateVehicle).not.toHaveBeenCalled();
    });

    it("yükleme hatasından sonra araç listesine dönebilir", async () => {
        const user = userEvent.setup();

        vi.mocked(fetchVehicle).mockRejectedValue(
            new VehicleApiError("Not found", 404),
        );

        render(<TenantVehicleEditPage />);

        await screen.findByRole("alert");

        await user.click(
            screen.getByRole("button", {
                name: "Araç Listesine Dön",
            }),
        );

        expect(pushMock).toHaveBeenCalledWith(
            "/tenant/vehicles",
        );

        expect(updateVehicle).not.toHaveBeenCalled();
    });

    it("sayfadan ayrılırken devam eden GET isteğini iptal eder", async () => {
        let resolveRequest!: (
            value: Omit<Vehicle, "tenantId">,
        ) => void;

        vi.mocked(fetchVehicle).mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolveRequest = resolve;
                }),
        );

        const { unmount } = render(
            <TenantVehicleEditPage />,
        );

        expect(fetchVehicle).toHaveBeenCalledTimes(1);

        const signal =
            vi.mocked(fetchVehicle).mock.calls[0][1];

        expect(signal?.aborted).toBe(false);

        unmount();

        expect(signal?.aborted).toBe(true);

        await act(async () => {
            resolveRequest(vehicle);
        });

        expect(pushMock).not.toHaveBeenCalled();
        expect(replaceMock).not.toHaveBeenCalled();
    });

    it("iptal edilen GET isteğinden gelen 401 yanıtıyla yönlendirme yapmaz", async () => {
        let rejectRequest!: (
            reason?: unknown,
        ) => void;

        vi.mocked(fetchVehicle).mockImplementation(
            () =>
                new Promise((_resolve, reject) => {
                    rejectRequest = reject;
                }),
        );

        const { unmount } = render(
            <TenantVehicleEditPage />,
        );

        unmount();

        await act(async () => {
            rejectRequest(
                new VehicleApiError(
                    "Unauthorized",
                    401,
                ),
            );
        });

        expect(replaceMock).not.toHaveBeenCalled();
        expect(pushMock).not.toHaveBeenCalled();
    });

    it("PATCH 400 hatasını ilgili form alanında gösterir", async () => {
        const user = userEvent.setup();

        vi.mocked(updateVehicle).mockRejectedValue(
            new VehicleApiError(
                "plate must be a string",
                400,
            ),
        );

        await renderEditPage();

        const plateInput = screen.getByRole(
            "textbox",
            { name: "Plaka" },
        );

        await user.clear(plateInput);
        await user.type(plateInput, "38XYZ456");

        const dialog =
            await openConfirmationDialog(user);

        await user.click(
            within(dialog).getByRole("button", {
                name: "Evet, Güncelle",
            }),
        );

        expect(
            await screen.findByText(
                "Plaka bilgisi geçersiz.",
            ),
        ).toBeInTheDocument();

        expect(plateInput).toHaveAttribute(
            "aria-invalid",
            "true",
        );

        expect(
            plateInput,
        ).toHaveAccessibleDescription(
            "Plaka bilgisi geçersiz.",
        );

        expect(plateInput).toBeEnabled();
        expect(plateInput).toHaveValue("38XYZ456");

        await waitFor(() => {
            expect(dialog).not.toHaveAttribute("open");
        });

        expect(
            screen.queryByText(
                "Araç başarıyla güncellendi.",
            ),
        ).not.toBeInTheDocument();
    });

    it("PATCH 409 duplicate plate hatasını plaka alanında gösterir", async () => {
        const user = userEvent.setup();

        vi.mocked(updateVehicle).mockRejectedValue(
            new VehicleApiError(
                "A vehicle with this identifier already exists in your fleet",
                409,
            ),
        );

        await renderEditPage();

        const plateInput = screen.getByRole(
            "textbox",
            { name: "Plaka" },
        );

        await user.clear(plateInput);
        await user.type(plateInput, "38XYZ456");

        const dialog =
            await openConfirmationDialog(user);

        await user.click(
            within(dialog).getByRole("button", {
                name: "Evet, Güncelle",
            }),
        );

        expect(
            await screen.findByText(
                "Bu plaka filonuzda zaten kayıtlı.",
            ),
        ).toBeInTheDocument();

        expect(plateInput).toHaveAttribute(
            "aria-invalid",
            "true",
        );

        expect(plateInput).toHaveValue("38XYZ456");

        expect(plateInput).toBeEnabled();

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("hatalı alan düzenlendiğinde eski server hatasını temizler", async () => {
        const user = userEvent.setup();

        vi.mocked(updateVehicle).mockRejectedValue(
            new VehicleApiError(
                "plate must be a string",
                400,
            ),
        );

        await renderEditPage();

        const plateInput = screen.getByRole(
            "textbox",
            { name: "Plaka" },
        );

        await user.clear(plateInput);
        await user.type(plateInput, "38XYZ456");

        const dialog =
            await openConfirmationDialog(user);

        await user.click(
            within(dialog).getByRole("button", {
                name: "Evet, Güncelle",
            }),
        );

        await screen.findByText(
            "Plaka bilgisi geçersiz.",
        );

        await waitFor(() => {
            expect(dialog).not.toHaveAttribute("open");
        });

        await user.clear(plateInput);
        await user.type(plateInput, "38DEF789");

        expect(
            screen.queryByText(
                "Plaka bilgisi geçersiz.",
            ),
        ).not.toBeInTheDocument();

        expect(plateInput).not.toHaveAttribute(
            "aria-invalid",
            "true",
        );
    });

    it.each([
        {
            status: 404,
            apiMessage: "Vehicle not found",
            expectedMessage:
                "Güncellemek istediğiniz araç bulunamadı.",
        },
        {
            status: 409,
            apiMessage: "Conflict",
            expectedMessage:
                "Araç bilgileri mevcut verilerle çakışıyor. Lütfen tekrar kontrol edin.",
        },
        {
            status: 0,
            apiMessage:
                "Araç servisine bağlanılamadı. Lütfen tekrar deneyin.",
            expectedMessage:
                "Araç servisine bağlanılamadı. Lütfen tekrar deneyin.",
        },
        {
            status: 502,
            apiMessage:
                "Araç servisine ulaşılamadı. Lütfen tekrar deneyin.",
            expectedMessage:
                "Araç servisine ulaşılamadı. Lütfen tekrar deneyin.",
        },
    ])(
        "PATCH $status hatasında form değerlerini korur",
        async ({
            status,
            apiMessage,
            expectedMessage,
        }) => {
            const user = userEvent.setup();

            vi.mocked(updateVehicle).mockRejectedValue(
                new VehicleApiError(
                    apiMessage,
                    status,
                ),
            );

            await renderEditPage();

            const colorInput =
                await changeVehicleColor(user);

            const dialog =
                await openConfirmationDialog(user);

            await user.click(
                within(dialog).getByRole("button", {
                    name: "Evet, Güncelle",
                }),
            );

            expect(
                await screen.findByText(
                    expectedMessage,
                ),
            ).toBeInTheDocument();

            await waitFor(() => {
                expect(dialog).not.toHaveAttribute(
                    "open",
                );
            });

            expect(colorInput).toHaveValue("Siyah");
            expect(colorInput).toBeEnabled();

            expect(
                screen.getByRole("button", {
                    name: "Değişiklikleri Kaydet",
                }),
            ).toBeEnabled();

            expect(
                screen.queryByText(
                    "Araç başarıyla güncellendi.",
                ),
            ).not.toBeInTheDocument();

            expect(pushMock).not.toHaveBeenCalled();
            expect(replaceMock).not.toHaveBeenCalled();
        },
    );

    it("beklenmeyen PATCH hatasında güvenli mesaj gösterir", async () => {
        const user = userEvent.setup();

        vi.mocked(updateVehicle).mockRejectedValue(
            new Error("Sensitive database details"),
        );

        await renderEditPage();

        const colorInput =
            await changeVehicleColor(user);

        const dialog =
            await openConfirmationDialog(user);

        await user.click(
            within(dialog).getByRole("button", {
                name: "Evet, Güncelle",
            }),
        );

        expect(
            await screen.findByText(
                "Araç güncellenirken beklenmeyen bir hata oluştu.",
            ),
        ).toBeInTheDocument();

        expect(
            screen.queryByText(
                "Sensitive database details",
            ),
        ).not.toBeInTheDocument();

        expect(colorInput).toHaveValue("Siyah");
        expect(colorInput).toBeEnabled();
    });

    it("başarısız güncellemeden sonra tekrar kaydetmeye izin verir", async () => {
        const user = userEvent.setup();

        vi.mocked(updateVehicle)
            .mockRejectedValueOnce(
                new VehicleApiError(
                    "Araç servisine bağlanılamadı.",
                    0,
                ),
            )
            .mockResolvedValueOnce({
                ...vehicle,
                color: "Siyah",
            });

        await renderEditPage();

        const colorInput =
            await changeVehicleColor(user);

        const firstDialog =
            await openConfirmationDialog(user);

        await user.click(
            within(firstDialog).getByRole("button", {
                name: "Evet, Güncelle",
            }),
        );

        expect(
            await screen.findByText(
                "Araç servisine bağlanılamadı.",
            ),
        ).toBeInTheDocument();

        await waitFor(() => {
            expect(firstDialog).not.toHaveAttribute(
                "open",
            );
        });

        expect(colorInput).toHaveValue("Siyah");

        const secondDialog =
            await openConfirmationDialog(user);

        await user.click(
            within(secondDialog).getByRole("button", {
                name: "Evet, Güncelle",
            }),
        );

        expect(
            await screen.findByText(
                "Araç başarıyla güncellendi.",
            ),
        ).toBeInTheDocument();

        expect(updateVehicle).toHaveBeenCalledTimes(2);

        expect(updateVehicle).toHaveBeenNthCalledWith(
            1,
            "vehicle-123",
            { color: "Siyah" },
        );

        expect(updateVehicle).toHaveBeenNthCalledWith(
            2,
            "vehicle-123",
            { color: "Siyah" },
        );

        expect(
            screen.queryByText(
                "Araç servisine bağlanılamadı.",
            ),
        ).not.toBeInTheDocument();
    });

    it("sayfa kaldırıldıktan sonra gelen PATCH 401 yanıtıyla yönlendirme yapmaz", async () => {
        const user = userEvent.setup();

        let rejectUpdate!: (
            reason?: unknown,
        ) => void;

        vi.mocked(updateVehicle).mockImplementation(
            () =>
                new Promise((_resolve, reject) => {
                    rejectUpdate = reject;
                }),
        );

        const { unmount } = await renderEditPage();

        await changeVehicleColor(user);

        const dialog =
            await openConfirmationDialog(user);

        await user.click(
            within(dialog).getByRole("button", {
                name: "Evet, Güncelle",
            }),
        );

        expect(updateVehicle).toHaveBeenCalledTimes(1);

        unmount();

        await act(async () => {
            rejectUpdate(
                new VehicleApiError(
                    "Unauthorized",
                    401,
                ),
            );
        });

        expect(replaceMock).not.toHaveBeenCalled();
        expect(pushMock).not.toHaveBeenCalled();
    });
});


describe("TenantVehicleEditPage request lifecycle", () => {
    it("araç kimliği değiştiğinde önceki GET isteğini iptal eder", async () => {
        let resolveOldRequest!: (
            value: Omit<Vehicle, "tenantId">,
        ) => void;

        const secondVehicle = {
            ...vehicle,
            id: "vehicle-456",
            make: "Renault",
            model: "Clio",
            plate: "38 XYZ 456",
            color: "Mavi",
        };

        vi.mocked(fetchVehicle)
            .mockImplementationOnce(
                () =>
                    new Promise((resolve) => {
                        resolveOldRequest = resolve;
                    }),
            )
            .mockResolvedValueOnce(secondVehicle);

        const { rerender } = render(
            <TenantVehicleEditPage />,
        );

        const oldSignal =
            vi.mocked(fetchVehicle).mock.calls[0][1];

        expect(oldSignal?.aborted).toBe(false);

        paramsMock.id = "vehicle-456";

        rerender(<TenantVehicleEditPage />);

        expect(oldSignal?.aborted).toBe(true);

        await screen.findByRole("heading", {
            name: "Araç Düzenle",
        });

        expect(fetchVehicle).toHaveBeenLastCalledWith(
            "vehicle-456",
            expect.any(AbortSignal),
        );

        expect(
            screen.getByRole("textbox", {
                name: /renk/i,
            }),
        ).toHaveValue("Mavi");

        await act(async () => {
            resolveOldRequest(vehicle);
        });

        expect(
            screen.getByRole("textbox", {
                name: /renk/i,
            }),
        ).toHaveValue("Mavi");

        expect(
            screen.getByRole("textbox", {
                name: "Marka",
            }),
        ).toHaveValue("Renault");
    });

    it("araç kimliği değiştikten sonra eski PATCH 401 yanıtını işlemez", async () => {
        const user = userEvent.setup();

        let rejectOldUpdate!: (
            reason?: unknown,
        ) => void;

        vi.mocked(updateVehicle).mockImplementationOnce(
            () =>
                new Promise((_resolve, reject) => {
                    rejectOldUpdate = reject;
                }),
        );

        const { rerender } = await renderEditPage();

        await changeVehicleColor(user);

        const dialog =
            await openConfirmationDialog(user);

        await user.click(
            within(dialog).getByRole("button", {
                name: "Evet, Güncelle",
            }),
        );

        expect(updateVehicle).toHaveBeenCalledTimes(1);

        vi.mocked(fetchVehicle).mockResolvedValue({
            ...vehicle,
            id: "vehicle-456",
            make: "Renault",
            model: "Clio",
            plate: "38 XYZ 456",
            color: "Mavi",
        });

        paramsMock.id = "vehicle-456";

        rerender(<TenantVehicleEditPage />);

        await screen.findByText(
            "Renault Clio — 38 XYZ 456",
        );

        await act(async () => {
            rejectOldUpdate(
                new VehicleApiError(
                    "Unauthorized",
                    401,
                ),
            );
        });

        expect(replaceMock).not.toHaveBeenCalled();
        expect(pushMock).not.toHaveBeenCalled();

        const colorInput = screen.getByRole(
            "textbox",
            { name: /renk/i },
        );

        expect(colorInput).toHaveValue("Mavi");
        expect(colorInput).toBeEnabled();

        expect(
            screen.queryByText(
                "Araç başarıyla güncellendi.",
            ),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByRole("dialog"),
        ).not.toBeInTheDocument();
    });

    it("eski PATCH başarı yanıtı yeni aracın güncelleme işlemini etkilemez", async () => {
        const user = userEvent.setup();

        let resolveOldUpdate!: (
            value: Omit<Vehicle, "tenantId">,
        ) => void;

        let resolveNewUpdate!: (
            value: Omit<Vehicle, "tenantId">,
        ) => void;

        const secondVehicle = {
            ...vehicle,
            id: "vehicle-456",
            make: "Renault",
            model: "Clio",
            plate: "38 XYZ 456",
            color: "Mavi",
        };

        vi.mocked(updateVehicle)
            .mockImplementationOnce(
                () =>
                    new Promise((resolve) => {
                        resolveOldUpdate = resolve;
                    }),
            )
            .mockImplementationOnce(
                () =>
                    new Promise((resolve) => {
                        resolveNewUpdate = resolve;
                    }),
            );

        const { rerender } = await renderEditPage();

        await changeVehicleColor(user);

        const firstDialog =
            await openConfirmationDialog(user);

        await user.click(
            within(firstDialog).getByRole("button", {
                name: "Evet, Güncelle",
            }),
        );

        vi.mocked(fetchVehicle).mockResolvedValue(
            secondVehicle,
        );

        paramsMock.id = "vehicle-456";

        rerender(<TenantVehicleEditPage />);

        await screen.findByText(
            "Renault Clio — 38 XYZ 456",
        );

        const colorInput = screen.getByRole(
            "textbox",
            { name: /renk/i },
        );

        await user.clear(colorInput);
        await user.type(colorInput, "Kırmızı");

        const secondDialog =
            await openConfirmationDialog(user);

        await user.click(
            within(secondDialog).getByRole("button", {
                name: "Evet, Güncelle",
            }),
        );

        expect(updateVehicle).toHaveBeenCalledTimes(2);

        expect(updateVehicle).toHaveBeenNthCalledWith(
            2,
            "vehicle-456",
            { color: "Kırmızı" },
        );

        await act(async () => {
            resolveOldUpdate({
                ...vehicle,
                color: "Siyah",
            });
        });

        // Eski isteğin finally bloğu yeni isteği
        // yanlışlıkla sonlandırmamalı.
        expect(secondDialog).toHaveAttribute("open");

        expect(
            within(secondDialog).getByRole("button", {
                name: "İşleniyor...",
            }),
        ).toBeDisabled();

        expect(colorInput).toBeDisabled();

        expect(
            screen.queryByText(
                "Araç başarıyla güncellendi.",
            ),
        ).not.toBeInTheDocument();

        await act(async () => {
            resolveNewUpdate({
                ...secondVehicle,
                color: "Kırmızı",
            });
        });

        expect(
            await screen.findByText(
                "Araç başarıyla güncellendi.",
            ),
        ).toBeInTheDocument();

        await waitFor(() => {
            expect(secondDialog).not.toHaveAttribute(
                "open",
            );
        });
    });

    it("Activity gizlendikten sonra eski PATCH 401 yanıtıyla yönlendirme yapmaz", async () => {
        const user = userEvent.setup();

        let rejectUpdate!: (
            reason?: unknown,
        ) => void;

        vi.mocked(updateVehicle).mockImplementationOnce(
            () =>
                new Promise((_resolve, reject) => {
                    rejectUpdate = reject;
                }),
        );

        const { rerender } = render(
            <Activity mode="visible">
                <TenantVehicleEditPage />
            </Activity>,
        );

        await screen.findByRole("heading", {
            name: "Araç Düzenle",
        });

        await changeVehicleColor(user);

        const dialog =
            await openConfirmationDialog(user);

        await user.click(
            within(dialog).getByRole("button", {
                name: "Evet, Güncelle",
            }),
        );

        expect(updateVehicle).toHaveBeenCalledTimes(1);

        rerender(
            <Activity mode="hidden">
                <TenantVehicleEditPage />
            </Activity>,
        );

        await act(async () => {
            rejectUpdate(
                new VehicleApiError(
                    "Unauthorized",
                    401,
                ),
            );
        });

        expect(replaceMock).not.toHaveBeenCalled();

        rerender(
            <Activity mode="visible">
                <TenantVehicleEditPage />
            </Activity>,
        );

        await waitFor(() => {
            expect(fetchVehicle).toHaveBeenCalledTimes(2);
        });

        expect(
            await screen.findByRole("button", {
                name: "Değişiklikleri Kaydet",
            }),
        ).toBeEnabled();

        expect(
            screen.queryByRole("dialog"),
        ).not.toBeInTheDocument();

        expect(replaceMock).not.toHaveBeenCalled();
        expect(pushMock).not.toHaveBeenCalled();
    });
});