import type { ExtraService } from '../../generated/prisma/client.js';
import type { TenantExtraServiceResponseDto } from './dto/extra-service-response.dto.js';

export function toTenantExtraServiceResponse(
    extraService: ExtraService,
): TenantExtraServiceResponseDto {
    return {
        id: extraService.id,
        name: extraService.name,
        description: extraService.description,
        pricingType: extraService.pricingType,
        price: extraService.price.toFixed(2),
        currency: extraService.currency,
        maxQuantity: extraService.maxQuantity,
        isActive: extraService.isActive,
        createdAt: extraService.createdAt.toISOString(),
        updatedAt: extraService.updatedAt.toISOString(),
    }
}