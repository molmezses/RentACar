//Slug doğrulaması
const PUBLIC_TENANT_SLUG_PATTERN =
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidPublicTenantSlug(
    value: unknown,
): value is string {
    return (
        typeof value === "string" &&
        PUBLIC_TENANT_SLUG_PATTERN.test(value)
    );
}