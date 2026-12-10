import { describe, expect, it, vi } from "vitest";

import {
    isSameOriginRequest,
    isJsonRequest,
    readLocationJsonBody,
    LocationRequestTooLargeError,
    LocationRequestTimeoutError,
} from "./request-security";

const REQUEST_URL =
    "http://localhost:3000/api/tenant/locations";

function createRequest(
    headers: HeadersInit = {},
    body?: BodyInit,
): Request {
    return new Request(REQUEST_URL, {
        method: "POST",
        headers,
        body,
    });
}

describe("isSameOriginRequest", () => {
    it("aynı origin üzerinden gelen isteği kabul eder", () => {
        const request = createRequest({
            Origin: "http://localhost:3000",
        });

        expect(isSameOriginRequest(request)).toBe(true);
    });

    it.each([
        "http://localhost:4000",
        "https://localhost:3000",
        "https://another-site.com",
        "http://127.0.0.1:3000",
        "null",
        "invalid-origin",
        "http://localhost:3000.evil.com",
    ])(
        "farklı veya geçersiz origin'i reddeder: %s",
        (origin) => {
            const request = createRequest({
                Origin: origin,
            });

            expect(
                isSameOriginRequest(request),
            ).toBe(false);
        },
    );

    it("Origin header bulunmadığında isteği reddeder", () => {
        expect(
            isSameOriginRequest(createRequest()),
        ).toBe(false);
    });

    it("boş Origin header değerini reddeder", () => {
        const request = createRequest({
            Origin: "",
        });

        expect(isSameOriginRequest(request)).toBe(false);
    });
});

describe("isJsonRequest", () => {
    it.each([
        "application/json",
        "application/json; charset=utf-8",
        "APPLICATION/JSON",
        "application/json; charset=UTF-8",
    ])(
        "geçerli JSON content type değerini kabul eder: %s",
        (contentType) => {
            const request = createRequest({
                "Content-Type": contentType,
            });

            expect(isJsonRequest(request)).toBe(true);
        },
    );

    it.each([
        "text/plain",
        "text/html",
        "multipart/form-data",
        "application/x-www-form-urlencoded",
        "application/xml",
        "application/json-invalid",
        "",
    ])(
        "geçersiz content type değerini reddeder: %s",
        (contentType) => {
            const request = createRequest({
                "Content-Type": contentType,
            });

            expect(isJsonRequest(request)).toBe(false);
        },
    );

    it("Content-Type header bulunmadığında isteği reddeder", () => {
        expect(isJsonRequest(createRequest())).toBe(false);
    });
});

