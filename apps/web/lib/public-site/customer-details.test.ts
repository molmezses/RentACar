import { describe, expect, it } from "vitest";

import type {
    CustomerDetailsFormValues,
} from "@/types/public-customer";

import {
    createInitialCustomerDetails,
} from "./booking-state";

import {
    normalizeCustomerPhone,
    normalizeCustomerEmail,
    prepareCustomerDetails,
} from "./customer-details";

const pickupAt = "2027-05-10T10:00:00+03:00";
const pickupTimeZone = "Europe/Istanbul";

const validValues: CustomerDetailsFormValues = {
    firstName: "Ahmet",
    lastName: "Yılmaz",
    phone: "+905551112233",
    email: "ahmet@example.com",
    emailConfirmation: "ahmet@example.com",
    dateOfBirth: "1998-05-10",
    flightNumber: "",
};

function prepare(
    overrides: Partial<CustomerDetailsFormValues> = {},
) {
    return prepareCustomerDetails(
        {
            ...validValues,
            ...overrides,
        },
        pickupAt,
        pickupTimeZone,
    );
}

describe("normalizeCustomerPhone", () => {

    it("telefon numarasını değiştirmeden döndürür", () => {
        expect(
            normalizeCustomerPhone("+905551112233"),
        ).toBe("+905551112233");
    });

    it("boşlukları parantezleri ve tireleri kaldırır", () => {
        expect(
            normalizeCustomerPhone(
                "  +90 (555) 111-22-33  ",
            ),
        ).toBe("+905551112233");
    });

    it("ülke kodunu kendiliğinden eklemez", () => {
        expect(
            normalizeCustomerPhone("0555 111 22 33"),
        ).toBe("05551112233");
    });
});

describe("normalizeCustomerEmail", () => {

    it("boşlukları kaldırır ve küçük harfe dönüştürür", () => {
        expect(
            normalizeCustomerEmail(" AHMET@EXAMPLE.COM "),
        ).toBe("ahmet@example.com");
    });
});

