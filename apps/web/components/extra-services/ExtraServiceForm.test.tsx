// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";

import {
    cleanup,
    fireEvent,
    render,
    screen,
} from "@testing-library/react";

import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import type {
    ExtraServiceFormValues,
} from "@/types/extra-service";

import ExtraServiceForm from "./ExtraServiceForm";

const initialValues: ExtraServiceFormValues = {
    name: "GPS",
    description: "Navigasyon cihazı",
    pricingType: "PER_DAY",
    price: "250.00",
    currency: "TRY",
    maxQuantity: "2",
    isActive: true,
};

function renderForm(
    props: Partial<
        React.ComponentProps<typeof ExtraServiceForm>
    > = {},
) {
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    const onValuesChange = vi.fn();

    const result = render(
        <ExtraServiceForm
            onSubmit={onSubmit}
            onCancel={onCancel}
            onValuesChange={onValuesChange}
            {...props}
        />,
    );

    return {
        ...result,
        onSubmit,
        onCancel,
        onValuesChange,
    };
}

function submitForm() {
    const button = screen.getByRole(
        "button",
        { name: "Kaydet" },
    );

    const form = button.closest("form");

    if (!form) {
        throw new Error("Form bulunamadı.");
    }

    fireEvent.submit(form);
}

afterEach(() => {
    cleanup();
});

describe("ExtraServiceForm initial state", () => {
    it("form bölümlerini gösterir", () => {
        renderForm();

        expect(
            screen.getByRole("heading", {
                name: "Genel Bilgiler",
            }),
        ).toBeInTheDocument();

        expect(
            screen.getByRole("heading", {
                name: "Ücretlendirme",
            }),
        ).toBeInTheDocument();

        expect(
            screen.getByRole("heading", {
                name: "Hizmet Ayarları",
            }),
        ).toBeInTheDocument();
    });

    it("varsayılan form alanlarını doğru gösterir", () => {
        renderForm();

        expect(
            screen.getByLabelText(/ek hizmet adı/i),
        ).toHaveValue("");

        expect(
            screen.getByLabelText(/fiyat/i),
        ).toHaveValue("");

        expect(
            screen.getByLabelText(/maksimum miktar/i),
        ).toHaveValue("1");
    });

    it("varsayılan ücretlendirme türünü PER_DAY olarak gösterir", () => {
        renderForm();

        expect(
            screen.getByLabelText(
                /ücretlendirme türü/i,
            ),
        ).toHaveValue("PER_DAY");
    });

    it("varsayılan para birimini TRY olarak gösterir", () => {
        renderForm();

        expect(
            screen.getByLabelText(/para birimi/i),
        ).toHaveValue("TRY");
    });

    it("varsayılan aktiflik switch'ini açık gösterir", () => {
        renderForm();

        expect(
            screen.getByRole("switch", {
                name: "Aktif hizmet",
            }),
        ).toHaveAttribute(
            "aria-checked",
            "true",
        );
    });

    it("düzenleme ekranından gelen bilgileri gösterir", () => {
        renderForm({ initialValues });

        expect(
            screen.getByLabelText(/ek hizmet adı/i),
        ).toHaveValue("GPS");

        expect(
            screen.getByLabelText(/^açıklama$/i),
        ).toHaveValue("Navigasyon cihazı");

        expect(
            screen.getByLabelText(/fiyat/i),
        ).toHaveValue("250.00");

        expect(
            screen.getByLabelText(/maksimum miktar/i),
        ).toHaveValue("2");
    });

    it("pasif hizmeti kapalı switch olarak gösterir", () => {
        renderForm({
            initialValues: {
                ...initialValues,
                isActive: false,
            },
        });

        expect(
            screen.getByRole("switch"),
        ).toHaveAttribute(
            "aria-checked",
            "false",
        );
    });
});

