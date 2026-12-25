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
    PublicAvailableVehicle,
} from "@/types/public-availability";

import PublicVehicleCard from "./PublicVehicleCard";

afterEach(() => {
    cleanup();
});

const vehicle: PublicAvailableVehicle = {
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
};

describe("PublicVehicleCard", () => {

    it.each([
        ["TRY", "1500.00", "₺1.500,00"],
        ["EUR", "50.50", "€50,50"],
        ["USD", "99.99", "$99,99"],
    ] as const)(
        "%s günlük fiyatını Türkçe biçimde gösterir",
        (currency, dailyPrice, expectedLabel) => {
            render(
                <PublicVehicleCard
                    vehicle={{ ...vehicle, dailyPrice, currency }}
                    isSelected={false}
                    onSelect={vi.fn()}
                />,
            );

            expect(screen.getByText("Günlük fiyat")).toBeTruthy();
            expect(screen.getByText(expectedLabel)).toBeTruthy();
        },
    );

    it("aracın müşteriye açık özelliklerini gösterir", () => {
        render(
            <PublicVehicleCard
                vehicle={vehicle}
                isSelected={false}
                onSelect={vi.fn()}
            />,
        );

        expect(
            screen.getByRole("heading", {
                name: "Renault Clio",
            }),
        ).toBeTruthy();

        expect(
            screen.getByText("2024 model · Ekonomi"),
        ).toBeTruthy();

        expect(screen.getByText("Otomatik")).toBeTruthy();
        expect(screen.getByText("Benzin")).toBeTruthy();
        expect(screen.getByText("5 kişi")).toBeTruthy();
    });

    it.each([
        [true, "Klima var"],
        [false, "Klima yok"],
        [null, "Klima bilgisi belirtilmemiş"],
    ] as const)(
        "klima bilgisi %s olduğunda doğru metni gösterir",
        (hasAirConditioning, expectedLabel) => {
            render(
                <PublicVehicleCard
                    vehicle={{
                        ...vehicle,
                        hasAirConditioning,
                    }}
                    isSelected={false}
                    onSelect={vi.fn()}
                />,
            );

            expect(
                screen.getByText(expectedLabel),
            ).toBeTruthy();
        },
    );

    it("aracın medya bilgisi olmadığı için placeholder gösterir", () => {
        render(
            <PublicVehicleCard
                vehicle={vehicle}
                isSelected={false}
                onSelect={vi.fn()}
            />,
        );

        expect(
            screen.getByText("Araç görseli bulunmuyor"),
        ).toBeTruthy();
    });

    it("seçim yapıldığında araç id değerini bildirir", () => {
        const onSelect = vi.fn();

        render(
            <PublicVehicleCard
                vehicle={vehicle}
                isSelected={false}
                onSelect={onSelect}
            />,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Aracı seç: Renault Clio",
            }),
        );

        expect(onSelect).toHaveBeenCalledTimes(1);

        expect(onSelect).toHaveBeenCalledWith(
            "vehicle-1",
        );
    });

    it("seçili araç durumunu doğru gösterir", () => {
        render(
            <PublicVehicleCard
                vehicle={vehicle}
                isSelected={true}
                onSelect={vi.fn()}
            />,
        );

        expect(
            screen.getByText("Seçili araç"),
        ).toBeTruthy();

        expect(
            screen.getByRole("button", {
                name: "Aracı seç: Renault Clio",
            }).getAttribute("aria-pressed"),
        ).toBe("true");
    });

    it("seçili olmayan araç durumunu doğru gösterir", () => {
        render(
            <PublicVehicleCard
                vehicle={vehicle}
                isSelected={false}
                onSelect={vi.fn()}
            />,
        );

        expect(
            screen.queryByText("Seçili araç"),
        ).toBeNull();

        expect(
            screen.getByRole("button", {
                name: "Aracı seç: Renault Clio",
            }).getAttribute("aria-pressed"),
        ).toBe("false");
    });

    it("fazladan gelen hassas araç bilgilerini göstermez", () => {
        const vehicleWithSensitiveFields = {
            ...vehicle,
            plate: "38 ABC 123",
            internalCode: "SECRET-CODE",
            notes: "Gizli araç notu",
            tenantId: "private-tenant",
        };

        render(
            <PublicVehicleCard
                vehicle={vehicleWithSensitiveFields}
                isSelected={false}
                onSelect={vi.fn()}
            />,
        );

        expect(
            screen.queryByText(/38 ABC 123/),
        ).toBeNull();

        expect(
            screen.queryByText(/SECRET-CODE/),
        ).toBeNull();

        expect(
            screen.queryByText(/Gizli araç notu/),
        ).toBeNull();

        expect(
            screen.queryByText(/private-tenant/),
        ).toBeNull();
    });
});
