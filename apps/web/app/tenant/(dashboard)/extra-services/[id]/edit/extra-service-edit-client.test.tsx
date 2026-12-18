// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";

import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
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
} from "@/types/extra-service";

import {
    fetchExtraServiceById,
    updateExtraService,
} from "@/lib/extra-services/api";

import {
    ExtraServiceApiError,
    getExtraServiceErrorMessage,
} from "@/lib/extra-services/error-utils";

import TenantExtraServiceEditClient
    from "./extra-service-edit-client";

const router = vi.hoisted(() => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => router,
}));

vi.mock("@/lib/extra-services/api", () => ({
    fetchExtraServiceById: vi.fn(),
    updateExtraService: vi.fn(),
}));

const fetchMock = vi.mocked(fetchExtraServiceById);
const updateMock = vi.mocked(updateExtraService);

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
    description: null,
    pricingType: "FIXED",
    price: "500.00",
    isActive: false,
};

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
        "Sensitive backend information",
        status,
    );
}

beforeEach(() => {
    vi.resetAllMocks();

    fetchMock.mockResolvedValue(extraService);

    updateMock.mockResolvedValue({
        ...extraService,
        name: "Yeni GPS",
    });
});

afterEach(() => {
    cleanup();
});

function nameInput() {
    return screen.getByLabelText(
        /ek hizmet adı/i,
    ) as HTMLInputElement;
}

function descriptionInput() {
    return screen.getByLabelText(
        /açıklama/i,
    ) as HTMLTextAreaElement;
}

function priceInput() {
    return screen.getByLabelText(
        /fiyat/i,
    ) as HTMLInputElement;
}

function quantityInput() {
    return screen.getByLabelText(
        /maksimum miktar/i,
    ) as HTMLInputElement;
}

function submitButton() {
    return screen.getByRole("button", {
        name: "Değişiklikleri Kaydet",
    });
}

function renderEditPage(id = extraService.id) {
    return render(
        <TenantExtraServiceEditClient id={id} />,
    );
}

async function renderLoadedEditPage() {
    const result = renderEditPage();

    await screen.findByLabelText(/ek hizmet adı/i);

    return result;
}

function changeName(name = "Yeni GPS") {
    fireEvent.change(nameInput(), {
        target: { value: name },
    });
}

async function renderAndChangeName() {
    const result = await renderLoadedEditPage();

    changeName();

    return result;
}

function submitForm() {
    fireEvent.click(submitButton());
}

