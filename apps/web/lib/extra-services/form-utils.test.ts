import {
    describe,
    expect,
    it,
} from "vitest";

import type {
    ExtraService,
    ExtraServiceFormValues,
} from "@/types/extra-service";

import {
    DEFAULT_EXTRA_SERVICE_FORM_VALUES,
    extraServiceToFormValues,
    formValuesToCreateInput,
    getExtraServiceUpdateInput,
} from "./form-utils";

const extraService: ExtraService = {
    id: "service-123",
    name: "Bebek Koltuğu",
    description: "Çocuklar için güvenli koltuk",
    pricingType: "PER_DAY",
    price: "250.00",
    currency: "TRY",
    maxQuantity: 2,
    isActive: true,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
};

const formValues: ExtraServiceFormValues = {
    name: "Bebek Koltuğu",
    description: "Çocuklar için güvenli koltuk",
    pricingType: "PER_DAY",
    price: "250.00",
    currency: "TRY",
    maxQuantity: "2",
    isActive: true,
};

describe("DEFAULT_EXTRA_SERVICE_FORM_VALUES", () => {
    it("doğru varsayılan form değerlerini kullanır", () => {
        expect(DEFAULT_EXTRA_SERVICE_FORM_VALUES)
            .toEqual({
                name: "",
                description: "",
                pricingType: "PER_DAY",
                price: "",
                currency: "TRY",
                maxQuantity: "1",
                isActive: true,
            });
    });
});

describe("extraServiceToFormValues", () => {
    it("backend verisini form değerlerine dönüştürür", () => {
        expect(
            extraServiceToFormValues(extraService),
        ).toEqual(formValues);
    });

    it("null açıklamayı boş string olarak döndürür", () => {
        expect(
            extraServiceToFormValues({
                ...extraService,
                description: null,
            }).description,
        ).toBe("");
    });

    it("fiyatın string değerini korur", () => {
        expect(
            extraServiceToFormValues({
                ...extraService,
                price: "9999999999.99",
            }).price,
        ).toBe("9999999999.99");
    });

    it("maksimum miktarı string olarak döndürür", () => {
        expect(
            extraServiceToFormValues({
                ...extraService,
                maxQuantity: 10,
            }).maxQuantity,
        ).toBe("10");
    });

    it("pasiflik durumunu korur", () => {
        expect(
            extraServiceToFormValues({
                ...extraService,
                isActive: false,
            }).isActive,
        ).toBe(false);
    });

    it("orijinal ek hizmet nesnesini değiştirmez", () => {
        const original = {
            ...extraService,
        };

        extraServiceToFormValues(extraService);

        expect(extraService).toEqual(original);
    });
});

describe("formValuesToCreateInput", () => {
    it("form değerlerini oluşturma isteğine dönüştürür", () => {
        expect(
            formValuesToCreateInput(formValues),
        ).toEqual({
            name: "Bebek Koltuğu",
            description: "Çocuklar için güvenli koltuk",
            pricingType: "PER_DAY",
            price: "250.00",
            currency: "TRY",
            maxQuantity: 2,
            isActive: true,
        });
    });

    it("ek hizmet adındaki dış boşlukları temizler", () => {
        expect(
            formValuesToCreateInput({
                ...formValues,
                name: "  GPS  ",
            }).name,
        ).toBe("GPS");
    });

    it("açıklamadaki dış boşlukları temizler", () => {
        expect(
            formValuesToCreateInput({
                ...formValues,
                description: "  Açıklama  ",
            }).description,
        ).toBe("Açıklama");
    });

    it.each([
        "",
        " ",
        "   ",
        "\t",
        "\n",
    ])(
        "boş açıklamayı null olarak gönderir: %j",
        (description) => {
            expect(
                formValuesToCreateInput({
                    ...formValues,
                    description,
                }).description,
            ).toBeNull();
        },
    );

    it.each([
        ["0", "0.00"],
        ["0.1", "0.10"],
        ["0.01", "0.01"],
        ["250", "250.00"],
        ["250.5", "250.50"],
        ["250.55", "250.55"],
        [" 250.50 ", "250.50"],
        ["9999999999.99", "9999999999.99"],
    ])(
        "%s fiyatını %s biçimine dönüştürür",
        (price, expected) => {
            expect(
                formValuesToCreateInput({
                    ...formValues,
                    price,
                }).price,
            ).toBe(expected);
        },
    );

    it.each([
        ["1", 1],
        ["10", 10],
        [" 5 ", 5],
        ["2147483647", 2147483647],
    ])(
        "%s miktarını number değerine dönüştürür",
        (maxQuantity, expected) => {
            expect(
                formValuesToCreateInput({
                    ...formValues,
                    maxQuantity,
                }).maxQuantity,
            ).toBe(expected);
        },
    );

    it.each([
        "PER_DAY",
        "FIXED",
    ] as const)(
        "%s ücretlendirme türünü korur",
        (pricingType) => {
            expect(
                formValuesToCreateInput({
                    ...formValues,
                    pricingType,
                }).pricingType,
            ).toBe(pricingType);
        },
    );

    it.each([
        "TRY",
        "USD",
        "EUR",
    ] as const)(
        "%s para birimini korur",
        (currency) => {
            expect(
                formValuesToCreateInput({
                    ...formValues,
                    currency,
                }).currency,
            ).toBe(currency);
        },
    );

    it("false aktiflik değerini korur", () => {
        expect(
            formValuesToCreateInput({
                ...formValues,
                isActive: false,
            }).isActive,
        ).toBe(false);
    });

    it("orijinal form değerlerini değiştirmez", () => {
        const original = {
            ...formValues,
        };

        formValuesToCreateInput(formValues);

        expect(formValues).toEqual(original);
    });
});

