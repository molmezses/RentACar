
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
