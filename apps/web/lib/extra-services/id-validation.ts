//Ek hizmet id si doğrulama
export function isValidExtraServiceId(
    value: unknown,
): value is string {
    return (
        typeof value === "string" &&
        value.length >= 1 &&
        value.length <= 128 &&
        !/[^a-zA-Z0-9_-]/.test(value)
    );
}