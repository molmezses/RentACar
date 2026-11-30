
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cookies } from "next/headers";
import { PATCH } from "./route";

import type { Vehicle } from "@/types/vehicle";

vi.mock("next/headers", () => ({
    cookies: vi.fn(),
}));

const fetchMock = vi.fn();

const vehicle: Omit<Vehicle, "tenantId"> = {
    id: "vehicle-123",
    plate: "38 ABC 123",
    make: "Toyota",
    model: "Corolla",
    modelYear: 2024,
    category: "SEDAN",
    trim: null,
    color: "Beyaz",
    vin: null,
    internalCode: null,
    transmission: "AUTOMATIC",
    fuelType: "PETROL",
    seatCount: 5,
    doorCount: 4,
    odometerKm: 25000,
    hasAirConditioning: true,
    dailyPrice: "1500.00",
    currency: "TRY",
    depositAmount: null,
    includedMileageKm: 200,
    extraKmPrice: null,
    fleetStatus: "ACTIVE",
    currentLocationLabel: null,
    notes: null,
    createdAt: "2026-11-27T10:00:00.000Z",
    updatedAt: "2026-11-27T10:00:00.000Z",
    deactivatedAt: null,
};

const inactiveVehicle: Omit<Vehicle, "tenantId"> = {
    ...vehicle,
    fleetStatus: "INACTIVE",
    deactivatedAt: "2026-11-30T12:00:00.000Z",
    updatedAt: "2026-11-30T12:00:00.000Z",
};

function mockSession(token?: string) {
    vi.mocked(cookies).mockResolvedValue({
        get: vi.fn((name: string) => {
            if (name === "rentacar_tenant_access" && token) {
                return {
                    name,
                    value: token,
                };
            }

            return undefined;
        }),
    } as unknown as Awaited<ReturnType<typeof cookies>>);
}

function createRequest(body: unknown) {
    return new Request(
        "http://localhost:3000/api/tenant/vehicles/vehicle-123/status",
        {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
        },
    );
}

function createContext(id = "vehicle-123") {
    return {
        params: Promise.resolve({ id }),
    };
}