describe("getExtraServiceUpdateInput", () => {
    it("değişiklik yoksa boş nesne döndürür", () => {
        expect(
            getExtraServiceUpdateInput(
                extraService,
                formValues,
            ),
        ).toEqual({});
    });

    it("yalnızca değiştirilen adı gönderir", () => {
        expect(
            getExtraServiceUpdateInput(
                extraService,
                {
                    ...formValues,
                    name: "  Yeni Hizmet  ",
                },
            ),
        ).toEqual({
            name: "Yeni Hizmet",
        });
    });

    it("yalnızca değiştirilen açıklamayı gönderir", () => {
        expect(
            getExtraServiceUpdateInput(
                extraService,
                {
                    ...formValues,
                    description: "Yeni açıklama",
                },
            ),
        ).toEqual({
            description: "Yeni açıklama",
        });
    });

    it("açıklama temizlendiğinde null gönderir", () => {
        expect(
            getExtraServiceUpdateInput(
                extraService,
                {
                    ...formValues,
                    description: "",
                },
            ),
        ).toEqual({
            description: null,
        });
    });

    it("yalnızca değiştirilen fiyatı gönderir", () => {
        expect(
            getExtraServiceUpdateInput(
                extraService,
                {
                    ...formValues,
                    price: "350",
                },
            ),
        ).toEqual({
            price: "350.00",
        });
    });

    it.each([
        "250",
        "250.0",
        "250.00",
        " 250.00 ",
    ])(
        "aynı fiyatın farklı gösterimini değişiklik saymaz: %s",
        (price) => {
            expect(
                getExtraServiceUpdateInput(
                    extraService,
                    {
                        ...formValues,
                        price,
                    },
                ),
            ).toEqual({});
        },
    );

    it("yalnızca dış boşluk eklenmesini değişiklik saymaz", () => {
        expect(
            getExtraServiceUpdateInput(
                extraService,
                {
                    ...formValues,
                    name: "  Bebek Koltuğu  ",
                },
            ),
        ).toEqual({});
    });

    it("ücretlendirme türü değişikliğini gönderir", () => {
        expect(
            getExtraServiceUpdateInput(
                extraService,
                {
                    ...formValues,
                    pricingType: "FIXED",
                },
            ),
        ).toEqual({
            pricingType: "FIXED",
        });
    });

    it("para birimi değişikliğini gönderir", () => {
        expect(
            getExtraServiceUpdateInput(
                extraService,
                {
                    ...formValues,
                    currency: "EUR",
                },
            ),
        ).toEqual({
            currency: "EUR",
        });
    });

    it("maksimum miktar değişikliğini gönderir", () => {
        expect(
            getExtraServiceUpdateInput(
                extraService,
                {
                    ...formValues,
                    maxQuantity: "5",
                },
            ),
        ).toEqual({
            maxQuantity: 5,
        });
    });

    it("false aktiflik değişikliğini gönderir", () => {
        expect(
            getExtraServiceUpdateInput(
                extraService,
                {
                    ...formValues,
                    isActive: false,
                },
            ),
        ).toEqual({
            isActive: false,
        });
    });

    it("pasif hizmeti aktif etmeyi destekler", () => {
        expect(
            getExtraServiceUpdateInput(
                {
                    ...extraService,
                    isActive: false,
                },
                formValues,
            ),
        ).toEqual({
            isActive: true,
        });
    });

    it("birden fazla değişikliği birlikte gönderir", () => {
        expect(
            getExtraServiceUpdateInput(
                extraService,
                {
                    ...formValues,
                    name: "GPS",
                    price: "150",
                    currency: "USD",
                    maxQuantity: "1",
                    isActive: false,
                },
            ),
        ).toEqual({
            name: "GPS",
            price: "150.00",
            currency: "USD",
            maxQuantity: 1,
            isActive: false,
        });
    });

    it("orijinal nesneleri değiştirmez", () => {
        const originalExtraService = {
            ...extraService,
        };

        const originalFormValues = {
            ...formValues,
        };

        getExtraServiceUpdateInput(
            extraService,
            formValues,
        );

        expect(extraService)
            .toEqual(originalExtraService);

        expect(formValues)
            .toEqual(originalFormValues);
    });
});