// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";

import { Activity } from "react";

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
    createExtraService,
} from "@/lib/extra-services/api";

import {
    ExtraServiceApiError,
    getExtraServiceErrorMessage,
} from "@/lib/extra-services/error-utils";

import TenantExtraServiceCreateClient
    from "./extra-service-create-client";

const router = vi.hoisted(() => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => router,
}));

vi.mock("@/lib/extra-services/api", () => ({
    createExtraService: vi.fn(),
}));

const createMock = vi.mocked(createExtraService);

const extraService: ExtraService = {
    id: "service-123",
    name: "GPS Navigasyon",
    description: null,
    pricingType: "PER_DAY",
    price: "250.00",
    currency: "TRY",
    maxQuantity: 1,
    isActive: true,
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-01-01T10:00:00.000Z",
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
        "Internal backend information",
        status,
    );
}

beforeEach(() => {
    vi.resetAllMocks();

    createMock.mockResolvedValue(extraService);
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
        name: "Ek Hizmeti Oluştur",
    });
}

function fillValidForm() {
    fireEvent.change(nameInput(), {
        target: { value: "GPS Navigasyon" },
    });

    fireEvent.change(priceInput(), {
        target: { value: "250" },
    });
}

function renderCreatePage() {
    return render(
        <TenantExtraServiceCreateClient />,
    );
}

function renderAndFillForm() {
    const result = renderCreatePage();

    fillValidForm();

    return result;
}

function submitForm() {
    fireEvent.click(submitButton());
}

describe("TenantExtraServiceCreateClient initial state", () => {
    it("oluşturma ekranının başlığını gösterir", () => {
        renderCreatePage();

        expect(
            screen.getByRole("heading", {
                name: "Yeni Ek Hizmet",
            }),
        ).toBeInTheDocument();
    });

    it("boş form alanlarını gösterir", () => {
        renderCreatePage();

        expect(nameInput().value).toBe("");
        expect(descriptionInput().value).toBe("");
        expect(priceInput().value).toBe("");
    });

    it("varsayılan ücretlendirme türünü PER_DAY olarak gösterir", () => {
        renderCreatePage();

        expect(
            screen.getByLabelText(/ücretlendirme türü/i),
        ).toHaveValue("PER_DAY");
    });

    it("varsayılan para birimini TRY olarak gösterir", () => {
        renderCreatePage();

        expect(
            screen.getByLabelText(/para birimi/i),
        ).toHaveValue("TRY");
    });

    it("varsayılan maksimum miktarı 1 olarak gösterir", () => {
        renderCreatePage();

        expect(quantityInput().value).toBe("1");
    });

    it("aktiflik switch değerini açık gösterir", () => {
        renderCreatePage();

        expect(
            screen.getByRole("switch"),
        ).toHaveAttribute("aria-checked", "true");
    });

    it("ilk açılışta POST isteği göndermez", () => {
        renderCreatePage();

        expect(createMock).not.toHaveBeenCalled();
    });

    it("Vazgeç butonuyla listeye yönlendirir", () => {
        renderCreatePage();

        fireEvent.click(
            screen.getByRole("button", {
                name: /vazgeç/i,
            }),
        );

        expect(router.push).toHaveBeenCalledWith(
            "/tenant/extra-services",
        );

        expect(createMock).not.toHaveBeenCalled();
    });

    it("geri dönüş butonuyla listeye yönlendirir", () => {
        renderCreatePage();

        fireEvent.click(
            screen.getByRole("button", {
                name: /ek hizmetlere dön/i,
            }),
        );

        expect(router.push).toHaveBeenCalledWith(
            "/tenant/extra-services",
        );
    });
});