describe("prepareCustomerDetails", () => {

    it("geçerli müşteri bilgilerini kabul eder", () => {
        const result = prepare();

        expect(result.errors).toEqual({});

        expect(result.data).toEqual({
            customer: {
                firstName: "Ahmet",
                lastName: "Yılmaz",
                phone: "+905551112233",
                email: "ahmet@example.com",
                dateOfBirth: "1998-05-10",
            },
        });
    });

    it("boş formun zorunlu alanlarını doğrular", () => {
        const result = prepareCustomerDetails(
            createInitialCustomerDetails(),
            pickupAt,
            pickupTimeZone,
        );

        expect(result.data).toBeNull();

        expect(result.errors).toEqual({
            firstName: "Adınızı giriniz.",
            lastName: "Soyadınızı giriniz.",
            phone: "Telefon numaranızı giriniz.",
            email: "E-posta adresinizi giriniz.",
            emailConfirmation:
                "E-posta adresinizi tekrar giriniz.",
            dateOfBirth: "Doğum tarihinizi giriniz.",
        });
    });

    it("müşteri bilgilerini normalize eder", () => {
        const result = prepare({
            firstName: "  Ahmet  ",
            lastName: "  Yılmaz ",
            phone: "+90 (555) 111-22-33",
            email: " AHMET@EXAMPLE.COM ",
            emailConfirmation: "ahmet@example.com",
            flightNumber: " TK1234 ",
        });

        expect(result.data).toEqual({
            customer: {
                firstName: "Ahmet",
                lastName: "Yılmaz",
                phone: "+905551112233",
                email: "ahmet@example.com",
                dateOfBirth: "1998-05-10",
            },
            flightNumber: "TK1234",
        });

        expect(result.errors).toEqual({});
    });

    it("maksimum 100 karakter uzunluğundaki adı kabul eder", () => {
        expect(
            prepare({
                firstName: "a".repeat(100),
            }).data,
        ).not.toBeNull();
    });

    it("100 karakter üzerindeki adı reddeder", () => {
        const result = prepare({
            firstName: "a".repeat(101),
        });

        expect(result.data).toBeNull();
        expect(result.errors.firstName).toBeDefined();
    });

    it("maksimum 100 karakter uzunluğundaki soyadı kabul eder", () => {
        expect(
            prepare({
                lastName: "a".repeat(100),
            }).data,
        ).not.toBeNull();
    });

    it("100 karakter üzerindeki soyadı reddeder", () => {
        const result = prepare({
            lastName: "a".repeat(101),
        });

        expect(result.data).toBeNull();
        expect(result.errors.lastName).toBeDefined();
    });

    it("yalnızca boşluk içeren ad ve soyadı reddeder", () => {
        const result = prepare({
            firstName: "   ",
            lastName: "   ",
        });

        expect(result.data).toBeNull();
        expect(result.errors.firstName).toBeDefined();
        expect(result.errors.lastName).toBeDefined();
    });

    it.each([
        "05551112233",
        "905551112233",
        "+05551112233",
        "+90abc123",
        "+",
        "+1234567890123456",
    ])(
        "geçersiz telefon numarasını reddeder: %s",
        (phone) => {
            const result = prepare({ phone });

            expect(result.data).toBeNull();
            expect(result.errors.phone).toBeDefined();
        },
    );

    it("15 rakam içeren uluslararası telefon formatını kabul eder", () => {
        const result = prepare({
            phone: "+123456789012345",
        });

        expect(result.data).not.toBeNull();
    });

    it.each([
        "invalid-email",
        "ahmet@",
        "@example.com",
        "ahmet@example",
        "ahmet example@example.com",
        "ahmet@@example.com",
    ])(
        "geçersiz e-posta formatını reddeder: %s",
        (email) => {
            const result = prepare({
                email,
                emailConfirmation: email,
            });

            expect(result.data).toBeNull();
            expect(result.errors.email).toBeDefined();
        },
    );

    it("254 karakter üzerindeki e-posta adresini reddeder", () => {
        const email =
            `${"a".repeat(250)}@example.com`;

        const result = prepare({
            email,
            emailConfirmation: email,
        });

        expect(result.data).toBeNull();
        expect(result.errors.email).toBeDefined();
    });

    it("e-posta adresleri eşleşmiyorsa reddeder", () => {
        const result = prepare({
            emailConfirmation: "other@example.com",
        });

        expect(result.data).toBeNull();

        expect(result.errors.emailConfirmation).toBe(
            "E-posta adresleri eşleşmiyor.",
        );
    });

    it("normalize edildikten sonra eşleşen e-postaları kabul eder", () => {
        const result = prepare({
            email: " AHMET@EXAMPLE.COM ",
            emailConfirmation: "ahmet@example.com",
        });

        expect(result.data).not.toBeNull();
    });

    it("boş e-posta tekrar alanını reddeder", () => {
        const result = prepare({
            emailConfirmation: "",
        });

        expect(result.data).toBeNull();
        expect(result.errors.emailConfirmation).toBeDefined();
    });

    it("18 yaşından küçük müşteriyi reddeder", () => {
        const result = prepare({
            dateOfBirth: "2010-05-10",
        });

        expect(result.data).toBeNull();
        expect(result.errors.dateOfBirth).toBeDefined();
    });

    it("tam 18 yaşında olan müşteriyi kabul eder", () => {
        expect(
            prepare({
                dateOfBirth: "2009-05-10",
            }).data,
        ).not.toBeNull();
    });

    it("geçersiz doğum tarihini reddeder", () => {
        const result = prepare({
            dateOfBirth: "1998-02-30",
        });

        expect(result.data).toBeNull();
        expect(result.errors.dateOfBirth).toBeDefined();
    });

    it("boş uçuş numarasını payload nesnesine eklemez", () => {
        const result = prepare({
            flightNumber: "   ",
        });

        expect(result.data).not.toBeNull();
        expect(result.data).not.toHaveProperty("flightNumber");
    });

    it("geçerli uçuş numarasını payload nesnesine ekler", () => {
        expect(
            prepare({
                flightNumber: "TK1234",
            }).data?.flightNumber,
        ).toBe("TK1234");
    });

    it("32 karakter uzunluğundaki uçuş numarasını kabul eder", () => {
        expect(
            prepare({
                flightNumber: "A".repeat(32),
            }).data,
        ).not.toBeNull();
    });

    it("32 karakter üzerindeki uçuş numarasını reddeder", () => {
        const result = prepare({
            flightNumber: "A".repeat(33),
        });

        expect(result.data).toBeNull();
        expect(result.errors.flightNumber).toBeDefined();
    });

    it("emailConfirmation bilgisini backend payloadına eklemez", () => {
        const result = prepare();

        expect(result.data).not.toBeNull();

        expect(result.data).not.toHaveProperty(
            "emailConfirmation",
        );

        expect(result.data?.customer).not.toHaveProperty(
            "emailConfirmation",
        );
    });

    it("orijinal form değerlerini değiştirmez", () => {
        const values = {
            ...validValues,
            firstName: " Ahmet ",
            email: "AHMET@EXAMPLE.COM",
        };

        const original = { ...values };

        prepareCustomerDetails(
            values,
            pickupAt,
            pickupTimeZone,
        );

        expect(values).toEqual(original);
    });
});