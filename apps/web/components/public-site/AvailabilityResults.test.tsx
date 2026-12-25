// @vitest-environment jsdom

import {
    afterEach,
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
    PublicAvailabilityResponse,
} from "@/types/public-availability";

import {
    PublicApiError,
} from "@/lib/public-site/error-utils";

import AvailabilityResults from "./AvailabilityResults";

afterEach(() => {
    cleanup();
});

const data: PublicAvailabilityResponse = {
    items: [
        {
            id: "vehicle-1",
            make: "Renault",
            model: "Clio",
            modelYear: 2024,
            category: "ECONOMY",
            transmission: "AUTOMATIC",
            fuelType: "PETROL",
            seatCount: 5,
            hasAirConditioning: true,
            dailyPrice: "1500.00",
            currency: "TRY",
        },
    ],
    pagination: {
        page: 1,
        limit: 1,
        hasNextPage: true,
    },
};

describe("AvailabilityResults", () => {
    it("idle durumunda kiralama bilgisi seçim mesajını gösterir", () => {
        render(
            <AvailabilityResults
                state={{ status: "idle" }}
                selectedVehicleId={null}
                onSelect={vi.fn()}
                onPageChange={vi.fn()}
                onRetry={vi.fn()}
            />,
        );

        expect(
            screen.getByText(
                "Kiralama bilgilerinizi seçiniz",
            ),
        ).toBeTruthy();

        expect(
            screen.queryAllByRole("article"),
        ).toHaveLength(0);
    });

    it("loading durumunda yüklenme mesajını gösterir", () => {
        render(
            <AvailabilityResults
                state={{ status: "loading" }}
                selectedVehicleId={null}
                onSelect={vi.fn()}
                onPageChange={vi.fn()}
                onRetry={vi.fn()}
            />,
        );

        expect(
            screen.getByText(
                "Müsait araçlar aranıyor",
            ),
        ).toBeTruthy();

        expect(
            screen.getByRole("status")
                .getAttribute("aria-busy"),
        ).toBe("true");

        expect(
            screen.queryAllByRole("article"),
        ).toHaveLength(0);
    });

    it("error durumunda güvenli hata mesajını gösterir ve retry işlemini iletir", () => {
        const onRetry = vi.fn();

        render(
            <AvailabilityResults
                state={{
                    status: "error",
                    error: new PublicApiError(
                        502,
                        "INTERNAL_ERROR",
                    ),
                }}
                selectedVehicleId={null}
                onSelect={vi.fn()}
                onPageChange={vi.fn()}
                onRetry={onRetry}
            />,
        );

        expect(
            screen.getByText("Araçlar getirilemedi"),
        ).toBeTruthy();

        expect(
            screen.getByRole("alert").textContent,
        ).toBe(
            "Beklenmeyen bir hata oluştu. Lütfen tekrar deneyiniz.",
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Tekrar dene",
            }),
        );

        expect(onRetry).toHaveBeenCalledTimes(1);
    });

    it("success durumunda araç listesini gösterir", () => {
        render(
            <AvailabilityResults
                state={{
                    status: "success",
                    data,
                }}
                selectedVehicleId={null}
                onSelect={vi.fn()}
                onPageChange={vi.fn()}
                onRetry={vi.fn()}
            />,
        );

        expect(
            screen.getByRole("heading", {
                name: "Renault Clio",
            }),
        ).toBeTruthy();

        expect(
            screen.getAllByRole("article"),
        ).toHaveLength(1);
    });

    it("başarılı ama boş response için boş liste mesajı gösterir", () => {
        render(
            <AvailabilityResults
                state={{
                    status: "success",
                    data: {
                        items: [],
                        pagination: {
                            page: 1,
                            limit: 20,
                            hasNextPage: false,
                        },
                    },
                }}
                selectedVehicleId={null}
                onSelect={vi.fn()}
                onPageChange={vi.fn()}
                onRetry={vi.fn()}
            />,
        );

        expect(
            screen.getByText(
                "Müsait araç bulunamadı",
            ),
        ).toBeTruthy();

        expect(
            screen.queryByRole("alert"),
        ).toBeNull();
    });

    it("yeni sorgu yüklenirken önceki araç listesini göstermez", () => {
        const props = {
            selectedVehicleId: null,
            onSelect: vi.fn(),
            onPageChange: vi.fn(),
            onRetry: vi.fn(),
        };

        const { rerender } = render(
            <AvailabilityResults
                {...props}
                state={{
                    status: "success",
                    data,
                }}
            />,
        );

        expect(
            screen.getByText("Renault Clio"),
        ).toBeTruthy();

        rerender(
            <AvailabilityResults
                {...props}
                state={{ status: "loading" }}
            />,
        );

        expect(
            screen.queryByText("Renault Clio"),
        ).toBeNull();

        expect(
            screen.getByText(
                "Müsait araçlar aranıyor",
            ),
        ).toBeTruthy();
    });

    it("sonuçları yenile butonu retry işlemini çağırır", () => {
        const onRetry = vi.fn();

        render(
            <AvailabilityResults
                state={{
                    status: "success",
                    data,
                }}
                selectedVehicleId={null}
                onSelect={vi.fn()}
                onPageChange={vi.fn()}
                onRetry={onRetry}
            />,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Sonuçları yenile",
            }),
        );

        expect(onRetry).toHaveBeenCalledTimes(1);
    });

    it("araç seçimi ve sayfa değişikliğini üst bileşene iletir", () => {
        const onSelect = vi.fn();
        const onPageChange = vi.fn();

        render(
            <AvailabilityResults
                state={{
                    status: "success",
                    data,
                }}
                selectedVehicleId="vehicle-1"
                onSelect={onSelect}
                onPageChange={onPageChange}
                onRetry={vi.fn()}
            />,
        );

        const selectButton = screen.getByRole(
            "button",
            { name: "Aracı seç: Renault Clio" },
        );

        expect(
            selectButton.getAttribute("aria-pressed"),
        ).toBe("true");

        fireEvent.click(selectButton);

        expect(onSelect).toHaveBeenCalledWith(
            "vehicle-1",
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Sonraki",
            }),
        );

        expect(onPageChange).toHaveBeenCalledWith(2);
    });
});
