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
  within,
  waitFor,
} from "@testing-library/react";

import { Activity } from "react";
import "@testing-library/jest-dom/vitest";

import TenantVehicleDetailPage from "./page";
import type { Vehicle } from "@/types/vehicle";

import {
  fetchVehicleById,
  updateVehicleStatus,
  VehicleApiError,
} from "@/lib/vehicles/api";

const replaceMock = vi.fn();

vi.mock("next/navigation", () => ({
  useParams: () => ({
    id: "vehicle-123",
  }),
  useRouter: () => ({
    replace: replaceMock,
  }),
}));

vi.mock("@/lib/vehicles/api", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/vehicles/api")>();

  return {
    ...actual,
    fetchVehicleById: vi.fn(),
    updateVehicleStatus: vi.fn(),
  };
});

const originalShowModal = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "showModal",
);

const originalClose = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "close",
);

beforeEach(() => {
  Object.defineProperty(
    HTMLDialogElement.prototype,
    "showModal",
    {
      configurable: true,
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
      value: function (this: HTMLDialogElement) {
        this.removeAttribute("open");
      },
    },
  );
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.restoreAllMocks();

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

describe("TenantVehicleDetailPage", () => {
  it("araç bilgileri yüklendiğinde Düzenle bağlantısını gösterir", async () => {
    vi.mocked(fetchVehicleById).mockResolvedValue(vehicle);

    render(<TenantVehicleDetailPage />);

    expect(
      await screen.findByRole("heading", {
        name: "Toyota Corolla",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", {
        name: "Düzenle",
      }),
    ).toBeInTheDocument();
  });

  it("Düzenle bağlantısı doğru araç adresine yönlendirir", async () => {
    vi.mocked(fetchVehicleById).mockResolvedValue(vehicle);

    render(<TenantVehicleDetailPage />);

    const editLink = await screen.findByRole("link", {
      name: "Düzenle",
    });

    expect(editLink).toHaveAttribute(
      "href",
      "/tenant/vehicles/vehicle-123/edit",
    );
  });

  it("araç bulunamadığında Düzenle bağlantısını göstermez", async () => {
    vi.mocked(fetchVehicleById).mockRejectedValue(
      new VehicleApiError("Araç bulunamadı.", 404),
    );

    render(<TenantVehicleDetailPage />);

    expect(
      await screen.findByRole("heading", {
        name: "Araç bulunamadı",
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("link", {
        name: "Düzenle",
      }),
    ).not.toBeInTheDocument();
  });

});


const inactiveVehicle: Omit<Vehicle, "tenantId"> = {
  ...vehicle,
  fleetStatus: "INACTIVE",
  deactivatedAt: "2026-11-30T12:00:00.000Z",
  updatedAt: "2026-11-30T12:00:00.000Z",
};

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;

  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

async function openDeactivationDialog() {
  const button = await screen.findByRole("button", {
    name: "Pasife Al",
  });

  fireEvent.click(button);

  return screen.getByRole("dialog", {
    name: "Aracı pasife al",
  });
}

describe("Vehicle fleet status management", () => {
  it("aktif araçta Pasife Al butonunu gösterir", async () => {
    vi.mocked(fetchVehicleById).mockResolvedValue(vehicle);

    render(<TenantVehicleDetailPage />);

    expect(
      await screen.findByRole("button", {
        name: "Pasife Al",
      }),
    ).toBeEnabled();

    expect(
      screen.queryByRole("button", {
        name: "Aktif Et",
      }),
    ).not.toBeInTheDocument();
  });

  it("pasif araçta Aktif Et butonunu gösterir", async () => {
    vi.mocked(fetchVehicleById).mockResolvedValue(
      inactiveVehicle,
    );

    render(<TenantVehicleDetailPage />);

    expect(
      await screen.findByRole("button", {
        name: "Aktif Et",
      }),
    ).toBeEnabled();

    expect(
      screen.getByText("Pasife alınma tarihi"),
    ).toBeInTheDocument();
  });

  it("pasife alma öncesinde araç bilgilerini ve uyarıyı gösterir", async () => {
    vi.mocked(fetchVehicleById).mockResolvedValue(vehicle);

    render(<TenantVehicleDetailPage />);

    const dialog = await openDeactivationDialog();

    expect(dialog).toHaveAttribute("open");

    expect(
      within(dialog).getByText("Toyota Corolla"),
    ).toBeInTheDocument();

    expect(
      within(dialog).getByText(vehicle.plate),
    ).toBeInTheDocument();

    expect(
      within(dialog).getByText(
        /Pasife alma işlemi aracı silmez/,
      ),
    ).toBeInTheDocument();

    expect(
      updateVehicleStatus,
    ).not.toHaveBeenCalled();
  });

  it("vazgeçildiğinde API isteği göndermez", async () => {
    vi.mocked(fetchVehicleById).mockResolvedValue(vehicle);

    render(<TenantVehicleDetailPage />);

    const dialog = await openDeactivationDialog();

    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "Vazgeç",
      }),
    );

    expect(dialog).not.toHaveAttribute("open");

    expect(
      updateVehicleStatus,
    ).not.toHaveBeenCalled();

    expect(
      screen.getByRole("button", {
        name: "Pasife Al",
      }),
    ).toBeEnabled();
  });

  it("Escape ile onay penceresini kapatır", async () => {
    vi.mocked(fetchVehicleById).mockResolvedValue(vehicle);

    render(<TenantVehicleDetailPage />);

    const dialog = await openDeactivationDialog();

    fireEvent(
      dialog,
      new Event("cancel", {
        bubbles: true,
        cancelable: true,
      }),
    );

    expect(dialog).not.toHaveAttribute("open");

    expect(
      updateVehicleStatus,
    ).not.toHaveBeenCalled();
  });

  it("başarılı pasife alma işleminde ekranı günceller", async () => {
    vi.mocked(fetchVehicleById).mockResolvedValue(vehicle);

    vi.mocked(updateVehicleStatus).mockResolvedValue(
      inactiveVehicle,
    );

    render(<TenantVehicleDetailPage />);

    const dialog = await openDeactivationDialog();

    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "Evet, Pasife Al",
      }),
    );

    expect(
      await screen.findByText(
        "Araç başarıyla pasife alındı.",
      ),
    ).toBeInTheDocument();

    expect(updateVehicleStatus).toHaveBeenCalledOnce();

    expect(updateVehicleStatus).toHaveBeenCalledWith(
      vehicle.id,
      { fleetStatus: "INACTIVE" },
    );

    expect(
      screen.getByRole("button", {
        name: "Aktif Et",
      }),
    ).toBeEnabled();

    expect(
      screen.getByText("Pasife alınma tarihi"),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(dialog).not.toHaveAttribute("open");
    });
  });

  it("başarılı aktif etme işleminde ekranı günceller", async () => {
    vi.mocked(fetchVehicleById).mockResolvedValue(
      inactiveVehicle,
    );

    vi.mocked(updateVehicleStatus).mockResolvedValue({
      ...vehicle,
      updatedAt: "2026-11-30T13:00:00.000Z",
    });

    render(<TenantVehicleDetailPage />);

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Aktif Et",
      }),
    );

    const dialog = screen.getByRole("dialog", {
      name: "Aracı aktif et",
    });

    expect(
      within(dialog).getByText(
        /kiralamaya müsait olduğunu garanti etmez/,
      ),
    ).toBeInTheDocument();

    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "Evet, Aktif Et",
      }),
    );

    expect(
      await screen.findByText(
        "Araç başarıyla aktif edildi.",
      ),
    ).toBeInTheDocument();

    expect(updateVehicleStatus).toHaveBeenCalledWith(
      vehicle.id,
      { fleetStatus: "ACTIVE" },
    );

    expect(
      screen.getByRole("button", {
        name: "Pasife Al",
      }),
    ).toBeEnabled();

    expect(
      screen.queryByText("Pasife alınma tarihi"),
    ).not.toBeInTheDocument();
  });

  it("istek devam ederken işlemleri devre dışı bırakır", async () => {
    const deferred =
      createDeferred<Omit<Vehicle, "tenantId">>();

    vi.mocked(fetchVehicleById).mockResolvedValue(vehicle);

    vi.mocked(updateVehicleStatus).mockReturnValue(
      deferred.promise,
    );

    render(<TenantVehicleDetailPage />);

    const dialog = await openDeactivationDialog();

    const confirmButton = within(dialog).getByRole(
      "button",
      { name: "Evet, Pasife Al" },
    );

    fireEvent.click(confirmButton);

    expect(confirmButton).toBeDisabled();

    expect(
      within(dialog).getByRole("button", {
        name: "Vazgeç",
      }),
    ).toBeDisabled();

    expect(dialog).toHaveAttribute("aria-busy", "true");

    fireEvent.click(confirmButton);

    fireEvent(
      dialog,
      new Event("cancel", {
        bubbles: true,
        cancelable: true,
      }),
    );

    expect(dialog).toHaveAttribute("open");

    expect(updateVehicleStatus).toHaveBeenCalledOnce();

    expect(
      screen.queryByText("Pasife alınma tarihi"),
    ).not.toBeInTheDocument();

    await act(async () => {
      deferred.resolve(inactiveVehicle);
    });

    expect(
      await screen.findByText(
        "Araç başarıyla pasife alındı.",
      ),
    ).toBeInTheDocument();
  });

  it.each([400, 403, 404, 409])(
    "HTTP %i hatasında eski araç durumunu korur",
    async (status) => {
      vi.mocked(fetchVehicleById).mockResolvedValue(vehicle);

      vi.mocked(updateVehicleStatus).mockRejectedValue(
        new VehicleApiError(
          "Araç durumu güncellenemedi.",
          status,
        ),
      );

      render(<TenantVehicleDetailPage />);

      const dialog = await openDeactivationDialog();

      fireEvent.click(
        within(dialog).getByRole("button", {
          name: "Evet, Pasife Al",
        }),
      );

      expect(
        await screen.findByRole("alert"),
      ).toHaveTextContent(
        "Araç durumu güncellenemedi.",
      );

      expect(
        screen.getByRole("heading", {
          name: "Toyota Corolla",
        }),
      ).toBeInTheDocument();

      expect(
        screen.getByRole("button", {
          name: "Pasife Al",
        }),
      ).toBeEnabled();

      expect(
        screen.queryByText("Pasife alınma tarihi"),
      ).not.toBeInTheDocument();

      await waitFor(() => {
        expect(dialog).not.toHaveAttribute("open");
      });

      expect(replaceMock).not.toHaveBeenCalled();
    },
  );

  it.each([0, 502])(
    "HTTP %i veya bağlantı hatasında işlem sonucunun belirsiz olduğunu bildirir",
    async (status) => {
      vi.mocked(fetchVehicleById).mockResolvedValue(vehicle);

      vi.mocked(updateVehicleStatus).mockRejectedValue(
        new VehicleApiError("Servis hatası.", status),
      );

      render(<TenantVehicleDetailPage />);

      const dialog = await openDeactivationDialog();

      fireEvent.click(
        within(dialog).getByRole("button", {
          name: "Evet, Pasife Al",
        }),
      );

      expect(
        await screen.findByRole("alert"),
      ).toHaveTextContent(
        /İşlem sonucu doğrulanamadı/,
      );

      expect(
        screen.getByRole("button", {
          name: "Pasife Al",
        }),
      ).toBeEnabled();
    },
  );

  it("401 hatasında oturum yenileme sayfasına yönlendirir", async () => {
    vi.mocked(fetchVehicleById).mockResolvedValue(vehicle);

    vi.mocked(updateVehicleStatus).mockRejectedValue(
      new VehicleApiError("Oturum süresi doldu.", 401),
    );

    render(<TenantVehicleDetailPage />);

    const dialog = await openDeactivationDialog();

    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "Evet, Pasife Al",
      }),
    );

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith(
        "/tenant/session",
      );
    });

    expect(
      screen.queryByText(
        "Araç başarıyla pasife alındı.",
      ),
    ).not.toBeInTheDocument();
  });

  it("beklenmeyen hataları güvenli mesajla gösterir", async () => {
    vi.mocked(fetchVehicleById).mockResolvedValue(vehicle);

    vi.mocked(updateVehicleStatus).mockRejectedValue(
      new Error("Unexpected internal error"),
    );

    render(<TenantVehicleDetailPage />);

    const dialog = await openDeactivationDialog();

    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "Evet, Pasife Al",
      }),
    );

    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(
      "Beklenmeyen bir hata oluştu.",
    );

    expect(
      screen.getByRole("button", {
        name: "Pasife Al",
      }),
    ).toBeEnabled();
  });

  it("yeni işlem başlatıldığında eski başarı mesajını temizler", async () => {
    vi.mocked(fetchVehicleById).mockResolvedValue(vehicle);

    vi.mocked(updateVehicleStatus).mockResolvedValue(
      inactiveVehicle,
    );

    render(<TenantVehicleDetailPage />);

    const dialog = await openDeactivationDialog();

    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "Evet, Pasife Al",
      }),
    );

    await screen.findByText(
      "Araç başarıyla pasife alındı.",
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Aktif Et",
      }),
    );

    expect(
      screen.queryByText(
        "Araç başarıyla pasife alındı.",
      ),
    ).not.toBeInTheDocument();
  });

  it("sayfa kaldırıldıktan sonra gelen 401 yanıtıyla yönlendirme yapmaz", async () => {
    const deferred =
      createDeferred<Omit<Vehicle, "tenantId">>();

    vi.mocked(fetchVehicleById).mockResolvedValue(vehicle);

    vi.mocked(updateVehicleStatus).mockReturnValue(
      deferred.promise,
    );

    const { unmount } = render(
      <TenantVehicleDetailPage />,
    );

    const dialog = await openDeactivationDialog();

    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "Evet, Pasife Al",
      }),
    );

    unmount();

    await act(async () => {
      deferred.reject(
        new VehicleApiError("Oturum süresi doldu.", 401),
      );
    });

    expect(replaceMock).not.toHaveBeenCalled();
  });

  it("Activity sonrasında güncel araç durumunu yeniden getirir", async () => {
    const deferred =
      createDeferred<Omit<Vehicle, "tenantId">>();

    vi.mocked(fetchVehicleById)
      .mockResolvedValueOnce(vehicle)
      .mockResolvedValueOnce(vehicle)
      .mockResolvedValue(inactiveVehicle);

    vi.mocked(updateVehicleStatus).mockReturnValue(
      deferred.promise,
    );

    const { rerender } = render(
      <Activity mode="visible">
        <TenantVehicleDetailPage />
      </Activity>,
    );

    const dialog = await openDeactivationDialog();

    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "Evet, Pasife Al",
      }),
    );

    rerender(
      <Activity mode="hidden">
        <TenantVehicleDetailPage />
      </Activity>,
    );

    expect(dialog).not.toHaveAttribute("open");

    rerender(
      <Activity mode="visible">
        <TenantVehicleDetailPage />
      </Activity>,
    );

    await waitFor(() => {
      expect(fetchVehicleById).toHaveBeenCalledTimes(2);
    });

    await act(async () => {
      deferred.resolve(inactiveVehicle);
    });

    expect(
      await screen.findByRole("button", {
        name: "Aktif Et",
      }),
    ).toBeEnabled();

    expect(fetchVehicleById).toHaveBeenCalledTimes(3);

    expect(updateVehicleStatus).toHaveBeenCalledOnce();

    expect(
      screen.queryByText(
        "Araç başarıyla pasife alındı.",
      ),
    ).not.toBeInTheDocument();
  });
});