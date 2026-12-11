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
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";

import type {
    LocationFormValues,
} from "@/types/location";

import {
    DEFAULT_LOCATION_FORM_VALUES,
} from "@/lib/locations/form-utils";

import {
    LOCATION_NAME_MAX_LENGTH,
    LOCATION_ADDRESS_MAX_LENGTH,
    LOCATION_TYPE_LABELS,
} from "@/lib/locations/constants";

import LocationForm from "./LocationForm";

const onSubmit = vi.fn<
    (values: LocationFormValues) => Promise<void>
>();

const onCancel = vi.fn();

const initialValues: LocationFormValues = {
    ...DEFAULT_LOCATION_FORM_VALUES,
};

const existingValues: LocationFormValues = {
    name: "Merkez Ofis",
    type: "BRANCH",
    address: "Kırşehir, Türkiye",
    isActive: false,
    allowsPickup: true,
    allowsReturn: false,
};

type FormProps = React.ComponentProps<
    typeof LocationForm
>;

function renderForm(
    overrides: Partial<FormProps> = {},
) {
    return render(
        <LocationForm
            initialValues={initialValues}
            onSubmit={onSubmit}
            onCancel={onCancel}
            {...overrides}
        />,
    );
}

function getNameInput(): HTMLInputElement {
    return screen.getByRole<HTMLInputElement>(
        "textbox",
        { name: /Lokasyon adı/ },
    );
}

function getTypeInput(): HTMLSelectElement {
    return screen.getByRole<HTMLSelectElement>(
        "combobox",
        { name: /Lokasyon türü/ },
    );
}

function getAddressInput(): HTMLTextAreaElement {
    return screen.getByRole<HTMLTextAreaElement>(
        "textbox",
        { name: /Adres/ },
    );
}

function getActiveSwitch(): HTMLInputElement {
    return screen.getByRole<HTMLInputElement>(
        "switch",
        { name: /Aktif lokasyon/ },
    );
}

function getPickupSwitch(): HTMLInputElement {
    return screen.getByRole<HTMLInputElement>(
        "switch",
        { name: /Araç teslim alma/ },
    );
}

function getReturnSwitch(): HTMLInputElement {
    return screen.getByRole<HTMLInputElement>(
        "switch",
        { name: /Araç iade etme/ },
    );
}

function getSubmitButton(): HTMLButtonElement {
    return screen.getByRole<HTMLButtonElement>(
        "button",
        { name: "Kaydet" },
    );
}

beforeEach(() => {
    vi.resetAllMocks();

    onSubmit.mockResolvedValue(undefined);
});

afterEach(() => {
    cleanup();
});

describe("LocationForm initial values", () => {
    it("genel bilgiler ve lokasyon ayarları bölümlerini gösterir", () => {
        renderForm();

        expect(
            screen.getByRole("heading", {
                name: "Genel bilgiler",
            }),
        ).toBeTruthy();

        expect(
            screen.getByRole("heading", {
                name: "Lokasyon ayarları",
            }),
        ).toBeTruthy();
    });

    it("varsayılan lokasyon adını boş gösterir", () => {
        renderForm();

        expect(getNameInput().value).toBe("");
    });

    it("varsayılan lokasyon türünü BRANCH olarak gösterir", () => {
        renderForm();

        expect(getTypeInput().value).toBe("BRANCH");
    });

    it("varsayılan adresi boş gösterir", () => {
        renderForm();

        expect(getAddressInput().value).toBe("");
    });

    it("varsayılan boolean alanları açık gösterir", () => {
        renderForm();

        expect(getActiveSwitch().checked).toBe(true);

        expect(getPickupSwitch().checked).toBe(true);

        expect(getReturnSwitch().checked).toBe(true);
    });

    it("düzenleme ekranından gelen mevcut değerleri gösterir", () => {
        renderForm({
            initialValues: existingValues,
        });

        expect(getNameInput().value)
            .toBe(existingValues.name);

        expect(getTypeInput().value)
            .toBe(existingValues.type);

        expect(getAddressInput().value)
            .toBe(existingValues.address);

        expect(getActiveSwitch().checked)
            .toBe(false);

        expect(getPickupSwitch().checked)
            .toBe(true);

        expect(getReturnSwitch().checked)
            .toBe(false);
    });

    it("dört lokasyon türünü Türkçe etiketleriyle gösterir", () => {
        renderForm();

        const options = Array.from(
            getTypeInput().options,
        );

        expect(
            options.map((option) => ({
                value: option.value,
                label: option.textContent,
            })),
        ).toEqual(
            Object.entries(
                LOCATION_TYPE_LABELS,
            ).map(([value, label]) => ({
                value,
                label,
            })),
        );
    });

    it("zorunlu alanları required olarak işaretler", () => {
        renderForm();

        expect(getNameInput().required).toBe(true);

        expect(getTypeInput().required).toBe(true);

        expect(getAddressInput().required).toBe(false);
    });
});

