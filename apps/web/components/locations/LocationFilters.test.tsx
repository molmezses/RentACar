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

import {
    LOCATION_SEARCH_MAX_LENGTH,
    LOCATION_TYPE_LABELS,
} from "@/lib/locations/constants";

import LocationFilters, {
    type LocationFilterValues,
} from "./LocationFilters";

const defaultValues: LocationFilterValues = {
    search: "",
    type: "",
    status: "",
    sort: "newest",
};

const onChange = vi.fn();
const onReset = vi.fn();

type FilterProps = React.ComponentProps<
    typeof LocationFilters
>;

function renderFilters(
    overrides: Partial<FilterProps> = {},
) {
    return render(
        <LocationFilters
            values={defaultValues}
            onChange={onChange}
            onReset={onReset}
            {...overrides}
        />,
    );
}

function getSearchInput() {
    return screen.getByRole<HTMLInputElement>(
        "searchbox",
        { name: "Lokasyon ara" },
    );
}

function getTypeSelect() {
    return screen.getByRole<HTMLSelectElement>(
        "combobox",
        { name: "Lokasyon türü" },
    );
}

function getStatusSelect() {
    return screen.getByRole<HTMLSelectElement>(
        "combobox",
        { name: "Durum" },
    );
}

function getSortSelect() {
    return screen.getByRole<HTMLSelectElement>(
        "combobox",
        { name: "Sıralama" },
    );
}

beforeEach(() => {
    vi.clearAllMocks();
});

afterEach(() => {
    cleanup();
});

describe("LocationFilters display", () => {
    it("arama alanını gösterir", () => {
        renderFilters();

        expect(getSearchInput()).toBeTruthy();
    });

    it("varsayılan arama değerini boş gösterir", () => {
        renderFilters();

        expect(getSearchInput().value).toBe("");
    });

    it("varsayılan tür filtresini boş gösterir", () => {
        renderFilters();

        expect(getTypeSelect().value).toBe("");
    });

    it("varsayılan durum filtresini boş gösterir", () => {
        renderFilters();

        expect(getStatusSelect().value).toBe("");
    });

    it("varsayılan sıralamayı newest olarak gösterir", () => {
        renderFilters();

        expect(getSortSelect().value).toBe("newest");
    });

    it("arama alanında maksimum karakter sınırını uygular", () => {
        renderFilters();

        expect(getSearchInput().maxLength)
            .toBe(LOCATION_SEARCH_MAX_LENGTH);
    });

    it("arama alanının placeholder değerini gösterir", () => {
        renderFilters();

        expect(getSearchInput().placeholder)
            .toBe("Lokasyon adı veya adres");
    });

    it("bütün lokasyon türlerini gösterir", () => {
        renderFilters();

        const options = Array.from(
            getTypeSelect().options,
        );

        expect(
            options.map((option) => ({
                value: option.value,
                label: option.textContent,
            })),
        ).toEqual([
            {
                value: "",
                label: "Tüm türler",
            },
            ...Object.entries(
                LOCATION_TYPE_LABELS,
            ).map(([value, label]) => ({
                value,
                label,
            })),
        ]);
    });

    it("bütün durum seçeneklerini gösterir", () => {
        renderFilters();

        expect(
            Array.from(
                getStatusSelect().options,
            ).map((option) => ({
                value: option.value,
                label: option.textContent,
            })),
        ).toEqual([
            { value: "", label: "Tüm durumlar" },
            { value: "active", label: "Aktif" },
            { value: "inactive", label: "Pasif" },
        ]);
    });

    it("bütün sıralama seçeneklerini gösterir", () => {
        renderFilters();

        expect(
            Array.from(
                getSortSelect().options,
            ).map((option) => ({
                value: option.value,
                label: option.textContent,
            })),
        ).toEqual([
            {
                value: "newest",
                label: "En yeni",
            },
            {
                value: "oldest",
                label: "En eski",
            },
            {
                value: "name-asc",
                label: "İsim (A-Z)",
            },
            {
                value: "name-desc",
                label: "İsim (Z-A)",
            },
        ]);
    });

    it("parent component'ten gelen filtre değerlerini gösterir", () => {
        renderFilters({
            values: {
                search: "Ankara",
                type: "AIRPORT",
                status: "inactive",
                sort: "name-asc",
            },
        });

        expect(getSearchInput().value)
            .toBe("Ankara");

        expect(getTypeSelect().value)
            .toBe("AIRPORT");

        expect(getStatusSelect().value)
            .toBe("inactive");

        expect(getSortSelect().value)
            .toBe("name-asc");
    });
});

