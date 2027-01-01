import {
    describe,
    expect,
    it,
} from "vitest";

import type {
    BookingState,
    BookingQuote,
} from "@/types/booking";

import {
    createInitialBookingState,
} from "./booking-state";

import {
    prepareBookingQuoteRequest,
    prepareReservationPayload,
} from "./booking-payload";

const now =
    new Date("2027-01-01T10:00:00Z").getTime();

const pickupTimeZone = "Europe/Istanbul";

const quote: BookingQuote = {
    expiresAt: now + 600_000,
    response: {
        rentalDays: 3,
        dailyPrice: "1500.00",
        vehicleTotal: "4500.00",
        extrasTotal: "600.00",
        rentalTotal: "5100.00",
        depositAmount: "3000.00",
        currency: "TRY",
        quoteToken: "examplePayload.exampleSignature",
    },
};

function createValidState(): BookingState {

    return {
        ...createInitialBookingState(),

        vehicleId: "vehicle-1",

        pickupLocationId: "location-1",

        returnLocationId: "location-2",

        pickupAt: "2027-01-10T10:00:00+03:00",

        returnAt: "2027-01-13T10:00:00+03:00",

        extras: [
            {
                extraServiceId: "extra-1",
                quantity: 2,
            },
        ],

        customerDetails: {
            firstName: " Ahmet ",
            lastName: " Yılmaz ",
            phone: "+90 (555) 111-22-33",
            email: " AHMET@example.com ",
            emailConfirmation: "ahmet@example.com",
            dateOfBirth: "1998-05-10",
            flightNumber: "",
        },

        quote: {
            response: {
                ...quote.response,
            },
            expiresAt: quote.expiresAt,
        },

        quoteVersion: 3,
    };
}

describe("prepareBookingQuoteRequest", () => {

    it("booking state üzerinden geçerli quote request oluşturur", () => {

        const result = prepareBookingQuoteRequest(
            createValidState(),
            now,
        );

        expect(result).toEqual({
            vehicleId: "vehicle-1",
            pickupLocationId: "location-1",
            returnLocationId: "location-2",
            pickupAt: "2027-01-10T10:00:00+03:00",
            returnAt: "2027-01-13T10:00:00+03:00",
            extras: [
                {
                    extraServiceId: "extra-1",
                    quantity: 2,
                },
            ],
        });
    });

    it("boş booking state için request oluşturmaz", () => {

        expect(
            prepareBookingQuoteRequest(
                createInitialBookingState(),
                now,
            ),
        ).toBeNull();
    });

    it("araç seçilmediğinde request oluşturmaz", () => {

        const state = createValidState();

        state.vehicleId = null;

        expect(
            prepareBookingQuoteRequest(state, now),
        ).toBeNull();
    });

    it("geçersiz tarih aralığında request oluşturmaz", () => {

        const state = createValidState();

        state.returnAt = state.pickupAt;

        expect(
            prepareBookingQuoteRequest(state, now),
        ).toBeNull();
    });

    it("geçersiz ek hizmet miktarını reddeder", () => {

        const state = createValidState();

        state.extras[0].quantity = 1001;

        expect(
            prepareBookingQuoteRequest(state, now),
        ).toBeNull();
    });

    it("tekrarlanan ek hizmet seçimlerini reddeder", () => {

        const state = createValidState();

        state.extras.push({
            extraServiceId: "extra-1",
            quantity: 1,
        });

        expect(
            prepareBookingQuoteRequest(state, now),
        ).toBeNull();
    });

    it("müşteri bilgilerini quote request içerisine eklemez", () => {

        const result = prepareBookingQuoteRequest(
            createValidState(),
            now,
        );

        expect(result).not.toHaveProperty(
            "customerDetails",
        );

        expect(result).not.toHaveProperty("customer");

        expect(result).not.toHaveProperty("email");

        expect(result).not.toHaveProperty("quoteToken");
    });
});

