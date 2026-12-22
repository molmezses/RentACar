import { describe, expect, it } from "vitest";

import {
    createInitialBookingState,
} from "./booking-state";

describe("createInitialBookingState", () => {
    it("başlangıçta boş rezervasyon state'i oluşturur", () => {
        expect(createInitialBookingState()).toEqual({
            pickupLocationId: null,
            returnLocationId: null,
            pickupAt: null,
            returnAt: null,
            vehicleId: null,
            extras: [],
        });
    });

    it("her çağrıda yeni bir state nesnesi oluşturur", () => {
        const first = createInitialBookingState();
        const second = createInitialBookingState();

        expect(first).not.toBe(second);
    });

    it("her state için bağımsız ek hizmet dizisi oluşturur", () => {
        const first = createInitialBookingState();
        const second = createInitialBookingState();

        expect(first.extras).not.toBe(second.extras);
    });

    it("bir state değiştiğinde diğer state etkilenmez", () => {
        const first = createInitialBookingState();
        const second = createInitialBookingState();

        first.extras.push({
            extraServiceId: "gps",
            quantity: 1,
        });

        expect(second.extras).toEqual([]);
    });
});