describe("ExtraServiceForm field interactions", () => {
    it("ek hizmet adını günceller", () => {
        const { onValuesChange } =
            renderForm({ initialValues });

        fireEvent.change(
            screen.getByLabelText(/ek hizmet adı/i),
            {
                target: {
                    value: "Bebek Koltuğu",
                },
            },
        );

        expect(onValuesChange)
            .toHaveBeenLastCalledWith({
                ...initialValues,
                name: "Bebek Koltuğu",
            });
    });

    it.each([
        "PER_DAY",
        "FIXED",
    ] as const)(
        "%s ücretlendirme türünü seçebilir",
        (pricingType) => {
            renderForm({
                initialValues: {
                    ...initialValues,
                    pricingType:
                        pricingType === "PER_DAY"
                            ? "FIXED"
                            : "PER_DAY",
                },
            });

            const select =
                screen.getByLabelText(
                    /ücretlendirme türü/i,
                );

            fireEvent.change(select, {
                target: {
                    value: pricingType,
                },
            });

            expect(select)
                .toHaveValue(pricingType);
        },
    );

    it.each([
        "TRY",
        "USD",
        "EUR",
    ] as const)(
        "%s para birimini seçebilir",
        (currency) => {
            const { onValuesChange } =
                renderForm({
                    initialValues: {
                        ...initialValues,
                        currency:
                            currency === "TRY"
                                ? "USD"
                                : "TRY",
                    },
                });

            fireEvent.change(
                screen.getByLabelText(/para birimi/i),
                {
                    target: {
                        value: currency,
                    },
                },
            );

            expect(onValuesChange)
                .toHaveBeenLastCalledWith(
                    expect.objectContaining({
                        currency,
                    }),
                );
        },
    );

    it("fiyat değerini string olarak korur", () => {
        const { onValuesChange } =
            renderForm({ initialValues });

        fireEvent.change(
            screen.getByLabelText(/fiyat/i),
            {
                target: {
                    value: "9999999999.99",
                },
            },
        );

        expect(onValuesChange)
            .toHaveBeenLastCalledWith(
                expect.objectContaining({
                    price: "9999999999.99",
                }),
            );
    });

    it("maksimum miktar değerini günceller", () => {
        const { onValuesChange } =
            renderForm({ initialValues });

        fireEvent.change(
            screen.getByLabelText(
                /maksimum miktar/i,
            ),
            {
                target: {
                    value: "5",
                },
            },
        );

        expect(onValuesChange)
            .toHaveBeenLastCalledWith(
                expect.objectContaining({
                    maxQuantity: "5",
                }),
            );
    });

    it("aktiflik switch'ini değiştirir", () => {
        const { onValuesChange } =
            renderForm({ initialValues });

        const activeSwitch =
            screen.getByRole("switch");

        fireEvent.click(activeSwitch);

        expect(activeSwitch)
            .toHaveAttribute(
                "aria-checked",
                "false",
            );

        expect(onValuesChange)
            .toHaveBeenLastCalledWith(
                expect.objectContaining({
                    isActive: false,
                }),
            );
    });

    it("pasif hizmet uyarısını gösterir", () => {
        renderForm({
            initialValues: {
                ...initialValues,
                isActive: false,
            },
        });

        expect(
            screen.getByText(
                "Pasif hizmetler yeni rezervasyonlarda seçilemez.",
            ),
        ).toBeInTheDocument();
    });

    it("hizmet aktif edildiğinde pasiflik uyarısını kaldırır", () => {
        renderForm({
            initialValues: {
                ...initialValues,
                isActive: false,
            },
        });

        fireEvent.click(
            screen.getByRole("switch"),
        );

        expect(
            screen.queryByText(
                "Pasif hizmetler yeni rezervasyonlarda seçilemez.",
            ),
        ).not.toBeInTheDocument();
    });
});

describe("ExtraServiceForm validation", () => {
    it("boş formun gönderilmesini engeller", () => {
        const { onSubmit } = renderForm();

        submitForm();

        expect(onSubmit)
            .not.toHaveBeenCalled();
    });

    it.each([
        "",
        " ",
        "   ",
    ])(
        "geçersiz ek hizmet adını reddeder: %j",
        (name) => {
            const { onSubmit } =
                renderForm({
                    initialValues: {
                        ...initialValues,
                        name,
                    },
                });

            submitForm();

            expect(onSubmit)
                .not.toHaveBeenCalled();

            expect(
                screen.getByLabelText(/ek hizmet adı/i),
            ).toHaveAttribute(
                "aria-invalid",
                "true",
            );
        },
    );

    it.each([
        "",
        "-1",
        "250.001",
        "250,50",
        "10000000000",
        "1e3",
    ])(
        "geçersiz fiyatla submit işlemini engeller: %j",
        (price) => {
            const { onSubmit } =
                renderForm({
                    initialValues: {
                        ...initialValues,
                        price,
                    },
                });

            submitForm();

            expect(onSubmit)
                .not.toHaveBeenCalled();

            expect(
                screen.getByLabelText(/fiyat/i),
            ).toHaveAttribute(
                "aria-invalid",
                "true",
            );
        },
    );

    it.each([
        "",
        "0",
        "-1",
        "1.5",
        "2147483648",
    ])(
        "geçersiz miktarla submit işlemini engeller: %j",
        (maxQuantity) => {
            const { onSubmit } =
                renderForm({
                    initialValues: {
                        ...initialValues,
                        maxQuantity,
                    },
                });

            submitForm();

            expect(onSubmit)
                .not.toHaveBeenCalled();

            expect(
                screen.getByLabelText(
                    /maksimum miktar/i,
                ),
            ).toHaveAttribute(
                "aria-invalid",
                "true",
            );
        },
    );

    it("ilk hatalı alana odaklanır", () => {
        renderForm();

        submitForm();

        expect(
            screen.getByLabelText(/ek hizmet adı/i),
        ).toHaveFocus();
    });

    it("alan düzenlendiğinde ilgili hatayı temizler", () => {
        renderForm({
            initialValues: {
                ...initialValues,
                name: "",
            },
        });

        submitForm();

        const input =
            screen.getByLabelText(
                /ek hizmet adı/i,
            );

        expect(input).toHaveAttribute(
            "aria-invalid",
            "true",
        );

        fireEvent.change(input, {
            target: {
                value: "GPS",
            },
        });

        expect(input).toHaveAttribute(
            "aria-invalid",
            "false",
        );
    });
});

