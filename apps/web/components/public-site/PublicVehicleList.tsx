import type {
    PublicAvailabilityResponse,
} from "@/types/public-availability";

import PublicVehicleCard from "./PublicVehicleCard";

//Liste bileşenimizin dışarıdan alacağı parametreler
type PublicVehicleListProps = {
    data: PublicAvailabilityResponse;
    selectedVehicleId: string | null;
    onSelect: (vehicleId: string) => void;
    onPageChange: (page: number) => void;
};

//Backend'de en fazla 1000 kayıt atlanmasına izin verdik
const MAX_AVAILABILITY_OFFSET = 1000;

//APIden gelen araç listesini ekrana basar ve sayfaalr arası gezinmek için gerekli bilgileri hazırlar
export default function PublicVehicleList({
    data,
    selectedVehicleId,
    onSelect,
    onPageChange,
}: PublicVehicleListProps) {
    //data nesnesinin içerisindeki items ve pagination alanlarını ayrı değişkenlere aktardık
    const { items, pagination } = data;

    const {
        page,
        limit,
        hasNextPage,
    } = pagination;

    const canGoPrevious = page > 1;

    const nextPageOffset = page * limit;

    //Sonraki sayfaya geçilebilir mi
    const canGoNext =
        hasNextPage &&
        nextPageOffset <= MAX_AVAILABILITY_OFFSET;

    return (
        <section aria-label="Müsait araçlar">
            <h2 className="text-xl font-semibold text-slate-900">
                Müsait araçlar
            </h2>

            <p className="mt-2 text-sm text-slate-600">
                Müsaitlik, rezervasyon onayı garantisi değildir.
            </p>

            {items.length === 0 ? ( //boş liste kontrolü
                <div
                    role="status"
                    className="mt-6 rounded-xl border border-slate-200 bg-white p-8 text-center"
                >
                    <h3 className="font-semibold text-slate-900">
                        Müsait araç bulunamadı
                    </h3>

                    <p className="mt-2 text-sm text-slate-600">
                        Tarih veya lokasyon seçimlerinizi
                        değiştirebilir ya da önceki sayfaya dönebilirsiniz.
                    </p>
                </div>
            ) : (
                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((vehicle) => (
                        <PublicVehicleCard
                            key={vehicle.id}
                            vehicle={vehicle}
                            isSelected={
                                vehicle.id === selectedVehicleId
                            }
                            onSelect={onSelect}
                        />
                    ))}
                </div>
            )}

            {(canGoPrevious || canGoNext) && (
                <nav
                    aria-label="Araç listesi sayfalama"
                    className="mt-6 flex items-center justify-between gap-4"
                >
                    <button
                        type="button"
                        disabled={!canGoPrevious}
                        onClick={() => onPageChange(page - 1)}
                        className="rounded-lg border border-slate-300 px-4 py-2
                            text-sm font-medium hover:bg-slate-100
                            disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Önceki
                    </button>

                    <span
                        aria-live="polite"
                        className="text-sm text-slate-600"
                    >
                        Sayfa {page}
                    </span>

                    <button
                        type="button"
                        disabled={!canGoNext}
                        onClick={() => onPageChange(page + 1)}
                        className="rounded-lg border border-slate-300 px-4 py-2
                            text-sm font-medium hover:bg-slate-100
                            disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Sonraki
                    </button>
                </nav>
            )}

            {hasNextPage && !canGoNext && (
                <p className="mt-4 text-sm text-slate-600">
                    Arama sonuçlarının sayfalama sınırına ulaşıldı.
                </p>
            )}
        </section>
    );
}