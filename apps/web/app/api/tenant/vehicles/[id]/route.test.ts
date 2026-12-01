import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cookieGet = vi.fn();

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: cookieGet,
  })),
}));

import { GET, PATCH } from "./route";

const context = {
  params: Promise.resolve({ id: "vehicle-123" }),
};

const request = new Request(
  "http://localhost:3000/api/tenant/vehicles/vehicle-123",
);

beforeEach(() => {
  cookieGet.mockReset();
  cookieGet.mockReturnValue({ value: "test-access-token" });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GET /api/tenant/vehicles/[id]", () => {
  it("rejects missing authentication", async () => {
    cookieGet.mockReturnValue(undefined);

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(request, context);

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards vehicle detail securely to the backend", async () => {
    const vehicle = {
      id: "vehicle-123",
      plate: "34 ABC 123",
      make: "Toyota",
      model: "Corolla",
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify(vehicle), { status: 200 }),
      );

    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(request, context);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(vehicle);

    const [url, options] = fetchMock.mock.calls[0];

    expect(String(url)).toContain("/tenant/vehicles/vehicle-123");
    expect(options.headers.Authorization).toBe("Bearer test-access-token");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it.each([401, 403, 404])(
    "preserves HTTP %i without leaking backend details",
    async (status) => {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            new Response(
              JSON.stringify({ message: "Sensitive backend details" }),
              { status },
            ),
          ),
      );

      const response = await GET(request, context);
      const body = await response.json();

      expect(response.status).toBe(status);
      expect(JSON.stringify(body)).not.toContain("Sensitive backend details");
    },
  );

  it("rejects invalid IDs before calling the backend", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(request, {
      params: Promise.resolve({ id: " " }),
    });

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("handles backend network failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("Network failure")),
    );

    const response = await GET(request, context);

    expect(response.status).toBe(502);
  });

  it("rejects malformed successful backend responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ id: "vehicle-123" }), {
          status: 200,
        }),
      ),
    );

    const response = await GET(request, context);

    expect(response.status).toBe(502);
  });
});


function createPatchRequest(body: unknown) {
    return new Request(
        "http://localhost:3000/api/tenant/vehicles/vehicle-123",
        {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
        },
    );
}

const updatedVehicle = {
    id: "vehicle-123",
    plate: "34 ABC 123",
    make: "Toyota",
    model: "Corolla",
    color: "Siyah",
};

async function expectPatchError(
    response: Response,
    status: number,
    message: string | string[],
) {
    expect(response.status).toBe(status);

    expect(await response.json()).toEqual({
        message,
    });

    expect(
        response.headers.get("Cache-Control"),
    ).toBe("no-store");
}