beforeEach(() => {
    //global mocking
    vi.stubGlobal("fetch", fetchMock);

    vi.stubEnv(
        "API_INTERNAL_URL",
        "http://localhost:3001",
    );

    mockSession("test-access-token");

    fetchMock.mockResolvedValue(
        Response.json(inactiveVehicle, {
            status: 200,
        }),
    );
});
//Test isolation: Her test sonrasında mock fonksiyonları, global değişiklikleri ve environment variable değişikliklerini temizliyoruz.
afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe("PATCH /api/tenant/vehicles/[id]/status", () => {
    //aynı test kodunu farklı verilerle çalıştırmamzı sağlar
    it.each(["", "   ", "a".repeat(129)])(
        "geçersiz araç kimliğinde 400 döndürür: %s",
        async (id) => {
            const response = await PATCH(
                createRequest({ fleetStatus: "INACTIVE" }),
                createContext(id),
            );

            expect(response.status).toBe(400);

            expect(await response.json()).toEqual({
                message: "Geçersiz araç kimliği.",
            });

            expect(cookies).not.toHaveBeenCalled();
            expect(fetchMock).not.toHaveBeenCalled();
        },
    );

    it("access token bulunmadığında 401 döndürür", async () => {
        mockSession();

        const response = await PATCH(
            createRequest({ fleetStatus: "INACTIVE" }),
            createContext(),
        );

        expect(response.status).toBe(401);

        expect(await response.json()).toEqual({
            message: "Oturum bulunamadı. Lütfen tekrar giriş yapın.",
        });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("geçersiz JSON gönderildiğinde 400 döndürür", async () => {
        const request = new Request(
            "http://localhost:3000/api/tenant/vehicles/vehicle-123/status",
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: "invalid-json",
            },
        );

        const response = await PATCH(
            request,
            createContext(),
        );

        expect(response.status).toBe(400);

        expect(await response.json()).toEqual({
            message:
                "Gönderilen araç durumu geçersiz JSON formatında.",
        });

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([
        { fleetStatus: "RENTED" },
        { fleetStatus: "active" },
        { fleetStatus: null },
        { fleetStatus: true },
        { fleetStatus: 1 },
        {},
        null,
        [],
        "ACTIVE",
    ])(
        "geçersiz request body için 400 döndürür: %j",
        async (body) => {
            const response = await PATCH(
                createRequest(body),
                createContext(),
            );

            expect(response.status).toBe(400);

            expect(await response.json()).toEqual({
                message:
                    "Araç durumu ACTIVE veya INACTIVE olmalıdır.",
            });

            expect(fetchMock).not.toHaveBeenCalled();
        },
    );

    it.each([
        {
            fleetStatus: "INACTIVE",
            tenantId: "another-tenant",
        },
        {
            fleetStatus: "INACTIVE",
            deactivatedAt: "2026-11-30",
        },
        {
            fleetStatus: "ACTIVE",
            dailyPrice: "100.00",
        },
    ])(
        "izin verilmeyen ek alanları reddeder: %j",
        async (body) => {
            const response = await PATCH(
                createRequest(body),
                createContext(),
            );

            expect(response.status).toBe(400);
            expect(fetchMock).not.toHaveBeenCalled();
        },
    );

    it("pasife alma isteğini doğru backend adresine gönderir", async () => {
        const response = await PATCH(
            createRequest({ fleetStatus: "INACTIVE" }),
            createContext(),
        );

        expect(fetchMock).toHaveBeenCalledTimes(1);

        expect(fetchMock).toHaveBeenCalledWith(
            new URL(
                "http://localhost:3001/tenant/vehicles/vehicle-123/status",
            ),
            expect.objectContaining({  //Partial Matching. Bir nesnenin tammaıı karşılaştırmak yerine bizim için önemli olanları karşılaştırır
                method: "PATCH",
                headers: {
                    Authorization: "Bearer test-access-token",
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    fleetStatus: "INACTIVE",
                }),
                cache: "no-store",
                signal: expect.any(AbortSignal),
            }),
        );

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual(inactiveVehicle);

        expect(response.headers.get("Cache-Control")).toBe(
            "no-store",
        );
    });

    it("aktif etme işleminde güncel ACTIVE araç verisini döndürür", async () => {
        fetchMock.mockResolvedValue(
            Response.json(vehicle, {
                status: 200,
            }),
        );

        const response = await PATCH(
            createRequest({ fleetStatus: "ACTIVE" }),
            createContext(),
        );

        expect(response.status).toBe(200);

        expect(await response.json()).toEqual(vehicle);

        expect(fetchMock).toHaveBeenCalledWith(
            expect.any(URL),
            expect.objectContaining({
                method: "PATCH",
                body: JSON.stringify({
                    fleetStatus: "ACTIVE",
                }),
            }),
        );
    });

    it("araç kimliğini backend URL'inde encode eder", async () => {
        const id = "vehicle/123";

        fetchMock.mockResolvedValue(
            Response.json({
                ...inactiveVehicle,
                id,
            }),
        );

        const response = await PATCH(
            createRequest({ fleetStatus: "INACTIVE" }),
            createContext(id),
        );

        expect(response.status).toBe(200);

        expect(fetchMock).toHaveBeenCalledWith(
            new URL(
                "http://localhost:3001/tenant/vehicles/vehicle%2F123/status",
            ),
            expect.any(Object),
        );
    });

    it.each([
        {
            backendStatus: 400,
            expectedStatus: 400,
            message: "Gönderilen araç durumu geçersiz.",
        },
        {
            backendStatus: 401,
            expectedStatus: 401,
            message:
                "Oturum süresi dolmuş. Lütfen tekrar giriş yapın.",
        },
        {
            backendStatus: 403,
            expectedStatus: 403,
            message:
                "Araç durumunu değiştirme yetkiniz bulunmuyor.",
        },
        {
            backendStatus: 404,
            expectedStatus: 404,
            message: "Araç bulunamadı.",
        },
        {
            backendStatus: 409,
            expectedStatus: 409,
            message:
                "Araç durumu mevcut verilerle çakışıyor.",
        },
        {
            backendStatus: 500,
            expectedStatus: 502,
            message:
                "Araç durumu güncellenirken bir hata oluştu.",
        },
    ])(
        "backend $backendStatus hatasında güvenli $expectedStatus yanıtı döndürür",
        async ({
            backendStatus,
            expectedStatus,
            message,
        }) => {
            fetchMock.mockResolvedValue(
                Response.json(
                    {
                        message: "Internal backend error details",
                    },
                    {
                        status: backendStatus,
                    },
                ),
            );

            const response = await PATCH(
                createRequest({ fleetStatus: "INACTIVE" }),
                createContext(),
            );

            expect(response.status).toBe(expectedStatus);

            expect(await response.json()).toEqual({
                message,
            });

            expect(response.headers.get("Cache-Control")).toBe(
                "no-store",
            );
        },
    );

    it("backend servisine ulaşılamadığında 502 döndürür", async () => {
        fetchMock.mockRejectedValue(
            new Error("Connection refused"),
        );

        const response = await PATCH(
            createRequest({ fleetStatus: "INACTIVE" }),
            createContext(),
        );

        expect(response.status).toBe(502);

        expect(await response.json()).toEqual({
            message:
                "Araç servisine ulaşılamadı. Lütfen tekrar deneyin.",
        });
    });

    it("backend isteği zaman aşımına uğradığında 502 döndürür", async () => {
        fetchMock.mockRejectedValue(
            new DOMException(
                "Request timed out",
                "TimeoutError",
            ),
        );

        const response = await PATCH(
            createRequest({ fleetStatus: "INACTIVE" }),
            createContext(),
        );

        expect(response.status).toBe(502);
    });

    it("backend geçersiz JSON döndürdüğünde 502 döndürür", async () => {
        fetchMock.mockResolvedValue(
            new Response("invalid-json", {
                status: 200,
            }),
        );

        const response = await PATCH(
            createRequest({ fleetStatus: "INACTIVE" }),
            createContext(),
        );

        expect(response.status).toBe(502);

        expect(await response.json()).toEqual({
            message:
                "Araç servisinden geçersiz yanıt alındı.",
        });
    });

    it.each([
        null,
        [],
        {},
        {
            ...inactiveVehicle,
            id: "different-vehicle",
        },
        {
            ...inactiveVehicle,
            plate: null,
        },
        {
            ...inactiveVehicle,
            make: 123,
        },
        {
            ...inactiveVehicle,
            model: undefined,
        },
        {
            ...inactiveVehicle,
            fleetStatus: "ACTIVE",
        },
        {
            ...inactiveVehicle,
            fleetStatus: "UNKNOWN",
        },
        {
            ...inactiveVehicle,
            deactivatedAt: null,
        },
        {
            ...inactiveVehicle,
            deactivatedAt: "invalid-date",
        },
        {
            ...inactiveVehicle,
            deactivatedAt: undefined,
        },
    ])(
        "beklenmeyen backend yanıtında 502 döndürür: %j",
        async (body) => {
            fetchMock.mockResolvedValue(
                Response.json(body, {
                    status: 200,
                }),
            );

            const response = await PATCH(
                createRequest({ fleetStatus: "INACTIVE" }),
                createContext(),
            );

            expect(response.status).toBe(502);

            expect(await response.json()).toEqual({
                message:
                    "Güncellenen araç durumu beklenen biçimde değil.",
            });
        },
    );

    it("ACTIVE araçta deactivatedAt null değilse 502 döndürür", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                ...vehicle,
                deactivatedAt: "2026-11-30T12:00:00.000Z",
            }),
        );

        const response = await PATCH(
            createRequest({ fleetStatus: "ACTIVE" }),
            createContext(),
        );

        expect(response.status).toBe(502);

        expect(await response.json()).toEqual({
            message:
                "Güncellenen araç durumu beklenen biçimde değil.",
        });
    });
});