describe("TenantExtraServiceCreateClient validation", () => {
    it("boş formla API isteği göndermez", () => {
        renderCreatePage();

        submitForm();

        expect(createMock).not.toHaveBeenCalled();
    });

    it("yalnızca boşluktan oluşan adı reddeder", () => {
        renderAndFillForm();

        fireEvent.change(nameInput(), {
            target: { value: "   " },
        });

        submitForm();

        expect(createMock).not.toHaveBeenCalled();
    });

    it("maksimum uzunluğu aşan adı reddeder", () => {
        renderAndFillForm();

        fireEvent.change(nameInput(), {
            target: { value: "a".repeat(121) },
        });

        submitForm();

        expect(createMock).not.toHaveBeenCalled();
    });

    it("maksimum uzunluğu aşan açıklamayı reddeder", () => {
        renderAndFillForm();

        fireEvent.change(descriptionInput(), {
            target: { value: "a".repeat(501) },
        });

        submitForm();

        expect(createMock).not.toHaveBeenCalled();
    });

    it.each([
        "",
        "-100",
        "12.345",
        "10000000000",
    ])("geçersiz fiyatla POST göndermez: %s", (price) => {
        renderAndFillForm();

        fireEvent.change(priceInput(), {
            target: { value: price },
        });

        submitForm();

        expect(createMock).not.toHaveBeenCalled();
    });

    it.each([
        "",
        "0",
        "-1",
        "1.5",
        "2147483648",
    ])("geçersiz miktarla POST göndermez: %s", (maxQuantity) => {
        renderAndFillForm();

        fireEvent.change(quantityInput(), {
            target: { value: maxQuantity },
        });

        submitForm();

        expect(createMock).not.toHaveBeenCalled();
    });
});