describe("prepareReservationPayload", () => {

    it("geçerli rezervasyon payload oluşturur", () => {

        const result = prepareReservationPayload(
            createValidState(),
            quote,
            pickupTimeZone,
            now,
        );

        expect(result).toEqual({
            status: "success",
            data: {
                vehicleId: "vehicle-1",
                pickupLocationId: "location-1",
                returnLocationId: "location-2",
                pickupAt: "2027-01-10T10:00:00+03:00",
                returnAt: "2027-01-13T10:00:00+03:00",
                extras: [
                    {
                        extraServiceId: "extra-1",
                        quantity: 2,
                    },
                ],
                customer: {
                    firstName: "Ahmet",
                    lastName: "Yılmaz",
                    phone: "+905551112233",
                    email: "ahmet@example.com",
                    dateOfBirth: "1998-05-10",
                },
                quoteToken:
                    "examplePayload.exampleSignature",
            },
        });
    });

    it("boş rezervasyon bilgilerini reddeder", () => {

        const result = prepareReservationPayload(
            createInitialBookingState(),
            quote,
            pickupTimeZone,
            now,
        );

        expect(result).toEqual({
            status: "invalid_rental_details",
        });
    });

    it("geçersiz müşteri bilgisini reddeder", () => {

        const state = createValidState();

        state.customerDetails.firstName = "";

        const result = prepareReservationPayload(
            state,
            quote,
            pickupTimeZone,
            now,
        );

        expect(result).toMatchObject({
            status: "invalid_customer",
            errors: {
                firstName: expect.any(String),
            },
        });
    });

    it("18 yaşından küçük müşteriyi reddeder", () => {

        const state = createValidState();

        state.customerDetails.dateOfBirth =
            "2010-01-10";

        const result = prepareReservationPayload(
            state,
            quote,
            pickupTimeZone,
            now,
        );

        expect(result).toMatchObject({
            status: "invalid_customer",
            errors: {
                dateOfBirth: expect.any(String),
            },
        });
    });

    it("e-posta adresleri eşleşmiyorsa payload oluşturmaz", () => {

        const state = createValidState();

        state.customerDetails.emailConfirmation =
            "other@example.com";

        expect(
            prepareReservationPayload(
                state,
                quote,
                pickupTimeZone,
                now,
            ),
        ).toMatchObject({
            status: "invalid_customer",
        });
    });

    it("onaylanmış teklif bulunmadığında payload oluşturmaz", () => {

        const state = createValidState();

        state.quote = null;

        expect(
            prepareReservationPayload(
                state,
                quote,
                pickupTimeZone,
                now,
            ),
        ).toEqual({
            status: "quote_required",
        });
    });

    it("güncel teklif bulunmadığında eski teklifi kullanmaz", () => {

        expect(
            prepareReservationPayload(
                createValidState(),
                null,
                pickupTimeZone,
                now,
            ),
        ).toEqual({
            status: "quote_required",
        });
    });

    it("güncel token ile onaylanan token farklıysa reddeder", () => {

        const latestQuote = {
            ...quote,
            response: {
                ...quote.response,
                quoteToken:
                    "differentPayload.differentSignature",
            },
        };

        expect(
            prepareReservationPayload(
                createValidState(),
                latestQuote,
                pickupTimeZone,
                now,
            ),
        ).toEqual({
            status: "quote_required",
        });
    });

    it("geçerlilik süreleri farklı teklifleri reddeder", () => {

        const latestQuote = {
            ...quote,
            expiresAt: quote.expiresAt + 1000,
        };

        expect(
            prepareReservationPayload(
                createValidState(),
                latestQuote,
                pickupTimeZone,
                now,
            ),
        ).toEqual({
            status: "quote_required",
        });
    });

    it.each([
        -1,
        0,
    ])(
        "süresi dolmuş fiyat teklifini reddeder: %s",
        (offset) => {

            const expiredQuote = {
                ...quote,
                expiresAt: now + offset,
            };

            const state = createValidState();

            state.quote = expiredQuote;

            expect(
                prepareReservationPayload(
                    state,
                    expiredQuote,
                    pickupTimeZone,
                    now,
                ),
            ).toEqual({
                status: "quote_expired",
            });
        },
    );

    it("teklif bitişinden bir milisaniye önce payload oluşturur", () => {

        expect(
            prepareReservationPayload(
                createValidState(),
                quote,
                pickupTimeZone,
                quote.expiresAt - 1,
            ).status,
        ).toBe("success");
    });

    it("geçersiz teklif bitiş süresini reddeder", () => {

        const invalidQuote = {
            ...quote,
            expiresAt: NaN,
        };

        const state = createValidState();

        state.quote = invalidQuote;

        expect(
            prepareReservationPayload(
                state,
                invalidQuote,
                pickupTimeZone,
                now,
            ),
        ).toEqual({
            status: "quote_expired",
        });
    });

    it("geçersiz quote response değerini reddeder", () => {

        const invalidQuote = {
            ...quote,
            response: {
                ...quote.response,
                rentalTotal: "1.00",
            },
        };

        const state = createValidState();

        state.quote = invalidQuote;

        expect(
            prepareReservationPayload(
                state,
                invalidQuote,
                pickupTimeZone,
                now,
            ),
        ).toEqual({
            status: "quote_required",
        });
    });

    it("uçuş numarası girildiğinde payload içerisine ekler", () => {

        const state = createValidState();

        state.customerDetails.flightNumber =
            " TK1234 ";

        const result = prepareReservationPayload(
            state,
            quote,
            pickupTimeZone,
            now,
        );

        expect(result).toMatchObject({
            status: "success",
            data: {
                flightNumber: "TK1234",
            },
        });
    });

    it("boş uçuş numarasını payload içerisine eklemez", () => {

        const result = prepareReservationPayload(
            createValidState(),
            quote,
            pickupTimeZone,
            now,
        );

        expect(result.status).toBe("success");

        if (result.status === "success") {

            expect(result.data).not.toHaveProperty(
                "flightNumber",
            );
        }
    });

    it("istemci fiyatlarını ve dahili alanları göndermez", () => {

        const result = prepareReservationPayload(
            createValidState(),
            quote,
            pickupTimeZone,
            now,
        );

        expect(result.status).toBe("success");

        if (result.status === "success") {

            expect(result.data).not.toHaveProperty(
                "dailyPrice",
            );

            expect(result.data).not.toHaveProperty(
                "rentalTotal",
            );

            expect(result.data).not.toHaveProperty(
                "currency",
            );

            expect(result.data).not.toHaveProperty(
                "tenantId",
            );

            expect(result.data).not.toHaveProperty(
                "quoteVersion",
            );

            expect(result.data).not.toHaveProperty(
                "expiresAt",
            );

            expect(
                result.data.customer,
            ).not.toHaveProperty(
                "emailConfirmation",
            );
        }
    });

    it("orijinal booking state değerini değiştirmez", () => {

        const state = createValidState();

        const snapshot = structuredClone(state);

        const result = prepareReservationPayload(
            state,
            quote,
            pickupTimeZone,
            now,
        );

        expect(result.status).toBe("success");

        expect(state).toEqual(snapshot);
    });

    it("bağımsız customer ve extras nesneleri oluşturur", () => {

        const state = createValidState();

        const result = prepareReservationPayload(
            state,
            quote,
            pickupTimeZone,
            now,
        );

        expect(result.status).toBe("success");

        if (result.status === "success") {

            expect(result.data.customer).not.toBe(
                state.customerDetails,
            );

            expect(result.data.extras).not.toBe(
                state.extras,
            );

            expect(result.data.extras?.[0]).not.toBe(
                state.extras[0],
            );
        }
    });
});