describe("ExtraServiceForm submission", () => {
    it("geçerli form değerlerini parent'a gönderir", () => {
        const { onSubmit } =
            renderForm({ initialValues });

        submitForm();

        expect(onSubmit)
            .toHaveBeenCalledWith(initialValues);

        expect(onSubmit)
            .toHaveBeenCalledTimes(1);
    });

    it("form değerlerini normalize etmeden parent'a gönderir", () => {
        const values = {
            ...initialValues,
            name: "  GPS  ",
            price: "250",
        };

        const { onSubmit } =
            renderForm({
                initialValues: values,
            });

        submitForm();

        expect(onSubmit)
            .toHaveBeenCalledWith(values);
    });

    it("sıfır fiyatlı hizmet oluşturulmasına izin verir", () => {
        const values = {
            ...initialValues,
            price: "0",
        };

        const { onSubmit } =
            renderForm({
                initialValues: values,
            });

        submitForm();

        expect(onSubmit)
            .toHaveBeenCalledWith(values);
    });

    it("Vazgeç butonu onCancel fonksiyonunu çağırır", () => {
        const { onCancel } = renderForm();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Vazgeç",
            }),
        );

        expect(onCancel)
            .toHaveBeenCalledTimes(1);
    });

    it("özel submitLabel değerini gösterir", () => {
        renderForm({
            submitLabel: "Ek Hizmeti Oluştur",
        });

        expect(
            screen.getByRole("button", {
                name: "Ek Hizmeti Oluştur",
            }),
        ).toBeInTheDocument();
    });
});

describe("ExtraServiceForm submitting state", () => {
    it("istek sırasında form alanlarını kilitler", () => {
        renderForm({
            initialValues,
            isSubmitting: true,
        });

        expect(
            screen.getByLabelText(/ek hizmet adı/i),
        ).toBeDisabled();

        expect(
            screen.getByLabelText(/fiyat/i),
        ).toBeDisabled();

        expect(
            screen.getByLabelText(/para birimi/i),
        ).toBeDisabled();

        expect(
            screen.getByRole("switch"),
        ).toBeDisabled();

        expect(
            screen.getByRole("button", {
                name: "Vazgeç",
            }),
        ).toBeDisabled();
    });

    it("istek sırasında özel yüklenme metnini gösterir", () => {
        renderForm({
            isSubmitting: true,
            submittingLabel: "Oluşturuluyor...",
        });

        expect(
            screen.getByRole("button", {
                name: "Oluşturuluyor...",
            }),
        ).toBeDisabled();
    });

    it("istek sırasında doğrudan submit işlemini engeller", () => {
        const { container, onSubmit } =
            renderForm({
                initialValues,
                isSubmitting: true,
            });

        fireEvent.submit(
            container.querySelector("form")!,
        );

        expect(onSubmit)
            .not.toHaveBeenCalled();
    });

    it("submitDisabled durumunda kaydetmeyi engeller", () => {
        const { onSubmit } =
            renderForm({
                initialValues,
                submitDisabled: true,
            });

        expect(
            screen.getByRole("button", {
                name: "Kaydet",
            }),
        ).toBeDisabled();

        submitForm();

        expect(onSubmit)
            .not.toHaveBeenCalled();
    });

    it("submitDisabled durumunda form alanlarını açık bırakır", () => {
        renderForm({
            initialValues,
            submitDisabled: true,
        });

        expect(
            screen.getByLabelText(/ek hizmet adı/i),
        ).toBeEnabled();

        expect(
            screen.getByRole("button", {
                name: "Vazgeç",
            }),
        ).toBeEnabled();
    });
});

describe("ExtraServiceForm server errors", () => {
    it("parent'tan gelen hata mesajını gösterir", () => {
        renderForm({
            errorMessage:
                "Ek hizmet oluşturulamadı.",
        });

        expect(
            screen.getByRole("alert"),
        ).toHaveTextContent(
            "Ek hizmet oluşturulamadı.",
        );
    });

    it("hata mesajı yoksa alert göstermez", () => {
        renderForm({
            errorMessage: null,
        });

        expect(
            screen.queryByRole("alert"),
        ).not.toBeInTheDocument();
    });
});