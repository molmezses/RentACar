
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

const {
    cookieGet,
    redirectMock,
    fetchMock,
} = vi.hoisted(() => ({
    cookieGet: vi.fn(),
    redirectMock: vi.fn(),
    fetchMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("next/headers", () => ({
    cookies: async () => ({
        get: cookieGet,
    }),
}));

vi.mock("next/navigation", () => ({
    redirect: redirectMock,
}));

vi.mock("react", async (importOriginal) => {
    const actual =
        await importOriginal<typeof import("react")>();

    return {
        ...actual,
        cache: (fn: unknown) => fn,
    };
});

import { getTenantAdmin } from "./tenant-auth";

const admin = {
    id: "admin-123",
    email: "admin@example.com",
    tenantId: "tenant-123",
};

function mockCookies(
    accessToken?: string,
    refreshToken?: string,
) {
    cookieGet.mockImplementation((name: string) => {
        if (
            name === "rentacar_tenant_access" &&
            accessToken
        ) {
            return { value: accessToken };
        }

        if (
            name === "rentacar_tenant_refresh" &&
            refreshToken
        ) {
            return { value: refreshToken };
        }

        return undefined;
    });
}

beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);

    vi.stubEnv(
        "API_INTERNAL_URL",
        "http://localhost:3001",
    );

    mockCookies(
        "test-access-token",
        "test-refresh-token",
    );

    redirectMock.mockImplementation((path: string) => {
        throw new Error(`REDIRECT:${path}`);
    });

    fetchMock.mockResolvedValue(
        Response.json(admin),
    );
});

afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe("getTenantAdmin regression", () => {
    it("token bulunmadığında login sayfasına yönlendirir", async () => {
        mockCookies();

        await expect(
            getTenantAdmin(),
        ).rejects.toThrow(
            "REDIRECT:/tenant/login",
        );

        expect(redirectMock).toHaveBeenCalledWith(
            "/tenant/login",
        );

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("access token yoksa ancak refresh token varsa session sayfasına yönlendirir", async () => {
        mockCookies(
            undefined,
            "test-refresh-token",
        );

        await expect(
            getTenantAdmin(),
        ).rejects.toThrow(
            "REDIRECT:/tenant/session",
        );

        expect(redirectMock).toHaveBeenCalledWith(
            "/tenant/session",
        );

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("geçerli token ile Tenant Admin bilgilerini güvenli şekilde getirir", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                ...admin,
                unexpectedField: "extra-value",
            }),
        );

        await expect(
            getTenantAdmin(),
        ).resolves.toEqual(admin);

        expect(fetchMock).toHaveBeenCalledTimes(1);

        expect(fetchMock).toHaveBeenCalledWith(
            new URL(
                "http://localhost:3001/auth/tenant/me",
            ),
            {
                headers: {
                    Authorization:
                        "Bearer test-access-token",
                },
                cache: "no-store",
                signal: expect.any(AbortSignal),
            },
        );

        expect(redirectMock).not.toHaveBeenCalled();
    });

    it("backend 401 döndürdüğünde refresh token ile session sayfasına yönlendirir", async () => {
        fetchMock.mockResolvedValue(
            Response.json(
                { message: "Unauthorized" },
                { status: 401 },
            ),
        );

        await expect(
            getTenantAdmin(),
        ).rejects.toThrow(
            "REDIRECT:/tenant/session",
        );

        expect(redirectMock).toHaveBeenCalledWith(
            "/tenant/session",
        );
    });

    it("backend 401 döndürdüğünde refresh token yoksa login sayfasına yönlendirir", async () => {
        mockCookies("expired-access-token");

        fetchMock.mockResolvedValue(
            Response.json(
                { message: "Unauthorized" },
                { status: 401 },
            ),
        );

        await expect(
            getTenantAdmin(),
        ).rejects.toThrow(
            "REDIRECT:/tenant/login",
        );

        expect(redirectMock).toHaveBeenCalledWith(
            "/tenant/login",
        );
    });

    it.each([403, 500])(
        "backend %i hatasında oturumu doğrulanmış kabul etmez",
        async (status) => {
            fetchMock.mockResolvedValue(
                Response.json(
                    {
                        message:
                            "Internal backend details",
                    },
                    { status },
                ),
            );

            await expect(
                getTenantAdmin(),
            ).rejects.toThrow(
                "Tenant oturumu doğrulanamadı.",
            );

            expect(
                redirectMock,
            ).not.toHaveBeenCalled();
        },
    );

    it("backend bağlantı hatasında güvenli hata mesajı oluşturur", async () => {
        fetchMock.mockRejectedValue(
            new Error("Connection refused"),
        );

        await expect(
            getTenantAdmin(),
        ).rejects.toThrow(
            "Tenant oturum servisine ulaşılamadı.",
        );

        expect(redirectMock).not.toHaveBeenCalled();
    });

    it("backend geçersiz JSON döndürdüğünde oturumu kabul etmez", async () => {
        fetchMock.mockResolvedValue(
            new Response("invalid-json", {
                status: 200,
            }),
        );

        await expect(
            getTenantAdmin(),
        ).rejects.toThrow(
            "Oturum servisinden geçersiz yanıt alındı.",
        );
    });

    it("tenantId bulunmayan oturum bilgilerini reddeder", async () => {
        fetchMock.mockResolvedValue(
            Response.json({
                id: admin.id,
                email: admin.email,
            }),
        );

        await expect(
            getTenantAdmin(),
        ).rejects.toThrow(
            "Oturum bilgileri beklenen biçimde değil.",
        );
    });
});
