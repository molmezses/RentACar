import type { ExtraService } from "../../generated/prisma/client.js";
import type { PublicExtraServiceResponseDto } from './dto/public-extra-service-response.dto.js';

type PublicExtraServiceSource = Pick<
    ExtraService,
    | 'id'
    | 'name'
    | 'description'
    | 'pricingType'
    | 'price'
    | 'currency'
    | 'maxQuantity'
>;

export function toPublicExtraServiceResponse(
    extraService: PublicExtraServiceSource,
): PublicExtraServiceResponseDto {
    return {
        id: extraService.id,
        name: extraService.name,
        description: extraService.description,
        pricingType: extraService.pricingType,
        price: extraService.price.toFixed(2),
        currency: extraService.currency,
        maxQuantity: extraService.maxQuantity,
    }
}