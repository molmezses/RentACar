import type {
    VehicleCategory,
    Transmission,
    FuelType,
    DecimalString,
    VehicleCurrency,
} from "@/types/vehicle";

//Backende göndereceğimiz sorgu parametreleri
export type PublicAvailabilityQuery = {
    pickupLocationId: string;
    returnLocationId: string;
    pickupAt: string;
    returnAt: string;
    page?: number;
    limit?: number;
};

//Backendden gelen tek bir müsait araç bilgileri
export type PublicAvailableVehicle = {
    id: string;
    make: string;
    model: string;
    modelYear: number;
    category: VehicleCategory;
    transmission: Transmission;
    fuelType: FuelType;
    seatCount: number;
    hasAirConditioning: boolean | null;
    dailyPrice: DecimalString;
    currency: VehicleCurrency;
};

export type PublicAvailabilityPagination = {
    page: number;
    limit: number;
    hasNextPage: boolean;
};

//Araç dizisi ve sayfalama bilgilerini tek response tipinde birleştirdik
export type PublicAvailabilityResponse = {
    items: PublicAvailableVehicle[];
    pagination: PublicAvailabilityPagination;
};

//Müşterinin form üzerine girdiği ham değerler
export type RentalDetailsFormValues = {
    pickupLocationId: string;
    returnLocationId: string;
    pickupAtLocal: string;
    returnAtLocal: string;
};

//Her form alanına ait olası hata mesajları
export type RentalDetailsFormErrors = Partial<
    Record<keyof RentalDetailsFormValues, string>
>;