describe("TenantExtraServiceEditClient initial load", () => {
    it("düzenleme ekranının başlığını gösterir", async () => {
        await renderLoadedEditPage();

        expect(
            screen.getByRole("heading", {
                name: "Ek Hizmeti Düzenle",
            }),
        ).toBeInTheDocument();
    });

    it("doğru ID ile GET isteği gönderir", async () => {
        await renderLoadedEditPage();

        expect(fetchMock).toHaveBeenCalledWith(
            extraService.id,
            expect.any(AbortSignal),
        );
    });

    it("GET devam ederken formu göstermez", () => {
        const pending = deferred<ExtraService>();

        fetchMock.mockReturnValue(pending.promise);

        renderEditPage();

        expect(
            screen.queryByLabelText(/ek hizmet adı/i),
        ).not.toBeInTheDocument();

        expect(updateMock).not.toHaveBeenCalled();
    });

    it("mevcut ek hizmet adını forma aktarır", async () => {
        await renderLoadedEditPage();

        expect(nameInput().value).toBe(extraService.name);
    });

    it("mevcut açıklamayı forma aktarır", async () => {
        await renderLoadedEditPage();

        expect(descriptionInput().value).toBe(
            extraService.description,
        );
    });

    it("mevcut fiyatı forma aktarır", async () => {
        await renderLoadedEditPage();

        expect(priceInput().value).toBe("250.00");
    });

    it("ücretlendirme türünü doğru gösterir", async () => {
        await renderLoadedEditPage();

        expect(
            screen.getByLabelText(/ücretlendirme türü/i),
        ).toHaveValue("PER_DAY");
    });

    it("para birimini doğru gösterir", async () => {
        await renderLoadedEditPage();

        expect(
            screen.getByLabelText(/para birimi/i),
        ).toHaveValue("TRY");
    });

    it("maksimum miktarı forma aktarır", async () => {
        await renderLoadedEditPage();

        expect(quantityInput().value).toBe("2");
    });

    it("aktif ek hizmeti açık switch olarak gösterir", async () => {
        await renderLoadedEditPage();

        expect(
            screen.getByRole("switch"),
        ).toHaveAttribute("aria-checked", "true");
    });

    it("pasif ek hizmeti kapalı switch olarak gösterir", async () => {
        fetchMock.mockResolvedValue({
            ...extraService,
            isActive: false,
        });

        await renderLoadedEditPage();

        expect(
            screen.getByRole("switch"),
        ).toHaveAttribute("aria-checked", "false");
    });

    it("null açıklamayı boş form alanı olarak gösterir", async () => {
        fetchMock.mockResolvedValue({
            ...extraService,
            description: null,
        });

        await renderLoadedEditPage();

        expect(descriptionInput().value).toBe("");
    });

    it("ilk açılışta PATCH isteği göndermez", async () => {
        await renderLoadedEditPage();

        expect(updateMock).not.toHaveBeenCalled();
    });

    it("Vazgeç butonuyla listeye döner", async () => {
        await renderLoadedEditPage();

        fireEvent.click(
            screen.getByRole("button", {
                name: /vazgeç/i,
            }),
        );

        expect(router.push).toHaveBeenCalledWith(
            "/tenant/extra-services",
        );

        expect(updateMock).not.toHaveBeenCalled();
    });
});

describe("TenantExtraServiceEditClient GET errors", () => {
    it("401 GET hatasında session sayfasına yönlendirir", async () => {
        fetchMock.mockRejectedValue(apiError(401));

        renderEditPage();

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
    ])("%s GET hatasında güvenli hata mesajı gösterir", async (status) => {
        fetchMock.mockRejectedValue(apiError(status));

        renderEditPage();

        expect(
            await screen.findByRole("alert"),
        ).toHaveTextContent(
            getExtraServiceErrorMessage(status),
        );

        expect(
            screen.queryByLabelText(/ek hizmet adı/i),
        ).not.toBeInTheDocument();
    });

    it("beklenmeyen GET hata içeriğini göstermez", async () => {
        fetchMock.mockRejectedValue(
            new Error("Sensitive database information"),
        );

        renderEditPage();

        await screen.findByRole("alert");

        expect(
            screen.queryByText("Sensitive database information"),
        ).not.toBeInTheDocument();
    });

    it("Tekrar Dene butonuyla bilgileri yeniden getirir", async () => {
        fetchMock.mockRejectedValueOnce(apiError(502));

        renderEditPage();

        fireEvent.click(
            await screen.findByRole("button", {
                name: /tekrar dene/i,
            }),
        );

        await screen.findByLabelText(/ek hizmet adı/i);

        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(nameInput().value).toBe(extraService.name);
    });
});

