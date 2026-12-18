import { describe, expect, it } from "vitest";

import {
    isValidExtraServiceId,
} from "./id-validation";

describe("isValidExtraServiceId", () => {
    it.each([
        "a",
        "1",
        "service-123",
        "extra_service_123",
        "ABC123",
        "abc_DEF-123",
        "550e8400-e29b-41d4-a716-446655440000",
        "a".repeat(128),
    ])(
        "geçerli ek hizmet ID'sini kabul eder: %s",
        (id) => {
            expect(
                isValidExtraServiceId(id),
            ).toBe(true);
        },
    );

    it.each([
        undefined,
        null,
        123,
        true,
        {},
        [],
    ].map((value) => [value]))(
        "geçersiz veri tipini reddeder: %j",
        (id) => {
            expect(
                isValidExtraServiceId(id),
            ).toBe(false);
        },
    );

    it.each([
        "",
        " ",
        "  service-123",
        "service-123  ",
        "service 123",
        "abc/123",
        "abc\\123",
        "../service",
        "..",
        ".",
        "service?name=GPS",
        "service#123",
        "service%2F123",
        "service@123",
        "service:123",
        "service&123",
        "service=123",
        "service+123",
        "service\n",
        "\tservice",
        "şube-123",
        "服务",
        "🚗",
        "a".repeat(129),
    ])(
        "geçersiz ID biçimini reddeder: %j",
        (id) => {
            expect(
                isValidExtraServiceId(id),
            ).toBe(false);
        },
    );
});