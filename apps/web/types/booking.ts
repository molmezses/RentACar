
//Fronta booking tiplerini typscripte bildiriyoruz

//Müşteri hangi ek hizmeti kaç adet seçecek
export type BookingExtraSelection = {
    extraServiceId: string;
    quantity: number;
};

export type BookingState = {
    pickupLocationId: string | null;
    returnLocationId: string | null;

    pickupAt: string | null;
    returnAt: string | null;

    vehicleId: string | null;

    extras: BookingExtraSelection[];
};

export type BookingRentalDetails = Pick<
    BookingState,
    | "pickupLocationId"
    | "returnLocationId"
    | "pickupAt"
    | "returnAt"
>;

//Action, reducer fonksiyonuna hangi işlemi yapması gerektiğini bildiren nesne
//type:yapılacak işlemin adı payload:işlem için gerekli veri
export type BookingAction =
    | {
        type: "SET_RENTAL_DETAILS";  //Lokasyonları ve tarihleri günceller
        payload: BookingRentalDetails;
    }
    | {
        type: "SET_VEHICLE";     //Araç seçimini günceller
        payload: string | null;
    }
    | {
        type: "SET_EXTRAS";    //Ek hizmet seçimlerini günceller
        payload: BookingExtraSelection[];
    }
    | {
        type: "RESET";   //Rezervasyonu sıfırlar
    };