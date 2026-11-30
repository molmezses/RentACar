import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import { cookies } from "next/headers";
import { getVehicleSummary } from "./vehicle-summary";

//vi.mock(9: gerçek modülleri taklit eder
vi.mock("server-only", () => ({}));

vi.mock("next/headers", () => ({
    cookies: vi.fn(),
}));

const cookieGetMock = vi.fn();
const fetchMock = vi.fn();

const validSummary = {
    totalVehicles: 25,
    activeVehicles: 21,
    inactiveVehicles: 4,
};

beforeEach(() => {
    vi.resetAllMocks();
    //vi.stubGlobal()	Global fetch fonksiyonunu değiştirir.
    //vi.stubEnv()	Test için geçici environment değeri tanımlar.

    vi.stubEnv("API_INTERNAL_URL", "http://localhost:3001");
    vi.stubGlobal("fetch", fetchMock);

    vi.mocked(cookies).mockResolvedValue({
        get: cookieGetMock,
    } as unknown as Awaited<ReturnType<typeof cookies>>);

    cookieGetMock.mockReturnValue({
        name: "rentacar_tenant_access",
        value: "test-tenant-token",
    });
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe("getVehicleSummary", () => {
    it("doğru endpoint üzerinden filo özetini getirir", async () => {
        fetchMock.mockResolvedValue(
            Response.json(validSummary),
        );

        const result = await getVehicleSummary();

        expect(result).toEqual(validSummary);

        expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
            new URL("http://localhost:3001/tenant/vehicles/summary"),
            expect.objectContaining({
                method: "GET",
                headers: {
                    Authorization: "Bearer test-tenant-token",
                },
                cache: "no-store",
                signal: expect.any(AbortSignal),
            }),
        );
    });

    it("Tenant access token cookie değerini kullanır", async () => {
        fetchMock.mockResolvedValue(
            Response.json(validSummary),
        );

        await getVehicleSummary();

        expect(cookieGetMock).toHaveBeenCalledWith(
            "rentacar_tenant_access",
        );
    });

    it("oturum bulunmadığında API isteği göndermez", async () => {
        cookieGetMock.mockReturnValue(undefined);

        expect(await getVehicleSummary()).toBeNull();

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("boş access token ile API isteği göndermez", async () => {
        cookieGetMock.mockReturnValue({
            name: "rentacar_tenant_access",
            value: "",
        });

        expect(await getVehicleSummary()).toBeNull();

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("boş filoyu geçerli veri olarak döndürür", async () => {
        const emptySummary = {
            totalVehicles: 0,
            activeVehicles: 0,
            inactiveVehicles: 0,
        };

        fetchMock.mockResolvedValue(
            Response.json(emptySummary),
        );

        expect(await getVehicleSummary()).toEqual(
            emptySummary,
        );
    });

    it.each([401, 403, 404, 500, 502, 503])(
        "HTTP %i hatasında null döndürür",
        async (status) => {
            fetchMock.mockResolvedValue(
                Response.json(
                    { message: "Internal API error" },
                    { status },
                ),
            );

            expect(await getVehicleSummary()).toBeNull();
        },
    );

    it("bağlantı hatasında null döndürür", async () => {
        fetchMock.mockRejectedValue(
            new TypeError("Failed to fetch"),
        );

        expect(await getVehicleSummary()).toBeNull();
    });

    it("zaman aşımında null döndürür", async () => {
        fetchMock.mockRejectedValue(
            new DOMException("Request timed out", "TimeoutError"),
        );

        expect(await getVehicleSummary()).toBeNull();
    });

    it("geçersiz JSON yanıtında null döndürür", async () => {
        fetchMock.mockResolvedValue(
            new Response("Invalid JSON", { status: 200 }),
        );

        expect(await getVehicleSummary()).toBeNull();
    });

    it("eksik alan içeren API yanıtını reddeder", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                totalVehicles: 25,
            }),
        );

        expect(await getVehicleSummary()).toBeNull();
    });

    it("tutarsız araç sayılarını reddeder", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                totalVehicles: 25,
                activeVehicles: 21,
                inactiveVehicles: 10,
            }),
        );

        expect(await getVehicleSummary()).toBeNull();
    });

    it("gereksiz API alanlarını dışarıya aktarmaz", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                ...validSummary,
                tenantId: "internal-tenant-id",
                internalData: "private-data",
            }),
        );

        expect(await getVehicleSummary()).toEqual(
            validSummary,
        );
    });

    it("farklı oturumlarda ilgili access token ile istek gönderir", async () => {
        const otherSummary = {
            totalVehicles: 8,
            activeVehicles: 5,
            inactiveVehicles: 3,
        };

        cookieGetMock
            .mockReturnValueOnce({ value: "tenant-a-token" })
            .mockReturnValueOnce({ value: "tenant-b-token" });

        fetchMock
            .mockResolvedValueOnce(Response.json(validSummary))
            .mockResolvedValueOnce(Response.json(otherSummary));

        expect(await getVehicleSummary()).toEqual(validSummary);

        expect(await getVehicleSummary()).toEqual(otherSummary);

        expect(fetchMock).toHaveBeenNthCalledWith(
            1,
            expect.any(URL),
            expect.objectContaining({
                headers: {
                    Authorization: "Bearer tenant-a-token",
                },
                cache: "no-store",
            }),
        );

        expect(fetchMock).toHaveBeenNthCalledWith(
            2,
            expect.any(URL),
            expect.objectContaining({
                headers: {
                    Authorization: "Bearer tenant-b-token",
                },
                cache: "no-store",
            }),
        );
    });
});