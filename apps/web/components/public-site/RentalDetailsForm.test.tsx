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
    within,
} from "@testing-library/react";

import type {
    PublicLocation,
} from "@/types/public-catalog";

import type {
    RentalDetailsFormValues,
} from "@/types/public-availability";

import RentalDetailsForm from "./RentalDetailsForm";

afterEach(() => {
    cleanup();
});

const locations: PublicLocation[] = [
    {
        id: "pickup-location",
        name: "Ankara Ofis",
        address: null,
        type: "BRANCH",
        timeZone: null,
        allowsPickup: true,
        allowsReturn: false,
    },
    {
        id: "return-location",
        name: "Berlin Ofis",
        address: null,
        type: "BRANCH",
        timeZone: "Europe/Berlin",
        allowsPickup: false,
        allowsReturn: true,
    },
    {
        id: "both-location",
        name: "İstanbul Havalimanı",
        address: null,
        type: "AIRPORT",
        timeZone: "Europe/Istanbul",
        allowsPickup: true,
        allowsReturn: true,
    },
];

const emptyValues: RentalDetailsFormValues = {
    pickupLocationId: "",
    returnLocationId: "",
    pickupAtLocal: "",
    returnAtLocal: "",
};

describe("RentalDetailsForm", () => {
    it("alış ve iade lokasyonlarını doğru filtreler", () => {
        render(
            <RentalDetailsForm
                locations={locations}
                tenantTimeZone="Europe/Istanbul"
                values={emptyValues}
                errors={{}}
                onChange={vi.fn()}
            />,
        );

        const pickupSelect = screen.getByRole(
            "combobox",
            { name: "Alış lokasyonu" },
        );

        const returnSelect = screen.getByRole(
            "combobox",
            { name: "İade lokasyonu" },
        );

        expect(
            within(pickupSelect).getByRole("option", {
                name: "Ankara Ofis",
            }),
        ).toBeTruthy();

        expect(
            within(pickupSelect).queryByRole("option", {
                name: "Berlin Ofis",
            }),
        ).toBeNull();

        expect(
            within(returnSelect).getByRole("option", {
                name: "Berlin Ofis",
            }),
        ).toBeTruthy();

        expect(
            within(returnSelect).queryByRole("option", {
                name: "Ankara Ofis",
            }),
        ).toBeNull();

        expect(
            within(pickupSelect).getByRole("option", {
                name: "İstanbul Havalimanı",
            }),
        ).toBeTruthy();

        expect(
            within(returnSelect).getByRole("option", {
                name: "İstanbul Havalimanı",
            }),
        ).toBeTruthy();
    });

        it("mevcut form seçimlerini gösterir", () => {
        render(
            <RentalDetailsForm
                locations={locations}
                tenantTimeZone="Europe/Istanbul"
                values={{
                    pickupLocationId: "pickup-location",
                    returnLocationId: "return-location",
                    pickupAtLocal: "2027-01-05T10:00",
                    returnAtLocal: "2027-01-07T10:00",
                }}
                errors={{}}
                onChange={vi.fn()}
            />,
        );

        expect(
            screen.getByRole<HTMLSelectElement>(
                "combobox",
                { name: "Alış lokasyonu" },
            ).value,
        ).toBe("pickup-location");

        expect(
            screen.getByRole<HTMLSelectElement>(
                "combobox",
                { name: "İade lokasyonu" },
            ).value,
        ).toBe("return-location");

        expect(
            screen.getByLabelText<HTMLInputElement>(
                "Alış tarihi ve saati",
            ).value,
        ).toBe("2027-01-05T10:00");

        expect(
            screen.getByLabelText<HTMLInputElement>(
                "İade tarihi ve saati",
            ).value,
        ).toBe("2027-01-07T10:00");
    });

        it("alış lokasyonu değişikliğini bildirir", () => {
        const onChange = vi.fn();

        render(
            <RentalDetailsForm
                locations={locations}
                tenantTimeZone="Europe/Istanbul"
                values={emptyValues}
                errors={{}}
                onChange={onChange}
            />,
        );

        fireEvent.change(
            screen.getByRole("combobox", {
                name: "Alış lokasyonu",
            }),
            {
                target: { value: "pickup-location" },
            },
        );

        expect(onChange).toHaveBeenCalledWith(
            "pickupLocationId",
            "pickup-location",
        );
    });

    it("iade lokasyonu değişikliğini bildirir", () => {
        const onChange = vi.fn();

        render(
            <RentalDetailsForm
                locations={locations}
                tenantTimeZone="Europe/Istanbul"
                values={emptyValues}
                errors={{}}
                onChange={onChange}
            />,
        );

        fireEvent.change(
            screen.getByRole("combobox", {
                name: "İade lokasyonu",
            }),
            {
                target: { value: "return-location" },
            },
        );

        expect(onChange).toHaveBeenCalledWith(
            "returnLocationId",
            "return-location",
        );
    });

        it("alış tarihi değişikliğini bildirir", () => {
        const onChange = vi.fn();

        render(
            <RentalDetailsForm
                locations={locations}
                tenantTimeZone="Europe/Istanbul"
                values={emptyValues}
                errors={{}}
                onChange={onChange}
            />,
        );

        fireEvent.change(
            screen.getByLabelText("Alış tarihi ve saati"),
            {
                target: {
                    value: "2027-01-05T10:00",
                },
            },
        );

        expect(onChange).toHaveBeenCalledWith(
            "pickupAtLocal",
            "2027-01-05T10:00",
        );
    });

    it("iade tarihi değişikliğini bildirir", () => {
        const onChange = vi.fn();

        render(
            <RentalDetailsForm
                locations={locations}
                tenantTimeZone="Europe/Istanbul"
                values={emptyValues}
                errors={{}}
                onChange={onChange}
            />,
        );

        fireEvent.change(
            screen.getByLabelText("İade tarihi ve saati"),
            {
                target: {
                    value: "2027-01-07T10:00",
                },
            },
        );

        expect(onChange).toHaveBeenCalledWith(
            "returnAtLocal",
            "2027-01-07T10:00",
        );
    });

        it("seçilen lokasyonun saat dilimini gösterir", () => {
        render(
            <RentalDetailsForm
                locations={locations}
                tenantTimeZone="Europe/Istanbul"
                values={{
                    ...emptyValues,
                    returnLocationId: "return-location",
                }}
                errors={{}}
                onChange={vi.fn()}
            />,
        );

        expect(
            screen.getByText(
                "Yerel saat dilimi: Europe/Berlin",
            ),
        ).toBeTruthy();
    });

    it("lokasyon timezone null ise tenant timezone gösterir", () => {
        render(
            <RentalDetailsForm
                locations={locations}
                tenantTimeZone="Europe/Istanbul"
                values={{
                    ...emptyValues,
                    pickupLocationId: "pickup-location",
                }}
                errors={{}}
                onChange={vi.fn()}
            />,
        );

        expect(
            screen.getByText(
                "Yerel saat dilimi: Europe/Istanbul",
            ),
        ).toBeTruthy();
    });

        it("hata mesajlarını ilgili form alanlarıyla ilişkilendirir", () => {
        render(
            <RentalDetailsForm
                locations={locations}
                tenantTimeZone="Europe/Istanbul"
                values={emptyValues}
                errors={{
                    pickupLocationId: "Alış lokasyonu seçiniz.",
                    returnAtLocal: "Geçerli bir iade tarihi seçiniz.",
                }}
                onChange={vi.fn()}
            />,
        );

        const pickupSelect = screen.getByRole(
            "combobox",
            { name: "Alış lokasyonu" },
        );

        const returnInput = screen.getByLabelText(
            "İade tarihi ve saati",
        );

        const pickupError = screen.getByText(
            "Alış lokasyonu seçiniz.",
        );

        const returnError = screen.getByText(
            "Geçerli bir iade tarihi seçiniz.",
        );

        expect(
            pickupSelect.getAttribute("aria-invalid"),
        ).toBe("true");

        expect(
            returnInput.getAttribute("aria-invalid"),
        ).toBe("true");

        expect(
            pickupSelect.getAttribute("aria-describedby"),
        ).toBe(pickupError.id);

        expect(
            returnInput.getAttribute("aria-describedby"),
        ).toBe(returnError.id);
    });

        it("uygun lokasyon yoksa seçim alanlarını devre dışı bırakır", () => {
        render(
            <RentalDetailsForm
                locations={[]}
                tenantTimeZone="Europe/Istanbul"
                values={emptyValues}
                errors={{}}
                onChange={vi.fn()}
            />,
        );

        expect(
            screen.getByRole<HTMLSelectElement>(
                "combobox",
                { name: "Alış lokasyonu" },
            ).disabled,
        ).toBe(true);

        expect(
            screen.getByRole<HTMLSelectElement>(
                "combobox",
                { name: "İade lokasyonu" },
            ).disabled,
        ).toBe(true);

        expect(
            screen.getAllByText("Uygun lokasyon bulunamadı."),
        ).toHaveLength(2);
    });
});