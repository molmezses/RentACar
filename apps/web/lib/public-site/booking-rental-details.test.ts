import {
    describe,
    expect,
    it,
} from "vitest";

import type {
    BookingRentalDetails,
} from "@/types/booking";

import type {
    PublicLocation,
} from "@/types/public-catalog";

import {
    restoreRentalDetailsFormValues,
    toBookingRentalDetails,
} from "./booking-rental-details";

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
];

const details: BookingRentalDetails = {
    pickupLocationId: "pickup-location",
    returnLocationId: "return-location",
    pickupAt: "2027-01-05T10:00:00+03:00",
    returnAt: "2027-01-07T10:00:00+01:00",
};

describe("restoreRentalDetailsFormValues", () => {
    it("kiralama bilgilerini lokasyonların yerel saatleriyle forma aktarır", () => {
        const result = restoreRentalDetailsFormValues(
            details,
            locations,
            "Europe/Istanbul",
        );

        expect(result).toEqual({
            pickupLocationId: "pickup-location",
            returnLocationId: "return-location",
            pickupAtLocal: "2027-01-05T10:00",
            returnAtLocal: "2027-01-07T10:00",
        });
    });

    it("boş booking bilgileri için boş form döndürür", () => {
        const result = restoreRentalDetailsFormValues(
            {
                pickupLocationId: null,
                returnLocationId: null,
                pickupAt: null,
                returnAt: null,
            },
            locations,
            "Europe/Istanbul",
        );

        expect(result).toEqual({
            pickupLocationId: "",
            returnLocationId: "",
            pickupAtLocal: "",
            returnAtLocal: "",
        });
    });

    it("artık mevcut olmayan lokasyonu forma geri yüklemez", () => {
        const result = restoreRentalDetailsFormValues(
            details,
            [],
            "Europe/Istanbul",
        );

        expect(result).toEqual({
            pickupLocationId: "",
            returnLocationId: "",
            pickupAtLocal: "",
            returnAtLocal: "",
        });
    });

    it("alış yapılamayan lokasyonu geri yüklemez", () => {
        const result = restoreRentalDetailsFormValues(
            {
                ...details,
                pickupLocationId: "return-location",
            },
            locations,
            "Europe/Istanbul",
        );

        expect(result.pickupLocationId).toBe("");
        expect(result.pickupAtLocal).toBe("");
    });

    it("geçersiz ISO tarihi için boş tarih döndürür", () => {
        const result = restoreRentalDetailsFormValues(
            {
                ...details,
                pickupAt: "invalid-date",
            },
            locations,
            "Europe/Istanbul",
        );

        expect(result.pickupAtLocal).toBe("");
        expect(result.pickupLocationId).toBe(
            "pickup-location",
        );
    });

    it("ISO tarihi seçilen lokasyonun güncel timezone değerine dönüştürür", () => {
        const result = restoreRentalDetailsFormValues(
            {
                ...details,
                returnAt: "2027-01-07T10:00:00+03:00",
            },
            locations,
            "Europe/Istanbul",
        );

        expect(result.returnAtLocal).toBe(
            "2027-01-07T08:00",
        );
    });
});

describe("toBookingRentalDetails", () => {
    it("doğrulanmış query bilgilerini pagination olmadan döndürür", () => {
        const result = toBookingRentalDetails({
            pickupLocationId: "pickup-location",
            returnLocationId: "return-location",
            pickupAt: "2027-01-05T10:00:00+03:00",
            returnAt: "2027-01-07T10:00:00+01:00",
            page: 2,
            limit: 20,
        });

        expect(result).toEqual(details);
    });

    it("query null olduğunda kiralama bilgilerini temizler", () => {
        expect(
            toBookingRentalDetails(null),
        ).toEqual({
            pickupLocationId: null,
            returnLocationId: null,
            pickupAt: null,
            returnAt: null,
        });
    });
});