// @vitest-environment jsdom

import {
    afterEach,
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
} from "@testing-library/react";

import {
    createInitialCustomerDetails,
} from "@/lib/public-site/booking-state";

import CustomerDetailsForm from "./CustomerDetailsForm";

afterEach(() => {
    cleanup();
});

describe("CustomerDetailsForm", () => {

    it("bütün müşteri form alanlarını gösterir", () => {
        render(
            <CustomerDetailsForm
                values={createInitialCustomerDetails()}
                errors={{}}
                onChange={vi.fn()}
            />,
        );

        expect(screen.getByLabelText("Ad")).toBeTruthy();
        expect(screen.getByLabelText("Soyad")).toBeTruthy();
        expect(screen.getByLabelText("Telefon numarası")).toBeTruthy();
        expect(screen.getByLabelText("E-posta adresi", {
            exact: true,
        })).toBeTruthy();
        expect(screen.getByLabelText("E-posta adresi tekrar")).toBeTruthy();
        expect(screen.getByLabelText("Doğum tarihi")).toBeTruthy();
        expect(screen.getByLabelText("Uçuş numarası (opsiyonel)")).toBeTruthy();
    });

    it("mevcut müşteri form değerlerini gösterir", () => {
        render(
            <CustomerDetailsForm
                values={{
                    firstName: "Ahmet",
                    lastName: "Yılmaz",
                    phone: "+905551112233",
                    email: "ahmet@example.com",
                    emailConfirmation: "ahmet@example.com",
                    dateOfBirth: "1998-05-10",
                    flightNumber: "TK1234",
                }}
                errors={{}}
                onChange={vi.fn()}
            />,
        );

        expect(
            (screen.getByLabelText("Ad") as HTMLInputElement).value,
        ).toBe("Ahmet");

        expect(
            (screen.getByLabelText("Soyad") as HTMLInputElement).value,
        ).toBe("Yılmaz");

        expect(
            (screen.getByLabelText("Telefon numarası") as HTMLInputElement).value,
        ).toBe("+905551112233");

        expect(
            (screen.getByLabelText("Doğum tarihi") as HTMLInputElement).value,
        ).toBe("1998-05-10");

        expect(
            (
                screen.getByLabelText(
                    "Uçuş numarası (opsiyonel)",
                ) as HTMLInputElement
            ).value,
        ).toBe("TK1234");
    });

    it.each([
        ["Ad", "firstName", "Ahmet"],
        ["Soyad", "lastName", "Yılmaz"],
        ["Telefon numarası", "phone", "+905551112233"],
        ["E-posta adresi", "email", "ahmet@example.com"],
        ["E-posta adresi tekrar", "emailConfirmation", "ahmet@example.com"],
        ["Doğum tarihi", "dateOfBirth", "1998-05-10"],
        ["Uçuş numarası (opsiyonel)", "flightNumber", "TK1234"],
    ])(
        "%s alanının değişikliğini üst bileşene bildirir",
        (label, field, value) => {

            const onChange = vi.fn();

            render(
                <CustomerDetailsForm
                    values={createInitialCustomerDetails()}
                    errors={{}}
                    onChange={onChange}
                />,
            );

            fireEvent.change(
                screen.getByLabelText(label, {
                    exact: true,
                }),
                {
                    target: { value },
                },
            );

            expect(onChange).toHaveBeenCalledWith(
                field,
                value,
            );
        },
    );

    it("input odağı kaybettiğinde onBlur fonksiyonunu çağırır", () => {
        const onBlur = vi.fn();

        render(
            <CustomerDetailsForm
                values={createInitialCustomerDetails()}
                errors={{}}
                onChange={vi.fn()}
                onBlur={onBlur}
            />,
        );

        fireEvent.blur(
            screen.getByLabelText("Ad"),
        );

        expect(onBlur).toHaveBeenCalledWith("firstName");
    });

    it("zorunlu alanları doğru şekilde tanımlar", () => {
        render(
            <CustomerDetailsForm
                values={createInitialCustomerDetails()}
                errors={{}}
                onChange={vi.fn()}
            />,
        );

        const labels = [
            "Ad",
            "Soyad",
            "Telefon numarası",
            "E-posta adresi",
            "E-posta adresi tekrar",
            "Doğum tarihi",
        ];

        for (const label of labels) {
            const input = screen.getByLabelText(
                label,
                { exact: true },
            ) as HTMLInputElement;

            expect(input.required).toBe(true);
        }
    });

    it("uçuş numarasını opsiyonel alan olarak tanımlar", () => {
        render(
            <CustomerDetailsForm
                values={createInitialCustomerDetails()}
                errors={{}}
                onChange={vi.fn()}
            />,
        );

        const input = screen.getByLabelText(
            "Uçuş numarası (opsiyonel)",
        ) as HTMLInputElement;

        expect(input.required).toBe(false);
    });

    it("doğum tarihi için date input kullanır", () => {
        render(
            <CustomerDetailsForm
                values={createInitialCustomerDetails()}
                errors={{}}
                onChange={vi.fn()}
            />,
        );

        const input = screen.getByLabelText(
            "Doğum tarihi",
        ) as HTMLInputElement;

        expect(input.type).toBe("date");
    });

    it("telefon ve e-posta için uygun input tiplerini kullanır", () => {
        render(
            <CustomerDetailsForm
                values={createInitialCustomerDetails()}
                errors={{}}
                onChange={vi.fn()}
            />,
        );

        expect(
            (
                screen.getByLabelText(
                    "Telefon numarası",
                ) as HTMLInputElement
            ).type,
        ).toBe("tel");

        expect(
            (
                screen.getByLabelText(
                    "E-posta adresi",
                    { exact: true },
                ) as HTMLInputElement
            ).type,
        ).toBe("email");
    });

    it("maksimum karakter sınırlarını uygular", () => {
        render(
            <CustomerDetailsForm
                values={createInitialCustomerDetails()}
                errors={{}}
                onChange={vi.fn()}
            />,
        );

        expect(
            (screen.getByLabelText("Ad") as HTMLInputElement).maxLength,
        ).toBe(100);

        expect(
            (screen.getByLabelText("Soyad") as HTMLInputElement).maxLength,
        ).toBe(100);

        expect(
            (
                screen.getByLabelText(
                    "E-posta adresi",
                    { exact: true },
                ) as HTMLInputElement
            ).maxLength,
        ).toBe(254);

        expect(
            (
                screen.getByLabelText(
                    "Uçuş numarası (opsiyonel)",
                ) as HTMLInputElement
            ).maxLength,
        ).toBe(32);
    });

    it("alan hatasını gösterir ve input ile ilişkilendirir", () => {
        render(
            <CustomerDetailsForm
                values={createInitialCustomerDetails()}
                errors={{
                    email: "Geçerli bir e-posta adresi giriniz.",
                }}
                onChange={vi.fn()}
            />,
        );

        const input = screen.getByLabelText(
            "E-posta adresi",
            { exact: true },
        );

        const error = screen.getByText(
            "Geçerli bir e-posta adresi giriniz.",
        );

        expect(
            input.getAttribute("aria-invalid"),
        ).toBe("true");

        expect(
            input.getAttribute("aria-describedby"),
        ).toBe(error.id);
    });

    it("yardım ve hata mesajını aynı input ile ilişkilendirir", () => {
        render(
            <CustomerDetailsForm
                values={createInitialCustomerDetails()}
                errors={{
                    phone: "Geçersiz telefon numarası.",
                }}
                onChange={vi.fn()}
            />,
        );

        const input = screen.getByLabelText(
            "Telefon numarası",
        );

        const help = screen.getByText(
            "Telefon numaranızı ülke koduyla birlikte giriniz.",
        );

        const error = screen.getByText(
            "Geçersiz telefon numarası.",
        );

        expect(
            input.getAttribute("aria-describedby"),
        ).toBe(`${help.id} ${error.id}`);
    });

    it("hata olmayan alanı geçersiz olarak işaretlemez", () => {
        render(
            <CustomerDetailsForm
                values={createInitialCustomerDetails()}
                errors={{}}
                onChange={vi.fn()}
            />,
        );

        const input = screen.getByLabelText("Ad");

        expect(
            input.getAttribute("aria-invalid"),
        ).toBe("false");
    });

    it("kişisel bilgilerin kullanım amacını açıklar", () => {
        render(
            <CustomerDetailsForm
                values={createInitialCustomerDetails()}
                errors={{}}
                onChange={vi.fn()}
            />,
        );

        expect(
            screen.getByText("Bilgilerinizin kullanımı"),
        ).toBeTruthy();

        expect(
            screen.getByText(
                "Bu adımda rezervasyon talebiniz henüz gönderilmez.",
            ),
        ).toBeTruthy();
    });

    it("varsayılan HTML form gönderimi oluşturmaz", () => {
        render(
            <CustomerDetailsForm
                values={createInitialCustomerDetails()}
                errors={{}}
                onChange={vi.fn()}
            />,
        );

        const input = screen.getByLabelText(
            "Ad",
        ) as HTMLInputElement;

        expect(input.form).toBeNull();
    });
});