describe("LocationForm validation", () => {
    it("boş lokasyon adıyla submit işlemini engeller", () => {
        renderForm();

        fireEvent.click(getSubmitButton());

        expect(
            screen.getByText(
                "Lokasyon adı zorunludur.",
            ),
        ).toBeTruthy();

        expect(onSubmit).not.toHaveBeenCalled();
    });

    it.each([" ", "   ", "\t"])(
        "yalnızca boşluktan oluşan lokasyon adını reddeder: %j",
        (name) => {
            renderForm();

            fireEvent.change(getNameInput(), {
                target: { value: name },
            });

            fireEvent.click(getSubmitButton());

            expect(
                screen.getByText(
                    "Lokasyon adı zorunludur.",
                ),
            ).toBeTruthy();

            expect(onSubmit).not.toHaveBeenCalled();
        },
    );

    it("geçersiz alanı aria-invalid ile işaretler", () => {
        renderForm();

        fireEvent.click(getSubmitButton());

        expect(
            getNameInput().getAttribute(
                "aria-invalid",
            ),
        ).toBe("true");
    });

    it("doğrulama hatasında ilk hatalı alana odaklanır", () => {
        renderForm();

        fireEvent.click(getSubmitButton());

        expect(document.activeElement)
            .toBe(getNameInput());
    });

    it("maksimum uzunluğu aşan lokasyon adını reddeder", () => {
        renderForm();

        fireEvent.change(getNameInput(), {
            target: {
                value: "a".repeat(
                    LOCATION_NAME_MAX_LENGTH + 1,
                ),
            },
        });

        fireEvent.click(getSubmitButton());

        expect(
            screen.getByText(
                "Lokasyon adı en fazla 120 karakter olabilir.",
            ),
        ).toBeTruthy();

        expect(onSubmit).not.toHaveBeenCalled();
    });

    it("maksimum uzunluktaki lokasyon adını kabul eder", async () => {
        renderForm();

        const name = "a".repeat(
            LOCATION_NAME_MAX_LENGTH,
        );

        fireEvent.change(getNameInput(), {
            target: { value: name },
        });

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(onSubmit)
                .toHaveBeenCalledWith({
                    ...initialValues,
                    name,
                });
        });
    });

    it("maksimum uzunluğu aşan adresi reddeder", () => {
        renderForm();

        fireEvent.change(getNameInput(), {
            target: {
                value: "Merkez Ofis",
            },
        });

        fireEvent.change(getAddressInput(), {
            target: {
                value: "a".repeat(
                    LOCATION_ADDRESS_MAX_LENGTH + 1,
                ),
            },
        });

        fireEvent.click(getSubmitButton());

        expect(
            screen.getByText(
                "Adres en fazla 500 karakter olabilir.",
            ),
        ).toBeTruthy();

        expect(onSubmit).not.toHaveBeenCalled();
    });

    it("adres doğrulama hatasında adres alanına odaklanır", () => {
        renderForm();

        fireEvent.change(getNameInput(), {
            target: {
                value: "Merkez Ofis",
            },
        });

        fireEvent.change(getAddressInput(), {
            target: {
                value: "a".repeat(
                    LOCATION_ADDRESS_MAX_LENGTH + 1,
                ),
            },
        });

        fireEvent.click(getSubmitButton());

        expect(document.activeElement)
            .toBe(getAddressInput());
    });

    it("maksimum uzunluktaki adresi kabul eder", async () => {
        renderForm();

        const address = "a".repeat(
            LOCATION_ADDRESS_MAX_LENGTH,
        );

        fireEvent.change(getNameInput(), {
            target: {
                value: "Merkez Ofis",
            },
        });

        fireEvent.change(getAddressInput(), {
            target: { value: address },
        });

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(onSubmit)
                .toHaveBeenCalledWith({
                    ...initialValues,
                    name: "Merkez Ofis",
                    address,
                });
        });
    });

    it("adres boş olduğunda submit işlemine izin verir", async () => {
        renderForm();

        fireEvent.change(getNameInput(), {
            target: {
                value: "Merkez Ofis",
            },
        });

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(onSubmit)
                .toHaveBeenCalledWith({
                    ...initialValues,
                    name: "Merkez Ofis",
                    address: "",
                });
        });
    });

    it("hatalı alan düzenlendiğinde ilgili hata mesajını temizler", () => {
        renderForm();

        fireEvent.click(getSubmitButton());

        expect(
            screen.getByText(
                "Lokasyon adı zorunludur.",
            ),
        ).toBeTruthy();

        fireEvent.change(getNameInput(), {
            target: {
                value: "Merkez Ofis",
            },
        });

        expect(
            screen.queryByText(
                "Lokasyon adı zorunludur.",
            ),
        ).toBeNull();

        expect(
            getNameInput().getAttribute(
                "aria-invalid",
            ),
        ).toBe("false");
    });

    it("bir alan düzenlendiğinde diğer alanın hatasını korur", () => {
        renderForm();

        fireEvent.change(getAddressInput(), {
            target: {
                value: "a".repeat(
                    LOCATION_ADDRESS_MAX_LENGTH + 1,
                ),
            },
        });

        fireEvent.click(getSubmitButton());

        fireEvent.change(getNameInput(), {
            target: {
                value: "Merkez Ofis",
            },
        });

        expect(
            screen.queryByText(
                "Lokasyon adı zorunludur.",
            ),
        ).toBeNull();

        expect(
            screen.getByText(
                "Adres en fazla 500 karakter olabilir.",
            ),
        ).toBeTruthy();
    });

    it("hata mesajını aria-describedby ile alana bağlar", () => {
        renderForm();

        fireEvent.click(getSubmitButton());

        const input = getNameInput();

        const errorElement = screen.getByText(
            "Lokasyon adı zorunludur.",
        );

        expect(
            input.getAttribute(
                "aria-describedby",
            )?.split(" "),
        ).toContain(errorElement.id);
    });
});

