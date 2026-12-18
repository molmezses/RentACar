import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import {
    isSameOriginRequest,
    isJsonRequest,
    readExtraServiceJsonBody,
    ExtraServiceRequestTooLargeError,
    ExtraServiceRequestTimeoutError,
} from "./request-security";

const REQUEST_URL =
    "http://localhost:3000/api/tenant/extra-services";

const MAX_BODY_SIZE = 16 * 1024;

function createRequest(
    body?: BodyInit,
    headers: HeadersInit = {
        Origin: "http://localhost:3000",
        "Content-Type": "application/json",
    },
): Request {
    return new Request(
        REQUEST_URL,
        {
            method: "POST",
            headers,
            body,
        } as RequestInit,
    );
}

function createStreamRequest(
    stream: ReadableStream<Uint8Array>,
): Request {
    return new Request(
        REQUEST_URL,
        {
            method: "POST",
            headers: {
                Origin: "http://localhost:3000",
                "Content-Type": "application/json",
            },
            body: stream,
            duplex: "half",
        } as RequestInit & {
            duplex: "half";
        },
    );
}

afterEach(() => {
    vi.useRealTimers();
});

describe("isSameOriginRequest", () => {
    it("aynı origin üzerinden gelen isteği kabul eder", () => {
        const request = createRequest(
            "{}",
            {
                Origin: "http://localhost:3000",
            },
        );

        expect(
            isSameOriginRequest(request),
        ).toBe(true);
    });

    it.each([
        "http://localhost:4000",
        "https://localhost:3000",
        "http://127.0.0.1:3000",
        "https://another-site.com",
        "http://localhost:3000.evil.com",
        "null",
        "invalid-origin",
        "",
    ])(
        "farklı veya geçersiz origin'i reddeder: %s",
        (origin) => {
            const request = createRequest(
                "{}",
                {
                    Origin: origin,
                },
            );

            expect(
                isSameOriginRequest(request),
            ).toBe(false);
        },
    );

    it("Origin header bulunmadığında isteği reddeder", () => {
        const request = createRequest(
            "{}",
            {},
        );

        expect(
            isSameOriginRequest(request),
        ).toBe(false);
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
            const request = createRequest(
                "{}",
                {
                    "Content-Type": contentType,
                },
            );

            expect(
                isJsonRequest(request),
            ).toBe(true);
        },
    );

    it.each([
        "text/plain",
        "text/html",
        "application/xml",
        "multipart/form-data",
        "application/x-www-form-urlencoded",
        "application/json-invalid",
        "",
    ])(
        "geçersiz content type değerini reddeder: %s",
        (contentType) => {
            const request = createRequest(
                "{}",
                {
                    "Content-Type": contentType,
                },
            );

            expect(
                isJsonRequest(request),
            ).toBe(false);
        },
    );

    it("Content-Type header bulunmadığında isteği reddeder", () => {
        const request = createRequest(
            undefined,
            {},
        );

        expect(
            isJsonRequest(request),
        ).toBe(false);
    });
});

