import type {
    Location,
    LocationListResponse,
} from "@/types/location";

export function mapLocationResponse(
    location: Location,
): Location {
    return {
        id: location.id,
        name: location.name,
        type: location.type,
        address: location.address,
        isActive: location.isActive,
        allowsPickup: location.allowsPickup,
        allowsReturn: location.allowsReturn,
        createdAt: location.createdAt,
        updatedAt: location.updatedAt,
    };
}

//Listelem response mapper
export function mapLocationListResponse(
    response: LocationListResponse,
): LocationListResponse {
    return {
        items: response.items.map(mapLocationResponse),
        pagination: {
            page: response.pagination.page,
            limit: response.pagination.limit,
            total: response.pagination.total,
            totalPages: response.pagination.totalPages,
        },
    };
}