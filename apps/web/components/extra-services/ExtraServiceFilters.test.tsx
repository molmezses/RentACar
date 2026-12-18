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

import ExtraServiceFilters, {
    DEFAULT_EXTRA_SERVICE_FILTERS,
    type ExtraServiceFilterValues,
} from "./ExtraServiceFilters";

afterEach(() => {
    cleanup();
});

function renderFilters(
    values: ExtraServiceFilterValues =
        DEFAULT_EXTRA_SERVICE_FILTERS,
    disabled = false,
) {
    const onChange = vi.fn();
    const onReset = vi.fn();

    const result = render(
        <ExtraServiceFilters
            values={values}
            onChange={onChange}
            onReset={onReset}
            disabled={disabled}
        />,
    );

    return {
        ...result,
        onChange,
        onReset,
    };
}

describe("ExtraServiceFilters display", () => {
    it("arama alanını gösterir", () => {
        renderFilters();

        expect(
            screen.getByRole("searchbox"),
        ).toBeInTheDocument();
    });

    it("varsayılan arama değerini boş gösterir", () => {
        renderFilters();

        expect(
            screen.getByRole("searchbox"),
        ).toHaveValue("");
    });

    it("arama alanında maksimum karakter sınırını uygular", () => {
        renderFilters();

        expect(
            screen.getByRole("searchbox"),
        ).toHaveAttribute("maxlength", "100");
    });

    it("varsayılan ücretlendirme filtresini boş gösterir", () => {
        renderFilters();

        expect(
            screen.getByLabelText("Ücretlendirme"),
        ).toHaveValue("");
    });

    it("varsayılan para birimi filtresini boş gösterir", () => {
        renderFilters();

        expect(
            screen.getByLabelText("Para birimi"),
        ).toHaveValue("");
    });

    it("varsayılan durum filtresini boş gösterir", () => {
        renderFilters();

        expect(
            screen.getByLabelText("Durum"),
        ).toHaveValue("");
    });

    it("varsayılan sıralamayı newest olarak gösterir", () => {
        renderFilters();

        expect(
            screen.getByLabelText("Sıralama"),
        ).toHaveValue("newest");
    });

    it("parent component üzerinden gelen değerleri gösterir", () => {
        renderFilters({
            search: "GPS",
            pricingType: "PER_DAY",
            currency: "EUR",
            status: "active",
            sort: "price-asc",
        });

        expect(
            screen.getByRole("searchbox"),
        ).toHaveValue("GPS");

        expect(
            screen.getByLabelText("Ücretlendirme"),
        ).toHaveValue("PER_DAY");

        expect(
            screen.getByLabelText("Para birimi"),
        ).toHaveValue("EUR");

        expect(
            screen.getByLabelText("Durum"),
        ).toHaveValue("active");

        expect(
            screen.getByLabelText("Sıralama"),
        ).toHaveValue("price-asc");
    });
});

