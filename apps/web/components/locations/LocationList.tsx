import type { Location } from "@/types/location";
import Link from "next/link";
import LocationCard from "./LocationCard";

type LocationListProps = {
    locations: Location[];
    hasActiveFilters?: boolean;
    onResetFilters?: () => void;
    busyLocationId?: string | null;
    actionsDisabled?: boolean;
    onToggleStatus: (location: Location) => void;
    onDelete: (location: Location) => void;
};

export default function LocationList({
    locations,
    hasActiveFilters = false,
    onResetFilters,
    busyLocationId = null,
    actionsDisabled = false,
    onToggleStatus,
    onDelete,
}: LocationListProps) {
    if (locations.length === 0) {
        return (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#e8f1ed] text-[#285344]">
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="28"
                        height="28"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M20 10c0 5-8 10-8 10S4 15 4 10a8 8 0 1 1 16 0Z" />
                        <circle cx="12" cy="10" r="2.5" />
                    </svg>
                </div>

                <h2 className="mt-4 text-base font-semibold text-slate-900">
                    {hasActiveFilters
                        ? "Aramanıza uygun lokasyon bulunamadı"
                        : "Henüz lokasyon bulunmuyor"}
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                    {hasActiveFilters
                        ? "Arama kriterlerinizi veya filtrelerinizi değiştirmeyi deneyin."
                        : "Oluşturduğunuz lokasyonlar burada görüntülenecek."}
                </p>

                {hasActiveFilters && onResetFilters && (
                    <button
                        type="button"
                        onClick={onResetFilters}
                        className="mt-5 rounded-lg bg-[#285344] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1d4033] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285344]"
                        disabled={actionsDisabled}
                    >
                        Filtreleri temizle
                    </button>
                )}

                {!hasActiveFilters && (
                    <Link
                        href="/tenant/locations/new"
                        className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#285344] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1d4033] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285344]"
                        aria-disabled={actionsDisabled}
                        tabIndex={actionsDisabled ? -1 : undefined}
                        onClick={(event) => {
                            if (actionsDisabled) {
                                event.preventDefault();
                            }
                        }}
                    >
                        İlk lokasyonu oluştur
                    </Link>
                )}
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {locations.map((location) => (
                <LocationCard
                    key={location.id}
                    location={location}
                    isBusy={busyLocationId === location.id}
                    actionsDisabled={actionsDisabled}
                    onToggleStatus={onToggleStatus}
                    onDelete={onDelete}
                />
            ))}
        </div>
    );
}