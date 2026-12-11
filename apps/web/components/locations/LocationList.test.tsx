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
    within,
} from "@testing-library/react";

import type { Location } from "@/types/location";

import LocationList from "./LocationList";

const location: Location = {
    id: "location-1",
    name: "Merkez Ofis",
    type: "BRANCH",
    address: "Kırşehir, Türkiye",
    isActive: true,
    allowsPickup: true,
    allowsReturn: true,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
};

const secondLocation: Location = {
    ...location,
    id: "location-2",
    name: "Ankara Havalimanı",
    type: "AIRPORT",
    address: "Ankara, Türkiye",
    isActive: false,
    allowsReturn: false,
};

const onToggleStatus = vi.fn();
const onDelete = vi.fn();
const onResetFilters = vi.fn();

type ListProps = React.ComponentProps<
    typeof LocationList
>;

function renderList(
    overrides: Partial<ListProps> = {},
) {
    return render(
        <LocationList
            locations={[
                location,
                secondLocation,
            ]}
            onToggleStatus={onToggleStatus}
            onDelete={onDelete}
            onResetFilters={onResetFilters}
            {...overrides}
        />,
    );
}

beforeEach(() => {
    vi.clearAllMocks();
});

afterEach(() => {
    cleanup();
});

describe("LocationList display", () => {
    it("bütün lokasyonları listeler", () => {
        renderList();

        expect(
            screen.getAllByRole("article"),
        ).toHaveLength(2);

        expect(
            screen.getByRole("heading", {
                name: location.name,
            }),
        ).toBeTruthy();

        expect(
            screen.getByRole("heading", {
                name: secondLocation.name,
            }),
        ).toBeTruthy();
    });

    it("tek lokasyonu listeleyebilir", () => {
        renderList({
            locations: [location],
        });

        expect(
            screen.getAllByRole("article"),
        ).toHaveLength(1);
    });

    it("backend tarafından döndürülen sıralamayı korur", () => {
        renderList({
            locations: [
                secondLocation,
                location,
            ],
        });

        const articles =
            screen.getAllByRole("article");

        expect(
            within(articles[0]).getByRole(
                "heading",
            ).textContent,
        ).toBe(secondLocation.name);

        expect(
            within(articles[1]).getByRole(
                "heading",
            ).textContent,
        ).toBe(location.name);
    });

    it("aktif ve pasif lokasyonları birlikte gösterir", () => {
        renderList();

        expect(
            screen.getByText("Aktif", {
                exact: true,
            }),
        ).toBeTruthy();

        expect(
            screen.getByText("Pasif", {
                exact: true,
            }),
        ).toBeTruthy();
    });

    it("lokasyon bulunduğunda empty state göstermez", () => {
        renderList();

        expect(
            screen.queryByText(
                "Henüz lokasyon bulunmuyor",
            ),
        ).toBeNull();
    });
});

describe("LocationList empty states", () => {
    it("boş listede lokasyon bulunmuyor mesajını gösterir", () => {
        renderList({
            locations: [],
        });

        expect(
            screen.getByRole("heading", {
                name: "Henüz lokasyon bulunmuyor",
            }),
        ).toBeTruthy();

        expect(
            screen.queryAllByRole("article"),
        ).toHaveLength(0);
    });

    it("boş listede ilk lokasyonu oluşturma bağlantısını gösterir", () => {
        renderList({
            locations: [],
        });

        expect(
            screen.getByRole("link", {
                name: "İlk lokasyonu oluştur",
            }).getAttribute("href"),
        ).toBe(
            "/tenant/locations/new",
        );
    });

    it("filtre uygulanmadığında filtre temizleme butonu göstermez", () => {
        renderList({
            locations: [],
        });

        expect(
            screen.queryByRole("button", {
                name: "Filtreleri temizle",
            }),
        ).toBeNull();
    });

    it("filtreli boş listede aramaya uygun lokasyon bulunamadı mesajını gösterir", () => {
        renderList({
            locations: [],
            hasActiveFilters: true,
        });

        expect(
            screen.getByRole("heading", {
                name: "Aramanıza uygun lokasyon bulunamadı",
            }),
        ).toBeTruthy();
    });

    it("filtreli boş listede oluşturma bağlantısını göstermez", () => {
        renderList({
            locations: [],
            hasActiveFilters: true,
        });

        expect(
            screen.queryByRole("link", {
                name: "İlk lokasyonu oluştur",
            }),
        ).toBeNull();
    });

    it("filtre temizleme butonuyla callback fonksiyonunu çağırır", () => {
        renderList({
            locations: [],
            hasActiveFilters: true,
        });

        fireEvent.click(
            screen.getByRole("button", {
                name: "Filtreleri temizle",
            }),
        );

        expect(onResetFilters)
            .toHaveBeenCalledTimes(1);
    });

    it("onResetFilters verilmediğinde temizleme butonu göstermez", () => {
        renderList({
            locations: [],
            hasActiveFilters: true,
            onResetFilters: undefined,
        });

        expect(
            screen.queryByRole("button", {
                name: "Filtreleri temizle",
            }),
        ).toBeNull();
    });
});

