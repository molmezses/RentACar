import { describe, expect, it } from "vitest";

import {
    LOCATION_TYPES,
    LOCATION_NAME_MAX_LENGTH,
    LOCATION_ADDRESS_MAX_LENGTH,
} from "./constants";

import {
    isCreateLocationInput,
    isUpdateLocationInput,
} from "./request-validation";

const validInput = {
    name: "Merkez Ofis",
    type: "BRANCH",
    address: "Kırşehir, Türkiye",
    isActive: true,
    allowsPickup: true,
    allowsReturn: true,
};

describe("isCreateLocationInput", () => {
    describe("request body validation", () => {
        it("geçerli request body'yi kabul eder", () => {
            expect(
                isCreateLocationInput(validInput),
            ).toBe(true);
        });

        it("yalnızca zorunlu alanları içeren isteği kabul eder", () => {
            expect(
                isCreateLocationInput({
                    name: "Merkez Ofis",
                    type: "BRANCH",
                }),
            ).toBe(true);
        });

        it.each([
            { value: null },
            { value: undefined },
            { value: [] },
            { value: "" },
            { value: 123 },
            { value: true },
        ])(
            "geçersiz request body'yi reddeder: %j",
            ({ value }) => {
                expect(
                    isCreateLocationInput(value),
                ).toBe(false);
            },
        );

        it("boş request body'yi reddeder", () => {
            expect(
                isCreateLocationInput({}),
            ).toBe(false);
        });
    });

    describe("allowed fields", () => {
        it.each([
            "id",
            "tenantId",
            "deletedAt",
            "createdAt",
            "updatedAt",
            "timeZone",
            "accessToken",
            "unknownField",
        ])(
            "izin verilmeyen %s alanını reddeder",
            (field) => {
                expect(
                    isCreateLocationInput({
                        ...validInput,
                        [field]: "invalid",
                    }),
                ).toBe(false);
            },
        );

        it("birden fazla izin verilmeyen alanı reddeder", () => {
            expect(
                isCreateLocationInput({
                    ...validInput,
                    tenantId: "another-tenant",
                    deletedAt: null,
                }),
            ).toBe(false);
        });

        it("prototype alanı içeren JSON isteğini reddeder", () => {
            const input: unknown = JSON.parse(
                '{"name":"Merkez","type":"BRANCH","__proto__":{"isActive":true}}',
            );

            expect(
                isCreateLocationInput(input),
            ).toBe(false);
        });
    });

    describe("name validation", () => {
        it.each([
            undefined,
            null,
            123,
            true,
            "",
            " ",
            "   ",
            "\t",
            "\n",
        ])(
            "geçersiz lokasyon adını reddeder: %j",
            (name) => {
                expect(
                    isCreateLocationInput({
                        ...validInput,
                        name,
                    }),
                ).toBe(false);
            },
        );

        it("tek karakterlik lokasyon adını kabul eder", () => {
            expect(
                isCreateLocationInput({
                    ...validInput,
                    name: "A",
                }),
            ).toBe(true);
        });

        it("maksimum uzunluktaki adı kabul eder", () => {
            expect(
                isCreateLocationInput({
                    ...validInput,
                    name: "A".repeat(
                        LOCATION_NAME_MAX_LENGTH,
                    ),
                }),
            ).toBe(true);
        });

        it("maksimum uzunluğu aşan adı reddeder", () => {
            expect(
                isCreateLocationInput({
                    ...validInput,
                    name: "A".repeat(
                        LOCATION_NAME_MAX_LENGTH + 1,
                    ),
                }),
            ).toBe(false);
        });

        it("isim uzunluğunu trim sonrasında kontrol eder", () => {
            expect(
                isCreateLocationInput({
                    ...validInput,
                    name: `  ${"A".repeat(
                        LOCATION_NAME_MAX_LENGTH,
                    )}  `,
                }),
            ).toBe(true);
        });

        it("Türkçe karakterleri kabul eder", () => {
            expect(
                isCreateLocationInput({
                    ...validInput,
                    name: "Çeşme Şubesi",
                }),
            ).toBe(true);
        });

        it("Unicode karakter sınırındaki adı kabul eder", () => {
            expect(
                isCreateLocationInput({
                    ...validInput,
                    name: "🚗".repeat(
                        LOCATION_NAME_MAX_LENGTH,
                    ),
                }),
            ).toBe(true);
        });

        it("Unicode karakter sınırını aşan adı reddeder", () => {
            expect(
                isCreateLocationInput({
                    ...validInput,
                    name: "🚗".repeat(
                        LOCATION_NAME_MAX_LENGTH + 1,
                    ),
                }),
            ).toBe(false);
        });
    });

    describe("type validation", () => {
        it.each(LOCATION_TYPES)(
            "geçerli lokasyon türünü kabul eder: %s",
            (type) => {
                expect(
                    isCreateLocationInput({
                        ...validInput,
                        type,
                    }),
                ).toBe(true);
            },
        );

        it.each([
            undefined,
            null,
            "",
            "OFFICE",
            "airport",
            "INVALID",
            123,
            true,
        ])(
            "geçersiz lokasyon türünü reddeder: %j",
            (type) => {
                expect(
                    isCreateLocationInput({
                        ...validInput,
                        type,
                    }),
                ).toBe(false);
            },
        );
    });

    describe("address validation", () => {
        it.each([undefined, null, "", " ", "   "])(
            "opsiyonel adres değerini kabul eder: %j",
            (address) => {
                expect(
                    isCreateLocationInput({
                        ...validInput,
                        address,
                    }),
                ).toBe(true);
            },
        );

        it.each([
            { value: 123 },
            { value: true },
            { value: {} },
            { value: [] },
        ])(
            "geçersiz adres tipini reddeder: %j",
            ({ value }) => {
                expect(
                    isCreateLocationInput({
                        ...validInput,
                        address: value,
                    }),
                ).toBe(false);
            },
        );

        it("maksimum uzunluktaki adresi kabul eder", () => {
            expect(
                isCreateLocationInput({
                    ...validInput,
                    address: "A".repeat(
                        LOCATION_ADDRESS_MAX_LENGTH,
                    ),
                }),
            ).toBe(true);
        });

        it("maksimum uzunluğu aşan adresi reddeder", () => {
            expect(
                isCreateLocationInput({
                    ...validInput,
                    address: "A".repeat(
                        LOCATION_ADDRESS_MAX_LENGTH + 1,
                    ),
                }),
            ).toBe(false);
        });

        it("adres uzunluğunu trim sonrasında kontrol eder", () => {
            expect(
                isCreateLocationInput({
                    ...validInput,
                    address: `  ${"A".repeat(
                        LOCATION_ADDRESS_MAX_LENGTH,
                    )}  `,
                }),
            ).toBe(true);
        });

        it("Unicode adres karakter sınırını kabul eder", () => {
            expect(
                isCreateLocationInput({
                    ...validInput,
                    address: "🚗".repeat(
                        LOCATION_ADDRESS_MAX_LENGTH,
                    ),
                }),
            ).toBe(true);
        });

        it("Unicode adres karakter sınırının aşılmasını reddeder", () => {
            expect(
                isCreateLocationInput({
                    ...validInput,
                    address: "🚗".repeat(
                        LOCATION_ADDRESS_MAX_LENGTH + 1,
                    ),
                }),
            ).toBe(false);
        });
    });

    describe.each([
        "isActive",
        "allowsPickup",
        "allowsReturn",
    ])("%s validation", (field) => {
        it.each([
            { value: undefined },
            { value: true },
            { value: false },
        ])(
            "geçerli boolean değerini kabul eder: %j",
            ({ value }) => {
                expect(
                    isCreateLocationInput({
                        ...validInput,
                        [field]: value,
                    }),
                ).toBe(true);
            },
        );

        it.each([
            { value: null },
            { value: "true" },
            { value: "false" },
            { value: "" },
            { value: 0 },
            { value: 1 },
            { value: {} },
            { value: [] },
        ])(
            "geçersiz boolean değerini reddeder: %j",
            ({ value }) => {
                expect(
                    isCreateLocationInput({
                        ...validInput,
                        [field]: value,
                    }),
                ).toBe(false);
            },
        );
    });

    describe("additional behavior", () => {
        it("bütün boolean alanların false olmasını kabul eder", () => {
            expect(
                isCreateLocationInput({
                    ...validInput,
                    isActive: false,
                    allowsPickup: false,
                    allowsReturn: false,
                }),
            ).toBe(true);
        });

        it("orijinal request body'yi değiştirmez", () => {
            const input = {
                ...validInput,
                name: "  Merkez Ofis  ",
                address: "  Ankara  ",
            };

            const snapshot = { ...input };

            isCreateLocationInput(input);

            expect(input).toEqual(snapshot);
        });
    });
});

