import type {
    PublicAvailableVehicle,
} from "@/types/public-availability";

import type {
    VehicleCategory,
    Transmission,
    FuelType,
} from "@/types/vehicle";

//Araç kartının dışarıdan alacağı bilgiler
type PublicVehicleCardProps = {
    vehicle: PublicAvailableVehicle;
    isSelected: boolean;
    onSelect: (vehicleId: string) => void;
};

const categoryLabels: Record<VehicleCategory, string> = {
    ECONOMY: "Ekonomi",
    COMPACT: "Kompakt",
    SEDAN: "Sedan",
    SUV: "SUV",
    LUXURY: "Lüks",
    VAN: "Minivan",
    OTHER: "Diğer",
};

const transmissionLabels: Record<Transmission, string> = {
    MANUAL: "Manuel",
    AUTOMATIC: "Otomatik",
};

const fuelLabels: Record<FuelType, string> = {
    PETROL: "Benzin",
    DIESEL: "Dizel",
    HYBRID: "Hibrit",
    ELECTRIC: "Elektrik",
    LPG: "LPG",
    OTHER: "Diğer",
};

//Backendden gelen klima bilgisini kullanıcının anlayacağı hale dönüştürür
function getAirConditioningLabel(
    hasAirConditioning: boolean | null,
): string {
    if (hasAirConditioning === null) {
        return "Klima bilgisi belirtilmemiş";
    }

    return hasAirConditioning
        ? "Klima var"
        : "Klima yok";
}

export default function PublicVehicleCard({
    vehicle,
    isSelected,
    onSelect,
}: PublicVehicleCardProps) {
    const vehicleName =
        `${vehicle.make} ${vehicle.model}`;

    //Fiyat yalnızca gösterim için yerelleştirilir; toplam bedel hesaplanmaz.
    const dailyPriceLabel = new Intl.NumberFormat("tr-TR", {
        style: "currency",
        currency: vehicle.currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(Number(vehicle.dailyPrice));

    return (
        <article
            className={`flex h-full flex-col overflow-hidden
                rounded-xl border bg-white shadow-sm ${
                    isSelected
                        ? "border-emerald-600 ring-2 ring-emerald-600/20"
                        : "border-slate-200"
                }`}
        >
            <div className="flex h-40 items-center justify-center bg-slate-100">
                <p className="text-sm text-slate-500">
                    Araç görseli bulunmuyor
                </p>
            </div>

            <div className="flex flex-1 flex-col gap-4 p-5">
                <div>
                    <h3 className="text-lg font-semibold text-slate-900">
                        {vehicleName}
                    </h3>

                    <p className="mt-1 text-sm text-slate-600">
                        {vehicle.modelYear} model
                        {" · "}
                        {categoryLabels[vehicle.category]}
                    </p>
                </div>

                <dl className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                        <dt className="text-slate-500">
                            Vites
                        </dt>

                        <dd className="font-medium">
                            {transmissionLabels[vehicle.transmission]}
                        </dd>
                    </div>

                    <div>
                        <dt className="text-slate-500">
                            Yakıt
                        </dt>

                        <dd className="font-medium">
                            {fuelLabels[vehicle.fuelType]}
                        </dd>
                    </div>

                    <div>
                        <dt className="text-slate-500">
                            Koltuk
                        </dt>

                        <dd className="font-medium">
                            {vehicle.seatCount} kişi
                        </dd>
                    </div>

                    <div>
                        <dt className="text-slate-500">
                            Klima
                        </dt>

                        <dd className="font-medium">
                            {getAirConditioningLabel(
                                vehicle.hasAirConditioning,
                            )}
                        </dd>
                    </div>
                </dl>

                <div className="mt-auto space-y-2">
                    <div className="border-t border-slate-200 pt-4">
                        <p className="text-sm text-slate-600">
                            Günlük fiyat
                        </p>

                        <p className="text-xl font-bold text-emerald-800">
                            {dailyPriceLabel}
                        </p>
                    </div>

                    {isSelected && (
                        <p className="text-sm font-medium text-emerald-700">
                            Seçili araç
                        </p>
                    )}

                    <button
                        type="button"
                        aria-pressed={isSelected}
                        aria-label={`Aracı seç: ${vehicleName}`}
                        onClick={() => onSelect(vehicle.id)}
                        className="w-full rounded-lg bg-emerald-700 px-4 py-3
                            text-sm font-semibold text-white
                            hover:bg-emerald-800
                            focus-visible:outline-2
                            focus-visible:outline-offset-2
                            focus-visible:outline-emerald-700"
                    >
                        Aracı seç
                    </button>
                </div>
            </div>
        </article>
    );
}
