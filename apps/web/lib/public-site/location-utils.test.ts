import { describe, expect, it } from "vitest";

import type { PublicLocation } from "@/types/public-catalog";

import {
    getPickupLocations,
    getReturnLocations,
} from "./location-utils";

const locations: PublicLocation[] = [
    {
        id: "location-1",
        name: "Merkez Ofis",
        type: "BRANCH",
        address: null,
        allowsPickup: true,
        allowsReturn: true,
        timeZone: null,
    },
    {
        id: "location-2",
        name: "Havalimanı",
        type: "AIRPORT",
        address: null,
        allowsPickup: true,
        allowsReturn: false,
        timeZone: null,
    },
    {
        id: "location-3",
        name: "Otogar",
        type: "OTHER",
        address: null,
        allowsPickup: false,
        allowsReturn: true,
        timeZone: null,
    },
];

describe("getPickupLocations", () => {
    it("yalnızca alış yapılabilen lokasyonları döndürür", () => {
        const result = getPickupLocations(locations);

        expect(result.map((location) => location.id))
            .toEqual(["location-1", "location-2"]);
    });

    it("boş dizi için boş dizi döndürür", () => {
        expect(getPickupLocations([])).toEqual([]);
    });

    it("alış yapılabilen lokasyon yoksa boş dizi döndürür", () => {
        expect(getPickupLocations([locations[2]]))
            .toEqual([]);
    });
});

describe("getReturnLocations", () => {
    it("yalnızca iade yapılabilen lokasyonları döndürür", () => {
        const result = getReturnLocations(locations);

        expect(result.map((location) => location.id))
            .toEqual(["location-1", "location-3"]);
    });

    it("boş dizi için boş dizi döndürür", () => {
        expect(getReturnLocations([])).toEqual([]);
    });

    it("iade yapılabilen lokasyon yoksa boş dizi döndürür", () => {
        expect(getReturnLocations([locations[1]]))
            .toEqual([]);
    });
});

describe("location filtering immutability", () => {
    it("orijinal lokasyon dizisini değiştirmez", () => {
        const original = structuredClone(locations);

        getPickupLocations(locations);
        getReturnLocations(locations);

        expect(locations).toEqual(original);
    });
});