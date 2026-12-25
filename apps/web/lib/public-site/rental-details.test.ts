import { describe, expect, it } from "vitest";

import type {
    PublicLocation,
} from "@/types/public-catalog";

import type {
    RentalDetailsFormValues,
} from "@/types/public-availability";

import {
    prepareAvailabilityQuery,
} from "./rental-details";

const now = Date.parse("2026-12-24T00:00:00Z");

const locations: PublicLocation[] = [
    {
        id: "location-1",
        name: "Ankara Ofis",
        type: "BRANCH",
        address: null,
        allowsPickup: true,
        allowsReturn: false,
        timeZone: null,
    },
    {
        id: "location-2",
        name: "İade Ofisi",
        type: "BRANCH",
        address: null,
        allowsPickup: false,
        allowsReturn: true,
        timeZone: "Europe/Berlin",
    },
];

const values: RentalDetailsFormValues = {
    pickupLocationId: "location-1",
    returnLocationId: "location-2",
    pickupAtLocal: "2027-01-05T10:00",
    returnAtLocal: "2027-01-07T10:00",
};

describe("prepareAvailabilityQuery", () => {

    it("farklı timezone değerleriyle geçerli query oluşturur", () => {

        const result = prepareAvailabilityQuery(
            values,
            locations,
            "Europe/Istanbul",
            now,
        );

        expect(result).toEqual({
            query: {
                pickupLocationId: "location-1",
                returnLocationId: "location-2",
                pickupAt: "2027-01-05T10:00:00+03:00",
                returnAt: "2027-01-07T10:00:00+01:00",
            },
            errors: {},
        });
    });

    it("boş form için query oluşturmaz", () => {

        const result = prepareAvailabilityQuery(
            {
                pickupLocationId: "",
                returnLocationId: "",
                pickupAtLocal: "",
                returnAtLocal: "",
            },
            locations,
            "Europe/Istanbul",
            now,
        );

        expect(result.query).toBeNull();

        expect(Object.keys(result.errors)).toHaveLength(4);
    });

    it("alış yapılamayan lokasyonu reddeder", () => {

        const result = prepareAvailabilityQuery(
            {
                ...values,
                pickupLocationId: "location-2",
            },
            locations,
            "Europe/Istanbul",
            now,
        );

        expect(result.query).toBeNull();
        expect(result.errors.pickupLocationId).toBeDefined();
    });

    it("iade yapılamayan lokasyonu reddeder", () => {

        const result = prepareAvailabilityQuery(
            {
                ...values,
                returnLocationId: "location-1",
            },
            locations,
            "Europe/Istanbul",
            now,
        );

        expect(result.query).toBeNull();
        expect(result.errors.returnLocationId).toBeDefined();
    });

    it("geçersiz tarih girdisini reddeder", () => {

        const result = prepareAvailabilityQuery(
            {
                ...values,
                pickupAtLocal: "2027-02-30T10:00",
            },
            locations,
            "Europe/Istanbul",
            now,
        );

        expect(result.query).toBeNull();
        expect(result.errors.pickupAtLocal).toBeDefined();
    });

    it("geçersiz DST saatini reddeder", () => {

        const result = prepareAvailabilityQuery(
            {
                ...values,
                pickupAtLocal: "2027-03-27T10:00",
                returnAtLocal: "2027-03-28T02:30",
            },
            locations,
            "Europe/Istanbul",
            now,
        );

        expect(result.query).toBeNull();
        expect(result.errors.returnAtLocal).toBeDefined();
    });

    it("geçmiş alış tarihini reddeder", () => {

        const result = prepareAvailabilityQuery(
            {
                ...values,
                pickupAtLocal: "2026-12-23T10:00",
            },
            locations,
            "Europe/Istanbul",
            now,
        );

        expect(result.query).toBeNull();

        expect(result.errors.pickupAtLocal)
            .toBe("Alış tarihi geçmişte olamaz.");
    });

    it("iade tarihi alıştan önceyse reddeder", () => {

        const result = prepareAvailabilityQuery(
            {
                ...values,
                returnAtLocal: "2027-01-04T10:00",
            },
            locations,
            "Europe/Istanbul",
            now,
        );

        expect(result.query).toBeNull();

        expect(result.errors.returnAtLocal)
            .toBe(
                "İade tarihi alış tarihinden sonra olmalıdır.",
            );
    });

    it("90 günü aşan kiralama aralığını reddeder", () => {

        const result = prepareAvailabilityQuery(
            {
                ...values,
                returnAtLocal: "2027-05-01T10:00",
            },
            locations,
            "Europe/Istanbul",
            now,
        );

        expect(result.query).toBeNull();

        expect(result.errors.returnAtLocal)
            .toBe("Kiralama süresi 90 günü aşamaz.");
    });
});