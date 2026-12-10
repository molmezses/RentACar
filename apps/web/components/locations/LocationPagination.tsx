import type {
    LocationPagination as LocationPaginationData,
} from "@/types/location";

type LocationPaginationProps = {
    pagination: LocationPaginationData;
    onPageChange: (page: number) => void;
    disabled?: boolean;
};

const BUTTON_CLASS =
    "rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285344] disabled:cursor-not-allowed disabled:opacity-40";

export default function LocationPagination({
    pagination,
    onPageChange,
    disabled = false,
}: LocationPaginationProps) {
    const {
        page,
        limit,
        total,
        totalPages,
    } = pagination;

    if (total === 0 || totalPages === 0) {
        return null;
    }

    const firstItem = (page - 1) * limit + 1;
    const lastItem = Math.min(page * limit, total);

    return (
        <nav
            aria-label="Lokasyon sayfalama"
            className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
            <p className="text-center text-sm text-slate-500 sm:text-left">
                Toplam{" "}
                <span className="font-medium text-slate-800">
                    {total}
                </span>{" "}
                kayıttan {firstItem}–{lastItem} arası gösteriliyor.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                    type="button"
                    onClick={() => onPageChange(page - 1)}
                    disabled={disabled || page <= 1}
                    className={BUTTON_CLASS}
                >
                    Önceki
                </button>

                <span
                    aria-live="polite"
                    className="text-sm font-medium text-slate-700"
                >
                    {page} / {totalPages}
                </span>

                <button
                    type="button"
                    onClick={() => onPageChange(page + 1)}
                    disabled={disabled || page >= totalPages || page >= 100_000}
                    className={BUTTON_CLASS}
                >
                    Sonraki
                </button>
            </div>
        </nav>
    );
}