describe("TenantExtraServiceCreateClient submission", () => {
    it("geçerli form değerlerini API'ye gönderir", async () => {
        renderAndFillForm();

        submitForm();

        expect(createMock).toHaveBeenCalledWith(
            {
                name: "GPS Navigasyon",
                description: null,
                pricingType: "PER_DAY",
                price: "250.00",
                currency: "TRY",
                maxQuantity: 1,
                isActive: true,
            },
            expect.any(AbortSignal),
        );

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalled();
        });
    });

    it("adı ve açıklamayı trim ederek gönderir", async () => {
        renderAndFillForm();

        fireEvent.change(nameInput(), {
            target: { value: "  GPS Navigasyon  " },
        });

        fireEvent.change(descriptionInput(), {
            target: { value: "  Navigasyon cihazı  " },
        });

        submitForm();

        expect(createMock).toHaveBeenCalledWith(
            expect.objectContaining({
                name: "GPS Navigasyon",
                description: "Navigasyon cihazı",
            }),
            expect.any(AbortSignal),
        );

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalled();
        });
    });

    it("boşluktan oluşan açıklamayı null gönderir", async () => {
        renderAndFillForm();

        fireEvent.change(descriptionInput(), {
            target: { value: "   " },
        });

        submitForm();

        expect(createMock).toHaveBeenCalledWith(
            expect.objectContaining({
                description: null,
            }),
            expect.any(AbortSignal),
        );

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalled();
        });
    });

    it.each([
        ["250", "250.00"],
        ["250.5", "250.50"],
        ["250.75", "250.75"],
        ["0", "0.00"],
    ])(
        "%s fiyatını %s olarak gönderir",
        async (price, expectedPrice) => {
            renderAndFillForm();

            fireEvent.change(priceInput(), {
                target: { value: price },
            });

            submitForm();

            expect(createMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    price: expectedPrice,
                }),
                expect.any(AbortSignal),
            );

            await waitFor(() => {
                expect(router.replace).toHaveBeenCalled();
            });
        },
    );

    it("FIXED ücretlendirme türünü API'ye gönderir", async () => {
        renderAndFillForm();

        fireEvent.change(
            screen.getByLabelText(/ücretlendirme türü/i),
            {
                target: { value: "FIXED" },
            },
        );

        submitForm();

        expect(createMock).toHaveBeenCalledWith(
            expect.objectContaining({
                pricingType: "FIXED",
            }),
            expect.any(AbortSignal),
        );

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalled();
        });
    });

    it.each([
        "TRY",
        "USD",
        "EUR",
    ])("para birimini doğru gönderir: %s", async (currency) => {
        renderAndFillForm();

        fireEvent.change(
            screen.getByLabelText(/para birimi/i),
            {
                target: { value: currency },
            },
        );

        submitForm();

        expect(createMock).toHaveBeenCalledWith(
            expect.objectContaining({
                currency,
            }),
            expect.any(AbortSignal),
        );

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalled();
        });
    });

    it("maksimum miktarı number olarak gönderir", async () => {
        renderAndFillForm();

        fireEvent.change(quantityInput(), {
            target: { value: "5" },
        });

        submitForm();

        expect(createMock).toHaveBeenCalledWith(
            expect.objectContaining({
                maxQuantity: 5,
            }),
            expect.any(AbortSignal),
        );

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalled();
        });
    });

    it("false aktiflik değerini korur", async () => {
        renderAndFillForm();

        fireEvent.click(
            screen.getByRole("switch"),
        );

        submitForm();

        expect(createMock).toHaveBeenCalledWith(
            expect.objectContaining({
                isActive: false,
            }),
            expect.any(AbortSignal),
        );

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalled();
        });
    });

    it("başarılı kayıt sonrasında listeye yönlendirir", async () => {
        renderAndFillForm();

        submitForm();

        await waitFor(() => {
            expect(router.replace).toHaveBeenCalledWith(
                "/tenant/extra-services",
            );
        });
    });

    it("POST sonucu gelmeden yönlendirme yapmaz", async () => {
        const pending = deferred<ExtraService>();

        createMock.mockReturnValue(pending.promise);

        renderAndFillForm();

        submitForm();

        expect(router.replace).not.toHaveBeenCalled();

        await act(async () => {
            pending.resolve(extraService);
        });

        expect(router.replace).toHaveBeenCalledWith(
            "/tenant/extra-services",
        );
    });

    it("başarılı kayıt sonrasında form alanlarını sıfırlar", async () => {
        renderAndFillForm();

        submitForm();

        await waitFor(() => {
            expect(nameInput().value).toBe("");
            expect(priceInput().value).toBe("");
        });

        expect(quantityInput().value).toBe("1");
    });

    it("POST devam ederken form alanlarını kilitler", () => {
        const pending = deferred<ExtraService>();

        createMock.mockReturnValue(pending.promise);

        renderAndFillForm();

        submitForm();

        expect(nameInput()).toBeDisabled();
        expect(descriptionInput()).toBeDisabled();
        expect(priceInput()).toBeDisabled();
        expect(quantityInput()).toBeDisabled();

        expect(
            screen.getByRole("switch"),
        ).toBeDisabled();
    });

    it("POST devam ederken oluşturma butonunu kilitler", () => {
        const pending = deferred<ExtraService>();

        createMock.mockReturnValue(pending.promise);

        renderAndFillForm();

        submitForm();

        expect(
            screen.getByRole("button", {
                name: "Oluşturuluyor...",
            }),
        ).toBeDisabled();
    });

    it("POST devam ederken tekrar gönderimi engeller", () => {
        const pending = deferred<ExtraService>();

        createMock.mockReturnValue(pending.promise);

        renderAndFillForm();

        const button = submitButton();

        fireEvent.click(button);
        fireEvent.click(button);

        expect(createMock).toHaveBeenCalledTimes(1);
    });

    it("POST devam ederken Vazgeç butonunu kilitler", () => {
        const pending = deferred<ExtraService>();

        createMock.mockReturnValue(pending.promise);

        renderAndFillForm();

        submitForm();

        expect(
            screen.getByRole("button", {
                name: /vazgeç/i,
            }),
        ).toBeDisabled();
    });

    it("POST devam ederken geri dönüş butonunu kilitler", () => {
        const pending = deferred<ExtraService>();

        createMock.mockReturnValue(pending.promise);

        renderAndFillForm();

        submitForm();

        expect(
            screen.getByRole("button", {
                name: /ek hizmetlere dön/i,
            }),
        ).toBeDisabled();
    });
});

