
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
        useParams: () => ({
            id: "vehicle-123",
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
