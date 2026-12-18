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

import ExtraServiceList from "./ExtraServiceList";

const firstService: ExtraService = {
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

const secondService: ExtraService = {
    ...firstService,
    id: "service-456",
    name: "Bebek Koltuğu",
    description: "Çocuk koltuğu",
    price: "350.00",
    isActive: false,
};

function renderList(
    props: Partial<
        React.ComponentProps<typeof ExtraServiceList>
    > = {},
) {
    const onEdit = vi.fn();
    const onToggleStatus = vi.fn();
    const onDelete = vi.fn();
    const onResetFilters = vi.fn();
    const onCreate = vi.fn();

    render(
        <ExtraServiceList
            extraServices={[
                firstService,
                secondService,
            ]}
            onEdit={onEdit}
            onToggleStatus={onToggleStatus}
            onDelete={onDelete}
            onResetFilters={onResetFilters}
            onCreate={onCreate}
            {...props}
        />,
    );

    return {
        onEdit,
        onToggleStatus,
        onDelete,
        onResetFilters,
        onCreate,
    };
}

afterEach(() => {
    cleanup();
});

describe("ExtraServiceList", () => {
    it("bütün ek hizmetleri gösterir", () => {
        renderList();

        expect(
            screen.getAllByRole("article"),
        ).toHaveLength(2);

        expect(
            screen.getByRole("heading", {
                name: "GPS",
            }),
        ).toBeInTheDocument();

        expect(
            screen.getByRole("heading", {
                name: "Bebek Koltuğu",
            }),
        ).toBeInTheDocument();
    });

    it("ek hizmetlerin sırasını korur", () => {
        renderList();

        expect(
            screen.getAllByRole("heading")
                .map(
                    (heading) =>
                        heading.textContent,
                ),
        ).toEqual([
            "GPS",
            "Bebek Koltuğu",
        ]);
    });

    it("boş liste mesajını gösterir", () => {
        renderList({
            extraServices: [],
        });

        expect(
            screen.getByText(
                "Henüz ek hizmet bulunmuyor",
            ),
        ).toBeInTheDocument();

        expect(
            screen.queryAllByRole("article"),
        ).toHaveLength(0);
    });

    it("boş listede yeni ek hizmet butonunu gösterir", () => {
        const { onCreate } =
            renderList({
                extraServices: [],
            });

        fireEvent.click(
            screen.getByRole("button", {
                name: "Yeni Ek Hizmet",
            }),
        );

        expect(onCreate)
            .toHaveBeenCalledTimes(1);
    });

    it("filtreli boş liste mesajını gösterir", () => {
        renderList({
            extraServices: [],
            hasActiveFilters: true,
        });

        expect(
            screen.getByText(
                "Ek hizmet bulunamadı",
                { exact: true },
            ),
        ).toBeInTheDocument();
    });

    it("Filtreleri Temizle butonuyla callback çağırır", () => {
        const { onResetFilters } =
            renderList({
                extraServices: [],
                hasActiveFilters: true,
            });

        fireEvent.click(
            screen.getByRole("button", {
                name: "Filtreleri Temizle",
            }),
        );

        expect(onResetFilters)
            .toHaveBeenCalledTimes(1);
    });

    it("filtreli boş listede oluşturma butonunu göstermez", () => {
        renderList({
            extraServices: [],
            hasActiveFilters: true,
        });

        expect(
            screen.queryByRole("button", {
                name: "Yeni Ek Hizmet",
            }),
        ).not.toBeInTheDocument();
    });

    it("Düzenle işlemini doğru ID ile parent'a aktarır", () => {
        const { onEdit } = renderList();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Bebek Koltuğu düzenle",
            }),
        );

        expect(onEdit)
            .toHaveBeenCalledWith(
                secondService.id,
            );
    });

    it("aktiflik işlemini doğru hizmetle parent'a aktarır", () => {
        const { onToggleStatus } =
            renderList();

        fireEvent.click(
            screen.getByRole("button", {
                name: "GPS pasife al",
            }),
        );

        expect(onToggleStatus)
            .toHaveBeenCalledWith(firstService);
    });

    it("silme işlemini doğru hizmetle parent'a aktarır", () => {
        const { onDelete } = renderList();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Bebek Koltuğu sil",
            }),
        );

        expect(onDelete)
            .toHaveBeenCalledWith(secondService);
    });

    it("disabled durumunda tüm kart işlemlerini kilitler", () => {
        renderList({
            disabled: true,
        });

        for (
            const button of screen.getAllByRole(
                "button",
            )
        ) {
            expect(button).toBeDisabled();
        }
    });

    it("disabled durumunda boş liste butonunu kilitler", () => {
        renderList({
            extraServices: [],
            disabled: true,
        });

        expect(
            screen.getByRole("button", {
                name: "Yeni Ek Hizmet",
            }),
        ).toBeDisabled();
    });
});