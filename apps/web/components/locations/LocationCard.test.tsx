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

import type {
    Location,
    LocationType,
} from "@/types/location";

import {
    LOCATION_TYPE_LABELS,
} from "@/lib/locations/constants";

import LocationCard from "./LocationCard";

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

const onToggleStatus = vi.fn();
const onDelete = vi.fn();

type CardProps = React.ComponentProps<
    typeof LocationCard
>;

function renderCard(
    overrides: Partial<CardProps> = {},
) {
    return render(
        <LocationCard
            location={location}
            onToggleStatus={onToggleStatus}
            onDelete={onDelete}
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

describe("LocationCard display", () => {
    it("lokasyon adını gösterir", () => {
        renderCard();

        expect(
            screen.getByRole("heading", {
                name: location.name,
            }),
        ).toBeTruthy();
    });

    it("lokasyon adresini gösterir", () => {
        renderCard();

        expect(
            screen.getByText(location.address!),
        ).toBeTruthy();
    });

    it.each([null, ""])(
        "adres bulunmadığında varsayılan mesajı gösterir: %j",
        (address) => {
            renderCard({
                location: {
                    ...location,
                    address,
                },
            });

            expect(
                screen.getByText(
                    "Adres belirtilmemiş.",
                ),
            ).toBeTruthy();
        },
    );

    it.each([
        "BRANCH",
        "AIRPORT",
        "HOTEL",
        "OTHER",
    ] satisfies LocationType[])(
        "%s türünü Türkçe etiketiyle gösterir",
        (type) => {
            renderCard({
                location: {
                    ...location,
                    type,
                },
            });

            expect(
                screen.getByText(
                    LOCATION_TYPE_LABELS[type],
                ),
            ).toBeTruthy();
        },
    );

    it("aktif lokasyonu Aktif olarak gösterir", () => {
        renderCard();

        expect(
            screen.getByText("Aktif", {
                exact: true,
            }),
        ).toBeTruthy();
    });

    it("pasif lokasyonu Pasif olarak gösterir", () => {
        renderCard({
            location: {
                ...location,
                isActive: false,
            },
        });

        expect(
            screen.getByText("Pasif", {
                exact: true,
            }),
        ).toBeTruthy();
    });

    it.each([true, false])(
        "teslim alma iznini doğru gösterir: %s",
        (allowsPickup) => {
            renderCard({
                location: {
                    ...location,
                    allowsPickup,
                },
            });

            const row = screen.getByText(
                "Araç teslim alma",
            ).parentElement!;

            expect(
                within(row).getByText(
                    allowsPickup
                        ? "İzin var"
                        : "İzin yok",
                ),
            ).toBeTruthy();
        },
    );

    it.each([true, false])(
        "iade iznini doğru gösterir: %s",
        (allowsReturn) => {
            renderCard({
                location: {
                    ...location,
                    allowsReturn,
                },
            });

            const row = screen.getByText(
                "Araç iade etme",
            ).parentElement!;

            expect(
                within(row).getByText(
                    allowsReturn
                        ? "İzin var"
                        : "İzin yok",
                ),
            ).toBeTruthy();
        },
    );

    it("iki izin de kapalı olduğunda doğru bilgileri gösterir", () => {
        renderCard({
            location: {
                ...location,
                allowsPickup: false,
                allowsReturn: false,
            },
        });

        expect(
            screen.getAllByText("İzin yok"),
        ).toHaveLength(2);
    });

    it("HTML içeren lokasyon adını metin olarak gösterir", () => {
        const name = "<script>alert(1)</script>";

        const { container } = renderCard({
            location: {
                ...location,
                name,
            },
        });

        expect(
            screen.getByRole("heading", {
                name,
            }),
        ).toBeTruthy();

        expect(
            container.querySelector("script"),
        ).toBeNull();
    });
});

describe("LocationCard actions", () => {
    it("düzenleme bağlantısını doğru route ile oluşturur", () => {
        renderCard();

        expect(
            screen.getByRole("link", {
                name: "Merkez Ofis lokasyonunu düzenle",
            }).getAttribute("href"),
        ).toBe(
            "/tenant/locations/location-1/edit",
        );
    });

    it("lokasyon ID değerini URL içerisinde encode eder", () => {
        renderCard({
            location: {
                ...location,
                id: "location/123",
            },
        });

        expect(
            screen.getByRole("link", {
                name: /lokasyonunu düzenle/,
            }).getAttribute("href"),
        ).toBe(
            "/tenant/locations/location%2F123/edit",
        );
    });

    it("aktif lokasyon için Pasife al butonu gösterir", () => {
        renderCard();

        expect(
            screen.getByRole("button", {
                name: "Merkez Ofis lokasyonunu pasife al",
            }),
        ).toBeTruthy();
    });

    it("pasif lokasyon için Aktif et butonu gösterir", () => {
        renderCard({
            location: {
                ...location,
                isActive: false,
            },
        });

        expect(
            screen.getByRole("button", {
                name: "Merkez Ofis lokasyonunu aktif et",
            }),
        ).toBeTruthy();
    });

    it("Pasife al butonuyla doğru lokasyonu callback'e gönderir", () => {
        renderCard();

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu pasife al/,
            }),
        );

        expect(onToggleStatus)
            .toHaveBeenCalledExactlyOnceWith(
                location,
            );

        expect(onDelete)
            .not.toHaveBeenCalled();
    });

    it("Aktif et butonuyla doğru lokasyonu callback'e gönderir", () => {
        const inactiveLocation = {
            ...location,
            isActive: false,
        };

        renderCard({
            location: inactiveLocation,
        });

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu aktif et/,
            }),
        );

        expect(onToggleStatus)
            .toHaveBeenCalledExactlyOnceWith(
                inactiveLocation,
            );
    });

    it("silme butonuyla doğru lokasyonu callback'e gönderir", () => {
        renderCard();

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu sil/,
            }),
        );

        expect(onDelete)
            .toHaveBeenCalledExactlyOnceWith(
                location,
            );

        expect(onToggleStatus)
            .not.toHaveBeenCalled();
    });

    it("callback çağrısından sonra aktiflik durumunu kendiliğinden değiştirmez", () => {
        renderCard();

        fireEvent.click(
            screen.getByRole("button", {
                name: /lokasyonunu pasife al/,
            }),
        );

        expect(
            screen.getByText("Aktif", {
                exact: true,
            }),
        ).toBeTruthy();
    });
});