describe("TenantExtraServiceCreateClient error handling", () => {
    it("401 hatasında session sayfasına yönlendirir", async () => {
        createMock.mockRejectedValue(apiError(401));

        renderAndFillForm();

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
        404,
        409,
        413,
        415,
    ])("%s hatasında güvenli mesaj gösterir ve formu korur", async (status) => {
        createMock.mockRejectedValue(apiError(status));

        renderAndFillForm();

        submitForm();

        expect(
            await screen.findByRole("alert"),
        ).toHaveTextContent(
            getExtraServiceErrorMessage(status),
        );

        expect(nameInput().value).toBe("GPS Navigasyon");
        expect(priceInput().value).toBe("250");

        expect(submitButton()).toBeEnabled();

        expect(
            screen.queryByText("Internal backend information"),
        ).not.toBeInTheDocument();

        expect(router.replace).not.toHaveBeenCalled();
    });

    it("normal API hatasından sonra yeniden kayıt yapabilir", async () => {
        createMock.mockRejectedValueOnce(apiError(409));

        renderAndFillForm();

        submitForm();

        await screen.findByRole("alert");

        submitForm();

        await waitFor(() => {
            expect(createMock).toHaveBeenCalledTimes(2);
        });

        expect(router.replace).toHaveBeenCalledWith(
            "/tenant/extra-services",
        );
    });

    it("form düzenlendiğinde normal API hatasını temizler", async () => {
        createMock.mockRejectedValue(apiError(400));

        renderAndFillForm();

        submitForm();

        await screen.findByRole("alert");

        fireEvent.change(nameInput(), {
            target: { value: "Yeni GPS" },
        });

        expect(
            screen.queryByRole("alert"),
        ).not.toBeInTheDocument();
    });

    it.each([
        0,
        500,
        502,
        503,
    ])("%s hatasında sonucu belirsiz kabul eder ve yeniden kaydı engeller", async (status) => {
        createMock.mockRejectedValue(apiError(status));

        renderAndFillForm();

        submitForm();

        expect(
            await screen.findByRole("alert"),
        ).toHaveTextContent(
            "Ek hizmetin oluşturulup oluşturulmadığı doğrulanamadı.",
        );

        expect(submitButton()).toBeDisabled();

        fireEvent.click(submitButton());

        expect(createMock).toHaveBeenCalledTimes(1);
        expect(router.replace).not.toHaveBeenCalled();
    });

    it("sonucu belirsiz işlemde form düzenlense bile uyarıyı korur", async () => {
        createMock.mockRejectedValue(apiError(502));

        renderAndFillForm();

        submitForm();

        await screen.findByRole("alert");

        fireEvent.change(nameInput(), {
            target: { value: "Yeni GPS" },
        });

        expect(
            screen.getByRole("alert"),
        ).toHaveTextContent(
            "Ek hizmetin oluşturulup oluşturulmadığı doğrulanamadı.",
        );

        expect(submitButton()).toBeDisabled();
    });

    it("sonucu belirsiz işlemde listeye dönmeye izin verir", async () => {
        createMock.mockRejectedValue(apiError(502));

        renderAndFillForm();

        submitForm();

        await screen.findByRole("alert");

        fireEvent.click(
            screen.getByRole("button", {
                name: /vazgeç/i,
            }),
        );

        expect(router.push).toHaveBeenCalledWith(
            "/tenant/extra-services",
        );
    });

    it("beklenmeyen hata içeriğini kullanıcıya göstermez", async () => {
        createMock.mockRejectedValue(
            new Error("Sensitive backend information"),
        );

        renderAndFillForm();

        submitForm();

        expect(
            await screen.findByRole("alert"),
        ).toHaveTextContent(
            "Beklenmeyen bir hata oluştu.",
        );

        expect(
            screen.queryByText("Sensitive backend information"),
        ).not.toBeInTheDocument();

        expect(submitButton()).toBeDisabled();
    });
});