describe("TenantExtraServiceEditClient validation", () => {
    it("değişiklik yoksa kaydetme işlemini engeller", async () => {
        await renderLoadedEditPage();

        expect(submitButton()).toBeDisabled();

        submitForm();

        expect(updateMock).not.toHaveBeenCalled();
    });

    it("yalnızca boşluk eklenmesini değişiklik kabul etmez", async () => {
        await renderLoadedEditPage();

        changeName("  GPS Navigasyon  ");

        expect(submitButton()).toBeDisabled();

        submitForm();

        expect(updateMock).not.toHaveBeenCalled();
    });

    it("değişiklik geri alındığında kaydet butonunu kilitler", async () => {
        await renderAndChangeName();

        expect(submitButton()).toBeEnabled();

        changeName(extraService.name);

        expect(submitButton()).toBeDisabled();
    });

    it("boş ek hizmet adıyla PATCH göndermez", async () => {
        await renderLoadedEditPage();

        changeName("");

        submitForm();

        expect(updateMock).not.toHaveBeenCalled();
    });

    it("maksimum uzunluğu aşan adı reddeder", async () => {
        await renderLoadedEditPage();

        changeName("a".repeat(121));

        submitForm();

        expect(updateMock).not.toHaveBeenCalled();
    });

    it("maksimum uzunluğu aşan açıklamayı reddeder", async () => {
        await renderLoadedEditPage();

        fireEvent.change(descriptionInput(), {
            target: { value: "a".repeat(501) },
        });

        submitForm();

        expect(updateMock).not.toHaveBeenCalled();
    });

    it.each([
        "",
        "-100",
        "10.123",
        "10000000000",
    ])("geçersiz fiyatı reddeder: %s", async (price) => {
        await renderLoadedEditPage();

        fireEvent.change(priceInput(), {
            target: { value: price },
        });

        submitForm();

        expect(updateMock).not.toHaveBeenCalled();
    });

    it.each([
        "",
        "0",
        "-1",
        "1.5",
        "2147483648",
    ])("geçersiz maksimum miktarı reddeder: %s", async (maxQuantity) => {
        await renderLoadedEditPage();

        fireEvent.change(quantityInput(), {
            target: { value: maxQuantity },
        });

        submitForm();

        expect(updateMock).not.toHaveBeenCalled();
    });
});

