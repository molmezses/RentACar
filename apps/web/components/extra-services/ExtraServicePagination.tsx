"use client";

import type {
    ExtraServicePagination as ExtraServicePaginationData,
} from "@/types/extra-service";

type ExtraServicePaginationProps = {
    pagination: ExtraServicePaginationData;
    onPageChange: (page: number) => void;
    disabled?: boolean;
};

const MAX_PAGE = 100000;

const buttonClassName =
    "rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-40";

export default function ExtraServicePagination({
    pagination,
    onPageChange,
    disabled = false,
}: ExtraServicePaginationProps) {
    const {
        page,
        limit,
        total,
        totalPages,
    } = pagination;

    if (total === 0 || totalPages === 0) {
        return null;
    }

    const firstItem =
        Math.min((page - 1) * limit + 1, total);

    const lastItem =
        Math.min(page * limit, total);

    const canGoPrevious =
        !disabled && page > 1;

    const canGoNext =
        !disabled &&
        page < totalPages &&
        page < MAX_PAGE;

    return (
        <nav
            aria-label="Ek hizmet sayfalama"
            className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row"
        >
            <p className="text-sm text-slate-500">
                Toplam {total} kayıttan{" "}
                <span className="font-medium text-slate-700">
                    {firstItem}–{lastItem}
                </span>{" "}
                gösteriliyor.
            </p>

            <div className="flex items-center gap-3">
                <button
                    type="button"
                    disabled={!canGoPrevious}
                    onClick={() => {
                        if (canGoPrevious) {
                            onPageChange(page - 1);
                        }
                    }}
                    className={buttonClassName}
                >
                    Önceki
                </button>

                <span
                    aria-live="polite"
                    className="text-sm font-medium text-slate-600"
                >
                    {page} / {totalPages}
                </span>

                <button
                    type="button"
                    disabled={!canGoNext}
                    onClick={() => {
                        if (canGoNext) {
                            onPageChange(page + 1);
                        }
                    }}
                    className={buttonClassName}
                >
                    Sonraki
                </button>
            </div>
        </nav>
    );
}