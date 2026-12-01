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
import userEvent from "@testing-library/user-event";

import {
  fetchVehicleById,
  updateVehicleStatus,
  VehicleApiError,
} from "@/lib/vehicles/api";

const { replaceMock } = vi.hoisted(() => ({
    replaceMock: vi.fn(),
}));

vi.mock("next/navigation", () => {
    const router = {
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


describe("TenantVehicleDetailPage regression", () => {
    it("araç bilgileri yüklenirken loading durumunu gösterir", async () => {
        const deferred =
            createDeferred<Omit<Vehicle, "tenantId">>();

        vi.mocked(fetchVehicleById).mockReturnValue(
            deferred.promise,
        );

        render(<TenantVehicleDetailPage />);

        expect(
            screen.getByRole("status"),
        ).toHaveTextContent(
            "Araç detayları yükleniyor...",
        );

        expect(
            screen.queryByRole("link", {
                name: "Düzenle",
            }),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByRole("button", {
                name: "Pasife Al",
            }),
        ).not.toBeInTheDocument();

        await act(async () => {
            deferred.resolve(vehicle);
        });

        expect(
            screen.getByRole("heading", {
                name: "Toyota Corolla",
            }),
        ).toBeInTheDocument();

        expect(
            screen.queryByText(
                "Araç detayları yükleniyor...",
            ),
        ).not.toBeInTheDocument();
    });

    it("araç detaylarını doğru kimlik ve AbortSignal ile getirir", async () => {
        vi.mocked(fetchVehicleById).mockResolvedValue(
            vehicle,
        );

        render(<TenantVehicleDetailPage />);

        await screen.findByRole("heading", {
            name: "Toyota Corolla",
        });

        expect(fetchVehicleById).toHaveBeenCalledTimes(1);

        expect(fetchVehicleById).toHaveBeenCalledWith(
            "vehicle-123",
            expect.any(AbortSignal),
        );
    });

    it("araç listesine dönüş bağlantısı gerçek Tenant rotasını kullanır", async () => {
        vi.mocked(fetchVehicleById).mockResolvedValue(
            vehicle,
        );

        render(<TenantVehicleDetailPage />);

        await screen.findByRole("heading", {
            name: "Toyota Corolla",
        });

        expect(
            screen.getByRole("link", {
                name: "Araç Listesine Dön",
            }),
        ).toHaveAttribute(
            "href",
            "/tenant/vehicles",
        );
    });

    it("araç bilgilerini ve teknik özelliklerini gösterir", async () => {
        vi.mocked(fetchVehicleById).mockResolvedValue(
            vehicle,
        );

        render(<TenantVehicleDetailPage />);

        await screen.findByRole("heading", {
            name: "Toyota Corolla",
        });

        expect(
            screen.getByRole("heading", {
                name: "Araç Bilgileri",
            }),
        ).toBeInTheDocument();

        expect(
            screen.getByRole("heading", {
                name: "Teknik Özellikler",
            }),
        ).toBeInTheDocument();

        expect(
            screen.getByText("Otomatik"),
        ).toBeInTheDocument();

        expect(
            screen.getByText("Benzin"),
        ).toBeInTheDocument();

        expect(
            screen.getByText("Beyaz"),
        ).toBeInTheDocument();

        expect(
            screen.getByText("25.000 km"),
        ).toBeInTheDocument();
    });

    it("opsiyonel null alanları belirtilmemiş olarak gösterir", async () => {
        vi.mocked(fetchVehicleById).mockResolvedValue({
            ...vehicle,
            color: null,
            notes: null,
            hasAirConditioning: null,
        });

        render(<TenantVehicleDetailPage />);

        await screen.findByRole("heading", {
            name: "Toyota Corolla",
        });

        const colorRow =
            screen.getByText("Renk").parentElement!;

        const airConditioningRow =
            screen.getByText("Klima").parentElement!;

        expect(
            within(colorRow).getByText("Belirtilmemiş"),
        ).toBeInTheDocument();

        expect(
            within(airConditioningRow).getByText(
                "Belirtilmemiş",
            ),
        ).toBeInTheDocument();
    });

    it("klima false olduğunda Yok değerini gösterir", async () => {
        vi.mocked(fetchVehicleById).mockResolvedValue({
            ...vehicle,
            hasAirConditioning: false,
        });

        render(<TenantVehicleDetailPage />);

        await screen.findByRole("heading", {
            name: "Toyota Corolla",
        });

        const row =
            screen.getByText("Klima").parentElement!;

        expect(
            within(row).getByText("Yok"),
        ).toBeInTheDocument();
    });

    it("ilk yüklemede 401 hatasında session sayfasına yönlendirir", async () => {
        vi.mocked(fetchVehicleById).mockRejectedValue(
            new VehicleApiError(
                "Oturum süresi dolmuş.",
                401,
            ),
        );

        render(<TenantVehicleDetailPage />);

        await waitFor(() => {
            expect(replaceMock).toHaveBeenCalledWith(
                "/tenant/session",
            );
        });

        expect(
            screen.queryByRole("link", {
                name: "Düzenle",
            }),
        ).not.toBeInTheDocument();

        expect(
            updateVehicleStatus,
        ).not.toHaveBeenCalled();
    });

    it("ilk yüklemede 403 hatasında erişim izni mesajını gösterir", async () => {
        vi.mocked(fetchVehicleById).mockRejectedValue(
            new VehicleApiError(
                "Bu aracı görüntüleme yetkiniz bulunmuyor.",
                403,
            ),
        );

        render(<TenantVehicleDetailPage />);

        const alert = await screen.findByRole("alert");

        expect(
            within(alert).getByRole("heading", {
                name: "Erişim izni yok",
            }),
        ).toBeInTheDocument();

        expect(alert).toHaveTextContent(
            "Bu aracı görüntüleme yetkiniz bulunmuyor.",
        );

        expect(
            screen.queryByRole("button", {
                name: "Tekrar dene",
            }),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByRole("link", {
                name: "Düzenle",
            }),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByRole("button", {
                name: "Pasife Al",
            }),
        ).not.toBeInTheDocument();
    });

    it("404 hatasında düzenleme ve durum işlemlerini göstermez", async () => {
        vi.mocked(fetchVehicleById).mockRejectedValue(
            new VehicleApiError(
                "Araç bulunamadı.",
                404,
            ),
        );

        render(<TenantVehicleDetailPage />);

        const status = await screen.findByRole(
            "heading",
            { name: "Araç bulunamadı" },
        );

        expect(status).toBeInTheDocument();

        expect(
            screen.getByRole("link", {
                name: "Araç listesi",
            }),
        ).toHaveAttribute(
            "href",
            "/tenant/vehicles",
        );

        expect(
            screen.queryByRole("button", {
                name: "Pasife Al",
            }),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByRole("button", {
                name: "Aktif Et",
            }),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByRole("button", {
                name: "Tekrar dene",
            }),
        ).not.toBeInTheDocument();
    });

    it.each([
        {
            status: 400,
            message: "Geçersiz araç kimliği.",
        },
        {
            status: 0,
            message:
                "Araç servisine bağlanılamadı. Lütfen tekrar deneyin.",
        },
        {
            status: 502,
            message:
                "Araç servisine ulaşılamadı. Lütfen tekrar deneyin.",
        },
    ])(
        "ilk yüklemede HTTP $status hatasında tekrar deneme sunar",
        async ({ status, message }) => {
            vi.mocked(fetchVehicleById).mockRejectedValue(
                new VehicleApiError(message, status),
            );

            render(<TenantVehicleDetailPage />);

            const alert =
                await screen.findByRole("alert");

            expect(
                within(alert).getByRole("heading", {
                    name: "Araç detayları yüklenemedi",
                }),
            ).toBeInTheDocument();

            expect(alert).toHaveTextContent(message);

            expect(
                screen.getByRole("button", {
                    name: "Tekrar dene",
                }),
            ).toBeEnabled();

            expect(
                screen.queryByRole("link", {
                    name: "Düzenle",
                }),
            ).not.toBeInTheDocument();

            expect(
                updateVehicleStatus,
            ).not.toHaveBeenCalled();
        },
    );

    it("beklenmeyen yükleme hatasında güvenli mesaj gösterir", async () => {
        vi.mocked(fetchVehicleById).mockRejectedValue(
            new Error("Sensitive internal details"),
        );

        render(<TenantVehicleDetailPage />);

        expect(
            await screen.findByRole("alert"),
        ).toHaveTextContent(
            "Beklenmeyen bir hata oluştu.",
        );

        expect(
            screen.queryByText(
                "Sensitive internal details",
            ),
        ).not.toBeInTheDocument();
    });

    it("başarısız GET isteğinden sonra tekrar deneyerek araç bilgilerini yükler", async () => {
        const user = userEvent.setup();

        vi.mocked(fetchVehicleById)
            .mockRejectedValueOnce(
                new VehicleApiError(
                    "Araç servisine bağlanılamadı.",
                    0,
                ),
            )
            .mockResolvedValueOnce(vehicle);

        render(<TenantVehicleDetailPage />);

        const retryButton =
            await screen.findByRole("button", {
                name: "Tekrar dene",
            });

        await user.click(retryButton);

        expect(
            await screen.findByRole("heading", {
                name: "Toyota Corolla",
            }),
        ).toBeInTheDocument();

        expect(fetchVehicleById).toHaveBeenCalledTimes(2);

        expect(
            screen.queryByRole("alert"),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByRole("button", {
                name: "Tekrar dene",
            }),
        ).not.toBeInTheDocument();

        expect(
            screen.getByRole("link", {
                name: "Düzenle",
            }),
        ).toBeInTheDocument();
    });

    it("sayfadan ayrılırken devam eden GET isteğini iptal eder", async () => {
        const deferred =
            createDeferred<Omit<Vehicle, "tenantId">>();

        vi.mocked(fetchVehicleById).mockReturnValue(
            deferred.promise,
        );

        const { unmount } = render(
            <TenantVehicleDetailPage />,
        );

        expect(fetchVehicleById).toHaveBeenCalledTimes(1);

        const signal =
            vi.mocked(fetchVehicleById).mock.calls[0][1];

        expect(signal?.aborted).toBe(false);

        unmount();

        expect(signal?.aborted).toBe(true);

        await act(async () => {
            deferred.resolve(vehicle);
        });

        expect(replaceMock).not.toHaveBeenCalled();
    });

    it("iptal edilen GET isteğinden gelen 401 yanıtıyla yönlendirme yapmaz", async () => {
        const deferred =
            createDeferred<Omit<Vehicle, "tenantId">>();

        vi.mocked(fetchVehicleById).mockReturnValue(
            deferred.promise,
        );

        const { unmount } = render(
            <TenantVehicleDetailPage />,
        );

        unmount();

        await act(async () => {
            deferred.reject(
                new VehicleApiError(
                    "Unauthorized",
                    401,
                ),
            );
        });

        expect(replaceMock).not.toHaveBeenCalled();
    });

    it("başarısız durum güncellemesinden sonra tekrar işlem yapabilir", async () => {
        vi.mocked(fetchVehicleById).mockResolvedValue(
            vehicle,
        );

        vi.mocked(updateVehicleStatus)
            .mockRejectedValueOnce(
                new VehicleApiError(
                    "Araç durumu güncellenemedi.",
                    409,
                ),
            )
            .mockResolvedValueOnce(inactiveVehicle);

        render(<TenantVehicleDetailPage />);

        const firstDialog =
            await openDeactivationDialog();

        fireEvent.click(
            within(firstDialog).getByRole("button", {
                name: "Evet, Pasife Al",
            }),
        );

        expect(
            await screen.findByRole("alert"),
        ).toHaveTextContent(
            "Araç durumu güncellenemedi.",
        );

        await waitFor(() => {
            expect(firstDialog).not.toHaveAttribute(
                "open",
            );
        });

        const secondDialog =
            await openDeactivationDialog();

        expect(
            screen.queryByRole("alert"),
        ).not.toBeInTheDocument();

        fireEvent.click(
            within(secondDialog).getByRole("button", {
                name: "Evet, Pasife Al",
            }),
        );

        expect(
            await screen.findByText(
                "Araç başarıyla pasife alındı.",
            ),
        ).toBeInTheDocument();

        expect(
            updateVehicleStatus,
        ).toHaveBeenCalledTimes(2);

        expect(
            screen.getByRole("button", {
                name: "Aktif Et",
            }),
        ).toBeEnabled();
    });

    it("galeri önizlemelerinde seçili görseli erişilebilir şekilde belirtir", async () => {
        const user = userEvent.setup();

        vi.mocked(fetchVehicleById).mockResolvedValue(
            vehicle,
        );

        render(<TenantVehicleDetailPage />);

        await screen.findByRole("heading", {
            name: "Toyota Corolla",
        });

        const firstImage = screen.getByRole(
            "button",
            { name: "1. görseli göster" },
        );

        const secondImage = screen.getByRole(
            "button",
            { name: "2. görseli göster" },
        );

        expect(firstImage).toHaveAttribute(
            "aria-pressed",
            "true",
        );

        expect(secondImage).toHaveAttribute(
            "aria-pressed",
            "false",
        );

        await user.click(secondImage);

        expect(firstImage).toHaveAttribute(
            "aria-pressed",
            "false",
        );

        expect(secondImage).toHaveAttribute(
            "aria-pressed",
            "true",
        );
    });

    it("galeride önceki ve sonraki görseller arasında döngüsel geçiş yapar", async () => {
        const user = userEvent.setup();

        vi.mocked(fetchVehicleById).mockResolvedValue(
            vehicle,
        );

        render(<TenantVehicleDetailPage />);

        await screen.findByRole("heading", {
            name: "Toyota Corolla",
        });

        await user.click(
            screen.getByRole("button", {
                name: "Önceki görsel",
            }),
        );

        expect(
            screen.getByRole("button", {
                name: "3. görseli göster",
            }),
        ).toHaveAttribute(
            "aria-pressed",
            "true",
        );

        await user.click(
            screen.getByRole("button", {
                name: "Sonraki görsel",
            }),
        );

        expect(
            screen.getByRole("button", {
                name: "1. görseli göster",
            }),
        ).toHaveAttribute(
            "aria-pressed",
            "true",
        );
    });
});
