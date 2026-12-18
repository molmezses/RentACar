//Gelen HTTP isteklerini kontrol etme
const MAX_EXTRA_SERVICE_BODY_BYTES = 16 * 1024;

const EXTRA_SERVICE_BODY_TIMEOUT_MS = 5_000;

//İsteğin origin bilgisini doğrula
export function isSameOriginRequest(
    request: Request,
): boolean {
    const origin = request.headers.get("origin");

    if (!origin) {
        return false;
    }

    return origin === new URL(request.url).origin;
}

//Content-type değerini kontrol etme
export function isJsonRequest(
    request: Request,
): boolean {
    const contentType =
        request.headers.get("content-type");

    if (!contentType) {
        return false;
    }

    return (
        contentType
            .split(";")[0]
            .trim()
            .toLowerCase() === "application/json"
    );
}

//Boyut aşımı için hata sınıfı
export class ExtraServiceRequestTooLargeError
    extends Error {
    constructor() {
        super(
            "Ek hizmet isteği izin verilen boyutu aşıyor.",
        );

        this.name =
            "ExtraServiceRequestTooLargeError";
    }
}

//Zaman aşımı için hata sınıfı
export class ExtraServiceRequestTimeoutError
    extends Error {
    constructor() {
        super(
            "Ek hizmet isteği zamanında okunamadı.",
        );

        this.name =
            "ExtraServiceRequestTimeoutError";
    }
}

export async function readExtraServiceJsonBody(
    request: Request,
): Promise<unknown> {
    if (!request.body) {
        throw new SyntaxError(
            "Request body bulunamadı.",
        );
    }

    const reader = request.body.getReader();

    const decoder = new TextDecoder(
        "utf-8",
        {
            fatal: true,
        },
    );

    let totalBytes = 0;

    let text = "";

    let completed = false;

    let timeoutId:
        | ReturnType<typeof setTimeout>
        | undefined;

    const timeoutPromise = new Promise<never>(
        (_, reject) => {
            timeoutId = setTimeout(() => {
                reject(
                    new ExtraServiceRequestTimeoutError(),
                );
            }, EXTRA_SERVICE_BODY_TIMEOUT_MS);
        },
    );

    try {
        while (true) {
            const { done, value } =
                await Promise.race([
                    reader.read(),
                    timeoutPromise,
                ]);

            if (done) {
                completed = true;

                break;
            }

            totalBytes += value.byteLength;

            if (
                totalBytes >
                MAX_EXTRA_SERVICE_BODY_BYTES
            ) {
                throw new ExtraServiceRequestTooLargeError();
            }

            text += decoder.decode(value, {
                stream: true,
            });
        }

        text += decoder.decode();

        const data: unknown =
            JSON.parse(text);

        return data;
    } finally {
        if (timeoutId !== undefined) {
            clearTimeout(timeoutId);
        }

        if (!completed) {
            void reader.cancel()
                .catch(() => undefined);
        }

        reader.releaseLock();
    }
}