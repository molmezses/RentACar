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
    within,
} from "@testing-library/react";

import type {
    PublicQuoteResponse,
} from "@/types/public-quote";

import QuotePriceSummary from "./QuotePriceSummary";

const quote: PublicQuoteResponse = {
    rentalDays: 3,
    dailyPrice: "1500.00",
    vehicleTotal: "4500.00",
    extrasTotal: "600.00",
    rentalTotal: "5100.00",
    depositAmount: "3000.00",
    currency: "TRY",
    quoteToken: "examplePayload.exampleSignature",
};

function renderSummary(
    overrides: Partial<PublicQuoteResponse> = {},
    isConfirmed = false,
    priceChanged = false,
) {

    const onConfirm = vi.fn();

    render(
        <QuotePriceSummary
            quote={{
                ...quote,
                ...overrides,
            }}
            isConfirmed={isConfirmed}
            priceChanged={priceChanged}
            onConfirm={onConfirm}
        />,
    );

    return {
        onConfirm,
    };
}

function getPriceRow(label: string): HTMLElement {

    const element =
        screen.getByText(label).parentElement;

    if (element === null) {

        throw new Error(
            "Fiyat satırı bulunamadı.",
        );
    }

    return element;
}

afterEach(() => {

    cleanup();
});

describe("QuotePriceSummary", () => {

    it("fiyat özeti başlığını gösterir", () => {

        renderSummary();

        expect(
            screen.getByRole("heading", {
                name: "Fiyat özeti",
            }),
        ).toBeTruthy();
    });

    it("kiralama süresini gösterir", () => {

        renderSummary();

        expect(
            screen.getByText("3 gün"),
        ).toBeTruthy();
    });

    it("günlük araç fiyatını gösterir", () => {

        renderSummary();

        expect(
            getPriceRow(
                "Günlük araç fiyatı",
            ).textContent,
        ).toContain("1.500,00");
    });

    it("araç kiralama bedelini gösterir", () => {

        renderSummary();

        expect(
            getPriceRow(
                "Araç kiralama bedeli",
            ).textContent,
        ).toContain("4.500,00");
    });

    it("ek hizmetlerin toplam fiyatını gösterir", () => {

        renderSummary();

        expect(
            getPriceRow(
                "Ek hizmetler toplamı",
            ).textContent,
        ).toContain("600,00");
    });

    it("backend tarafından hesaplanan toplamı gösterir", () => {

        renderSummary();

        const row = getPriceRow(
            "Toplam kiralama bedeli",
        );

        expect(row.textContent).toContain(
            "5.100,00",
        );

        expect(row.textContent).not.toContain(
            "8.100,00",
        );
    });

    it("depozitoyu kiralama toplamından ayrı gösterir", () => {

        renderSummary();

        expect(
            getPriceRow("Depozito").textContent,
        ).toContain("3.000,00");

        expect(
            screen.getByText(
                "Depozito kiralama toplamına dahil değildir.",
            ),
        ).toBeTruthy();
    });

    it("depozito null olduğunda belirtilmemiş etiketini gösterir", () => {

        renderSummary({
            depositAmount: null,
        });

        expect(
            within(
                getPriceRow("Depozito"),
            ).getByText("Belirtilmemiş"),
        ).toBeTruthy();
    });

    it("sıfır depozito tutarını doğru gösterir", () => {

        renderSummary({
            depositAmount: "0.00",
        });

        const row = getPriceRow("Depozito");

        expect(row.textContent).toContain("0,00");

        expect(row.textContent).not.toContain(
            "Belirtilmemiş",
        );
    });

    it("ek hizmet toplamı sıfır olduğunda doğru gösterir", () => {

        renderSummary({
            extrasTotal: "0.00",
            rentalTotal: "4500.00",
        });

        expect(
            getPriceRow(
                "Ek hizmetler toplamı",
            ).textContent,
        ).toContain("0,00");
    });

    it.each([
        "TRY",
        "USD",
        "EUR",
    ] as const)(
        "%s para birimini doğru gösterir",
        (currency) => {

            renderSummary({ currency });

            expect(
                getPriceRow(
                    "Toplam kiralama bedeli",
                ).textContent,
            ).toContain(currency);
        },
    );

    it("maksimum fiyat değerini doğru biçimlendirir", () => {

        renderSummary({
            rentalDays: 1,
            dailyPrice: "9999999999.99",
            vehicleTotal: "9999999999.99",
            extrasTotal: "0.00",
            rentalTotal: "9999999999.99",
        });

        expect(
            getPriceRow(
                "Toplam kiralama bedeli",
            ).textContent,
        ).toContain("9.999.999.999,99");
    });

    it("müşteri fiyatı onayladığında callback çağırır", () => {

        const { onConfirm } = renderSummary();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Fiyatı onayla",
            }),
        );

        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it("onaylanan fiyatın durumunu gösterir", () => {

        renderSummary({}, true);

        expect(
            screen.getByRole("status").textContent,
        ).toContain(
            "Güncel fiyat teklifini onayladınız.",
        );

        const button =
            screen.getByRole<HTMLButtonElement>(
                "button",
                {
                    name: "Fiyat onaylandı",
                },
            );

        expect(button.disabled).toBe(true);
    });

    it("onaylanmış fiyatın tekrar onaylanmasını engeller", () => {

        const { onConfirm } = renderSummary(
            {},
            true,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Fiyat onaylandı",
            }),
        );

        expect(onConfirm).not.toHaveBeenCalled();
    });

    it("fiyat değiştiğinde yeniden onay uyarısını gösterir", () => {

        renderSummary({}, false, true);

        expect(
            screen.getByRole("status").textContent,
        ).toContain(
            "Fiyat teklifiniz güncellendi.",
        );

        expect(
            screen.getByRole("button", {
                name: "Yeni fiyatı onayla",
            }),
        ).toBeTruthy();
    });

    it("yeni fiyat onayını üst bileşene bildirir", () => {

        const { onConfirm } = renderSummary(
            {},
            false,
            true,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Yeni fiyatı onayla",
            }),
        );

        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it("fiyat yeniden onaylandığında değişiklik uyarısını kaldırır", () => {

        renderSummary({}, true, true);

        expect(
            screen.queryByText(
                /Fiyat teklifiniz güncellendi/,
            ),
        ).toBeNull();
    });

    it("fiyat onayının rezervasyon oluşturmadığını açıklar", () => {

        renderSummary();

        expect(
            screen.getByText(
                /rezervasyonun oluşturulduğu anlamına gelmez/,
            ),
        ).toBeTruthy();
    });

    it("quote token değerini ekranda göstermez", () => {

        const { container } = render(
            <QuotePriceSummary
                quote={quote}
                isConfirmed={false}
                onConfirm={vi.fn()}
            />,
        );

        expect(container.innerHTML).not.toContain(
            quote.quoteToken,
        );
    });

    it("fiyat onay butonu varsayılan form gönderimi oluşturmaz", () => {

        renderSummary();

        const button =
            screen.getByRole<HTMLButtonElement>(
                "button",
                {
                    name: "Fiyatı onayla",
                },
            );

        expect(button.type).toBe("button");
    });
});