describe("TenantExtraServiceCreateClient lifecycle", () => {
    it("sayfadan ayrılırken devam eden POST isteğini iptal eder", () => {
        const pending = deferred<ExtraService>();

        createMock.mockReturnValue(pending.promise);

        const { unmount } = renderAndFillForm();

        submitForm();

        const signal = createMock.mock.calls[0][1];

        expect(signal?.aborted).toBe(false);

        unmount();

        expect(signal?.aborted).toBe(true);
    });

    it("iptal edilen eski başarı yanıtıyla yönlendirme yapmaz", async () => {
        const pending = deferred<ExtraService>();

        createMock.mockReturnValue(pending.promise);

        const { unmount } = renderAndFillForm();

        submitForm();

        unmount();

        await act(async () => {
            pending.resolve(extraService);
        });

        expect(router.replace).not.toHaveBeenCalled();
    });

    it("iptal edilen eski POST 401 hatasıyla yönlendirme yapmaz", async () => {
        const pending = deferred<ExtraService>();

        createMock.mockReturnValue(pending.promise);

        const { unmount } = renderAndFillForm();

        submitForm();

        unmount();

        await act(async () => {
            pending.reject(apiError(401));
        });

        expect(router.replace).not.toHaveBeenCalled();
    });

    it("Activity yeniden açıldığında eski formu temizler", async () => {
        const { rerender } = render(
            <Activity mode="visible">
                <TenantExtraServiceCreateClient />
            </Activity>,
        );

        fillValidForm();

        rerender(
            <Activity mode="hidden">
                <TenantExtraServiceCreateClient />
            </Activity>,
        );

        rerender(
            <Activity mode="visible">
                <TenantExtraServiceCreateClient />
            </Activity>,
        );

        await waitFor(() => {
            expect(nameInput().value).toBe("");
            expect(priceInput().value).toBe("");
        });

        expect(submitButton()).toBeEnabled();

        expect(
            screen.queryByRole("alert"),
        ).not.toBeInTheDocument();
    });

    it("Activity gizlendiğinde devam eden POST isteğini iptal eder", () => {
        const pending = deferred<ExtraService>();

        createMock.mockReturnValue(pending.promise);

        const { rerender } = render(
            <Activity mode="visible">
                <TenantExtraServiceCreateClient />
            </Activity>,
        );

        fillValidForm();

        submitForm();

        const signal = createMock.mock.calls[0][1];

        rerender(
            <Activity mode="hidden">
                <TenantExtraServiceCreateClient />
            </Activity>,
        );

        expect(signal?.aborted).toBe(true);
    });

    it("kesintiye uğrayan POST sonrasında yeniden açıldığında uyarı gösterir", async () => {
        const pending = deferred<ExtraService>();

        createMock.mockReturnValue(pending.promise);

        const { rerender } = render(
            <Activity mode="visible">
                <TenantExtraServiceCreateClient />
            </Activity>,
        );

        fillValidForm();

        submitForm();

        rerender(
            <Activity mode="hidden">
                <TenantExtraServiceCreateClient />
            </Activity>,
        );

        rerender(
            <Activity mode="visible">
                <TenantExtraServiceCreateClient />
            </Activity>,
        );

        expect(
            await screen.findByRole("alert"),
        ).toHaveTextContent(
            "Önceki kayıt işleminin sonucu doğrulanamadı.",
        );

        expect(submitButton()).toBeDisabled();
        expect(router.replace).not.toHaveBeenCalled();
    });
});