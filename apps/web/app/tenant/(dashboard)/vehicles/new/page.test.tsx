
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

import TenantVehicleCreatePage from "./page";

import {
    createVehicle,
    VehicleApiError,
} from "@/lib/vehicles/api";

import type { Vehicle } from "@/types/vehicle";

const { pushMock, replaceMock } = vi.hoisted(() => ({
    pushMock: vi.fn(),
    replaceMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({
        push: pushMock,
        replace: replaceMock,
    }),
}));

vi.mock("@/lib/vehicles/api", async (importOriginal) => {
    const actual =
        await importOriginal<typeof import("@/lib/vehicles/api")>();

    return {
        ...actual,
        createVehicle: vi.fn(),
    };
});

const vehicle: Omit<Vehicle, "tenantId"> = {
    id: "vehicle-123",
    plate: "38ABC123",
    make: "Toyota",
    model: "Corolla",
    modelYear: 2023,
    category: "SEDAN",
    trim: null,
    color: null,
    vin: null,
    internalCode: null,
    transmission: "AUTOMATIC",
    fuelType: "PETROL",
    seatCount: 5,
    doorCount: null,
    odometerKm: 25000,
    hasAirConditioning: null,
    dailyPrice: "1500",
    currency: "TRY",
    depositAmount: null,
    includedMileageKm: null,
    extraKmPrice: null,
    fleetStatus: "ACTIVE",
    currentLocationLabel: null,
    notes: null,
    createdAt: "2026-11-30T10:00:00.000Z",
    updatedAt: "2026-11-30T10:00:00.000Z",
    deactivatedAt: null,
};

beforeEach(() => {
    vi.mocked(createVehicle).mockResolvedValue(vehicle);
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.resetAllMocks();
});

async function fillValidForm(
    user: ReturnType<typeof userEvent.setup>,
) {
    await user.type(
        screen.getByRole("textbox", { name: /^Marka$/i }),
        "Toyota",
    );

    await user.type(
        screen.getByRole("textbox", { name: /^Model$/i }),
        "Corolla",
    );

    await user.type(
        screen.getByRole("textbox", { name: /^Plaka$/i }),
        "38abc123",
    );

    await user.type(
        screen.getByRole("textbox", { name: /model yılı/i }),
        "2023",
    );

    await user.selectOptions(
        screen.getByRole("combobox", { name: /kategori/i }),
        "SEDAN",
    );

    await user.selectOptions(
        screen.getByRole("combobox", { name: /vites/i }),
        "AUTOMATIC",
    );

    await user.selectOptions(
        screen.getByRole("combobox", { name: /yakıt türü/i }),
        "PETROL",
    );

    await user.type(
        screen.getByRole("textbox", { name: /koltuk sayısı/i }),
        "5",
    );

    await user.type(
        screen.getByRole("textbox", { name: /^Kilometre$/i }),
        "25000",
    );

    await user.type(
        screen.getByRole("textbox", { name: /günlük fiyat/i }),
        "1500",
    );
}

