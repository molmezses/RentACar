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
} from "@testing-library/react";

import type {
    LocationPagination as PaginationData,
} from "@/types/location";

import LocationPagination
    from "./LocationPagination";

const pagination: PaginationData = {
    page: 2,
    limit: 20,
    total: 45,
    totalPages: 3,
};

const onPageChange = vi.fn();

type PaginationProps = React.ComponentProps<
    typeof LocationPagination
>;

function renderPagination(
    overrides: Partial<PaginationProps> = {},
) {
    return render(
        <LocationPagination
            pagination={pagination}
            onPageChange={onPageChange}
            {...overrides}
        />,
    );
}

function getPreviousButton() {
    return screen.getByRole<HTMLButtonElement>(
        "button",
        { name: "Önceki" },
    );
}

function getNextButton() {
    return screen.getByRole<HTMLButtonElement>(
        "button",
        { name: "Sonraki" },
    );
}

beforeEach(() => {
    vi.clearAllMocks();
});

afterEach(() => {
    cleanup();
});

describe("LocationPagination display", () => {
    it("sayfalama navigasyonunu gösterir", () => {
        renderPagination();

        expect(
            screen.getByRole("navigation", {
                name: "Lokasyon sayfalama",
            }),
        ).toBeTruthy();
    });

    it("mevcut ve toplam sayfa sayısını gösterir", () => {
        renderPagination();

        expect(
            screen.getByText("2 / 3"),
        ).toBeTruthy();
    });

    it("toplam kayıt sayısını gösterir", () => {
        renderPagination();

        expect(
            screen.getByText("45"),
        ).toBeTruthy();
    });

    it("ikinci sayfadaki kayıt aralığını doğru hesaplar", () => {
        renderPagination();

        expect(
            screen.getByText(
                /kayıttan 21–40 arası gösteriliyor/,
            ),
        ).toBeTruthy();
    });

    it("ilk sayfadaki kayıt aralığını doğru hesaplar", () => {
        renderPagination({
            pagination: {
                ...pagination,
                page: 1,
            },
        });

        expect(
            screen.getByText(
                /kayıttan 1–20 arası gösteriliyor/,
            ),
        ).toBeTruthy();
    });

    it("son sayfadaki kayıt aralığını toplam kayıt sayısıyla sınırlar", () => {
        renderPagination({
            pagination: {
                ...pagination,
                page: 3,
            },
        });

        expect(
            screen.getByText(
                /kayıttan 41–45 arası gösteriliyor/,
            ),
        ).toBeTruthy();
    });

    it("tek kayıt bulunduğunda doğru aralığı gösterir", () => {
        renderPagination({
            pagination: {
                page: 1,
                limit: 20,
                total: 1,
                totalPages: 1,
            },
        });

        expect(
            screen.getByText(
                /kayıttan 1–1 arası gösteriliyor/,
            ),
        ).toBeTruthy();
    });

    it("farklı limit değerlerini destekler", () => {
        renderPagination({
            pagination: {
                page: 3,
                limit: 10,
                total: 35,
                totalPages: 4,
            },
        });

        expect(
            screen.getByText(
                /kayıttan 21–30 arası gösteriliyor/,
            ),
        ).toBeTruthy();
    });

    it("toplam kayıt sayısı sıfır olduğunda pagination göstermez", () => {
        renderPagination({
            pagination: {
                page: 1,
                limit: 20,
                total: 0,
                totalPages: 0,
            },
        });

        expect(
            screen.queryByRole("navigation"),
        ).toBeNull();
    });

    it("toplam sayfa sayısı sıfır olduğunda pagination göstermez", () => {
        renderPagination({
            pagination: {
                ...pagination,
                totalPages: 0,
            },
        });

        expect(
            screen.queryByRole("navigation"),
        ).toBeNull();
    });

    it("sayfa bilgisini aria-live ile bildirir", () => {
        renderPagination();

        expect(
            screen.getByText("2 / 3")
                .getAttribute("aria-live"),
        ).toBe("polite");
    });
});

