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
    ExtraService,
} from "@/types/extra-service";

import ExtraServiceCard from "./ExtraServiceCard";

const extraService: ExtraService = {
    id: "service-123",
    name: "GPS",
    description: "Navigasyon cihazı",
    pricingType: "PER_DAY",
    price: "250.00",
    currency: "TRY",
    maxQuantity: 2,
    isActive: true,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
};

function renderCard(
    props: Partial<
        React.ComponentProps<typeof ExtraServiceCard>
    > = {},
) {
    const onEdit = vi.fn();
    const onToggleStatus = vi.fn();
    const onDelete = vi.fn();

    render(
        <ExtraServiceCard
            extraService={extraService}
            onEdit={onEdit}
            onToggleStatus={onToggleStatus}
            onDelete={onDelete}
            {...props}
        />,
    );

    return {
        onEdit,
        onToggleStatus,
        onDelete,
    };
}

afterEach(() => {
    cleanup();
});

describe("ExtraServiceCard display", () => {
    it("ek hizmet adını gösterir", () => {
        renderCard();

        expect(
            screen.getByRole("heading", {
                name: "GPS",
            }),
        ).toBeInTheDocument();
    });

    it("açıklamayı gösterir", () => {
        renderCard();

        expect(
            screen.getByText(
                "Navigasyon cihazı",
            ),
        ).toBeInTheDocument();
    });

    it("null açıklamada varsayılan metni gösterir", () => {
        renderCard({
            extraService: {
                ...extraService,
                description: null,
            },
        });

        expect(
            screen.getByText(
                "Açıklama bulunmuyor.",
            ),
        ).toBeInTheDocument();
    });

    it("aktiflik etiketini gösterir", () => {
        renderCard();

        expect(
            screen.getByText("Aktif", {
                exact: true,
            }),
        ).toBeInTheDocument();
    });

    it("pasiflik etiketini gösterir", () => {
        renderCard({
            extraService: {
                ...extraService,
                isActive: false,
            },
        });

        expect(
            screen.getByText("Pasif", {
                exact: true,
            }),
        ).toBeInTheDocument();
    });

    it("maksimum miktarı gösterir", () => {
        renderCard();

        expect(
            screen.getByText("2 adet"),
        ).toBeInTheDocument();
    });

    it.each([
        ["TRY", "₺250,00"],
        ["USD", "$250,00"],
        ["EUR", "€250,00"],
    ] as const)(
        "%s fiyatını doğru formatta gösterir",
        (currency, expected) => {
            renderCard({
                extraService: {
                    ...extraService,
                    currency,
                },
            });

            expect(
                screen.getByText(expected),
            ).toBeInTheDocument();
        },
    );

    it.each([
        ["0.00", "₺0,00"],
        ["1000.50", "₺1.000,50"],
        [
            "9999999999.99",
            "₺9.999.999.999,99",
        ],
    ])(
        "%s Decimal fiyatını doğru gösterir",
        (price, expected) => {
            renderCard({
                extraService: {
                    ...extraService,
                    price,
                },
            });

            expect(
                screen.getByText(expected),
            ).toBeInTheDocument();
        },
    );
});

describe("ExtraServiceCard actions", () => {
    it("Düzenle butonuyla doğru ID'yi gönderir", () => {
        const { onEdit } = renderCard();

        fireEvent.click(
            screen.getByRole("button", {
                name: "GPS düzenle",
            }),
        );

        expect(onEdit)
            .toHaveBeenCalledWith(
                extraService.id,
            );
    });

    it("Pasife Al butonuyla ilgili ek hizmeti gönderir", () => {
        const { onToggleStatus } =
            renderCard();

        fireEvent.click(
            screen.getByRole("button", {
                name: "GPS pasife al",
            }),
        );

        expect(onToggleStatus)
            .toHaveBeenCalledWith(extraService);
    });

    it("Aktif Et butonunu pasif hizmetlerde gösterir", () => {
        const inactiveService = {
            ...extraService,
            isActive: false,
        };

        const { onToggleStatus } =
            renderCard({
                extraService: inactiveService,
            });

        fireEvent.click(
            screen.getByRole("button", {
                name: "GPS aktif et",
            }),
        );

        expect(onToggleStatus)
            .toHaveBeenCalledWith(
                inactiveService,
            );
    });

    it("Sil butonuyla ilgili ek hizmeti gönderir", () => {
        const { onDelete } = renderCard();

        fireEvent.click(
            screen.getByRole("button", {
                name: "GPS sil",
            }),
        );

        expect(onDelete)
            .toHaveBeenCalledWith(extraService);
    });

    it("butonları disabled durumunda kilitler", () => {
        const {
            onEdit,
            onToggleStatus,
            onDelete,
        } = renderCard({
            disabled: true,
        });

        for (
            const button of screen.getAllByRole(
                "button",
            )
        ) {
            expect(button).toBeDisabled();

            fireEvent.click(button);
        }

        expect(onEdit)
            .not.toHaveBeenCalled();

        expect(onToggleStatus)
            .not.toHaveBeenCalled();

        expect(onDelete)
            .not.toHaveBeenCalled();
    });
});