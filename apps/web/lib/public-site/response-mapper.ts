import type {
    PublicTenant,
    PublicLocation,
    PublicExtraService,
} from "@/types/public-catalog";

export function mapPublicTenantResponse(
    value: PublicTenant,
): PublicTenant {
    return {
        slug: value.slug,
        name: value.name,
        timeZone: value.timeZone,
    };
}

export function mapPublicLocationResponse(
    location: PublicLocation,
): PublicLocation {
    return {
        id: location.id,
        name: location.name,
        address: location.address,
        type: location.type,
        timeZone: location.timeZone,
        allowsPickup: location.allowsPickup,
        allowsReturn: location.allowsReturn,
    };
}

export function mapPublicExtraServiceResponse(
    extraService: PublicExtraService,
): PublicExtraService {
    return {
        id: extraService.id,
        name: extraService.name,
        description: extraService.description,
        currency: extraService.currency,
        maxQuantity: extraService.maxQuantity,
        price: extraService.price,
        pricingType: extraService.pricingType,

    };
}

export function mapPublicLocationListResponse(
    locations: PublicLocation[],
): PublicLocation[] {
    return locations.map(
        (location) => mapPublicLocationResponse(location)
    );
}

export function mapPublicExtraServiceListResponse(
    extraServices: PublicExtraService[],
): PublicExtraService[] {
    return extraServices.map(
        (extraService) => mapPublicExtraServiceResponse(extraService)
    );
}