describe("LocationForm field interactions", () => {
    it("lokasyon adı değişikliğini form değerine aktarır", () => {
        renderForm();

        fireEvent.change(getNameInput(), {
            target: {
                value: "Ankara Ofis",
            },
        });

        expect(getNameInput().value)
            .toBe("Ankara Ofis");
    });

    it.each([
        "BRANCH",
        "AIRPORT",
        "HOTEL",
        "OTHER",
    ] as const)(
        "%s lokasyon türünün seçilmesini destekler",
        (type) => {
            renderForm();

            fireEvent.change(getTypeInput(), {
                target: {
                    value: type,
                },
            });

            expect(getTypeInput().value)
                .toBe(type);
        },
    );

    it("adres değişikliğini form değerine aktarır", () => {
        renderForm();

        fireEvent.change(getAddressInput(), {
            target: {
                value: "Ankara, Türkiye",
            },
        });

        expect(getAddressInput().value)
            .toBe("Ankara, Türkiye");
    });

    it("aktiflik switch değerini değiştirebilir", () => {
        renderForm();

        fireEvent.click(getActiveSwitch());

        expect(getActiveSwitch().checked)
            .toBe(false);

        fireEvent.click(getActiveSwitch());

        expect(getActiveSwitch().checked)
            .toBe(true);
    });

    it("teslim alma iznini değiştirebilir", () => {
        renderForm();

        fireEvent.click(getPickupSwitch());

        expect(getPickupSwitch().checked)
            .toBe(false);
    });

    it("iade iznini değiştirebilir", () => {
        renderForm();

        fireEvent.click(getReturnSwitch());

        expect(getReturnSwitch().checked)
            .toBe(false);
    });

    it("pasif lokasyon uyarısını gösterir", () => {
        renderForm();

        fireEvent.click(getActiveSwitch());

        expect(
            screen.getByText(
                /Pasif lokasyonlar yeni rezervasyonlarda/,
            ),
        ).toBeTruthy();
    });

    it("lokasyon tekrar aktif edildiğinde pasiflik uyarısını kaldırır", () => {
        renderForm();

        fireEvent.click(getActiveSwitch());

        fireEvent.click(getActiveSwitch());

        expect(
            screen.queryByText(
                /Pasif lokasyonlar yeni rezervasyonlarda/,
            ),
        ).toBeNull();
    });

    it("iki teslim izni de kapatıldığında uyarı gösterir", () => {
        renderForm();

        fireEvent.click(getPickupSwitch());

        fireEvent.click(getReturnSwitch());

        expect(
            screen.getByText(
                /Bu lokasyon aktif olsa da/,
            ),
        ).toBeTruthy();
    });

    it("izinlerden biri yeniden açıldığında ilgili uyarıyı kaldırır", () => {
        renderForm();

        fireEvent.click(getPickupSwitch());

        fireEvent.click(getReturnSwitch());

        fireEvent.click(getPickupSwitch());

        expect(
            screen.queryByText(
                /Bu lokasyon aktif olsa da/,
            ),
        ).toBeNull();
    });

    it("lokasyon adı karakter sayısını gösterir", () => {
        renderForm();

        fireEvent.change(getNameInput(), {
            target: {
                value: "Merkez",
            },
        });

        expect(
            screen.getByText("6/120"),
        ).toBeTruthy();
    });

    it("adres karakter sayısını gösterir", () => {
        renderForm();

        fireEvent.change(getAddressInput(), {
            target: {
                value: "Ankara",
            },
        });

        expect(
            screen.getByText("6/500"),
        ).toBeTruthy();
    });

    it("karakter sayımında baştaki ve sondaki boşlukları dahil etmez", () => {
        renderForm();

        fireEvent.change(getNameInput(), {
            target: {
                value: "  Merkez  ",
            },
        });

        expect(
            screen.getByText("6/120"),
        ).toBeTruthy();
    });

    it("form değerleri değiştiğinde initialValues nesnesini değiştirmez", () => {
        const original = {
            ...existingValues,
        };

        renderForm({
            initialValues: existingValues,
        });

        fireEvent.change(getNameInput(), {
            target: {
                value: "Yeni Ofis",
            },
        });

        fireEvent.click(getActiveSwitch());

        expect(existingValues).toEqual(original);
    });
});

