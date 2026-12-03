import type { Location } from '../../generated/prisma/client.js';
import type { TenantLocationResponseDto } from './dto/location-response.dto.js';

export function toTenantLocationResponse(
    location: Location,
): TenantLocationResponseDto {
    return {
        id: location.id,
        name: location.name,
        type: location.type,
        address: location.address,
        isActive: location.isActive,
        allowsPickup: location.allowsPickup,
        allowsReturn: location.allowsReturn,
        createdAt: location.createdAt.toISOString(),
        updatedAt: location.updatedAt.toISOString(),
    };
}