describe("LocationCard disabled state", () => {
    it("işlem devam ederken yüklenme mesajını gösterir", () => {
        renderCard({
            isBusy: true,
            actionsDisabled: true,
        });

        expect(
            screen.getByText(
                "İşlem yapılıyor...",
            ),
        ).toBeTruthy();
    });

    it("actionsDisabled durumunda silme butonunu kilitler", () => {
        renderCard({
            actionsDisabled: true,
        });

        const button =
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: /lokasyonunu sil/ },
            );

        expect(button.disabled).toBe(true);

        fireEvent.click(button);

        expect(onDelete)
            .not.toHaveBeenCalled();
    });

    it("actionsDisabled durumunda aktiflik butonunu kilitler", () => {
        renderCard({
            actionsDisabled: true,
        });

        const button =
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: /lokasyonunu pasife al/ },
            );

        expect(button.disabled).toBe(true);

        fireEvent.click(button);

        expect(onToggleStatus)
            .not.toHaveBeenCalled();
    });

    it("actionsDisabled durumunda düzenleme bağlantısını erişilebilir biçimde işaretler", () => {
        renderCard({
            actionsDisabled: true,
        });

        const link = screen.getByRole(
            "link",
            { name: /lokasyonunu düzenle/ },
        );

        expect(
            link.getAttribute("aria-disabled"),
        ).toBe("true");

        expect(
            link.getAttribute("tabindex"),
        ).toBe("-1");
    });

    it("devre dışı düzenleme bağlantısının varsayılan davranışını engeller", () => {
        renderCard({
            actionsDisabled: true,
        });

        const link = screen.getByRole(
            "link",
            { name: /lokasyonunu düzenle/ },
        );

        expect(
            fireEvent.click(link),
        ).toBe(false);
    });

    it("normal durumda işlem butonlarını açık bırakır", () => {
        renderCard();

        expect(
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: /lokasyonunu sil/ },
            ).disabled,
        ).toBe(false);

        expect(
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: /lokasyonunu pasife al/ },
            ).disabled,
        ).toBe(false);
    });
});