describe("LocationForm submit", () => {
    it("geçerli form değerlerini onSubmit fonksiyonuna gönderir", async () => {
        renderForm();

        fireEvent.change(getNameInput(), {
            target: {
                value: "Havalimanı Ofisi",
            },
        });

        fireEvent.change(getTypeInput(), {
            target: {
                value: "AIRPORT",
            },
        });

        fireEvent.change(getAddressInput(), {
            target: {
                value: "Ankara, Türkiye",
            },
        });

        fireEvent.click(getActiveSwitch());

        fireEvent.click(getReturnSwitch());

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(onSubmit)
                .toHaveBeenCalledExactlyOnceWith({
                    name: "Havalimanı Ofisi",
                    type: "AIRPORT",
                    address: "Ankara, Türkiye",
                    isActive: false,
                    allowsPickup: true,
                    allowsReturn: false,
                });
        });
    });

    it("iki teslim izni de false olduğunda submit işlemine izin verir", async () => {
        renderForm();

        fireEvent.change(getNameInput(), {
            target: {
                value: "Merkez Ofis",
            },
        });

        fireEvent.click(getPickupSwitch());

        fireEvent.click(getReturnSwitch());

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(onSubmit)
                .toHaveBeenCalledWith({
                    ...initialValues,
                    name: "Merkez Ofis",
                    allowsPickup: false,
                    allowsReturn: false,
                });
        });
    });

    it("form değerlerini trim işlemi uygulamadan parent component'e aktarır", async () => {
        renderForm();

        fireEvent.change(getNameInput(), {
            target: {
                value: "  Merkez Ofis  ",
            },
        });

        fireEvent.change(getAddressInput(), {
            target: {
                value: "  Ankara  ",
            },
        });

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(onSubmit)
                .toHaveBeenCalledWith({
                    ...initialValues,
                    name: "  Merkez Ofis  ",
                    address: "  Ankara  ",
                });
        });
    });

    it("özel submitLabel değerini gösterir", () => {
        renderForm({
            submitLabel: "Lokasyon oluştur",
        });

        expect(
            screen.getByRole("button", {
                name: "Lokasyon oluştur",
            }),
        ).toBeTruthy();
    });

    it("Vazgeç butonuna basıldığında onCancel fonksiyonunu çağırır", () => {
        renderForm();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Vazgeç",
            }),
        );

        expect(onCancel)
            .toHaveBeenCalledTimes(1);

        expect(onSubmit)
            .not.toHaveBeenCalled();
    });

    it("submit işleminde onCancel fonksiyonunu çağırmaz", async () => {
        renderForm({
            initialValues: existingValues,
        });

        fireEvent.click(getSubmitButton());

        await waitFor(() => {
            expect(onSubmit)
                .toHaveBeenCalledTimes(1);
        });

        expect(onCancel)
            .not.toHaveBeenCalled();
    });
});