describe("ExtraServiceFilters interactions", () => {
    it("arama değerini parent component'e gönderir", () => {
        const { onChange } = renderFilters();

        fireEvent.change(
            screen.getByRole("searchbox"),
            {
                target: {
                    value: "GPS",
                },
            },
        );

        expect(onChange).toHaveBeenCalledWith({
            ...DEFAULT_EXTRA_SERVICE_FILTERS,
            search: "GPS",
        });
    });

    it("arama değerindeki boşlukları korur", () => {
        const { onChange } = renderFilters();

        fireEvent.change(
            screen.getByRole("searchbox"),
            {
                target: {
                    value: "  GPS  ",
                },
            },
        );

        expect(onChange).toHaveBeenCalledWith({
            ...DEFAULT_EXTRA_SERVICE_FILTERS,
            search: "  GPS  ",
        });
    });

    it("Türkçe karakterleri korur", () => {
        const { onChange } = renderFilters();

        fireEvent.change(
            screen.getByRole("searchbox"),
            {
                target: {
                    value: "Çocuk Koltuğu",
                },
            },
        );

        expect(onChange).toHaveBeenCalledWith({
            ...DEFAULT_EXTRA_SERVICE_FILTERS,
            search: "Çocuk Koltuğu",
        });
    });

    it.each([
        "PER_DAY",
        "FIXED",
    ])(
        "%s ücretlendirme filtresini gönderir",
        (pricingType) => {
            const { onChange } = renderFilters();

            fireEvent.change(
                screen.getByLabelText("Ücretlendirme"),
                {
                    target: {
                        value: pricingType,
                    },
                },
            );

            expect(onChange).toHaveBeenCalledWith({
                ...DEFAULT_EXTRA_SERVICE_FILTERS,
                pricingType,
            });
        },
    );

    it.each([
        "TRY",
        "USD",
        "EUR",
    ])(
        "%s para birimi filtresini gönderir",
        (currency) => {
            const { onChange } = renderFilters();

            fireEvent.change(
                screen.getByLabelText("Para birimi"),
                {
                    target: {
                        value: currency,
                    },
                },
            );

            expect(onChange).toHaveBeenCalledWith({
                ...DEFAULT_EXTRA_SERVICE_FILTERS,
                currency,
            });
        },
    );

    it.each([
        "active",
        "inactive",
    ])(
        "%s durum filtresini gönderir",
        (status) => {
            const { onChange } = renderFilters();

            fireEvent.change(
                screen.getByLabelText("Durum"),
                {
                    target: {
                        value: status,
                    },
                },
            );

            expect(onChange).toHaveBeenCalledWith({
                ...DEFAULT_EXTRA_SERVICE_FILTERS,
                status,
            });
        },
    );

    it.each([
        "oldest",
        "name-asc",
        "name-desc",
        "price-asc",
        "price-desc",
    ])(
        "%s sıralama değerini gönderir",
        (sort) => {
            const { onChange } = renderFilters();

            fireEvent.change(
                screen.getByLabelText("Sıralama"),
                {
                    target: {
                        value: sort,
                    },
                },
            );

            expect(onChange).toHaveBeenCalledWith({
                ...DEFAULT_EXTRA_SERVICE_FILTERS,
                sort,
            });
        },
    );

    it("sıralamayı varsayılan değerine döndürebilir", () => {
        const values: ExtraServiceFilterValues = {
            ...DEFAULT_EXTRA_SERVICE_FILTERS,
            sort: "price-desc",
        };

        const { onChange } = renderFilters(values);

        fireEvent.change(
            screen.getByLabelText("Sıralama"),
            {
                target: {
                    value: "newest",
                },
            },
        );

        expect(onChange).toHaveBeenCalledWith({
            ...values,
            sort: "newest",
        });
    });

    it("seçili ücretlendirme filtresini temizleyebilir", () => {
        const values: ExtraServiceFilterValues = {
            ...DEFAULT_EXTRA_SERVICE_FILTERS,
            pricingType: "PER_DAY",
        };

        const { onChange } = renderFilters(values);

        fireEvent.change(
            screen.getByLabelText("Ücretlendirme"),
            {
                target: {
                    value: "",
                },
            },
        );

        expect(onChange).toHaveBeenCalledWith({
            ...values,
            pricingType: "",
        });
    });

    it("seçili para birimi filtresini temizleyebilir", () => {
        const values: ExtraServiceFilterValues = {
            ...DEFAULT_EXTRA_SERVICE_FILTERS,
            currency: "USD",
        };

        const { onChange } = renderFilters(values);

        fireEvent.change(
            screen.getByLabelText("Para birimi"),
            {
                target: {
                    value: "",
                },
            },
        );

        expect(onChange).toHaveBeenCalledWith({
            ...values,
            currency: "",
        });
    });

    it("seçili durum filtresini temizleyebilir", () => {
        const values: ExtraServiceFilterValues = {
            ...DEFAULT_EXTRA_SERVICE_FILTERS,
            status: "inactive",
        };

        const { onChange } = renderFilters(values);

        fireEvent.change(
            screen.getByLabelText("Durum"),
            {
                target: {
                    value: "",
                },
            },
        );

        expect(onChange).toHaveBeenCalledWith({
            ...values,
            status: "",
        });
    });

    it("bir filtre değiştiğinde diğer filtreleri korur", () => {
        const values: ExtraServiceFilterValues = {
            search: "GPS",
            pricingType: "PER_DAY",
            currency: "TRY",
            status: "active",
            sort: "price-asc",
        };

        const { onChange } = renderFilters(values);

        fireEvent.change(
            screen.getByLabelText("Para birimi"),
            {
                target: {
                    value: "EUR",
                },
            },
        );

        expect(onChange).toHaveBeenCalledWith({
            ...values,
            currency: "EUR",
        });
    });

    it("orijinal filtre nesnesini değiştirmez", () => {
        const values: ExtraServiceFilterValues = {
            ...DEFAULT_EXTRA_SERVICE_FILTERS,
        };

        renderFilters(values);

        fireEvent.change(
            screen.getByRole("searchbox"),
            {
                target: {
                    value: "GPS",
                },
            },
        );

        expect(values).toEqual(
            DEFAULT_EXTRA_SERVICE_FILTERS,
        );
    });

    it("filtreleri temizle butonuyla onReset çağırır", () => {
        const { onReset } = renderFilters({
            ...DEFAULT_EXTRA_SERVICE_FILTERS,
            search: "GPS",
        });

        fireEvent.click(
            screen.getByRole("button", {
                name: /filtreleri temizle/i,
            }),
        );

        expect(onReset).toHaveBeenCalledTimes(1);
    });

    it("parent değerleri güncellendiğinde ekranı günceller", () => {
        const {
            rerender,
            onChange,
            onReset,
        } = renderFilters();

        rerender(
            <ExtraServiceFilters
                values={{
                    ...DEFAULT_EXTRA_SERVICE_FILTERS,
                    search: "Bebek Koltuğu",
                    currency: "EUR",
                }}
                onChange={onChange}
                onReset={onReset}
            />,
        );

        expect(
            screen.getByRole("searchbox"),
        ).toHaveValue("Bebek Koltuğu");

        expect(
            screen.getByLabelText("Para birimi"),
        ).toHaveValue("EUR");
    });
});

describe("ExtraServiceFilters disabled state", () => {
    it("disabled durumunda arama alanını kilitler", () => {
        renderFilters(
            DEFAULT_EXTRA_SERVICE_FILTERS,
            true,
        );

        expect(
            screen.getByRole("searchbox"),
        ).toBeDisabled();
    });

    it("disabled durumunda bütün select alanlarını kilitler", () => {
        renderFilters(
            DEFAULT_EXTRA_SERVICE_FILTERS,
            true,
        );

        for (
            const element of
            screen.getAllByRole("combobox")
        ) {
            expect(element).toBeDisabled();
        }
    });

    it("disabled durumunda reset butonunu kilitler", () => {
        renderFilters(
            {
                ...DEFAULT_EXTRA_SERVICE_FILTERS,
                search: "GPS",
            },
            true,
        );

        expect(
            screen.getByRole("button", {
                name: /filtreleri temizle/i,
            }),
        ).toBeDisabled();
    });

    it("normal durumda filtre alanlarını açık bırakır", () => {
        renderFilters();

        expect(
            screen.getByRole("searchbox"),
        ).toBeEnabled();

        for (
            const element of
            screen.getAllByRole("combobox")
        ) {
            expect(element).toBeEnabled();
        }
    });
});