describe("isUpdateLocationInput", () => {
    describe("request body validation", () => {
        it("bütün geçerli alanları içeren isteği kabul eder", () => {
            expect(
                isUpdateLocationInput(validInput),
            ).toBe(true);
        });

        it.each([
            { value: null },
            { value: undefined },
            { value: [] },
            { value: "" },
            { value: 123 },
            { value: true },
        ])(
            "geçersiz request body'yi reddeder: %j",
            ({ value }) => {
                expect(
                    isUpdateLocationInput(value),
                ).toBe(false);
            },
        );

        it("boş güncelleme isteğini reddeder", () => {
            expect(
                isUpdateLocationInput({}),
            ).toBe(false);
        });

        it("yalnızca undefined alan içeren isteği reddeder", () => {
            expect(
                isUpdateLocationInput({
                    name: undefined,
                }),
            ).toBe(false);
        });

        it("bütün alanlar undefined olduğunda isteği reddeder", () => {
            expect(
                isUpdateLocationInput({
                    name: undefined,
                    type: undefined,
                    address: undefined,
                    isActive: undefined,
                    allowsPickup: undefined,
                    allowsReturn: undefined,
                }),
            ).toBe(false);
        });
    });

    describe("partial updates", () => {
        it.each([
            { input: { name: "Yeni Ofis" } },
            { input: { type: "AIRPORT" } },
            { input: { address: "Ankara" } },
            { input: { address: null } },
            { input: { isActive: true } },
            { input: { isActive: false } },
            { input: { allowsPickup: true } },
            { input: { allowsPickup: false } },
            { input: { allowsReturn: true } },
            { input: { allowsReturn: false } },
        ])(
            "tek alanlı geçerli güncellemeyi kabul eder: %j",
            ({ input }) => {
                expect(
                    isUpdateLocationInput(input),
                ).toBe(true);
            },
        );

        it("birden fazla alanın güncellenmesini kabul eder", () => {
            expect(
                isUpdateLocationInput({
                    name: "Havalimanı Ofisi",
                    type: "AIRPORT",
                    address: null,
                    isActive: false,
                }),
            ).toBe(true);
        });

        it("geçerli alanla birlikte undefined alanı kabul eder", () => {
            expect(
                isUpdateLocationInput({
                    name: undefined,
                    isActive: false,
                }),
            ).toBe(true);
        });
    });

    describe("allowed fields", () => {
        it.each([
            "id",
            "tenantId",
            "deletedAt",
            "createdAt",
            "updatedAt",
            "timeZone",
            "accessToken",
            "unknownField",
        ])(
            "izin verilmeyen %s alanını reddeder",
            (field) => {
                expect(
                    isUpdateLocationInput({
                        isActive: false,
                        [field]: "invalid",
                    }),
                ).toBe(false);
            },
        );

        it("prototype alanı içeren isteği reddeder", () => {
            const input: unknown = JSON.parse(
                '{"isActive":false,"__proto__":{"name":"Invalid"}}',
            );

            expect(
                isUpdateLocationInput(input),
            ).toBe(false);
        });

        it("izin verilmeyen alan undefined olsa bile isteği reddeder", () => {
            expect(
                isUpdateLocationInput({
                    name: "Yeni Ofis",
                    tenantId: undefined,
                }),
            ).toBe(false);
        });
    });

    describe("name validation", () => {
        it.each([
            { value: null },
            { value: 123 },
            { value: true },
            { value: "" },
            { value: " " },
            { value: "   " },
            { value: "\t" },
            { value: "\n" },
            { value: {} },
            { value: [] },
        ])(
            "geçersiz lokasyon adını reddeder: %j",
            ({ value }) => {
                expect(
                    isUpdateLocationInput({
                        name: value,
                    }),
                ).toBe(false);
            },
        );

        it("tek karakterlik adı kabul eder", () => {
            expect(
                isUpdateLocationInput({ name: "A" }),
            ).toBe(true);
        });

        it("maksimum uzunluktaki adı kabul eder", () => {
            expect(
                isUpdateLocationInput({
                    name: "A".repeat(
                        LOCATION_NAME_MAX_LENGTH,
                    ),
                }),
            ).toBe(true);
        });

        it("maksimum uzunluğu aşan adı reddeder", () => {
            expect(
                isUpdateLocationInput({
                    name: "A".repeat(
                        LOCATION_NAME_MAX_LENGTH + 1,
                    ),
                }),
            ).toBe(false);
        });

        it("isim uzunluğunu trim sonrasında kontrol eder", () => {
            expect(
                isUpdateLocationInput({
                    name: `  ${"A".repeat(
                        LOCATION_NAME_MAX_LENGTH,
                    )}  `,
                }),
            ).toBe(true);
        });

        it("Türkçe karakterleri kabul eder", () => {
            expect(
                isUpdateLocationInput({
                    name: "Çeşme Şubesi",
                }),
            ).toBe(true);
        });

        it("Unicode karakter sınırındaki adı kabul eder", () => {
            expect(
                isUpdateLocationInput({
                    name: "🚗".repeat(
                        LOCATION_NAME_MAX_LENGTH,
                    ),
                }),
            ).toBe(true);
        });

        it("Unicode karakter sınırını aşan adı reddeder", () => {
            expect(
                isUpdateLocationInput({
                    name: "🚗".repeat(
                        LOCATION_NAME_MAX_LENGTH + 1,
                    ),
                }),
            ).toBe(false);
        });
    });

    describe("type validation", () => {
        it.each(LOCATION_TYPES)(
            "geçerli lokasyon türünü kabul eder: %s",
            (type) => {
                expect(
                    isUpdateLocationInput({ type }),
                ).toBe(true);
            },
        );

        it.each([
            { value: null },
            { value: "" },
            { value: "OFFICE" },
            { value: "airport" },
            { value: "INVALID" },
            { value: 123 },
            { value: true },
        ])(
            "geçersiz lokasyon türünü reddeder: %j",
            ({ value }) => {
                expect(
                    isUpdateLocationInput({
                        type: value,
                    }),
                ).toBe(false);
            },
        );
    });

    describe("address validation", () => {
        it.each([
            { value: null },
            { value: "" },
            { value: " " },
            { value: "   " },
        ])(
            "geçerli adres değerini kabul eder: %j",
            ({ value }) => {
                expect(
                    isUpdateLocationInput({
                        address: value,
                    }),
                ).toBe(true);
            },
        );

        it.each([
            { value: 123 },
            { value: true },
            { value: {} },
            { value: [] },
        ])(
            "geçersiz adres tipini reddeder: %j",
            ({ value }) => {
                expect(
                    isUpdateLocationInput({
                        address: value,
                    }),
                ).toBe(false);
            },
        );

        it("maksimum uzunluktaki adresi kabul eder", () => {
            expect(
                isUpdateLocationInput({
                    address: "A".repeat(
                        LOCATION_ADDRESS_MAX_LENGTH,
                    ),
                }),
            ).toBe(true);
        });

        it("maksimum uzunluğu aşan adresi reddeder", () => {
            expect(
                isUpdateLocationInput({
                    address: "A".repeat(
                        LOCATION_ADDRESS_MAX_LENGTH + 1,
                    ),
                }),
            ).toBe(false);
        });

        it("adres uzunluğunu trim sonrasında kontrol eder", () => {
            expect(
                isUpdateLocationInput({
                    address: `  ${"A".repeat(
                        LOCATION_ADDRESS_MAX_LENGTH,
                    )}  `,
                }),
            ).toBe(true);
        });

        it("Unicode adres karakter sınırını kabul eder", () => {
            expect(
                isUpdateLocationInput({
                    address: "🚗".repeat(
                        LOCATION_ADDRESS_MAX_LENGTH,
                    ),
                }),
            ).toBe(true);
        });

        it("Unicode adres karakter sınırını aşan değeri reddeder", () => {
            expect(
                isUpdateLocationInput({
                    address: "🚗".repeat(
                        LOCATION_ADDRESS_MAX_LENGTH + 1,
                    ),
                }),
            ).toBe(false);
        });
    });

    describe.each([
        "isActive",
        "allowsPickup",
        "allowsReturn",
    ])("%s validation", (field) => {
        it.each([true, false])(
            "geçerli boolean değerini kabul eder: %j",
            (value) => {
                expect(
                    isUpdateLocationInput({
                        [field]: value,
                    }),
                ).toBe(true);
            },
        );

        it.each([
            { value: null },
            { value: "true" },
            { value: "false" },
            { value: "" },
            { value: 0 },
            { value: 1 },
            { value: {} },
            { value: [] },
        ])(
            "geçersiz boolean değerini reddeder: %j",
            ({ value }) => {
                expect(
                    isUpdateLocationInput({
                        [field]: value,
                    }),
                ).toBe(false);
            },
        );

        it("tek başına undefined değeri reddeder", () => {
            expect(
                isUpdateLocationInput({
                    [field]: undefined,
                }),
            ).toBe(false);
        });
    });

    describe("additional behavior", () => {
        it("bütün boolean alanların false olmasını kabul eder", () => {
            expect(
                isUpdateLocationInput({
                    isActive: false,
                    allowsPickup: false,
                    allowsReturn: false,
                }),
            ).toBe(true);
        });

        it("geçerli alanların yanında geçersiz alan varsa isteği reddeder", () => {
            expect(
                isUpdateLocationInput({
                    name: "Yeni Ofis",
                    isActive: false,
                    allowsPickup: "true",
                }),
            ).toBe(false);
        });

        it("orijinal request body'yi değiştirmez", () => {
            const input = {
                name: "  Yeni Ofis  ",
                address: "  Ankara  ",
                isActive: false,
            };

            const snapshot = { ...input };

            isUpdateLocationInput(input);

            expect(input).toEqual(snapshot);
        });
    });
});

