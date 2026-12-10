import {
    describe,
    expect,
    it,
} from "vitest";

import {
    isValidLocationId,
} from "./id-validation";

describe("isValidLocationId", () => {
    it.each([
        "a",
        "A",
        "123",
        "location-123",
        "location_123",
        "cm123abc456",
        "ABC-123_xyz",
        "a".repeat(128),
    ])(
        "geçerli lokasyon ID değerini kabul eder: %s",
        (id) => {
            expect(
                isValidLocationId(id),
            ).toBe(true);
        },
    );

    it.each([
        { value: "" },
        { value: " " },
        { value: "a".repeat(129) },
        { value: null },
        { value: undefined },
        { value: 123 },
        { value: true },
        { value: {} },
        { value: [] },
        { value: ["location-123"] },
        { value: "../location" },
        { value: "location/123" },
        { value: "location\\123" },
        { value: "location?123" },
        { value: "location#123" },
        { value: "location%2F123" },
        { value: "location 123" },
        { value: "location\n" },
        { value: "location\r" },
        { value: "location\r\n" },
        { value: "location\t" },
        { value: "location\u0000" },
        { value: "lokasyon-şube" },
        { value: "location-🚗" },
        { value: "https://example.com" },
    ])(
        "geçersiz lokasyon ID değerini reddeder: %j",
        ({ value }) => {
            expect(
                isValidLocationId(value),
            ).toBe(false);
        },
    );
});