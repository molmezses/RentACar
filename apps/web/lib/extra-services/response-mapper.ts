//Backendden cevabında gerekli alanları seçmek
import type {
    ExtraService,
    ExtraServiceListResponse,
} from "@/types/extra-service"

//Sadece front sözleşmesinde tanımladığımız alanları seçiyoruz
export function mapExtraServiceResponse(
    extraService: ExtraService,
): ExtraService {
    return {
        id: extraService.id,
        name: extraService.name,
        description: extraService.description,
        pricingType: extraService.pricingType,
        price: extraService.price,
        currency: extraService.currency,
        maxQuantity: extraService.maxQuantity,
        isActive: extraService.isActive,
        createdAt: extraService.createdAt,
        updatedAt: extraService.updatedAt,
    };
}

export function mapExtraServiceListResponse(
    response: ExtraServiceListResponse,
): ExtraServiceListResponse {
    return {
        items: response.items.map(mapExtraServiceResponse),
        pagination: {
            page: response.pagination.page,
            limit: response.pagination.limit,
            total: response.pagination.total,
            totalPages: response.pagination.totalPages,
        },
    };
}