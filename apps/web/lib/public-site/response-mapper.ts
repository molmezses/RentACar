//Mapper amacı backendden gelen nesnenin içinden sadece ihtiyaç duyduğumuz ve
//izin verdiğimiz alanları seçerek yeni bir nesne oluşturmaktır
import type {
    PublicTenant,
    PublicLocation,
    PublicExtraService,
} from "@/types/public-catalog";

import type {
    PublicAvailableVehicle,
    PublicAvailabilityResponse,
} from "@/types/public-availability";

import type {
    PublicQuoteResponse,
} from "@/types/public-quote";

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

//Kendiisen gönderilen tek bir araç nesnesinden sadece müşteriye açık olması gereken özellikleri alır ve yeni bir araç nesnesi döndürür
export function mapPublicAvailableVehicleResponse(
    vehicle: PublicAvailableVehicle,
): PublicAvailableVehicle {

    return {
        id: vehicle.id,
        make: vehicle.make,
        model: vehicle.model,
        modelYear: vehicle.modelYear,
        category: vehicle.category,
        transmission: vehicle.transmission,
        fuelType: vehicle.fuelType,
        seatCount: vehicle.seatCount,
        hasAirConditioning: vehicle.hasAirConditioning,
        dailyPrice: vehicle.dailyPrice,
        currency: vehicle.currency,
    };
}

//Backendden gelen availibity responsunun tamamını alır içeriisndeki tüm araçları ve pagination bilgilerini işlyerek yeni bir response nesnesi oluşturur
export function mapPublicAvailabilityResponse(
    response: PublicAvailabilityResponse,  //(items,pagination)
): PublicAvailabilityResponse {

    return {
        items: response.items.map(
            (vehicle) => mapPublicAvailableVehicleResponse(vehicle),
        ),
        pagination: {
            page: response.pagination.page,
            limit: response.pagination.limit,
            hasNextPage: response.pagination.hasNextPage,
        },
    };
}

//Sadece izin verilen alanları içeren yeni bir nesne oluşturur
export function mapPublicQuoteResponse(
    response: PublicQuoteResponse,
): PublicQuoteResponse {

    return {
        rentalDays: response.rentalDays,
        dailyPrice: response.dailyPrice,
        vehicleTotal: response.vehicleTotal,
        extrasTotal: response.extrasTotal,
        rentalTotal: response.rentalTotal,
        depositAmount: response.depositAmount,
        currency: response.currency,
        quoteToken: response.quoteToken,
    };
}