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

import type {
    PublicExtraService,
} from "@/types/public-catalog";

import PublicExtraServices from "./PublicExtraServices";

const services: PublicExtraService[] = [
    {
        id: "baby-seat",
        name: "Bebek Koltuğu",
        description: "Çocuk yolcular için.",
        pricingType: "PER_DAY",
        price: "200.00",
        currency: "TRY",
        maxQuantity: 3,
    },
    {
        id: "gps",
        name: "Navigasyon",
        description: null,
        pricingType: "FIXED",
        price: "300.00",
        currency: "TRY",
        maxQuantity: 5,
    },
    {
        id: "extra-driver",
        name: "Ek Sürücü",
        description: null,
        pricingType: "PER_DAY",
        price: "15.00",
        currency: "EUR",
        maxQuantity: 2,
    },
];

afterEach(() => {
    cleanup();
});

describe("PublicExtraServices", () => {

    it("araçla uyumlu para birimindeki hizmetleri gösterir", () => {
        render(
            <PublicExtraServices
                services={services}
                currency="TRY"
                selections={[]}
                onChange={vi.fn()}
            />,
        );

        expect(screen.getByText("Bebek Koltuğu")).toBeTruthy();
        expect(screen.getByText("Navigasyon")).toBeTruthy();
        expect(screen.queryByText("Ek Sürücü")).toBeNull();
    });

    it("hizmet açıklamasını gösterir", () => {
        render(
            <PublicExtraServices
                services={services}
                currency="TRY"
                selections={[]}
                onChange={vi.fn()}
            />,
        );

        expect(
            screen.getByText("Çocuk yolcular için."),
        ).toBeTruthy();
    });

    it("günlük ve sabit ücretlendirme türünü gösterir", () => {
        render(
            <PublicExtraServices
                services={services}
                currency="TRY"
                selections={[]}
                onChange={vi.fn()}
            />,
        );

        expect(screen.getByText("Günlük / adet")).toBeTruthy();
        expect(screen.getByText("Sabit / adet")).toBeTruthy();
    });

    it("hizmetin birim fiyatını gösterir", () => {
        render(
            <PublicExtraServices
                services={services}
                currency="TRY"
                selections={[]}
                onChange={vi.fn()}
            />,
        );

        expect(screen.getByText(/200,00/)).toBeTruthy();
        expect(screen.getByText(/300,00/)).toBeTruthy();
    });

    it("hizmet seçildiğinde başlangıç miktarı 1 olarak bildirir", () => {
        const onChange = vi.fn();

        render(
            <PublicExtraServices
                services={services}
                currency="TRY"
                selections={[]}
                onChange={onChange}
            />,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Bebek Koltuğu seçimi",
            }),
        );

        expect(onChange).toHaveBeenCalledWith([
            {
                extraServiceId: "baby-seat",
                quantity: 1,
            },
        ]);
    });

    it("mevcut hizmet seçimlerini koruyarak yeni hizmet ekler", () => {
        const onChange = vi.fn();

        render(
            <PublicExtraServices
                services={services}
                currency="TRY"
                selections={[
                    {
                        extraServiceId: "baby-seat",
                        quantity: 2,
                    },
                ]}
                onChange={onChange}
            />,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Navigasyon seçimi",
            }),
        );

        expect(onChange).toHaveBeenCalledWith([
            {
                extraServiceId: "baby-seat",
                quantity: 2,
            },
            {
                extraServiceId: "gps",
                quantity: 1,
            },
        ]);
    });

    it("seçilen hizmetin mevcut miktarını gösterir", () => {
        render(
            <PublicExtraServices
                services={services}
                currency="TRY"
                selections={[
                    {
                        extraServiceId: "baby-seat",
                        quantity: 2,
                    },
                ]}
                onChange={vi.fn()}
            />,
        );

        expect(screen.getByText("Adet: 2")).toBeTruthy();

        expect(
            screen.getByRole("button", {
                name: "Bebek Koltuğu seçimi",
            }).getAttribute("aria-pressed"),
        ).toBe("true");
    });

    it("seçili hizmeti kaldırır", () => {
        const onChange = vi.fn();

        render(
            <PublicExtraServices
                services={services}
                currency="TRY"
                selections={[
                    {
                        extraServiceId: "baby-seat",
                        quantity: 2,
                    },
                    {
                        extraServiceId: "gps",
                        quantity: 1,
                    },
                ]}
                onChange={onChange}
            />,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Bebek Koltuğu seçimi",
            }),
        );

        expect(onChange).toHaveBeenCalledWith([
            {
                extraServiceId: "gps",
                quantity: 1,
            },
        ]);
    });

    it("hizmet miktarını artırır", () => {
        const onChange = vi.fn();

        render(
            <PublicExtraServices
                services={services}
                currency="TRY"
                selections={[
                    {
                        extraServiceId: "baby-seat",
                        quantity: 1,
                    },
                ]}
                onChange={onChange}
            />,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Bebek Koltuğu adedini artır",
            }),
        );

        expect(onChange).toHaveBeenCalledWith([
            {
                extraServiceId: "baby-seat",
                quantity: 2,
            },
        ]);
    });

    it("hizmet miktarını azaltır", () => {
        const onChange = vi.fn();

        render(
            <PublicExtraServices
                services={services}
                currency="TRY"
                selections={[
                    {
                        extraServiceId: "baby-seat",
                        quantity: 2,
                    },
                ]}
                onChange={onChange}
            />,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Bebek Koltuğu adedini azalt",
            }),
        );

        expect(onChange).toHaveBeenCalledWith([
            {
                extraServiceId: "baby-seat",
                quantity: 1,
            },
        ]);
    });

    it("minimum adede ulaşıldığında azaltmayı engeller", () => {
        const onChange = vi.fn();

        render(
            <PublicExtraServices
                services={services}
                currency="TRY"
                selections={[
                    {
                        extraServiceId: "baby-seat",
                        quantity: 1,
                    },
                ]}
                onChange={onChange}
            />,
        );

        const button = screen.getByRole("button", {
            name: "Bebek Koltuğu adedini azalt",
        }) as HTMLButtonElement;

        expect(button.disabled).toBe(true);

        fireEvent.click(button);

        expect(onChange).not.toHaveBeenCalled();
    });

    it("maksimum adede ulaşıldığında artırmayı engeller", () => {
        const onChange = vi.fn();

        render(
            <PublicExtraServices
                services={services}
                currency="TRY"
                selections={[
                    {
                        extraServiceId: "baby-seat",
                        quantity: 3,
                    },
                ]}
                onChange={onChange}
            />,
        );

        const button = screen.getByRole("button", {
            name: "Bebek Koltuğu adedini artır",
        }) as HTMLButtonElement;

        expect(button.disabled).toBe(true);

        fireEvent.click(button);

        expect(onChange).not.toHaveBeenCalled();
    });

    it("katalog sınırı daha büyük olsa bile 1000 adedi aşmaz", () => {
        render(
            <PublicExtraServices
                services={[
                    {
                        ...services[0],
                        maxQuantity: 1500,
                    },
                ]}
                currency="TRY"
                selections={[
                    {
                        extraServiceId: "baby-seat",
                        quantity: 1000,
                    },
                ]}
                onChange={vi.fn()}
            />,
        );

        const button = screen.getByRole("button", {
            name: "Bebek Koltuğu adedini artır",
        }) as HTMLButtonElement;

        expect(button.disabled).toBe(true);

        expect(
            screen.getByText("En fazla 1000 adet"),
        ).toBeTruthy();
    });

    it("uyumlu hizmet olmadığında boş liste mesajı gösterir", () => {
        render(
            <PublicExtraServices
                services={services}
                currency="USD"
                selections={[]}
                onChange={vi.fn()}
            />,
        );

        expect(
            screen.getByText(/Bu araç için uygun ek hizmet bulunmuyor/),
        ).toBeTruthy();
    });

    it("20 farklı hizmet seçildiğinde yeni seçim yapılmasını engeller", () => {
        const catalog = Array.from(
            { length: 21 },
            (_, index) => ({
                ...services[0],
                id: `service-${index}`,
                name: `Hizmet ${index}`,
            }),
        );

        const selections = catalog.slice(0, 20).map(
            (service) => ({
                extraServiceId: service.id,
                quantity: 1,
            }),
        );

        const onChange = vi.fn();

        render(
            <PublicExtraServices
                services={catalog}
                currency="TRY"
                selections={selections}
                onChange={onChange}
            />,
        );

        const button = screen.getByRole("button", {
            name: "Hizmet 20 seçimi",
        }) as HTMLButtonElement;

        expect(button.disabled).toBe(true);

        fireEvent.click(button);

        expect(onChange).not.toHaveBeenCalled();

        expect(screen.getByRole("status")).toBeTruthy();
    });

    it("geçersiz seçimler için erişilebilir hata gösterir", () => {
        render(
            <PublicExtraServices
                services={services}
                currency="TRY"
                selections={[
                    {
                        extraServiceId: "deleted-service",
                        quantity: 1,
                    },
                ]}
                onChange={vi.fn()}
            />,
        );

        expect(screen.getByRole("alert").textContent).toContain(
            "Seçilen ek hizmet artık kullanılamıyor.",
        );
    });

    it("geçersiz seçimlerin temizlenmesine izin verir", () => {
        const onChange = vi.fn();

        render(
            <PublicExtraServices
                services={services}
                currency="TRY"
                selections={[
                    {
                        extraServiceId: "deleted-service",
                        quantity: 1,
                    },
                ]}
                onChange={onChange}
            />,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Ek hizmet seçimlerini temizle",
            }),
        );

        expect(onChange).toHaveBeenCalledWith([]);
    });
});