describe("TenantExtraServiceEditClient PATCH submission", () => {
    it("yalnızca değiştirilen adı gönderir", async () => {
        await renderAndChangeName();

        submitForm();

        expect(updateMock).toHaveBeenCalledWith(
            extraService.id,
            {
                name: "Yeni GPS",
            },
            expect.any(AbortSignal),
        );

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalled();
        });
    });

    it("adı trim ederek gönderir", async () => {
        await renderLoadedEditPage();

        changeName("  Yeni GPS  ");

        submitForm();

        expect(updateMock).toHaveBeenCalledWith(
            extraService.id,
            {
                name: "Yeni GPS",
            },
            expect.any(AbortSignal),
        );

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalled();
        });
    });

    it("yalnızca değiştirilen açıklamayı gönderir", async () => {
        await renderLoadedEditPage();

        fireEvent.change(descriptionInput(), {
            target: {
                value: "  Yeni açıklama  ",
            },
        });

        submitForm();

        expect(updateMock).toHaveBeenCalledWith(
            extraService.id,
            {
                description: "Yeni açıklama",
            },
            expect.any(AbortSignal),
        );

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalled();
        });
    });

    it.each([
        "",
        "   ",
    ])("açıklama temizlendiğinde null gönderir: %s", async (description) => {
        await renderLoadedEditPage();

        fireEvent.change(descriptionInput(), {
            target: {
                value: description,
            },
        });

        submitForm();

        expect(updateMock).toHaveBeenCalledWith(
            extraService.id,
            {
                description: null,
            },
            expect.any(AbortSignal),
        );

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalled();
        });
    });

    it("yalnızca değiştirilen ücretlendirme türünü gönderir", async () => {
        await renderLoadedEditPage();

        fireEvent.change(
            screen.getByLabelText(/ücretlendirme türü/i),
            {
                target: { value: "FIXED" },
            },
        );

        submitForm();

        expect(updateMock).toHaveBeenCalledWith(
            extraService.id,
            {
                pricingType: "FIXED",
            },
            expect.any(AbortSignal),
        );

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalled();
        });
    });

    it.each([
        ["300", "300.00"],
        ["300.5", "300.50"],
        ["300.75", "300.75"],
        ["0", "0.00"],
    ])("fiyatı normalize eder: %s → %s", async (price, expectedPrice) => {
        await renderLoadedEditPage();

        fireEvent.change(priceInput(), {
            target: { value: price },
        });

        submitForm();

        expect(updateMock).toHaveBeenCalledWith(
            extraService.id,
            {
                price: expectedPrice,
            },
            expect.any(AbortSignal),
        );

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalled();
        });
    });

    it("eşdeğer fiyat değerini değişiklik kabul etmez", async () => {
        await renderLoadedEditPage();

        fireEvent.change(priceInput(), {
            target: { value: "250" },
        });

        expect(submitButton()).toBeDisabled();
        expect(updateMock).not.toHaveBeenCalled();
    });

    it("yalnızca değiştirilen para birimini gönderir", async () => {
        await renderLoadedEditPage();

        fireEvent.change(
            screen.getByLabelText(/para birimi/i),
            {
                target: { value: "EUR" },
            },
        );

        submitForm();

        expect(updateMock).toHaveBeenCalledWith(
            extraService.id,
            {
                currency: "EUR",
            },
            expect.any(AbortSignal),
        );

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalled();
        });
    });

    it("maksimum miktarı number olarak gönderir", async () => {
        await renderLoadedEditPage();

        fireEvent.change(quantityInput(), {
            target: { value: "5" },
        });

        submitForm();

        expect(updateMock).toHaveBeenCalledWith(
            extraService.id,
            {
                maxQuantity: 5,
            },
            expect.any(AbortSignal),
        );

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalled();
        });
    });

    it("false aktiflik değerini korur", async () => {
        await renderLoadedEditPage();

        fireEvent.click(
            screen.getByRole("switch"),
        );

        submitForm();

        expect(updateMock).toHaveBeenCalledWith(
            extraService.id,
            {
                isActive: false,
            },
            expect.any(AbortSignal),
        );

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalled();
        });
    });

    it("birden fazla değiştirilen alanı birlikte gönderir", async () => {
        await renderAndChangeName();

        fireEvent.change(priceInput(), {
            target: { value: "400" },
        });

        fireEvent.change(quantityInput(), {
            target: { value: "3" },
        });

        fireEvent.click(
            screen.getByRole("switch"),
        );

        submitForm();

        expect(updateMock).toHaveBeenCalledWith(
            extraService.id,
            {
                name: "Yeni GPS",
                price: "400.00",
                maxQuantity: 3,
                isActive: false,
            },
            expect.any(AbortSignal),
        );

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalled();
        });
    });

    it("başarılı güncelleme sonrasında listeye yönlendirir", async () => {
        await renderAndChangeName();

        submitForm();

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalledWith(
                "/tenant/extra-services",
            );
        });
    });

    it("PATCH tamamlanmadan yönlendirme yapmaz", async () => {
        const pending = deferred<ExtraService>();

        updateMock.mockReturnValue(pending.promise);

        await renderAndChangeName();

        submitForm();

        expect(router.replace).not.toHaveBeenCalled();

        await act(async () => {
            pending.resolve({
                ...extraService,
                name: "Yeni GPS",
            });
        });

        expect(router.replace).toHaveBeenCalledWith(
            "/tenant/extra-services",
        );
    });

    it("PATCH devam ederken form alanlarını kilitler", async () => {
        const pending = deferred<ExtraService>();

        updateMock.mockReturnValue(pending.promise);

        await renderAndChangeName();

        submitForm();

        expect(nameInput()).toBeDisabled();
        expect(descriptionInput()).toBeDisabled();
        expect(priceInput()).toBeDisabled();
        expect(quantityInput()).toBeDisabled();

        expect(
            screen.getByRole("switch"),
        ).toBeDisabled();
    });

    it("PATCH devam ederken kaydet butonunu kilitler", async () => {
        const pending = deferred<ExtraService>();

        updateMock.mockReturnValue(pending.promise);

        await renderAndChangeName();

        submitForm();

        expect(
            screen.getByRole("button", {
                name: "Güncelleniyor...",
            }),
        ).toBeDisabled();
    });

    it("PATCH devam ederken tekrar gönderimi engeller", async () => {
        const pending = deferred<ExtraService>();

        updateMock.mockReturnValue(pending.promise);

        await renderAndChangeName();

        const button = submitButton();

        fireEvent.click(button);
        fireEvent.click(button);

        expect(updateMock).toHaveBeenCalledTimes(1);
    });

    it("PATCH devam ederken Vazgeç butonunu kilitler", async () => {
        const pending = deferred<ExtraService>();

        updateMock.mockReturnValue(pending.promise);

        await renderAndChangeName();

        submitForm();

        expect(
            screen.getByRole("button", {
                name: /vazgeç/i,
            }),
        ).toBeDisabled();
    });
});

