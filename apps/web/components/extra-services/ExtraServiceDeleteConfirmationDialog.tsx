"use client";

import { useEffect, useId, useRef } from "react";

import type { ExtraService } from "@/types/extra-service";

type ExtraServiceDeleteConfirmationDialogProps = {
    extraService: ExtraService;
    onConfirm: () => void;
    onCancel: () => void;
    isDeleting?: boolean;
    confirmDisabled?: boolean;
    errorMessage?: string | null;
};

export default function ExtraServiceDeleteConfirmationDialog({
    extraService,
    onConfirm,
    onCancel,
    isDeleting = false,
    confirmDisabled = false,
    errorMessage = null,
}: ExtraServiceDeleteConfirmationDialogProps) {
    const dialogRef =
        useRef<HTMLDialogElement>(null);

    const cancelButtonRef =
        useRef<HTMLButtonElement>(null);

    const titleId = useId();
    const descriptionId = useId();

    useEffect(() => {
        const dialog = dialogRef.current;

        if (!dialog) {
            return;
        }

        const previousFocusedElement =
            document.activeElement;

        if (!dialog.open) {
            dialog.showModal();
        }

        cancelButtonRef.current?.focus();

        return () => {
            if (dialog.open) {
                dialog.close();
            }

            if (
                previousFocusedElement instanceof HTMLElement &&
                previousFocusedElement.isConnected
            ) {
                previousFocusedElement.focus();
            }
        };
    }, []);

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            aria-describedby={descriptionId}
            aria-busy={isDeleting}
            onCancel={(event) => {
                event.preventDefault();

                if (!isDeleting) {
                    onCancel();
                }
            }}
            className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-black/50"
        >
            <div className="p-6">
                <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                        <span
                            aria-hidden="true"
                            className="text-xl font-semibold"
                        >
                            !
                        </span>
                    </div>

                    <div className="min-w-0">
                        <h2
                            id={titleId}
                            className="text-lg font-semibold text-slate-900"
                        >
                            Ek Hizmeti Sil
                        </h2>

                        <div
                            id={descriptionId}
                            className="mt-2 space-y-4 text-sm leading-6 text-slate-600"
                        >
                            <p className="break-words">
                                <strong className="font-semibold text-slate-900">
                                    {extraService.name}
                                </strong>{" "}
                                adlı ek hizmeti silmek
                                istediğinizden emin misiniz?
                            </p>

                            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-800">
                                Mevcut rezervasyon kayıtları
                                korunur. Bu işlem yönetim
                                panelinden geri alınamaz.
                            </p>
                        </div>
                    </div>
                </div>

                {errorMessage && (
                    <div
                        role="alert"
                        className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                    >
                        {errorMessage}
                    </div>
                )}

                <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                    <button
                        ref={cancelButtonRef}
                        type="button"
                        disabled={isDeleting}
                        onClick={onCancel}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Vazgeç
                    </button>

                    <button
                        type="button"
                        disabled={
                            isDeleting || confirmDisabled
                        }
                        onClick={() => {
                            if (
                                !isDeleting &&
                                !confirmDisabled
                            ) {
                                onConfirm();
                            }
                        }}
                        className="rounded-xl bg-red-600 px-4 py-3 text-sm font-medium text-white transition hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {isDeleting
                            ? "Siliniyor..."
                            : "Ek Hizmeti Sil"}
                    </button>
                </div>
            </div>
        </dialog>
    );
}