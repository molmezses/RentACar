import type { PublicTenantContext } from "./public-tenant-context.js";
import type { PublicTenantResponseDto } from "./dto/public-tenant-response.dto.js";

export function toPublicTenantResponse(
    context: PublicTenantContext,
): PublicTenantResponseDto {
    return {
        slug: context.slug,
        name: context.name,
        timeZone: context.timeZone,
    }
}