describe("LocationPagination navigation", () => {
    it("Önceki butonuyla bir önceki sayfayı gönderir", () => {
        renderPagination();

        fireEvent.click(getPreviousButton());

        expect(onPageChange)
            .toHaveBeenCalledExactlyOnceWith(1);
    });

    it("Sonraki butonuyla bir sonraki sayfayı gönderir", () => {
        renderPagination();

        fireEvent.click(getNextButton());

        expect(onPageChange)
            .toHaveBeenCalledExactlyOnceWith(3);
    });

    it("ilk sayfada Önceki butonunu kilitler", () => {
        renderPagination({
            pagination: {
                ...pagination,
                page: 1,
            },
        });

        expect(getPreviousButton().disabled)
            .toBe(true);

        fireEvent.click(getPreviousButton());

        expect(onPageChange)
            .not.toHaveBeenCalled();
    });

    it("ilk sayfada Sonraki butonunu açık bırakır", () => {
        renderPagination({
            pagination: {
                ...pagination,
                page: 1,
            },
        });

        expect(getNextButton().disabled)
            .toBe(false);
    });

    it("son sayfada Sonraki butonunu kilitler", () => {
        renderPagination({
            pagination: {
                ...pagination,
                page: 3,
            },
        });

        expect(getNextButton().disabled)
            .toBe(true);

        fireEvent.click(getNextButton());

        expect(onPageChange)
            .not.toHaveBeenCalled();
    });

    it("son sayfada Önceki butonunu açık bırakır", () => {
        renderPagination({
            pagination: {
                ...pagination,
                page: 3,
            },
        });

        expect(getPreviousButton().disabled)
            .toBe(false);
    });

    it("tek sayfa bulunduğunda iki butonu da kilitler", () => {
        renderPagination({
            pagination: {
                page: 1,
                limit: 20,
                total: 10,
                totalPages: 1,
            },
        });

        expect(getPreviousButton().disabled)
            .toBe(true);

        expect(getNextButton().disabled)
            .toBe(true);
    });

    it("100000 sayfa sınırında Sonraki butonunu kilitler", () => {
        renderPagination({
            pagination: {
                page: 100_000,
                limit: 20,
                total: 2_000_020,
                totalPages: 100_001,
            },
        });

        expect(getNextButton().disabled)
            .toBe(true);

        expect(getPreviousButton().disabled)
            .toBe(false);
    });

    it("100000 sınırından önce sonraki sayfaya geçebilir", () => {
        renderPagination({
            pagination: {
                page: 99_999,
                limit: 20,
                total: 2_000_020,
                totalPages: 100_001,
            },
        });

        fireEvent.click(getNextButton());

        expect(onPageChange)
            .toHaveBeenCalledExactlyOnceWith(
                100_000,
            );
    });

    it("callback çağrıldığında sayfayı kendiliğinden değiştirmez", () => {
        renderPagination();

        fireEvent.click(getNextButton());

        expect(
            screen.getByText("2 / 3"),
        ).toBeTruthy();
    });

    it("parent pagination değerini güncellediğinde yeni sayfayı gösterir", () => {
        const { rerender } = renderPagination();

        rerender(
            <LocationPagination
                pagination={{
                    ...pagination,
                    page: 3,
                }}
                onPageChange={onPageChange}
            />,
        );

        expect(
            screen.getByText("3 / 3"),
        ).toBeTruthy();

        expect(getNextButton().disabled)
            .toBe(true);
    });
});

describe("LocationPagination disabled state", () => {
    it("disabled durumunda iki navigasyon butonunu kilitler", () => {
        renderPagination({
            disabled: true,
        });

        expect(getPreviousButton().disabled)
            .toBe(true);

        expect(getNextButton().disabled)
            .toBe(true);
    });

    it("disabled durumunda sayfa değiştirme callback'ini çağırmaz", () => {
        renderPagination({
            disabled: true,
        });

        fireEvent.click(getPreviousButton());

        fireEvent.click(getNextButton());

        expect(onPageChange)
            .not.toHaveBeenCalled();
    });

    it("normal durumda iki navigasyon butonunu açık bırakır", () => {
        renderPagination();

        expect(getPreviousButton().disabled)
            .toBe(false);

        expect(getNextButton().disabled)
            .toBe(false);
    });
});