describe("LocationFilters interactions", () => {
    it("arama değerini onChange fonksiyonuna gönderir", () => {
        renderFilters();

        fireEvent.change(getSearchInput(), {
            target: {
                value: "Merkez Ofis",
            },
        });

        expect(onChange)
            .toHaveBeenCalledExactlyOnceWith({
                ...defaultValues,
                search: "Merkez Ofis",
            });
    });

    it("arama değerindeki boşlukları değiştirmez", () => {
        renderFilters();

        fireEvent.change(getSearchInput(), {
            target: {
                value: "  Ankara  ",
            },
        });

        expect(onChange)
            .toHaveBeenCalledExactlyOnceWith({
                ...defaultValues,
                search: "  Ankara  ",
            });
    });

    it("Türkçe ve özel karakterleri korur", () => {
        renderFilters();

        fireEvent.change(getSearchInput(), {
            target: {
                value: "Çeşme & İzmir + Şube",
            },
        });

        expect(onChange)
            .toHaveBeenCalledExactlyOnceWith({
                ...defaultValues,
                search: "Çeşme & İzmir + Şube",
            });
    });

    it.each([
        "BRANCH",
        "AIRPORT",
        "HOTEL",
        "OTHER",
    ])(
        "%s tür filtresini onChange fonksiyonuna gönderir",
        (type) => {
            renderFilters();

            fireEvent.change(getTypeSelect(), {
                target: { value: type },
            });

            expect(onChange)
                .toHaveBeenCalledExactlyOnceWith({
                    ...defaultValues,
                    type,
                });
        },
    );

    it("seçili lokasyon türünü temizleyebilir", () => {
        renderFilters({
            values: {
                ...defaultValues,
                type: "AIRPORT",
            },
        });

        fireEvent.change(getTypeSelect(), {
            target: {
                value: "",
            },
        });

        expect(onChange)
            .toHaveBeenCalledExactlyOnceWith(
                defaultValues,
            );
    });

    it.each(["active", "inactive"])(
        "%s durum filtresini onChange fonksiyonuna gönderir",
        (status) => {
            renderFilters();

            fireEvent.change(getStatusSelect(), {
                target: {
                    value: status,
                },
            });

            expect(onChange)
                .toHaveBeenCalledExactlyOnceWith({
                    ...defaultValues,
                    status,
                });
        },
    );

    it("seçili durum filtresini temizleyebilir", () => {
        renderFilters({
            values: {
                ...defaultValues,
                status: "inactive",
            },
        });

        fireEvent.change(getStatusSelect(), {
            target: { value: "" },
        });

        expect(onChange)
            .toHaveBeenCalledExactlyOnceWith(
                defaultValues,
            );
    });

    it.each([
        "oldest",
        "name-asc",
        "name-desc",
    ])(
        "%s sıralamasını onChange fonksiyonuna gönderir",
        (sort) => {
            renderFilters();

            fireEvent.change(getSortSelect(), {
                target: {
                    value: sort,
                },
            });

            expect(onChange)
                .toHaveBeenCalledExactlyOnceWith({
                    ...defaultValues,
                    sort,
                });
        },
    );

    it("sıralamayı varsayılan newest değerine döndürebilir", () => {
        renderFilters({
            values: {
                ...defaultValues,
                sort: "oldest",
            },
        });

        fireEvent.change(getSortSelect(), {
            target: {
                value: "newest",
            },
        });

        expect(onChange)
            .toHaveBeenCalledExactlyOnceWith(
                defaultValues,
            );
    });

    it("arama değiştiğinde diğer filtreleri korur", () => {
        const values: LocationFilterValues = {
            search: "",
            type: "HOTEL",
            status: "inactive",
            sort: "name-desc",
        };

        renderFilters({ values });

        fireEvent.change(getSearchInput(), {
            target: {
                value: "Ankara",
            },
        });

        expect(onChange)
            .toHaveBeenCalledExactlyOnceWith({
                ...values,
                search: "Ankara",
            });
    });

    it("tür değiştiğinde diğer filtreleri korur", () => {
        const values: LocationFilterValues = {
            search: "Ankara",
            type: "BRANCH",
            status: "active",
            sort: "oldest",
        };

        renderFilters({ values });

        fireEvent.change(getTypeSelect(), {
            target: {
                value: "AIRPORT",
            },
        });

        expect(onChange)
            .toHaveBeenCalledExactlyOnceWith({
                ...values,
                type: "AIRPORT",
            });
    });

    it("filtre değişikliğinde values nesnesini değiştirmez", () => {
        const values = {
            ...defaultValues,
        };

        renderFilters({ values });

        fireEvent.change(getSearchInput(), {
            target: {
                value: "Merkez",
            },
        });

        expect(values).toEqual(defaultValues);
    });

    it("filtreleri temizle butonuyla onReset fonksiyonunu çağırır", () => {
        renderFilters();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Filtreleri temizle",
            }),
        );

        expect(onReset)
            .toHaveBeenCalledTimes(1);

        expect(onChange)
            .not.toHaveBeenCalled();
    });

    it("parent değerleri güncellendiğinde yeni filtreleri gösterir", () => {
        const { rerender } = renderFilters();

        rerender(
            <LocationFilters
                values={{
                    search: "İstanbul",
                    type: "HOTEL",
                    status: "active",
                    sort: "name-desc",
                }}
                onChange={onChange}
                onReset={onReset}
            />,
        );

        expect(getSearchInput().value)
            .toBe("İstanbul");

        expect(getTypeSelect().value)
            .toBe("HOTEL");

        expect(getStatusSelect().value)
            .toBe("active");

        expect(getSortSelect().value)
            .toBe("name-desc");
    });
});

describe("LocationFilters disabled state", () => {
    it("disabled durumunda arama alanını kilitler", () => {
        renderFilters({
            disabled: true,
        });

        expect(getSearchInput().disabled)
            .toBe(true);
    });

    it("disabled durumunda bütün select alanlarını kilitler", () => {
        renderFilters({
            disabled: true,
        });

        expect(getTypeSelect().disabled)
            .toBe(true);

        expect(getStatusSelect().disabled)
            .toBe(true);

        expect(getSortSelect().disabled)
            .toBe(true);
    });

    it("disabled durumunda reset butonunu kilitler", () => {
        renderFilters({
            disabled: true,
        });

        const button =
            screen.getByRole<HTMLButtonElement>(
                "button",
                {
                    name: "Filtreleri temizle",
                },
            );

        expect(button.disabled).toBe(true);

        fireEvent.click(button);

        expect(onReset)
            .not.toHaveBeenCalled();
    });

    it("normal durumda bütün filtre alanlarını açık bırakır", () => {
        renderFilters();

        expect(getSearchInput().disabled)
            .toBe(false);

        expect(getTypeSelect().disabled)
            .toBe(false);

        expect(getStatusSelect().disabled)
            .toBe(false);

        expect(getSortSelect().disabled)
            .toBe(false);
    });
});