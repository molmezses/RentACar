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
    PublicAvailabilityResponse,
} from "@/types/public-availability";

import PublicVehicleList from "./PublicVehicleList";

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

const vehicles: PublicAvailableVehicle[] = [
    vehicle,
    {
        ...vehicle,
        id: "vehicle-2",
        make: "Toyota",
        model: "Corolla",
    },
];

const data: PublicAvailabilityResponse = {
    items: vehicles,
    pagination: {
        page: 1,
        limit: 2,
        hasNextPage: true,
    },
};

describe("PublicVehicleList", () => {
    it("API tarafından gönderilen araçları listeler", () => {
        render(
            <PublicVehicleList
                data={data}
                selectedVehicleId={null}
                onSelect={vi.fn()}
                onPageChange={vi.fn()}
            />,
        );

        expect(
            screen.getByRole("heading", {
                name: "Renault Clio",
            }),
        ).toBeTruthy();

        expect(
            screen.getByRole("heading", {
                name: "Toyota Corolla",
            }),
        ).toBeTruthy();

        expect(
            screen.getAllByRole("article"),
        ).toHaveLength(2);
    });

    it("boş araç listesi için uygun mesaj gösterir", () => {
        render(
            <PublicVehicleList
                data={{
                    items: [],
                    pagination: {
                        page: 1,
                        limit: 20,
                        hasNextPage: false,
                    },
                }}
                selectedVehicleId={null}
                onSelect={vi.fn()}
                onPageChange={vi.fn()}
            />,
        );

        expect(
            screen.getByText("Müsait araç bulunamadı"),
        ).toBeTruthy();

        expect(
            screen.queryAllByRole("article"),
        ).toHaveLength(0);
    });

    it("araç seçimini üst bileşene bildirir", () => {
        const onSelect = vi.fn();

        render(
            <PublicVehicleList
                data={data}
                selectedVehicleId={null}
                onSelect={onSelect}
                onPageChange={vi.fn()}
            />,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Aracı seç: Toyota Corolla",
            }),
        );

        expect(onSelect).toHaveBeenCalledWith(
            "vehicle-2",
        );
    });

    it("yalnızca seçilen araç kartını seçili gösterir", () => {
        render(
            <PublicVehicleList
                data={data}
                selectedVehicleId="vehicle-2"
                onSelect={vi.fn()}
                onPageChange={vi.fn()}
            />,
        );

        expect(
            screen.getByRole("button", {
                name: "Aracı seç: Renault Clio",
            }).getAttribute("aria-pressed"),
        ).toBe("false");

        expect(
            screen.getByRole("button", {
                name: "Aracı seç: Toyota Corolla",
            }).getAttribute("aria-pressed"),
        ).toBe("true");
    });

    it("ilk sayfada önceki sayfa butonunu devre dışı bırakır", () => {
        render(
            <PublicVehicleList
                data={data}
                selectedVehicleId={null}
                onSelect={vi.fn()}
                onPageChange={vi.fn()}
            />,
        );

        expect(
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: "Önceki" },
            ).disabled,
        ).toBe(true);
    });

    it("sonraki sayfa numarasını üst bileşene bildirir", () => {
        const onPageChange = vi.fn();

        render(
            <PublicVehicleList
                data={data}
                selectedVehicleId={null}
                onSelect={vi.fn()}
                onPageChange={onPageChange}
            />,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Sonraki",
            }),
        );

        expect(onPageChange).toHaveBeenCalledWith(2);
    });

    it("önceki sayfa numarasını üst bileşene bildirir", () => {
        const onPageChange = vi.fn();

        render(
            <PublicVehicleList
                data={{
                    ...data,
                    pagination: {
                        ...data.pagination,
                        page: 2,
                    },
                }}
                selectedVehicleId={null}
                onSelect={vi.fn()}
                onPageChange={onPageChange}
            />,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Önceki",
            }),
        );

        expect(onPageChange).toHaveBeenCalledWith(1);
    });

    it("son sayfada sonraki sayfa butonunu devre dışı bırakır", () => {
        render(
            <PublicVehicleList
                data={{
                    ...data,
                    pagination: {
                        ...data.pagination,
                        page: 2,
                        hasNextPage: false,
                    },
                }}
                selectedVehicleId={null}
                onSelect={vi.fn()}
                onPageChange={vi.fn()}
            />,
        );

        expect(
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: "Sonraki" },
            ).disabled,
        ).toBe(true);
    });

    it("maksimum offset sınırına kadar sayfa geçişine izin verir", () => {
        const onPageChange = vi.fn();

        render(
            <PublicVehicleList
                data={{
                    items: vehicles,
                    pagination: {
                        page: 500,
                        limit: 2,
                        hasNextPage: true,
                    },
                }}
                selectedVehicleId={null}
                onSelect={vi.fn()}
                onPageChange={onPageChange}
            />,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Sonraki",
            }),
        );

        expect(onPageChange).toHaveBeenCalledWith(501);
    });

    it("maksimum offset sınırını aşan sayfa geçişini engeller", () => {
        const onPageChange = vi.fn();

        render(
            <PublicVehicleList
                data={{
                    items: vehicles,
                    pagination: {
                        page: 501,
                        limit: 2,
                        hasNextPage: true,
                    },
                }}
                selectedVehicleId={null}
                onSelect={vi.fn()}
                onPageChange={onPageChange}
            />,
        );

        expect(
            screen.getByRole<HTMLButtonElement>(
                "button",
                { name: "Sonraki" },
            ).disabled,
        ).toBe(true);

        fireEvent.click(
            screen.getByRole("button", {
                name: "Sonraki",
            }),
        );

        expect(onPageChange).not.toHaveBeenCalled();
    });

    it("sonraki sayfa boş olsa bile önceki sayfaya dönülebilir", () => {
        const onPageChange = vi.fn();

        render(
            <PublicVehicleList
                data={{
                    items: [],
                    pagination: {
                        page: 2,
                        limit: 20,
                        hasNextPage: false,
                    },
                }}
                selectedVehicleId={null}
                onSelect={vi.fn()}
                onPageChange={onPageChange}
            />,
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Önceki",
            }),
        );

        expect(onPageChange).toHaveBeenCalledWith(1);
    });

    it("müsaitliğin rezervasyon garantisi olmadığını belirtir", () => {
        render(
            <PublicVehicleList
                data={data}
                selectedVehicleId={null}
                onSelect={vi.fn()}
                onPageChange={vi.fn()}
            />,
        );

        expect(
            screen.getByText(
                "Müsaitlik, rezervasyon onayı garantisi değildir.",
            ),
        ).toBeTruthy();
    });
});