describe("TenantExtraServiceEditClient PATCH errors", () => {
    it("401 PATCH hatasında session sayfasına yönlendirir", async () => {
        updateMock.mockRejectedValue(apiError(401));

        await renderAndChangeName();

        submitForm();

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
        413,
        415,
    ])("%s PATCH hatasında güvenli mesaj gösterir ve değişiklikleri korur", async (status) => {
        updateMock.mockRejectedValue(apiError(status));

        await renderAndChangeName();

        submitForm();

        expect(
            await screen.findByRole("alert"),
        ).toHaveTextContent(
            getExtraServiceErrorMessage(status),
        );

        expect(nameInput().value).toBe("Yeni GPS");
        expect(submitButton()).toBeEnabled();

        expect(router.replace).not.toHaveBeenCalled();

        expect(
            screen.queryByText("Sensitive backend information"),
        ).not.toBeInTheDocument();
    });

    it("404 PATCH hatasında düzenleme formunu kaldırır", async () => {
        updateMock.mockRejectedValue(apiError(404));

        await renderAndChangeName();

        submitForm();

        await screen.findByRole("alert");

        expect(
            screen.queryByLabelText(/ek hizmet adı/i),
        ).not.toBeInTheDocument();
    });

    it("normal API hatasından sonra yeniden kaydetmeye izin verir", async () => {
        updateMock.mockRejectedValueOnce(apiError(409));

        await renderAndChangeName();

        submitForm();

        await screen.findByRole("alert");

        submitForm();

        await waitFor(() => {
            expect(updateMock).toHaveBeenCalledTimes(2);
        });

        expect(router.replace).toHaveBeenCalledWith(
            "/tenant/extra-services",
        );
    });

    it.each([
        0,
        500,
        502,
        503,
    ])("%s PATCH hatasında bilgilerin yenilenmesini zorunlu kılar", async (status) => {
        updateMock.mockRejectedValue(apiError(status));

        await renderAndChangeName();

        submitForm();

        await screen.findByRole("alert");

        expect(submitButton()).toBeDisabled();

        expect(
            screen.getByRole("button", {
                name: /bilgileri yenile/i,
            }),
        ).toBeEnabled();

        fireEvent.click(submitButton());

        expect(updateMock).toHaveBeenCalledTimes(1);
    });

    it("bilgiler yenilendiğinde güncel backend değerlerini getirir", async () => {
        updateMock.mockRejectedValue(apiError(502));

        await renderAndChangeName();

        submitForm();

        await screen.findByRole("alert");

        fetchMock.mockResolvedValue({
            ...extraService,
            name: "Backend GPS",
            price: "450.00",
        });

        fireEvent.click(
            screen.getByRole("button", {
                name: /bilgileri yenile/i,
            }),
        );

        await waitFor(() => {
            expect(nameInput().value).toBe("Backend GPS");
            expect(priceInput().value).toBe("450.00");
        });

        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(submitButton()).toBeDisabled();
    });

    it("bilgileri yeniledikten sonra yeni değişiklikleri kaydedebilir", async () => {
        updateMock.mockRejectedValueOnce(apiError(502));

        await renderAndChangeName();

        submitForm();

        await screen.findByRole("alert");

        fireEvent.click(
            screen.getByRole("button", {
                name: /bilgileri yenile/i,
            }),
        );

        await waitFor(() => {
            expect(nameInput().value).toBe(extraService.name);
        });

        changeName("Güncel GPS");

        expect(submitButton()).toBeEnabled();

        submitForm();

        await waitFor(() => {
            expect(updateMock).toHaveBeenCalledTimes(2);
        });

        expect(updateMock).toHaveBeenLastCalledWith(
            extraService.id,
            {
                name: "Güncel GPS",
            },
            expect.any(AbortSignal),
        );
    });

    it("beklenmeyen PATCH hata içeriğini kullanıcıya göstermez", async () => {
        updateMock.mockRejectedValue(
            new Error("Sensitive database information"),
        );

        await renderAndChangeName();

        submitForm();

        await screen.findByRole("alert");

        expect(
            screen.queryByText("Sensitive database information"),
        ).not.toBeInTheDocument();

        expect(submitButton()).toBeDisabled();
    });
});