describe("LocationForm submitting state", () => {
    it("gönderim sırasında bütün form alanlarını kilitler", () => {
        renderForm({
            isSubmitting: true,
        });

        expect(getNameInput().disabled)
            .toBe(true);

        expect(getTypeInput().disabled)
            .toBe(true);

        expect(getAddressInput().disabled)
            .toBe(true);

        expect(getActiveSwitch().disabled)
            .toBe(true);

        expect(getPickupSwitch().disabled)
            .toBe(true);

        expect(getReturnSwitch().disabled)
            .toBe(true);
    });

    it("gönderim sırasında Vazgeç butonunu kilitler", () => {
        renderForm({
            isSubmitting: true,
        });

        const button =
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: "Vazgeç" },
            );

        expect(button.disabled).toBe(true);

        fireEvent.click(button);

        expect(onCancel)
            .not.toHaveBeenCalled();
    });

    it("gönderim sırasında submit butonunu kilitler", () => {
        renderForm({
            isSubmitting: true,
        });

        const button =
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: "Kaydediliyor..." },
            );

        expect(button.disabled).toBe(true);

        fireEvent.click(button);

        expect(onSubmit)
            .not.toHaveBeenCalled();
    });

    it("özel submittingLabel değerini gösterir", () => {
        renderForm({
            isSubmitting: true,
            submittingLabel:
                "Lokasyon oluşturuluyor...",
        });

        expect(
            screen.getByRole("button", {
                name: "Lokasyon oluşturuluyor...",
            }),
        ).toBeTruthy();
    });

    it("gönderim sırasında aria-busy değerini true yapar", () => {
        const { container } = renderForm({
            isSubmitting: true,
        });

        expect(
            container.querySelector("form")
                ?.getAttribute("aria-busy"),
        ).toBe("true");
    });

    it("gönderim yokken aria-busy değerini false yapar", () => {
        const { container } = renderForm();

        expect(
            container.querySelector("form")
                ?.getAttribute("aria-busy"),
        ).toBe("false");
    });

    it("isSubmitting durumunda doğrudan submit eventini de engeller", () => {
        const { container } = renderForm({
            initialValues: existingValues,
            isSubmitting: true,
        });

        fireEvent.submit(
            container.querySelector("form")!,
        );

        expect(onSubmit)
            .not.toHaveBeenCalled();
    });

    it("submitDisabled durumunda submit butonunu kilitler", () => {
        renderForm({
            submitDisabled: true,
        });

        expect(getSubmitButton().disabled)
            .toBe(true);
    });

    it("submitDisabled durumunda doğrudan submit eventini engeller", () => {
        const { container } = renderForm({
            initialValues: existingValues,
            submitDisabled: true,
        });

        fireEvent.submit(
            container.querySelector("form")!,
        );

        expect(onSubmit)
            .not.toHaveBeenCalled();
    });

    it("submitDisabled durumunda form alanlarını düzenlenebilir bırakır", () => {
        renderForm({
            submitDisabled: true,
        });

        expect(getNameInput().disabled)
            .toBe(false);

        expect(getTypeInput().disabled)
            .toBe(false);

        expect(getAddressInput().disabled)
            .toBe(false);
    });

    it("submitDisabled durumunda Vazgeç butonunu açık bırakır", () => {
        renderForm({
            submitDisabled: true,
        });

        fireEvent.click(
            screen.getByRole("button", {
                name: "Vazgeç",
            }),
        );

        expect(onCancel)
            .toHaveBeenCalledTimes(1);
    });
});