describe("LocationList actions", () => {
    it("doğru lokasyonun silme callback fonksiyonunu çağırır", () => {
        renderList();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Ankara Havalimanı lokasyonunu sil",
            }),
        );

        expect(onDelete)
            .toHaveBeenCalledExactlyOnceWith(
                secondLocation,
            );
    });

    it("doğru lokasyonun aktiflik callback fonksiyonunu çağırır", () => {
        renderList();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Ankara Havalimanı lokasyonunu aktif et",
            }),
        );

        expect(onToggleStatus)
            .toHaveBeenCalledExactlyOnceWith(
                secondLocation,
            );
    });

    it("bütün kartlarda işlemleri devre dışı bırakabilir", () => {
        renderList({
            actionsDisabled: true,
        });

        const buttons =
            screen.getAllByRole<HTMLButtonElement>(
                "button",
            );

        expect(buttons).toHaveLength(4);

        expect(
            buttons.every(
                (button) => button.disabled,
            ),
        ).toBe(true);
    });

    it("busyLocationId değerini yalnızca ilgili karta aktarır", () => {
        renderList({
            busyLocationId: secondLocation.id,
            actionsDisabled: true,
        });

        const articles =
            screen.getAllByRole("article");

        expect(
            within(articles[0]).queryByText(
                "İşlem yapılıyor...",
            ),
        ).toBeNull();

        expect(
            within(articles[1]).getByText(
                "İşlem yapılıyor...",
            ),
        ).toBeTruthy();
    });

    it("busyLocationId null olduğunda yüklenme mesajı göstermez", () => {
        renderList({
            busyLocationId: null,
        });

        expect(
            screen.queryByText(
                "İşlem yapılıyor...",
            ),
        ).toBeNull();
    });

    it("lokasyon listesi güncellendiğinde kaldırılan kaydı artık göstermez", () => {
        const { rerender } = renderList();

        rerender(
            <LocationList
                locations={[location]}
                onToggleStatus={onToggleStatus}
                onDelete={onDelete}
            />,
        );

        expect(
            screen.queryByRole("heading", {
                name: secondLocation.name,
            }),
        ).toBeNull();

        expect(
            screen.getAllByRole("article"),
        ).toHaveLength(1);
    });
});

describe("LocationList empty state action security", () => {
    it("işlemler kilitliyken ilk lokasyonu oluştur bağlantısını devre dışı bırakır", () => {
        render(
            <LocationList
                locations={[]}
                actionsDisabled={true}
                onToggleStatus={vi.fn()}
                onDelete={vi.fn()}
            />,
        );

        const link = screen.getByRole("link", {
            name: "İlk lokasyonu oluştur",
        });

        expect(
            link.getAttribute("aria-disabled"),
        ).toBe("true");

        expect(
            link.getAttribute("tabindex"),
        ).toBe("-1");

        expect(fireEvent.click(link))
            .toBe(false);
    });

    it("işlemler kilitliyken filtre temizleme butonunu devre dışı bırakır", () => {
        const onResetFilters = vi.fn();

        render(
            <LocationList
                locations={[]}
                hasActiveFilters={true}
                actionsDisabled={true}
                onResetFilters={onResetFilters}
                onToggleStatus={vi.fn()}
                onDelete={vi.fn()}
            />,
        );

        const button =
            screen.getByRole<HTMLButtonElement>(
                "button",
                {
                    name: /Filtreleri temizle/i,
                },
            );

        expect(button.disabled).toBe(true);

        fireEvent.click(button);

        expect(onResetFilters)
            .not.toHaveBeenCalled();
    });
});