describe("readExtraServiceJsonBody", () => {
    it("geçerli JSON nesnesini okur", async () => {
        const input = {
            name: "GPS",
            price: "250.00",
            isActive: false,
        };

        const request = createRequest(
            JSON.stringify(input),
        );

        await expect(
            readExtraServiceJsonBody(request),
        ).resolves.toEqual(input);
    });

    it("Türkçe karakterleri doğru okur", async () => {
        const input = {
            name: "Çocuk Güvenlik Koltuğu",
        };

        const request = createRequest(
            JSON.stringify(input),
        );

        await expect(
            readExtraServiceJsonBody(request),
        ).resolves.toEqual(input);
    });

    it("null JSON değerini okuyabilir", async () => {
        await expect(
            readExtraServiceJsonBody(
                createRequest("null"),
            ),
        ).resolves.toBeNull();
    });

    it("JSON dizisini okuyabilir", async () => {
        await expect(
            readExtraServiceJsonBody(
                createRequest("[1,2,3]"),
            ),
        ).resolves.toEqual([1, 2, 3]);
    });

    it("request body bulunmadığında hata fırlatır", async () => {
        await expect(
            readExtraServiceJsonBody(
                createRequest(),
            ),
        ).rejects.toThrow();
    });

    it.each([
        "",
        "invalid-json",
        "{",
        '{"name":}',
        '{"name":"GPS",}',
        "undefined",
    ])(
        "geçersiz JSON değerini reddeder: %j",
        async (body) => {
            await expect(
                readExtraServiceJsonBody(
                    createRequest(body),
                ),
            ).rejects.toThrow();
        },
    );

    it("tam olarak 16 KiB boyutundaki JSON verisini kabul eder", async () => {
        const input = "a".repeat(
            MAX_BODY_SIZE - 2,
        );

        const body = JSON.stringify(input);

        expect(
            new TextEncoder().encode(body).length,
        ).toBe(MAX_BODY_SIZE);

        await expect(
            readExtraServiceJsonBody(
                createRequest(body),
            ),
        ).resolves.toBe(input);
    });

    it("16 KiB sınırını bir byte aşan isteği reddeder", async () => {
        const body = JSON.stringify(
            "a".repeat(MAX_BODY_SIZE - 1),
        );

        await expect(
            readExtraServiceJsonBody(
                createRequest(body),
            ),
        ).rejects.toBeInstanceOf(
            ExtraServiceRequestTooLargeError,
        );
    });

    it("Content-Length header olmadan boyut sınırını uygular", async () => {
        const request = createRequest(
            JSON.stringify(
                "a".repeat(MAX_BODY_SIZE),
            ),
        );

        expect(
            request.headers.has("Content-Length"),
        ).toBe(false);

        await expect(
            readExtraServiceJsonBody(request),
        ).rejects.toBeInstanceOf(
            ExtraServiceRequestTooLargeError,
        );
    });

    it("düşük Content-Length değerine güvenmez", async () => {
        const request = createRequest(
            JSON.stringify(
                "a".repeat(MAX_BODY_SIZE),
            ),
            {
                "Content-Type": "application/json",
                "Content-Length": "10",
            },
        );

        await expect(
            readExtraServiceJsonBody(request),
        ).rejects.toBeInstanceOf(
            ExtraServiceRequestTooLargeError,
        );
    });

    it("karakter sayısı yerine UTF-8 byte miktarını kontrol eder", async () => {
        const input = "ş".repeat(8192);

        expect(input.length)
            .toBeLessThan(MAX_BODY_SIZE);

        await expect(
            readExtraServiceJsonBody(
                createRequest(
                    JSON.stringify(input),
                ),
            ),
        ).rejects.toBeInstanceOf(
            ExtraServiceRequestTooLargeError,
        );
    });

    it("birden fazla chunk ile gelen JSON verisini okur", async () => {
        const encoder = new TextEncoder();

        const stream = new ReadableStream<Uint8Array>({
            start(controller) {
                controller.enqueue(
                    encoder.encode('{"name":'),
                );

                controller.enqueue(
                    encoder.encode('"GPS"}'),
                );

                controller.close();
            },
        });

        await expect(
            readExtraServiceJsonBody(
                createStreamRequest(stream),
            ),
        ).resolves.toEqual({
            name: "GPS",
        });
    });

    it("UTF-8 karakteri chunk sınırında bölündüğünde doğru okur", async () => {
        const bytes = new TextEncoder().encode(
            JSON.stringify("ş"),
        );

        const stream = new ReadableStream<Uint8Array>({
            start(controller) {
                controller.enqueue(
                    bytes.slice(0, 2),
                );

                controller.enqueue(
                    bytes.slice(2),
                );

                controller.close();
            },
        });

        await expect(
            readExtraServiceJsonBody(
                createStreamRequest(stream),
            ),
        ).resolves.toBe("ş");
    });

    it("geçersiz UTF-8 verisini reddeder", async () => {
        const body = new Uint8Array([
            34,
            0xc3,
            0x28,
            34,
        ]);

        await expect(
            readExtraServiceJsonBody(
                createRequest(body),
            ),
        ).rejects.toThrow();
    });

    it("chunk toplamı boyut sınırını aştığında isteği reddeder", async () => {
        const stream = new ReadableStream<Uint8Array>({
            start(controller) {
                controller.enqueue(
                    new Uint8Array(8192),
                );

                controller.enqueue(
                    new Uint8Array(8193),
                );

                controller.close();
            },
        });

        await expect(
            readExtraServiceJsonBody(
                createStreamRequest(stream),
            ),
        ).rejects.toBeInstanceOf(
            ExtraServiceRequestTooLargeError,
        );
    });

    it("tamamlanmayan body isteğini 5 saniye sonunda iptal eder", async () => {
        vi.useFakeTimers();

        const cancel = vi.fn();

        const stream = new ReadableStream<Uint8Array>({
            cancel,
        });

        const pending =
            readExtraServiceJsonBody(
                createStreamRequest(stream),
            );

        const assertion = expect(
            pending,
        ).rejects.toBeInstanceOf(
            ExtraServiceRequestTimeoutError,
        );

        await vi.advanceTimersByTimeAsync(5000);

        await assertion;

        expect(cancel).toHaveBeenCalled();
    });

    it("stream cancel işlemi tamamlanmasa bile boyut hatasını döndürür", async () => {
        const stream = new ReadableStream<Uint8Array>({
            start(controller) {
                controller.enqueue(
                    new Uint8Array(
                        MAX_BODY_SIZE + 1,
                    ),
                );
            },

            cancel() {
                return new Promise<void>(() => {});
            },
        });

        await expect(
            readExtraServiceJsonBody(
                createStreamRequest(stream),
            ),
        ).rejects.toBeInstanceOf(
            ExtraServiceRequestTooLargeError,
        );
    });

    it("başarılı okumadan sonra reader kilidini serbest bırakır", async () => {
        const request = createRequest("{}");

        await readExtraServiceJsonBody(request);

        expect(request.body?.locked)
            .toBe(false);
    });

    it("JSON parse hatasında reader kilidini serbest bırakır", async () => {
        const request = createRequest("{");

        await expect(
            readExtraServiceJsonBody(request),
        ).rejects.toThrow();

        expect(request.body?.locked)
            .toBe(false);
    });

    it("boyut hatasında reader kilidini serbest bırakır", async () => {
        const request = createRequest(
            JSON.stringify(
                "a".repeat(MAX_BODY_SIZE),
            ),
        );

        await expect(
            readExtraServiceJsonBody(request),
        ).rejects.toBeInstanceOf(
            ExtraServiceRequestTooLargeError,
        );

        expect(request.body?.locked)
            .toBe(false);
    });
});

describe("Request security error classes", () => {
    it("boyut hatası Error sınıfından türetilir", () => {
        expect(
            new ExtraServiceRequestTooLargeError(),
        ).toBeInstanceOf(Error);
    });

    it("timeout hatası Error sınıfından türetilir", () => {
        expect(
            new ExtraServiceRequestTimeoutError(),
        ).toBeInstanceOf(Error);
    });
});