describe("Location request validation regression", () => {
    it.each([
        { value: [] },
        { value: ["Merkez Ofis"] },
        { value: {} },
        { value: { name: "Merkez Ofis" } },
    ])(
        "create işleminde geçersiz name değerini reddeder: %j",
        ({ value }) => {
            expect(
                isCreateLocationInput({
                    ...validInput,
                    name: value,
                }),
            ).toBe(false);
        },
    );

    it.each([
        { value: [] },
        { value: ["BRANCH"] },
        { value: {} },
        { value: { type: "BRANCH" } },
    ])(
        "create işleminde geçersiz type değerini reddeder: %j",
        ({ value }) => {
            expect(
                isCreateLocationInput({
                    ...validInput,
                    type: value,
                }),
            ).toBe(false);
        },
    );

    it.each([
        { value: [] },
        { value: ["BRANCH"] },
        { value: {} },
        { value: { type: "BRANCH" } },
    ])(
        "update işleminde geçersiz type değerini reddeder: %j",
        ({ value }) => {
            expect(
                isUpdateLocationInput({
                    type: value,
                }),
            ).toBe(false);
        },
    );

    it.each([
        "constructor",
        "prototype",
        "__proto__",
    ])(
        "create işleminde izin verilmeyen %s alanını reddeder",
        (field) => {
            const input = {
                ...validInput,
                [field]: {
                    isActive: false,
                },
            };

            expect(
                isCreateLocationInput(input),
            ).toBe(false);
        },
    );

    it.each([
        "constructor",
        "prototype",
        "__proto__",
    ])(
        "update işleminde izin verilmeyen %s alanını reddeder",
        (field) => {
            const input = {
                isActive: false,
                [field]: {
                    name: "Invalid",
                },
            };

            expect(
                isUpdateLocationInput(input),
            ).toBe(false);
        },
    );
});