describe("readLocationJsonBody", () => {
    it("geçerli JSON nesnesini okur", async () => {
        const body = {
            name: "Merkez Ofis",
            type: "BRANCH",
        };

        const request = createRequest(
            { "Content-Type": "application/json" },
            JSON.stringify(body),
        );

        await expect(
            readLocationJsonBody(request),
        ).resolves.toEqual(body);
    });

    it("Türkçe karakterleri doğru okur", async () => {
        const body = {
            name: "Çeşme Şubesi",
            address: "İzmir, Türkiye",
        };

        const request = createRequest(
            {},
            JSON.stringify(body),
        );

        await expect(
            readLocationJsonBody(request),
        ).resolves.toEqual(body);
    });

    it("null JSON değerini okuyabilir", async () => {
        const request = createRequest({}, "null");

        await expect(
            readLocationJsonBody(request),
        ).resolves.toBeNull();
    });

    it("JSON dizisini okuyabilir", async () => {
        const request = createRequest({}, "[]");

        await expect(
            readLocationJsonBody(request),
        ).resolves.toEqual([]);
    });

    it("request body bulunmadığında hata fırlatır", async () => {
        await expect(
            readLocationJsonBody(createRequest()),
        ).rejects.toBeInstanceOf(SyntaxError);
    });

    it.each([
        "",
        "invalid-json",
        "{",
        '{"name":}',
        '{"name":"Merkez",}',
        "undefined",
    ])(
        "geçersiz JSON değerini reddeder: %j",
        async (body) => {
            const request = createRequest({}, body);

            await expect(
                readLocationJsonBody(request),
            ).rejects.toBeInstanceOf(SyntaxError);
        },
    );

    it("tam olarak 16 KiB boyutundaki JSON verisini kabul eder", async () => {
        const value = "A".repeat(16 * 1024 - 2);

        const body = JSON.stringify(value);

        expect(
            new TextEncoder().encode(body).byteLength,
        ).toBe(16 * 1024);

        const request = createRequest({}, body);

        await expect(
            readLocationJsonBody(request),
        ).resolves.toBe(value);
    });

    it("16 KiB sınırını bir byte aşan isteği reddeder", async () => {
        const body = JSON.stringify(
            "A".repeat(16 * 1024 - 1),
        );

        const request = createRequest({}, body);

        await expect(
            readLocationJsonBody(request),
        ).rejects.toBeInstanceOf(
            LocationRequestTooLargeError,
        );
    });

    it("Content-Length header bulunmadan da boyut sınırını uygular", async () => {
        const request = createRequest(
            {},
            JSON.stringify("A".repeat(20_000)),
        );

        expect(
            request.headers.has("content-length"),
        ).toBe(false);

        await expect(
            readLocationJsonBody(request),
        ).rejects.toBeInstanceOf(
            LocationRequestTooLargeError,
        );
    });

    it("düşük Content-Length değerine güvenmez", async () => {
        const request = createRequest(
            { "Content-Length": "10" },
            JSON.stringify("A".repeat(20_000)),
        );

        await expect(
            readLocationJsonBody(request),
        ).rejects.toBeInstanceOf(
            LocationRequestTooLargeError,
        );
    });

    it("karakter sayısı yerine gerçek UTF-8 byte miktarını kontrol eder", async () => {
        const body = JSON.stringify(
            "🚗".repeat(5_000),
        );

        expect(body.length).toBeLessThan(16 * 1024);

        expect(
            new TextEncoder().encode(body).byteLength,
        ).toBeGreaterThan(16 * 1024);

        const request = createRequest({}, body);

        await expect(
            readLocationJsonBody(request),
        ).rejects.toBeInstanceOf(
            LocationRequestTooLargeError,
        );
    });

    it("geçersiz UTF-8 verisini reddeder", async () => {
        const invalidBytes = new Uint8Array([
            0xff,
            0xfe,
        ]);

        const request = createRequest({}, invalidBytes);

        await expect(
            readLocationJsonBody(request),
        ).rejects.toBeInstanceOf(TypeError);
    });

    it("başarılı okuma sonrasında reader kilidini serbest bırakır", async () => {
        const request = createRequest(
            {},
            '{"name":"Merkez"}',
        );

        await readLocationJsonBody(request);

        expect(request.body?.locked).toBe(false);
    });

    it("JSON parse hatasında reader kilidini serbest bırakır", async () => {
        const request = createRequest(
            {},
            "invalid-json",
        );

        await expect(
            readLocationJsonBody(request),
        ).rejects.toBeInstanceOf(SyntaxError);

        expect(request.body?.locked).toBe(false);
    });

    it("boyut sınırı aşıldığında reader kilidini serbest bırakır", async () => {
        const request = createRequest(
            {},
            JSON.stringify("A".repeat(20_000)),
        );

        await expect(
            readLocationJsonBody(request),
        ).rejects.toBeInstanceOf(
            LocationRequestTooLargeError,
        );

        expect(request.body?.locked).toBe(false);
    });
});

describe("LocationRequestTooLargeError", () => {
    it("standart Error sınıfından türetilir", () => {
        const error = new LocationRequestTooLargeError();

        expect(error).toBeInstanceOf(Error);
    });

    it("özel hata sınıfının ismini korur", () => {
        const error = new LocationRequestTooLargeError();

        expect(error.name).toBe(
            "LocationRequestTooLargeError",
        );
    });
});

