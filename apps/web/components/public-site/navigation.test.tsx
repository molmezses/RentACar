// @vitest-environment jsdom

import {
    afterEach,
    describe,
    expect,
    it,
} from "vitest";

import {
    cleanup,
    render,
    screen,
    within,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import PublicHeader from "./PublicHeader";
import PublicFooter from "./PublicFooter";

import PublicTrackingPage from "@/app/(public)/book/[slug]/track/page";

import {
    buildPublicSiteRoutes,
} from "@/lib/public-site/routes";

afterEach(() => {
    cleanup();
});

function createHeader(
    slug = "atlas",
    companyName = "Atlas Rent A Car",
) {
    const routes = buildPublicSiteRoutes(slug);

    return (
        <PublicHeader
            companyName={companyName}
            bookingHref={routes.booking}
            trackingHref={routes.tracking}
        />
    );
}

describe("PublicHeader", () => {

    it("şirket adını ve ana sayfa bağlantısını gösterir", () => {
        render(createHeader());

        const link = screen.getByRole("link", {
            name: "Atlas Rent A Car",
        });

        expect(link.getAttribute("href")).toBe(
            "/book/atlas",
        );
    });

    it("erişilebilir navigasyon alanı oluşturur", () => {
        render(createHeader());

        expect(
            screen.getByRole("navigation", {
                name: "Ana navigasyon",
            }),
        ).toBeDefined();
    });

    it("rezervasyon bağlantısını doğru rotaya yönlendirir", () => {
        render(createHeader());

        const navigation = screen.getByRole(
            "navigation",
        );

        const link = within(navigation).getByRole(
            "link",
            {
                name: "Rezervasyon",
            },
        );

        expect(link.getAttribute("href")).toBe(
            "/book/atlas",
        );
    });

    it("takip bağlantısını doğru rotaya yönlendirir", () => {
        render(createHeader());

        const link = screen.getByRole("link", {
            name: "Rezervasyon Takibi",
        });

        expect(link.getAttribute("href")).toBe(
            "/book/atlas/track",
        );
    });

    it("tenant değiştiğinde şirket adını ve bağlantıları günceller", () => {
        const { rerender } = render(
            createHeader(),
        );

        rerender(
            createHeader(
                "mustafa",
                "Mustafa Rent A Car",
            ),
        );

        expect(
            screen.queryByRole("link", {
                name: "Atlas Rent A Car",
            }),
        ).toBeNull();

        expect(
            screen.getByRole("link", {
                name: "Mustafa Rent A Car",
            }).getAttribute("href"),
        ).toBe("/book/mustafa");

        expect(
            screen.getByRole("link", {
               name: /^Rezervasyon$/,
            }).getAttribute("href"),
        ).toBe("/book/mustafa");

        expect(
            screen.getByRole("link", {
                name: "Rezervasyon Takibi",
            }).getAttribute("href"),
        ).toBe("/book/mustafa/track");
    });

    it("admin ve tenant yönetim bağlantılarını göstermez", () => {
        render(createHeader());

        const links = screen.getAllByRole("link");

        for (const link of links) {
            const href = link.getAttribute("href");

            expect(href).not.toMatch(
                /^\/(admin|tenant)(\/|$)/,
            );
        }
    });

    it("bağlantılara klavye ile erişilebilir", async () => {
        const user = userEvent.setup();

        render(createHeader());

        await user.tab();

        expect(document.activeElement).toBe(
            screen.getByRole("link", {
                name: "Atlas Rent A Car",
            }),
        );

        await user.tab();

        expect(document.activeElement).toBe(
            screen.getByRole("link", {
                name: "Rezervasyon",
            }),
        );

        await user.tab();

        expect(document.activeElement).toBe(
            screen.getByRole("link", {
                name: "Rezervasyon Takibi",
            }),
        );
    });
});

describe("PublicFooter", () => {

    it("doğru şirket adını gösterir", () => {
        render(
            <PublicFooter
                companyName="Atlas Rent A Car"
            />,
        );

        const footer = screen.getByRole(
            "contentinfo",
        );

        expect(footer.textContent).toContain(
            "Atlas Rent A Car",
        );
    });

    it("tenant değiştiğinde şirket adını günceller", () => {
        const { rerender } = render(
            <PublicFooter
                companyName="Atlas Rent A Car"
            />,
        );

        rerender(
            <PublicFooter
                companyName="Mustafa Rent A Car"
            />,
        );

        expect(
            screen.getByRole("contentinfo").textContent,
        ).toContain("Mustafa Rent A Car");

        expect(
            screen.queryByText("Atlas Rent A Car"),
        ).toBeNull();
    });
});

describe("PublicTrackingPage", () => {

    it("rezervasyon takip başlığını gösterir", () => {
        render(<PublicTrackingPage />);

        expect(
            screen.getByRole("heading", {
                name: "Rezervasyon Takibi",
                level: 1,
            }),
        ).toBeDefined();
    });

    it("takip hizmetinin henüz kullanıma açılmadığını belirtir", () => {
        render(<PublicTrackingPage />);

        expect(
            screen.getByText(
                /Rezervasyon takip hizmeti henüz kullanıma açık değildir/i,
            ),
        ).toBeDefined();
    });

    it("aktif olmayan takip işlemi için form göstermez", () => {
        const { container } = render(
            <PublicTrackingPage />,
        );

        expect(
            container.querySelector("form"),
        ).toBeNull();
    });
});