describe("PATCH /api/tenant/vehicles/[id]", () => {
    beforeEach(() => {
        vi.stubEnv(
            "API_INTERNAL_URL",
            "http://localhost:3001",
        );
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it.each(["", "   ", "a".repeat(129)])(
        "geçersiz araç kimliğini reddeder: %s",
        async (id) => {
            const fetchMock = vi.fn();

            vi.stubGlobal("fetch", fetchMock);

            const response = await PATCH(
                createPatchRequest({
                    color: "Siyah",
                }),
                {
                    params: Promise.resolve({ id }),
                },
            );

            await expectPatchError(
                response,
                400,
                "Geçersiz araç kimliği.",
            );

            expect(fetchMock).not.toHaveBeenCalled();
        },
    );

    it("access token bulunmadığında 401 döndürür", async () => {
        cookieGet.mockReturnValue(undefined);

        const fetchMock = vi.fn();

        vi.stubGlobal("fetch", fetchMock);

        const response = await PATCH(
            createPatchRequest({
                color: "Siyah",
            }),
            context,
        );

        await expectPatchError(
            response,
            401,
            "Oturum bulunamadı. Lütfen tekrar giriş yapın.",
        );

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("geçersiz JSON gönderildiğinde 400 döndürür", async () => {
        const fetchMock = vi.fn();

        vi.stubGlobal("fetch", fetchMock);

        const request = new Request(
            "http://localhost:3000/api/tenant/vehicles/vehicle-123",
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: "invalid-json",
            },
        );

        const response = await PATCH(request, context);

        await expectPatchError(
            response,
            400,
            "Gönderilen araç bilgileri geçersiz JSON formatında.",
        );

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([
        { body: null },
        { body: [] },
        { body: {} },
        { body: "Siyah" },
        { body: 123 },
        { body: true },
    ])(
        "geçersiz veya boş request body değerini reddeder: $body",
        async ({ body }) => {
            const fetchMock = vi.fn();

            vi.stubGlobal("fetch", fetchMock);

            const response = await PATCH(
                createPatchRequest(body),
                context,
            );

            await expectPatchError(
                response,
                400,
                "Güncellenecek araç bilgileri geçersiz veya boş.",
            );

            expect(fetchMock).not.toHaveBeenCalled();
        },
    );

    it("PATCH isteğini güvenli şekilde backend'e iletir", async () => {
        const fetchMock = vi.fn().mockResolvedValue(
            Response.json(updatedVehicle),
        );

        vi.stubGlobal("fetch", fetchMock);

        const response = await PATCH(
            createPatchRequest({
                color: "Siyah",
            }),
            context,
        );

        expect(fetchMock).toHaveBeenCalledTimes(1);

        expect(fetchMock).toHaveBeenCalledWith(
            new URL(
                "http://localhost:3001/tenant/vehicles/vehicle-123",
            ),
            expect.objectContaining({
                method: "PATCH",
                headers: {
                    Authorization: "Bearer test-access-token",
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    color: "Siyah",
                }),
                cache: "no-store",
                signal: expect.any(AbortSignal),
            }),
        );

        expect(response.status).toBe(200);

        expect(await response.json()).toEqual(
            updatedVehicle,
        );

        expect(
            response.headers.get("Cache-Control"),
        ).toBe("no-store");
    });

    it("araç kimliğini backend URL'inde encode eder", async () => {
        const fetchMock = vi.fn().mockResolvedValue(
            Response.json({
                ...updatedVehicle,
                id: "vehicle/123",
            }),
        );

        vi.stubGlobal("fetch", fetchMock);

        const response = await PATCH(
            createPatchRequest({
                color: "Siyah",
            }),
            {
                params: Promise.resolve({
                    id: "vehicle/123",
                }),
            },
        );

        expect(response.status).toBe(200);

        expect(fetchMock).toHaveBeenCalledWith(
            new URL(
                "http://localhost:3001/tenant/vehicles/vehicle%2F123",
            ),
            expect.any(Object),
        );
    });

    it.each([
        {
            status: 401,
            expectedStatus: 401,
            message:
                "Oturum süresi dolmuş. Lütfen tekrar giriş yapın.",
        },
        {
            status: 403,
            expectedStatus: 403,
            message:
                "Araç güncelleme yetkiniz bulunmuyor.",
        },
        {
            status: 404,
            expectedStatus: 404,
            message: "Araç bulunamadı.",
        },
        {
            status: 500,
            expectedStatus: 502,
            message:
                "Araç güncellenirken bir hata oluştu.",
        },
    ])(
        "backend $status hatasında güvenli yanıt döndürür",
        async ({
            status,
            expectedStatus,
            message,
        }) => {
            vi.stubGlobal(
                "fetch",
                vi.fn().mockResolvedValue(
                    Response.json(
                        {
                            message: "Internal backend details",
                        },
                        { status },
                    ),
                ),
            );

            const response = await PATCH(
                createPatchRequest({
                    color: "Siyah",
                }),
                context,
            );

            await expectPatchError(
                response,
                expectedStatus,
                message,
            );
        },
    );

    it.each([
        {
            status: 400,
            message: "plate must be a string",
        },
        {
            status: 400,
            message: [
                "plate must be a string",
                "model must be a string",
            ],
        },
        {
            status: 409,
            message:
                "A vehicle with this identifier already exists in your fleet",
        },
    ])(
        "backend $status validasyon mesajını korur",
        async ({ status, message }) => {
            vi.stubGlobal(
                "fetch",
                vi.fn().mockResolvedValue(
                    Response.json(
                        { message },
                        { status },
                    ),
                ),
            );

            const response = await PATCH(
                createPatchRequest({
                    plate: "38XYZ456",
                }),
                context,
            );

            await expectPatchError(
                response,
                status,
                message,
            );
        },
    );

    it.each([
        {
            status: 400,
            message: "Gönderilen araç bilgileri geçersiz.",
        },
        {
            status: 409,
            message:
                "Araç bilgileri mevcut verilerle çakışıyor.",
        },
    ])(
        "$status yanıtı geçersiz JSON içerirse varsayılan mesajı kullanır",
        async ({ status, message }) => {
            vi.stubGlobal(
                "fetch",
                vi.fn().mockResolvedValue(
                    new Response("invalid-json", {
                        status,
                    }),
                ),
            );

            const response = await PATCH(
                createPatchRequest({
                    color: "Siyah",
                }),
                context,
            );

            await expectPatchError(
                response,
                status,
                message,
            );
        },
    );

    it("boş backend hata dizisinde varsayılan mesajı kullanır", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue(
                Response.json(
                    { message: [] },
                    { status: 400 },
                ),
            ),
        );

        const response = await PATCH(
            createPatchRequest({
                color: "Siyah",
            }),
            context,
        );

        await expectPatchError(
            response,
            400,
            "Gönderilen araç bilgileri geçersiz.",
        );
    });

    it.each([
        new Error("Connection refused"),
        new DOMException(
            "Request timed out",
            "TimeoutError",
        ),
    ])(
        "backend bağlantı veya timeout hatasında 502 döndürür",
        async (error) => {
            vi.stubGlobal(
                "fetch",
                vi.fn().mockRejectedValue(error),
            );

            const response = await PATCH(
                createPatchRequest({
                    color: "Siyah",
                }),
                context,
            );

            await expectPatchError(
                response,
                502,
                "Araç servisine ulaşılamadı. Lütfen tekrar deneyin.",
            );
        },
    );

    it("backend geçersiz JSON döndürdüğünde 502 döndürür", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue(
                new Response("invalid-json", {
                    status: 200,
                }),
            ),
        );

        const response = await PATCH(
            createPatchRequest({
                color: "Siyah",
            }),
            context,
        );

        await expectPatchError(
            response,
            502,
            "Araç servisinden geçersiz yanıt alındı.",
        );
    });

    it.each([
        { body: null },
        { body: {} },
        {
            body: {
                ...updatedVehicle,
                plate: null,
            },
        },
        {
            body: {
                ...updatedVehicle,
                model: 123,
            },
        },
    ])(
        "beklenmeyen backend araç yanıtını reddeder: $body",
        async ({ body }) => {
            vi.stubGlobal(
                "fetch",
                vi.fn().mockResolvedValue(
                    Response.json(body),
                ),
            );

            const response = await PATCH(
                createPatchRequest({
                    color: "Siyah",
                }),
                context,
            );

            await expectPatchError(
                response,
                502,
                "Güncellenen araç bilgileri beklenen biçimde değil.",
            );
        },
    );
});