describe("Location request body streaming security", () => {
    function createStreamRequest(
        stream: ReadableStream<Uint8Array>,
    ): Request {
        const options: RequestInit & {
            duplex: "half";
        } = {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: stream,
            duplex: "half",
        };

        return new Request(
            "http://localhost:3000/api/tenant/locations",
            options,
        );
    }

    it("birden fazla chunk içerisinde gönderilen JSON verisini okur", async () => {
        const encoder = new TextEncoder();

        const stream =
            new ReadableStream<Uint8Array>({
                start(controller) {
                    controller.enqueue(
                        encoder.encode('{"name":'),
                    );

                    controller.enqueue(
                        encoder.encode('"Merkez Ofis",'),
                    );

                    controller.enqueue(
                        encoder.encode('"type":"BRANCH"}'),
                    );

                    controller.close();
                },
            });

        await expect(
            readLocationJsonBody(
                createStreamRequest(stream),
            ),
        ).resolves.toEqual({
            name: "Merkez Ofis",
            type: "BRANCH",
        });
    });

    it("UTF-8 karakteri iki chunk arasında bölündüğünde doğru okur", async () => {
        const encoder = new TextEncoder();

        const data = {
            name: "Çeşme Şubesi",
        };

        const bytes = encoder.encode(
            JSON.stringify(data),
        );

        const stream =
            new ReadableStream<Uint8Array>({
                start(controller) {
                    for (const byte of bytes) {
                        controller.enqueue(
                            Uint8Array.of(byte),
                        );
                    }

                    controller.close();
                },
            });

        await expect(
            readLocationJsonBody(
                createStreamRequest(stream),
            ),
        ).resolves.toEqual(data);
    });

    it("chunk toplamı 16 KB sınırını aştığında isteği reddeder", async () => {
        const cancel = vi.fn();

        const stream =
            new ReadableStream<Uint8Array>({
                start(controller) {
                    controller.enqueue(
                        new Uint8Array(8 * 1024),
                    );

                    controller.enqueue(
                        new Uint8Array(8 * 1024),
                    );

                    controller.enqueue(
                        new Uint8Array(1),
                    );
                },
                cancel,
            });

        await expect(
            readLocationJsonBody(
                createStreamRequest(stream),
            ),
        ).rejects.toBeInstanceOf(
            LocationRequestTooLargeError,
        );

        expect(cancel)
            .toHaveBeenCalledTimes(1);
    });

    it("tamamlanmayan body isteğini 5 saniye sonunda iptal eder", async () => {
        vi.useFakeTimers();

        try {
            const cancel = vi.fn();

            const stream =
                new ReadableStream<Uint8Array>({
                    start(controller) {
                        controller.enqueue(
                            new TextEncoder()
                                .encode('{"name":'),
                        );
                    },
                    cancel,
                });

            const result =
                readLocationJsonBody(
                    createStreamRequest(stream),
                );

            const assertion =
                expect(result)
                    .rejects.toBeInstanceOf(
                        LocationRequestTimeoutError,
                    );

            await vi.advanceTimersByTimeAsync(
                5_000,
            );

            await assertion;

            expect(cancel)
                .toHaveBeenCalledTimes(1);
        } finally {
            vi.useRealTimers();
        }
    });

    it("stream cancel işlemi tamamlanmasa bile boyut hatasını döndürür", async () => {
        const cancel = vi.fn(
            () => new Promise<void>(() => {}),
        );

        const stream =
            new ReadableStream<Uint8Array>({
                start(controller) {
                    controller.enqueue(
                        new Uint8Array(
                            16 * 1024 + 1,
                        ),
                    );
                },
                cancel,
            });

        await expect(
            readLocationJsonBody(
                createStreamRequest(stream),
            ),
        ).rejects.toBeInstanceOf(
            LocationRequestTooLargeError,
        );

        expect(cancel)
            .toHaveBeenCalledTimes(1);
    });

    it("geçersiz UTF-8 verisini reddeder ve stream'i iptal eder", async () => {
        const cancel = vi.fn();

        const stream =
            new ReadableStream<Uint8Array>({
                start(controller) {
                    controller.enqueue(
                        Uint8Array.of(0xff, 0xfe),
                    );
                },
                cancel,
            });

        await expect(
            readLocationJsonBody(
                createStreamRequest(stream),
            ),
        ).rejects.toBeInstanceOf(Error);

        expect(cancel)
            .toHaveBeenCalledTimes(1);
    });
});