const MAX_LOCATION_BODY_BYTES = 16 * 1024;

const LOCATION_BODY_TIMEOUT_MS = 5_000;

export function isSameOriginRequest(
    request: Request,
): boolean {
    const origin = request.headers.get("origin");

    if (!origin) {
        return false;
    }

    return origin === new URL(request.url).origin;
}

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

export class LocationRequestTooLargeError
    extends Error {
    constructor() {
        super(
            "Lokasyon isteği izin verilen boyutu aşıyor.",
        );

        this.name =
            "LocationRequestTooLargeError";
    }
}

export class LocationRequestTimeoutError
    extends Error {
    constructor() {
        super(
            "Lokasyon isteği zamanında okunamadı.",
        );

        this.name =
            "LocationRequestTimeoutError";
    }
}

export async function readLocationJsonBody(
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
                    new LocationRequestTimeoutError(),
                );
            }, LOCATION_BODY_TIMEOUT_MS);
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
                MAX_LOCATION_BODY_BYTES
            ) {
                throw new LocationRequestTooLargeError();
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