describe("LocationForm server errors", () => {
    it("parent component'ten gelen hata mesajını gösterir", () => {
        renderForm({
            errorMessage:
                "Bu işlemi gerçekleştirme yetkiniz bulunmuyor.",
        });

        expect(
            screen.getByRole("alert").textContent,
        ).toBe(
            "Bu işlemi gerçekleştirme yetkiniz bulunmuyor.",
        );
    });

    it("errorMessage null olduğunda hata alanı göstermez", () => {
        renderForm({
            errorMessage: null,
        });

        expect(
            screen.queryByRole("alert"),
        ).toBeNull();
    });

    it("server hatası oluştuğunda form değerlerini korur", () => {
        const { rerender } = renderForm();

        fireEvent.change(getNameInput(), {
            target: {
                value: "Ankara Ofis",
            },
        });

        fireEvent.change(getAddressInput(), {
            target: {
                value: "Ankara, Türkiye",
            },
        });

        fireEvent.click(getActiveSwitch());

        rerender(
            <LocationForm
                initialValues={initialValues}
                onSubmit={onSubmit}
                onCancel={onCancel}
                errorMessage="Lokasyon oluşturulamadı."
            />,
        );

        expect(getNameInput().value)
            .toBe("Ankara Ofis");

        expect(getAddressInput().value)
            .toBe("Ankara, Türkiye");

        expect(getActiveSwitch().checked)
            .toBe(false);

        expect(
            screen.getByRole("alert").textContent,
        ).toBe("Lokasyon oluşturulamadı.");
    });

    it("parent component hata mesajını temizlediğinde uyarıyı kaldırır", () => {
        const { rerender } = renderForm({
            errorMessage: "Lokasyon oluşturulamadı.",
        });

        expect(
            screen.getByRole("alert"),
        ).toBeTruthy();

        rerender(
            <LocationForm
                initialValues={initialValues}
                onSubmit={onSubmit}
                onCancel={onCancel}
                errorMessage={null}
            />,
        );

        expect(
            screen.queryByRole("alert"),
        ).toBeNull();
    });
});