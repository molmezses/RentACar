// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";

import type {
    ComponentProps,
} from "react";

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

import ExtraServicePagination from "./ExtraServicePagination";

type Pagination = ComponentProps<
    typeof ExtraServicePagination
>["pagination"];

const DEFAULT_PAGINATION: Pagination = {
    page: 2,
    limit: 20,
    total: 55,
    totalPages: 3,
};

afterEach(() => {
    cleanup();
});

function renderPagination(
    pagination: Pagination = DEFAULT_PAGINATION,
    disabled = false,
) {
    const onPageChange = vi.fn();

    const result = render(
        <ExtraServicePagination
            pagination={pagination}
            onPageChange={onPageChange}
            disabled={disabled}
        />,
    );

    return {
        ...result,
        onPageChange,
    };
}

describe("ExtraServicePagination display", () => {
    it("sayfalama navigasyonunu gösterir", () => {
        renderPagination();

        expect(
            screen.getByRole("navigation"),
        ).toBeInTheDocument();
    });

    it("mevcut ve toplam sayfa sayısını gösterir", () => {
        renderPagination();

        expect(
            screen.getByText("2 / 3"),
        ).toBeInTheDocument();
    });

    it("toplam kayıt sayısını gösterir", () => {
        renderPagination();

        expect(
            screen.getByRole("navigation"),
        ).toHaveTextContent(
            /toplam\s+55\s+kayıttan/i,
        );
    });

    it("ikinci sayfadaki kayıt aralığını hesaplar", () => {
        renderPagination();

        expect(
            screen.getByText("21–40"),
        ).toBeInTheDocument();
    });

    it("ilk sayfadaki kayıt aralığını hesaplar", () => {
        renderPagination({
            ...DEFAULT_PAGINATION,
            page: 1,
        });

        expect(
            screen.getByText("1–20"),
        ).toBeInTheDocument();
    });

    it("son sayfadaki kayıt aralığını toplamla sınırlar", () => {
        renderPagination({
            ...DEFAULT_PAGINATION,
            page: 3,
        });

        expect(
            screen.getByText("41–55"),
        ).toBeInTheDocument();
    });

    it("tek kayıt olduğunda doğru aralığı gösterir", () => {
        renderPagination({
            page: 1,
            limit: 20,
            total: 1,
            totalPages: 1,
        });

        expect(
            screen.getByText("1–1"),
        ).toBeInTheDocument();
    });

    it("farklı limit değerlerini destekler", () => {
        renderPagination({
            page: 3,
            limit: 10,
            total: 34,
            totalPages: 4,
        });

        expect(
            screen.getByText("21–30"),
        ).toBeInTheDocument();
    });

    it("toplam kayıt sayısı sıfır olduğunda görünmez", () => {
        renderPagination({
            page: 1,
            limit: 20,
            total: 0,
            totalPages: 0,
        });

        expect(
            screen.queryByRole("navigation"),
        ).not.toBeInTheDocument();
    });

    it("toplam sayfa sayısı sıfır olduğunda görünmez", () => {
        renderPagination({
            page: 1,
            limit: 20,
            total: 1,
            totalPages: 0,
        });

        expect(
            screen.queryByRole("navigation"),
        ).not.toBeInTheDocument();
    });

    it("sayfa bilgisini aria-live ile bildirir", () => {
        renderPagination();

        expect(
            screen.getByText("2 / 3"),
        ).toHaveAttribute(
            "aria-live",
            "polite",
        );
    });
});

describe("ExtraServicePagination navigation", () => {
    it("önceki sayfaya geçer", () => {
        const {
            onPageChange,
        } = renderPagination();

        fireEvent.click(
            screen.getByRole("button", {
                name: /önceki/i,
            }),
        );

        expect(
            onPageChange,
        ).toHaveBeenCalledWith(1);
    });

    it("sonraki sayfaya geçer", () => {
        const {
            onPageChange,
        } = renderPagination();

        fireEvent.click(
            screen.getByRole("button", {
                name: /sonraki/i,
            }),
        );

        expect(
            onPageChange,
        ).toHaveBeenCalledWith(3);
    });

    it("ilk sayfada önceki butonunu kilitler", () => {
        renderPagination({
            ...DEFAULT_PAGINATION,
            page: 1,
        });

        expect(
            screen.getByRole("button", {
                name: /önceki/i,
            }),
        ).toBeDisabled();
    });

    it("son sayfada sonraki butonunu kilitler", () => {
        renderPagination({
            ...DEFAULT_PAGINATION,
            page: 3,
        });

        expect(
            screen.getByRole("button", {
                name: /sonraki/i,
            }),
        ).toBeDisabled();
    });

    it("tek sayfada iki butonu da kilitler", () => {
        renderPagination({
            page: 1,
            limit: 20,
            total: 10,
            totalPages: 1,
        });

        expect(
            screen.getByRole("button", {
                name: /önceki/i,
            }),
        ).toBeDisabled();

        expect(
            screen.getByRole("button", {
                name: /sonraki/i,
            }),
        ).toBeDisabled();
    });

    it("100000 sayfa sınırından ileri gidemez", () => {
        renderPagination({
            page: 100000,
            limit: 20,
            total: 2200000,
            totalPages: 110000,
        });

        expect(
            screen.getByRole("button", {
                name: /sonraki/i,
            }),
        ).toBeDisabled();
    });

    it("maksimum sayfa sınırına kadar ilerleyebilir", () => {
        const { onPageChange } = renderPagination({
            page: 99999,
            limit: 20,
            total: 2200000,
            totalPages: 110000,
        });

        fireEvent.click(
            screen.getByRole("button", {
                name: /sonraki/i,
            }),
        );

        expect(
            onPageChange,
        ).toHaveBeenCalledWith(100000);
    });

    it("callback çağrıldığında sayfayı kendiliğinden değiştirmez", () => {
        renderPagination();

        fireEvent.click(
            screen.getByRole("button", {
                name: /sonraki/i,
            }),
        );

        expect(
            screen.getByText("2 / 3"),
        ).toBeInTheDocument();
    });

    it("parent pagination değerleri değiştiğinde güncellenir", () => {
        const {
            rerender,
            onPageChange,
        } = renderPagination();

        rerender(
            <ExtraServicePagination
                pagination={{
                    ...DEFAULT_PAGINATION,
                    page: 3,
                }}
                onPageChange={onPageChange}
            />,
        );

        expect(
            screen.getByText("3 / 3"),
        ).toBeInTheDocument();

        expect(
            screen.getByText("41–55"),
        ).toBeInTheDocument();
    });
});

describe("ExtraServicePagination disabled state", () => {
    it("disabled durumunda iki butonu da kilitler", () => {
        renderPagination(
            DEFAULT_PAGINATION,
            true,
        );

        expect(
            screen.getByRole("button", {
                name: /önceki/i,
            }),
        ).toBeDisabled();

        expect(
            screen.getByRole("button", {
                name: /sonraki/i,
            }),
        ).toBeDisabled();
    });

    it("disabled durumunda callback çağırmaz", () => {
        const { onPageChange } = renderPagination(
            DEFAULT_PAGINATION,
            true,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: /önceki/i,
            }),
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: /sonraki/i,
            }),
        );

        expect(
            onPageChange,
        ).not.toHaveBeenCalled();
    });

    it("normal durumda iki navigasyon butonunu açık bırakır", () => {
        renderPagination();

        expect(
            screen.getByRole("button", {
                name: /önceki/i,
            }),
        ).toBeEnabled();

        expect(
            screen.getByRole("button", {
                name: /sonraki/i,
            }),
        ).toBeEnabled();
    });
});