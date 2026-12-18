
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
    render,
    screen,
    within,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";

import TenantSidebar from "./sidebar";
import TenantHeader from "./header";

const { pathnameMock } = vi.hoisted(() => ({
    pathnameMock: {
        value: "/tenant",
    },
}));

vi.mock("next/navigation", () => ({
    usePathname: () => pathnameMock.value,
}));

vi.mock("../logout-button", () => ({
    default: () => (
        <button type="button">
            Çıkış Yap
        </button>
    ),
}));

beforeEach(() => {
    pathnameMock.value = "/tenant";
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

function renderSidebar(pathname = "/tenant") {
    pathnameMock.value = pathname;

    return render(
        <TenantSidebar email="admin@example.com" />,
    );
}

describe("TenantSidebar navigation", () => {
    it("Araçlar bağlantısını gerçek Tenant araç rotasına yönlendirir", () => {
        renderSidebar();

        const navigation = screen.getByRole(
            "navigation",
            {
                name: "Şirket yönetimi",
            },
        );

        expect(
            within(navigation).getByRole("link", {
                name: "Araçlar",
            }),
        ).toHaveAttribute(
            "href",
            "/tenant/vehicles",
        );
    });

    it.each([
        "/tenant/vehicles",
        "/tenant/vehicles/new",
        "/tenant/vehicles/vehicle-123",
        "/tenant/vehicles/vehicle-123/edit",
    ])(
        "%s rotasında Araçlar menüsünü aktif gösterir",
        (pathname) => {
            renderSidebar(pathname);

            expect(
                screen.getByRole("link", {
                    name: "Araçlar",
                }),
            ).toHaveAttribute(
                "aria-current",
                "page",
            );

            expect(
                screen.getByRole("link", {
                    name: "Genel Bakış",
                }),
            ).not.toHaveAttribute("aria-current");
        },
    );

    it.each([
        "/tenant",
        "/tenant/vehicles-other",
    ])(
        "%s rotasında Araçlar menüsünü aktif göstermez",
        (pathname) => {
            renderSidebar(pathname);

            expect(
                screen.getByRole("link", {
                    name: "Araçlar",
                }),
            ).not.toHaveAttribute("aria-current");

            if (pathname === "/tenant") {
                expect(
                    screen.getByRole("link", {
                        name: "Genel Bakış",
                    }),
                ).toHaveAttribute(
                    "aria-current",
                    "page",
                );
            }
        },
    );

    it("mobil menüyü açıp kapatır ve erişilebilir durum bilgisini günceller", async () => {
        const user = userEvent.setup();

        renderSidebar();

        const toggleButton = screen.getByRole(
            "button",
            {
                name: "Menüyü aç",
            },
        );

        expect(toggleButton).toHaveAttribute(
            "aria-expanded",
            "false",
        );

        expect(toggleButton).toHaveAttribute(
            "aria-controls",
            "tenant-sidebar-menu",
        );

        const menu = document.getElementById(
            "tenant-sidebar-menu",
        );

        expect(menu).toBeInTheDocument();
        expect(menu).toHaveClass("hidden");

        await user.click(toggleButton);

        expect(toggleButton).toHaveAccessibleName(
            "Menüyü kapat",
        );

        expect(toggleButton).toHaveAttribute(
            "aria-expanded",
            "true",
        );

        expect(menu).toHaveClass("flex");
        expect(menu).not.toHaveClass("hidden");

        await user.click(toggleButton);

        expect(toggleButton).toHaveAccessibleName(
            "Menüyü aç",
        );

        expect(toggleButton).toHaveAttribute(
            "aria-expanded",
            "false",
        );

        expect(menu).toHaveClass("hidden");
    });

    it("mobil menüde Araçlar bağlantısı seçildiğinde menüyü kapatır", async () => {
        const user = userEvent.setup();

        renderSidebar();

        const toggleButton = screen.getByRole(
            "button",
            {
                name: "Menüyü aç",
            },
        );

        await user.click(toggleButton);

        const vehiclesLink = screen.getByRole(
            "link",
            {
                name: "Araçlar",
            },
        );

        expect(vehiclesLink).toHaveAttribute(
            "href",
            "/tenant/vehicles",
        );

        // JSDOM ortamında gerçek sayfa navigasyonu yapılmaz.
        vehiclesLink.addEventListener(
            "click",
            (event) => event.preventDefault(),
            { once: true },
        );

        await user.click(vehiclesLink);

        expect(toggleButton).toHaveAttribute(
            "aria-expanded",
            "false",
        );

        expect(
            document.getElementById(
                "tenant-sidebar-menu",
            ),
        ).toHaveClass("hidden");
    });

    it("mobil menü klavye ile açılıp kapatılabilir", async () => {
        const user = userEvent.setup();

        renderSidebar();

        const toggleButton = screen.getByRole(
            "button",
            {
                name: "Menüyü aç",
            },
        );

        await user.tab();

        expect(toggleButton).toHaveFocus();

        await user.keyboard("{Enter}");

        expect(toggleButton).toHaveAttribute(
            "aria-expanded",
            "true",
        );

        await user.keyboard(" ");

        expect(toggleButton).toHaveAttribute(
            "aria-expanded",
            "false",
        );
    });
});

describe("TenantHeader navigation", () => {
    it.each([
        {
            pathname: "/tenant",
            title: "Genel Bakış",
        },
        {
            pathname: "/tenant/vehicles",
            title: "Araç Yönetimi",
        },
        {
            pathname: "/tenant/vehicles/new",
            title: "Yeni Araç Ekle",
        },
        {
            pathname: "/tenant/vehicles/vehicle-123",
            title: "Araç Detayı",
        },
        {
            pathname: "/tenant/vehicles/vehicle-123/edit",
            title: "Araç Düzenle",
        },
    ])(
        "$pathname rotasında doğru sayfa başlığını gösterir",
        ({ pathname, title }) => {
            pathnameMock.value = pathname;

            render(<TenantHeader />);

            expect(
                screen.getByRole("heading", {
                    level: 2,
                    name: title,
                }),
            ).toBeInTheDocument();

            expect(
                screen.getByText(
                    `Yönetim Paneli / ${title}`,
                ),
            ).toBeInTheDocument();
        },
    );
});

describe("TenantSidebar location navigation", () => {
    it("Lokasyonlar bağlantısını gerçek Tenant lokasyon rotasına yönlendirir", () => {
        renderSidebar();

        const navigation = screen.getByRole(
            "navigation",
            {
                name: "Şirket yönetimi",
            },
        );

        expect(
            within(navigation).getByRole("link", {
                name: "Lokasyonlar",
            }),
        ).toHaveAttribute(
            "href",
            "/tenant/locations",
        );
    });

    it.each([
        "/tenant/locations",
        "/tenant/locations/new",
        "/tenant/locations/location-123/edit",
    ])(
        "%s rotasında Lokasyonlar menüsünü aktif gösterir",
        (pathname) => {
            renderSidebar(pathname);

            expect(
                screen.getByRole("link", {
                    name: "Lokasyonlar",
                }),
            ).toHaveAttribute(
                "aria-current",
                "page",
            );

            expect(
                screen.getByRole("link", {
                    name: "Genel Bakış",
                }),
            ).not.toHaveAttribute(
                "aria-current",
            );

            expect(
                screen.getByRole("link", {
                    name: "Araçlar",
                }),
            ).not.toHaveAttribute(
                "aria-current",
            );
        },
    );

    it.each([
        "/tenant",
        "/tenant/vehicles",
        "/tenant/vehicles/new",
        "/tenant/vehicles/vehicle-123/edit",
        "/tenant/locations-other",
        "/tenant/locations123",
    ])(
        "%s rotasında Lokasyonlar menüsünü aktif göstermez",
        (pathname) => {
            renderSidebar(pathname);

            expect(
                screen.getByRole("link", {
                    name: "Lokasyonlar",
                }),
            ).not.toHaveAttribute(
                "aria-current",
            );
        },
    );

    it("lokasyon ekranında yalnızca Lokasyonlar bağlantısı aktif olur", () => {
        renderSidebar(
            "/tenant/locations/new",
        );

        const navigation = screen.getByRole(
            "navigation",
            {
                name: "Şirket yönetimi",
            },
        );

        const activeLinks = within(navigation)
            .getAllByRole("link")
            .filter(
                (link) =>
                    link.getAttribute(
                        "aria-current",
                    ) === "page",
            );

        expect(activeLinks).toHaveLength(1);

        expect(activeLinks[0])
            .toHaveAccessibleName(
                "Lokasyonlar",
            );
    });

    it("pathname değiştiğinde aktif menüyü günceller", () => {
        const { rerender } =
            renderSidebar("/tenant/vehicles");

        expect(
            screen.getByRole("link", {
                name: "Araçlar",
            }),
        ).toHaveAttribute(
            "aria-current",
            "page",
        );

        pathnameMock.value =
            "/tenant/locations";

        rerender(
            <TenantSidebar
                email="admin@example.com"
            />,
        );

        expect(
            screen.getByRole("link", {
                name: "Lokasyonlar",
            }),
        ).toHaveAttribute(
            "aria-current",
            "page",
        );

        expect(
            screen.getByRole("link", {
                name: "Araçlar",
            }),
        ).not.toHaveAttribute(
            "aria-current",
        );
    });

    it("mobil menüde Lokasyonlar bağlantısı seçildiğinde menüyü kapatır", async () => {
        const user = userEvent.setup();

        renderSidebar();

        const toggleButton =
            screen.getByRole("button", {
                name: "Menüyü aç",
            });

        await user.click(toggleButton);

        expect(toggleButton)
            .toHaveAttribute(
                "aria-expanded",
                "true",
            );

        const locationsLink =
            screen.getByRole("link", {
                name: "Lokasyonlar",
            });

        locationsLink.addEventListener(
            "click",
            (event) => event.preventDefault(),
            { once: true },
        );

        await user.click(locationsLink);

        expect(toggleButton)
            .toHaveAttribute(
                "aria-expanded",
                "false",
            );

        expect(
            document.getElementById(
                "tenant-sidebar-menu",
            ),
        ).toHaveClass("hidden");
    });

    it("Lokasyonlar bağlantısının erişilebilir ismini doğru gösterir", () => {
        renderSidebar();

        expect(
            screen.getByRole("link", {
                name: "Lokasyonlar",
            }),
        ).toHaveAccessibleName(
            "Lokasyonlar",
        );
    });

    it("Lokasyonlar ikonunu ekran okuyuculardan gizler", () => {
        renderSidebar();

        const link = screen.getByRole(
            "link",
            {
                name: "Lokasyonlar",
            },
        );

        expect(
            link.querySelector("svg"),
        ).toHaveAttribute(
            "aria-hidden",
            "true",
        );
    });

    it("Lokasyonlar bağlantısı klavye ile seçilebilir", async () => {
        const user = userEvent.setup();

        renderSidebar();

        await user.click(
            screen.getByRole("button", {
                name: "Menüyü aç",
            }),
        );

        const locationsLink =
            screen.getByRole("link", {
                name: "Lokasyonlar",
            });

        await user.tab();
        await user.tab();
        await user.tab();

        expect(locationsLink)
            .toHaveFocus();

        locationsLink.addEventListener(
            "click",
            (event) => event.preventDefault(),
            { once: true },
        );

        await user.keyboard("{Enter}");

        expect(
            screen.getByRole("button", {
                name: "Menüyü aç",
            }),
        ).toHaveAttribute(
            "aria-expanded",
            "false",
        );
    });
});

describe("TenantHeader location navigation", () => {
    it.each([
        {
            pathname: "/tenant/locations",
            title: "Lokasyon Yönetimi",
        },
        {
            pathname: "/tenant/locations/new",
            title: "Yeni Lokasyon",
        },
        {
            pathname: "/tenant/locations/location-123/edit",
            title: "Lokasyon Düzenle",
        },
    ])(
        "$pathname rotasında doğru lokasyon başlığını gösterir",
        ({ pathname, title }) => {
            pathnameMock.value = pathname;

            render(<TenantHeader />);

            expect(
                screen.getByRole("heading", {
                    level: 2,
                    name: title,
                }),
            ).toBeInTheDocument();

            expect(
                screen.getByText(
                    `Yönetim Paneli / ${title}`,
                ),
            ).toBeInTheDocument();
        },
    );

    it("benzer ancak geçersiz lokasyon rotasını lokasyon ekranı olarak değerlendirmez", () => {
        pathnameMock.value =
            "/tenant/locations-other";

        render(<TenantHeader />);

        expect(
            screen.getByRole("heading", {
                level: 2,
                name: "Genel Bakış",
            }),
        ).toBeInTheDocument();
    });
});

describe("TenantSidebar extra service navigation", () => {
    it("Ek Hizmetler bağlantısını gerçek Tenant rotasına yönlendirir", () => {
        renderSidebar();

        const navigation = screen.getByRole("navigation", {
            name: "Şirket yönetimi",
        });

        expect(
            within(navigation).getByRole("link", {
                name: "Ek Hizmetler",
            }),
        ).toHaveAttribute(
            "href",
            "/tenant/extra-services",
        );
    });

    it.each([
        "/tenant/extra-services",
        "/tenant/extra-services/new",
        "/tenant/extra-services/service-123/edit",
    ])(
        "%s rotasında Ek Hizmetler menüsünü aktif gösterir",
        (pathname) => {
            renderSidebar(pathname);

            expect(
                screen.getByRole("link", {
                    name: "Ek Hizmetler",
                }),
            ).toHaveAttribute(
                "aria-current",
                "page",
            );
        },
    );

    it.each([
        "/tenant",
        "/tenant/vehicles",
        "/tenant/vehicles/new",
        "/tenant/vehicles/vehicle-123/edit",
        "/tenant/locations",
        "/tenant/locations/new",
        "/tenant/locations/location-123/edit",
        "/tenant/extra-services-other",
        "/tenant/extra-services123",
    ])(
        "%s rotasında Ek Hizmetler menüsünü aktif göstermez",
        (pathname) => {
            renderSidebar(pathname);

            expect(
                screen.getByRole("link", {
                    name: "Ek Hizmetler",
                }),
            ).not.toHaveAttribute("aria-current");
        },
    );

    it("ek hizmet ekranında yalnızca Ek Hizmetler bağlantısı aktif olur", () => {
        renderSidebar(
            "/tenant/extra-services/new",
        );

        const navigation = screen.getByRole("navigation", {
            name: "Şirket yönetimi",
        });

        const activeLinks = within(navigation)
            .getAllByRole("link")
            .filter(
                (link) =>
                    link.getAttribute("aria-current") === "page",
            );

        expect(activeLinks).toHaveLength(1);

        expect(
            activeLinks[0],
        ).toHaveAccessibleName("Ek Hizmetler");
    });

    it("pathname değiştiğinde aktif menüyü günceller", () => {
        const { rerender } = renderSidebar(
            "/tenant/locations",
        );

        expect(
            screen.getByRole("link", {
                name: "Lokasyonlar",
            }),
        ).toHaveAttribute("aria-current", "page");

        pathnameMock.value =
            "/tenant/extra-services";

        rerender(
            <TenantSidebar email="admin@example.com" />,
        );

        expect(
            screen.getByRole("link", {
                name: "Ek Hizmetler",
            }),
        ).toHaveAttribute("aria-current", "page");

        expect(
            screen.getByRole("link", {
                name: "Lokasyonlar",
            }),
        ).not.toHaveAttribute("aria-current");
    });

    it("ek hizmet ekranından araç ekranına geçildiğinde aktif menüyü günceller", () => {
        const { rerender } = renderSidebar(
            "/tenant/extra-services",
        );

        pathnameMock.value = "/tenant/vehicles";

        rerender(
            <TenantSidebar email="admin@example.com" />,
        );

        expect(
            screen.getByRole("link", {
                name: "Araçlar",
            }),
        ).toHaveAttribute("aria-current", "page");

        expect(
            screen.getByRole("link", {
                name: "Ek Hizmetler",
            }),
        ).not.toHaveAttribute("aria-current");
    });

    it("mobil menüde Ek Hizmetler bağlantısı seçildiğinde menüyü kapatır", async () => {
        const user = userEvent.setup();

        renderSidebar();

        const toggleButton = screen.getByRole("button", {
            name: "Menüyü aç",
        });

        await user.click(toggleButton);

        expect(toggleButton).toHaveAttribute(
            "aria-expanded",
            "true",
        );

        const extraServicesLink = screen.getByRole("link", {
            name: "Ek Hizmetler",
        });

        extraServicesLink.addEventListener(
            "click",
            (event) => event.preventDefault(),
            { once: true },
        );

        await user.click(extraServicesLink);

        expect(toggleButton).toHaveAttribute(
            "aria-expanded",
            "false",
        );

        expect(
            document.getElementById("tenant-sidebar-menu"),
        ).toHaveClass("hidden");
    });

    it("Ek Hizmetler bağlantısının erişilebilir ismini doğru gösterir", () => {
        renderSidebar();

        expect(
            screen.getByRole("link", {
                name: "Ek Hizmetler",
            }),
        ).toHaveAccessibleName("Ek Hizmetler");
    });

    it("Ek Hizmetler ikonunu ekran okuyuculardan gizler", () => {
        renderSidebar();

        const link = screen.getByRole("link", {
            name: "Ek Hizmetler",
        });

        expect(
            link.querySelector("svg"),
        ).toHaveAttribute("aria-hidden", "true");
    });

    it("Ek Hizmetler bağlantısı klavye ile seçilebilir", async () => {
        const user = userEvent.setup();

        renderSidebar();

        await user.click(
            screen.getByRole("button", {
                name: "Menüyü aç",
            }),
        );

        const extraServicesLink = screen.getByRole("link", {
            name: "Ek Hizmetler",
        });

        for (let index = 0; index < 10; index++) {
            if (document.activeElement === extraServicesLink) {
                break;
            }

            await user.tab();
        }

        expect(extraServicesLink).toHaveFocus();

        extraServicesLink.addEventListener(
            "click",
            (event) => event.preventDefault(),
            { once: true },
        );

        await user.keyboard("{Enter}");

        expect(
            screen.getByRole("button", {
                name: "Menüyü aç",
            }),
        ).toHaveAttribute("aria-expanded", "false");
    });
});

describe("TenantHeader extra service navigation", () => {
    it.each([
        {
            pathname: "/tenant/extra-services",
            title: "Ek Hizmet Yönetimi",
        },
        {
            pathname: "/tenant/extra-services/new",
            title: "Yeni Ek Hizmet",
        },
        {
            pathname: "/tenant/extra-services/service-123/edit",
            title: "Ek Hizmeti Düzenle",
        },
    ])(
        "$pathname rotasında doğru ek hizmet başlığını gösterir",
        ({ pathname, title }) => {
            pathnameMock.value = pathname;

            render(<TenantHeader />);

            expect(
                screen.getByRole("heading", {
                    level: 2,
                    name: title,
                }),
            ).toBeInTheDocument();

            expect(
                screen.getByText(
                    `Yönetim Paneli / ${title}`,
                ),
            ).toBeInTheDocument();
        },
    );

    it.each([
        "/tenant/extra-services-other",
        "/tenant/extra-services123",
    ])(
        "%s rotasını ek hizmet ekranı olarak değerlendirmez",
        (pathname) => {
            pathnameMock.value = pathname;

            render(<TenantHeader />);

            expect(
                screen.getByRole("heading", {
                    level: 2,
                    name: "Genel Bakış",
                }),
            ).toBeInTheDocument();
        },
    );

    it("pathname değiştiğinde header başlığını günceller", () => {
        pathnameMock.value = "/tenant/extra-services";

        const { rerender } = render(
            <TenantHeader />,
        );

        expect(
            screen.getByRole("heading", {
                level: 2,
                name: "Ek Hizmet Yönetimi",
            }),
        ).toBeInTheDocument();

        pathnameMock.value =
            "/tenant/extra-services/new";

        rerender(<TenantHeader />);

        expect(
            screen.getByRole("heading", {
                level: 2,
                name: "Yeni Ek Hizmet",
            }),
        ).toBeInTheDocument();
    });
});