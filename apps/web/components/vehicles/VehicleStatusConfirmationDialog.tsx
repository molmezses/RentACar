
"use client";

import {
    useEffect,
    useId,
    useRef,
    type SyntheticEvent,
} from "react";

import type { FleetStatus } from "@/types/vehicle";

type VehicleStatusConfirmationDialogProps = {
    targetStatus: FleetStatus | null;
    vehicleName: string;
    plate: string;
    loading: boolean;
    onConfirm: () => void;
    onCancel: () => void;
};

export default function VehicleStatusConfirmationDialog({
    targetStatus,
    vehicleName,
    plate,
    loading,
    onConfirm,
    onCancel,
}: VehicleStatusConfirmationDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);

    const titleId = useId();
    const descriptionId = useId();

    const open = targetStatus !== null;
    const isDeactivation = targetStatus === "INACTIVE";

    useEffect(() => {
        const dialog = dialogRef.current;

        if (!dialog) return;

        if (open && !dialog.open) {
            dialog.showModal();
        } else if (!open && dialog.open) {
            dialog.close();
        }

        return () => {
            if (dialog.open) {
                dialog.close();
            }
        };
    }, [open]);

    function handleCancel(
        event: SyntheticEvent<HTMLDialogElement>,
    ) {
        event.preventDefault();

        if (!loading) {
            onCancel();
        }
    }

    return (
        <dialog
            ref={dialogRef}
            onCancel={handleCancel}
            aria-labelledby={titleId}
            aria-describedby={descriptionId}
            aria-busy={loading}
            className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/60"
        >
            <div className="p-6 sm:p-8">
                <h2
                    id={titleId}
                    className="text-xl font-bold tracking-tight text-slate-900"
                >
                    {isDeactivation
                        ? "Aracı pasife al"
                        : "Aracı aktif et"}
                </h2>

                <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Durumu değiştirilecek araç
                    </p>

                    <p className="mt-2 break-words text-base font-semibold text-slate-900">
                        {vehicleName}
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                        {plate}
                    </p>
                </div>

                <div
                    id={descriptionId}
                    className="mt-4 space-y-3 text-sm leading-6 text-slate-600"
                >
                    <p>
                        {isDeactivation
                            ? "Bu aracı pasif filo durumuna geçirmek istediğinizden emin misiniz?"
                            : "Bu aracı aktif filo durumuna geçirmek istediğinizden emin misiniz?"}
                    </p>

                    {isDeactivation ? (
                        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
                            Pasife alma işlemi aracı silmez.
                            Araç bilgileri korunur ve araç daha
                            sonra tekrar aktif edilebilir.
                        </p>
                    ) : (
                        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
                            Aktif filo durumu, aracın belirli
                            tarihlerde kiralamaya müsait
                            olduğunu garanti etmez.
                        </p>
                    )}
                </div>

                {loading && (
                    <p
                        role="status"
                        className="mt-4 text-sm text-slate-600"
                    >
                        Araç durumu güncelleniyor. Lütfen bekleyin.
                    </p>
                )}

                <div className="mt-8 grid grid-cols-1 gap-3 border-t border-slate-100 pt-6 sm:grid-cols-2">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={loading}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Vazgeç
                    </button>

                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={loading}
                        className={`inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
                            isDeactivation
                                ? "bg-red-700 hover:bg-red-800 focus-visible:outline-red-700"
                                : "bg-[#17674c] hover:bg-[#14533b] focus-visible:outline-[#17674c]"
                        }`}
                    >
                        {loading
                            ? "Güncelleniyor..."
                            : isDeactivation
                                ? "Evet, Pasife Al"
                                : "Evet, Aktif Et"}
                    </button>
                </div>
            </div>
        </dialog>
    );
}
