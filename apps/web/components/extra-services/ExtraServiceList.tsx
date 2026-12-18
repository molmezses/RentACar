"use client";

import type { ExtraService } from "@/types/extra-service";

import ExtraServiceCard from "./ExtraServiceCard";

type ExtraServiceListProps = {
    extraServices: ExtraService[];
    hasActiveFilters?: boolean;
    disabled?: boolean;
    onEdit: (id: string) => void;
    onToggleStatus: (extraService: ExtraService) => void;
    onDelete: (extraService: ExtraService) => void;
    onResetFilters: () => void;
    onCreate: () => void;
};

export default function ExtraServiceList({
    extraServices,
    hasActiveFilters = false,
    disabled = false,
    onEdit,
    onToggleStatus,
    onDelete,
    onResetFilters,
    onCreate,
}: ExtraServiceListProps) {
    if (extraServices.length === 0) {
        return (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                <h2 className="text-lg font-semibold text-slate-900">
                    {hasActiveFilters
                        ? "Ek hizmet bulunamadı"
                        : "Henüz ek hizmet bulunmuyor"}
                </h2>

                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                    {hasActiveFilters
                        ? "Arama kriterlerinize uygun ek hizmet bulunamadı."
                        : "Bebek koltuğu, navigasyon veya ek sürücü gibi hizmetler oluşturabilirsiniz."}
                </p>

                <button
                    type="button"
                    disabled={disabled}
                    onClick={
                        hasActiveFilters
                            ? onResetFilters
                            : onCreate
                    }
                    className="mt-5 rounded-xl bg-[#285344] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#1d4034] disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {hasActiveFilters
                        ? "Filtreleri Temizle"
                        : "Yeni Ek Hizmet"}
                </button>
            </div>
        );
    }

    return (
        <div
            aria-label="Ek hizmet listesi"
            className="grid grid-cols-1 gap-5 xl:grid-cols-2 2xl:grid-cols-3"
        >
            {extraServices.map((extraService) => (
                <ExtraServiceCard
                    key={extraService.id}
                    extraService={extraService}
                    disabled={disabled}
                    onEdit={onEdit}
                    onToggleStatus={onToggleStatus}
                    onDelete={onDelete}
                />
            ))}
        </div>
    );
}