import type {
    PublicExtraService,
} from "@/types/public-catalog";

import type {
    BookingExtraSelection,
} from "@/types/booking";

import type {
    VehicleCurrency,
} from "@/types/vehicle";

export const MAX_PUBLIC_EXTRA_SELECTIONS = 20;

export const MAX_PUBLIC_EXTRA_QUANTITY = 1000;

//seçilen araçla aynı para birimine sahip ek hizmetleri bulur
export function getCompatibleExtraServices(
    services: readonly PublicExtraService[],  //Backend'den gelen public ek hizmet kataloğu
    currency: VehicleCurrency,  //Müşterinin seçtiği aracın para birimi
): PublicExtraService[] {

    return services.filter(
        (service) => service.currency === currency,
    );
}

//Müşterinin ek hizmetten seçebileceği max miktarı belirler
export function getMaxSelectableExtraQuantity(
    service: PublicExtraService,
): number {

    return Math.min(
        service.maxQuantity,
        MAX_PUBLIC_EXTRA_QUANTITY,
    );
}

//müşterini ek hizmet seçimlerinin geçerli olup olmadığını kontrol eder
export function validateExtraSelections(
    selections: readonly BookingExtraSelection[],  //Müşterinin seçtiği hizmetlerin ID ve adet bilgileri
    services: readonly PublicExtraService[],  //Güncel public hizmet kataloğu
    currency: VehicleCurrency,  //Seçilen aracın para birimi
): string | null {

    if (selections.length > MAX_PUBLIC_EXTRA_SELECTIONS) {
        return "En fazla 20 farklı ek hizmet seçebilirsiniz.";
    }

    //Aynı idden birden fazla olmasın
    const selectedIds = new Set<string>();

    for (const selection of selections) {
        //Belirtilen değer Set içinde var mı kontrol eder
        if (selectedIds.has(selection.extraServiceId)) {
            return "Aynı ek hizmet birden fazla seçilemez.";
        }

        selectedIds.add(selection.extraServiceId);
        //Belirtilen dizi içnde koşulu sağlayan ilk elemanı döndürür
        const service = services.find(
            (item) => item.id === selection.extraServiceId,
        );

        if (!service) {
            return "Seçilen ek hizmet artık kullanılamıyor.";
        }

        if (service.currency !== currency) {
            return "Ek hizmetin para birimi araçla uyumlu değil.";
        }

        const maxQuantity =
            getMaxSelectableExtraQuantity(service);

        if (
            !Number.isSafeInteger(selection.quantity) ||
            selection.quantity < 1 ||
            selection.quantity > maxQuantity
        ) {
            return `Ek hizmet adedi 1 ile ${maxQuantity} arasında olmalıdır.`;
        }
    }

    return null;
}