describe("TenantExtraServiceEditClient lifecycle", () => {
    it("sayfadan ayrılırken GET isteğini iptal eder", () => {
        const pending = deferred<ExtraService>();

        fetchMock.mockReturnValue(pending.promise);

        const { unmount } = renderEditPage();

        const signal = fetchMock.mock.calls[0][1];

        expect(signal?.aborted).toBe(false);

        unmount();

        expect(signal?.aborted).toBe(true);
    });

    it("iptal edilen eski GET 401 yanıtıyla yönlendirme yapmaz", async () => {
        const pending = deferred<ExtraService>();

        fetchMock.mockReturnValue(pending.promise);

        const { unmount } = renderEditPage();

        unmount();

        await act(async () => {
            pending.reject(apiError(401));
        });

        expect(router.replace).not.toHaveBeenCalled();
    });

    it("sayfadan ayrılırken PATCH isteğini iptal eder", async () => {
        const pending = deferred<ExtraService>();

        updateMock.mockReturnValue(pending.promise);

        const { unmount } = await renderAndChangeName();

        submitForm();

        const signal = updateMock.mock.calls[0][2];

        expect(signal?.aborted).toBe(false);

        unmount();

        expect(signal?.aborted).toBe(true);
    });

    it("iptal edilen PATCH başarı yanıtıyla yönlendirme yapmaz", async () => {
        const pending = deferred<ExtraService>();

        updateMock.mockReturnValue(pending.promise);

        const { unmount } = await renderAndChangeName();

        submitForm();

        unmount();

        await act(async () => {
            pending.resolve({
                ...extraService,
                name: "Yeni GPS",
            });
        });

        expect(router.replace).not.toHaveBeenCalled();
    });

    it("iptal edilen PATCH 401 yanıtıyla yönlendirme yapmaz", async () => {
        const pending = deferred<ExtraService>();

        updateMock.mockReturnValue(pending.promise);

        const { unmount } = await renderAndChangeName();

        submitForm();

        unmount();

        await act(async () => {
            pending.reject(apiError(401));
        });

        expect(router.replace).not.toHaveBeenCalled();
    });

    it("eski GET yanıtının yeni ek hizmet formunu ezmesini engeller", async () => {
        const oldRequest = deferred<ExtraService>();

        fetchMock.mockReturnValueOnce(oldRequest.promise);

        fetchMock.mockResolvedValueOnce(secondService);

        const { rerender } = renderEditPage();

        rerender(
            <TenantExtraServiceEditClient
                key={secondService.id}
                id={secondService.id}
            />,
        );

        await waitFor(() => {
            expect(nameInput().value).toBe(
                secondService.name,
            );
        });

        await act(async () => {
            oldRequest.resolve(extraService);
        });

        expect(nameInput().value).toBe(
            secondService.name,
        );

        expect(priceInput().value).toBe("500.00");
    });
});