describe("TenantVehicleCreatePage", () => {
    it("yeni araç ekleme sayfasını boş form ile açar", () => {
        render(<TenantVehicleCreatePage />);

        expect(
            screen.getByRole("heading", {
                name: "Yeni Araç Ekle",
            }),
        ).toBeInTheDocument();

        expect(
            screen.getByRole("textbox", { name: /^Marka$/i }),
        ).toHaveValue("");

        expect(
            screen.getByRole("textbox", { name: /^Plaka$/i }),
        ).toHaveValue("");

        expect(createVehicle).not.toHaveBeenCalled();
    });

    it("zorunlu alanlar boşken API isteği göndermez", async () => {
        const user = userEvent.setup();

        render(<TenantVehicleCreatePage />);

        await user.click(
            screen.getByRole("button", {
                name: "Aracı Kaydet",
            }),
        );

        expect(createVehicle).not.toHaveBeenCalled();

        expect(
            screen.getByText("Plaka alanı zorunludur."),
        ).toBeInTheDocument();

        expect(
            screen.getByRole("textbox", { name: /^Marka$/i }),
        ).toHaveFocus();

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("geçersiz kilometre değeriyle API isteği göndermez", async () => {
        const user = userEvent.setup();

        render(<TenantVehicleCreatePage />);

        await fillValidForm(user);

        const mileageInput = screen.getByRole("textbox", {
            name: /^Kilometre$/i,
        });

        await user.clear(mileageInput);
        await user.type(mileageInput, "-100");

        await user.click(
            screen.getByRole("button", {
                name: "Aracı Kaydet",
            }),
        );

        expect(createVehicle).not.toHaveBeenCalled();

        expect(mileageInput).toHaveAttribute(
            "aria-invalid",
            "true",
        );

        expect(mileageInput).toHaveFocus();

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("geçerli form bilgilerini API fonksiyonuna gönderir", async () => {
        const user = userEvent.setup();

        render(<TenantVehicleCreatePage />);

        await fillValidForm(user);

        await user.click(
            screen.getByRole("button", {
                name: "Aracı Kaydet",
            }),
        );

        expect(createVehicle).toHaveBeenCalledTimes(1);

        expect(createVehicle).toHaveBeenCalledWith(
            expect.objectContaining({
                make: "Toyota",
                model: "Corolla",
                plate: "38ABC123",
                modelYear: 2023,
                category: "SEDAN",
                transmission: "AUTOMATIC",
                fuelType: "PETROL",
                seatCount: 5,
                odometerKm: 25000,
                dailyPrice: "1500",
                currency: "TRY",
            }),
        );
    });

    it("başarılı kayıt sonrasında araç detayına yönlendirir", async () => {
        const user = userEvent.setup();

        render(<TenantVehicleCreatePage />);

        await fillValidForm(user);

        await user.click(
            screen.getByRole("button", {
                name: "Aracı Kaydet",
            }),
        );

        await waitFor(() => {
            expect(pushMock).toHaveBeenCalledWith(
                "/tenant/vehicles/vehicle-123",
            );
        });

        expect(pushMock).toHaveBeenCalledTimes(1);
        expect(replaceMock).not.toHaveBeenCalled();
    });

    it("araç kimliğini yönlendirme adresinde encode eder", async () => {
        const user = userEvent.setup();

        vi.mocked(createVehicle).mockResolvedValue({
            ...vehicle,
            id: "vehicle/123",
        });

        render(<TenantVehicleCreatePage />);

        await fillValidForm(user);

        await user.click(
            screen.getByRole("button", {
                name: "Aracı Kaydet",
            }),
        );

        await waitFor(() => {
            expect(pushMock).toHaveBeenCalledWith(
                "/tenant/vehicles/vehicle%2F123",
            );
        });
    });

    it("kayıt devam ederken formu kilitler ve tekrar gönderimi engeller", async () => {
        const user = userEvent.setup();

        let resolveCreate!: (
            value: Omit<Vehicle, "tenantId">,
        ) => void;

        vi.mocked(createVehicle).mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolveCreate = resolve;
                }),
        );

        const { container } = render(
            <TenantVehicleCreatePage />,
        );

        await fillValidForm(user);

        await user.click(
            screen.getByRole("button", {
                name: "Aracı Kaydet",
            }),
        );

        const loadingButton = screen.getByRole("button", {
            name: "İşleniyor...",
        });

        expect(loadingButton).toBeDisabled();

        expect(
            screen.getByRole("button", { name: "İptal" }),
        ).toBeDisabled();

        expect(
            screen.getByRole("textbox", { name: /^Marka$/i }),
        ).toBeDisabled();

        expect(pushMock).not.toHaveBeenCalled();

        await user.click(loadingButton);

        const form = container.querySelector("form");

        expect(form).not.toBeNull();

        fireEvent.submit(form!);

        expect(createVehicle).toHaveBeenCalledTimes(1);

        await act(async () => {
            resolveCreate(vehicle);
        });

        expect(pushMock).toHaveBeenCalledWith(
            "/tenant/vehicles/vehicle-123",
        );
    });

    it("400 validasyon hatasını ilgili form alanında gösterir", async () => {
        const user = userEvent.setup();

        vi.mocked(createVehicle).mockRejectedValue(
            new VehicleApiError(
                "plate must be a string",
                400,
            ),
        );

        render(<TenantVehicleCreatePage />);

        await fillValidForm(user);

        await user.click(
            screen.getByRole("button", {
                name: "Aracı Kaydet",
            }),
        );

        expect(
            await screen.findByText(
                "Plaka bilgisi geçersiz.",
            ),
        ).toBeInTheDocument();

        const plateInput = screen.getByRole("textbox", {
            name: /^Plaka$/i,
        });

        expect(plateInput).toHaveAttribute(
            "aria-invalid",
            "true",
        );

        expect(plateInput).toHaveAccessibleDescription(
            "Plaka bilgisi geçersiz.",
        );

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("401 hatasında session sayfasına yönlendirir", async () => {
        const user = userEvent.setup();

        vi.mocked(createVehicle).mockRejectedValue(
            new VehicleApiError("Unauthorized", 401),
        );

        render(<TenantVehicleCreatePage />);

        await fillValidForm(user);

        await user.click(
            screen.getByRole("button", {
                name: "Aracı Kaydet",
            }),
        );

        await waitFor(() => {
            expect(replaceMock).toHaveBeenCalledWith(
                "/tenant/session",
            );
        });

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("403 hatasında yetki mesajını gösterir", async () => {
        const user = userEvent.setup();

        vi.mocked(createVehicle).mockRejectedValue(
            new VehicleApiError(
                "Araç oluşturma yetkiniz bulunmuyor.",
                403,
            ),
        );

        render(<TenantVehicleCreatePage />);

        await fillValidForm(user);

        await user.click(
            screen.getByRole("button", {
                name: "Aracı Kaydet",
            }),
        );

        expect(
            await screen.findByRole("alert"),
        ).toHaveTextContent(
            "Araç oluşturma yetkiniz bulunmuyor.",
        );

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("409 duplicate plate hatasını plaka alanında gösterir", async () => {
        const user = userEvent.setup();

        vi.mocked(createVehicle).mockRejectedValue(
            new VehicleApiError(
                "A vehicle with this identifier already exists in your fleet",
                409,
            ),
        );

        render(<TenantVehicleCreatePage />);

        await fillValidForm(user);

        await user.click(
            screen.getByRole("button", {
                name: "Aracı Kaydet",
            }),
        );

        expect(
            await screen.findByText(
                "Bu plaka filonuzda zaten kayıtlı.",
            ),
        ).toBeInTheDocument();

        expect(
            screen.getByRole("textbox", {
                name: /^Plaka$/i,
            }),
        ).toHaveAttribute("aria-invalid", "true");

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("diğer 409 hatalarında genel çakışma mesajını gösterir", async () => {
        const user = userEvent.setup();

        vi.mocked(createVehicle).mockRejectedValue(
            new VehicleApiError("Conflict", 409),
        );

        render(<TenantVehicleCreatePage />);

        await fillValidForm(user);

        await user.click(
            screen.getByRole("button", {
                name: "Aracı Kaydet",
            }),
        );

        expect(
            await screen.findByRole("alert"),
        ).toHaveTextContent(
            "Araç bilgileri mevcut verilerle çakışıyor. Lütfen tekrar kontrol edin.",
        );

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("bağlantı hatasında kullanıcıya uygun hata mesajı gösterir", async () => {
        const user = userEvent.setup();

        vi.mocked(createVehicle).mockRejectedValue(
            new VehicleApiError(
                "Araç servisine bağlanılamadı. Lütfen tekrar deneyin.",
                0,
            ),
        );

        render(<TenantVehicleCreatePage />);

        await fillValidForm(user);

        await user.click(
            screen.getByRole("button", {
                name: "Aracı Kaydet",
            }),
        );

        expect(
            await screen.findByRole("alert"),
        ).toHaveTextContent(
            "Araç servisine bağlanılamadı. Lütfen tekrar deneyin.",
        );

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("beklenmeyen hatalarda güvenli genel mesaj gösterir", async () => {
        const user = userEvent.setup();

        vi.mocked(createVehicle).mockRejectedValue(
            new Error("Internal database error"),
        );

        render(<TenantVehicleCreatePage />);

        await fillValidForm(user);

        await user.click(
            screen.getByRole("button", {
                name: "Aracı Kaydet",
            }),
        );

        expect(
            await screen.findByRole("alert"),
        ).toHaveTextContent(
            "Araç oluşturulurken beklenmeyen bir hata oluştu.",
        );

        expect(
            screen.queryByText("Internal database error"),
        ).not.toBeInTheDocument();

        expect(pushMock).not.toHaveBeenCalled();
    });

    it("başarısız kayıt sonrasında form değerlerini korur ve tekrar kayıt yapılmasına izin verir", async () => {
        const user = userEvent.setup();

        vi.mocked(createVehicle).mockRejectedValueOnce(
            new VehicleApiError(
                "Araç oluşturma yetkiniz bulunmuyor.",
                403,
            ),
        );

        render(<TenantVehicleCreatePage />);

        await fillValidForm(user);

        await user.click(
            screen.getByRole("button", {
                name: "Aracı Kaydet",
            }),
        );

        expect(
            await screen.findByRole("alert"),
        ).toBeInTheDocument();

        const makeInput = screen.getByRole("textbox", {
            name: /^Marka$/i,
        });

        expect(makeInput).toHaveValue("Toyota");
        expect(makeInput).toBeEnabled();

        const saveButton = screen.getByRole("button", {
            name: "Aracı Kaydet",
        });

        expect(saveButton).toBeEnabled();

        await user.click(saveButton);

        await waitFor(() => {
            expect(pushMock).toHaveBeenCalledWith(
                "/tenant/vehicles/vehicle-123",
            );
        });

        expect(createVehicle).toHaveBeenCalledTimes(2);

        expect(
            screen.queryByRole("alert"),
        ).not.toBeInTheDocument();
    });

    it("hatalı alan düzenlendiğinde ilgili backend hatasını temizler", async () => {
        const user = userEvent.setup();

        vi.mocked(createVehicle).mockRejectedValue(
            new VehicleApiError(
                "A vehicle with this identifier already exists in your fleet",
                409,
            ),
        );

        render(<TenantVehicleCreatePage />);

        await fillValidForm(user);

        await user.click(
            screen.getByRole("button", {
                name: "Aracı Kaydet",
            }),
        );

        expect(
            await screen.findByText(
                "Bu plaka filonuzda zaten kayıtlı.",
            ),
        ).toBeInTheDocument();

        const plateInput = screen.getByRole("textbox", {
            name: /^Plaka$/i,
        });

        await user.clear(plateInput);
        await user.type(plateInput, "38ABC456");

        expect(
            screen.queryByText(
                "Bu plaka filonuzda zaten kayıtlı.",
            ),
        ).not.toBeInTheDocument();

        expect(plateInput).toHaveAttribute(
            "aria-invalid",
            "false",
        );

        expect(createVehicle).toHaveBeenCalledTimes(1);
    });

    it("değişiklik yapılmadan iptal edildiğinde araç listesine döner", async () => {
        const user = userEvent.setup();

        render(<TenantVehicleCreatePage />);

        await user.click(
            screen.getByRole("button", {
                name: "İptal",
            }),
        );

        expect(pushMock).toHaveBeenCalledWith(
            "/tenant/vehicles",
        );

        expect(createVehicle).not.toHaveBeenCalled();
    });
});
