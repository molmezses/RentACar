"use client";

import {
    useEffect,
    useId,
    useRef,
} from "react";

import type { Location } from "@/types/location";

type LocationDeleteConfirmationDialogProps = {
    location: Location;
    isSubmitting: boolean;
    errorMessage: string | null;
    confirmDisabled?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
};

export default function LocationDeleteConfirmationDialog({
    location,
    isSubmitting,
    errorMessage,
    confirmDisabled = false,
    onConfirm,
    onCancel,
}: LocationDeleteConfirmationDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);

    const cancelButtonRef =
        useRef<HTMLButtonElement>(null);

    const dialogId = useId();

    useEffect(() => {
        const dialog = dialogRef.current;

        if (!dialog) {
            return;
        }

        const previousFocus =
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
                previousFocus instanceof HTMLElement &&
                previousFocus.isConnected &&
                !previousFocus.matches(
                    ":disabled, [aria-disabled='true']",
                )
            ) {
                previousFocus.focus();

                if (document.activeElement === previousFocus) {
                    return;
                }
            }

            document
                .getElementById("locations-heading")
                ?.focus();
        };
    }, []);

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby={`${dialogId}-title`}
            aria-describedby={`${dialogId}-description`}
            aria-busy={isSubmitting}
            onCancel={(event) => {
                event.preventDefault();

                if (!isSubmitting) {
                    onCancel();
                }
            }}
            className="fixed inset-0 m-auto w-[calc(100%_-_2rem)] max-h-[calc(100dvh_-_2rem)] overflow-y-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl backdrop:bg-slate-950/50"
        >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
                <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <path d="M3 6h18" />
                    <path d="M19 6v14H5V6" />
                    <path d="M9 6V3h6v3" />
                    <path d="M10 10v6" />
                    <path d="M14 10v6" />
                </svg>
            </div>

            <h2
                id={`${dialogId}-title`}
                className="mt-4 text-lg font-semibold text-slate-900"
            >
                Lokasyonu sil
            </h2>

            <div
                id={`${dialogId}-description`}
                className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600"
            >
                <p className="wrap-break-word">
                    <strong className="text-slate-900">
                        {location.name}
                    </strong>{" "}
                    isimli lokasyonu silmek istediğinizden
                    emin misiniz?
                </p>

                <p>
                    Silinen lokasyon artık yeni
                    rezervasyonlarda kullanılamaz.
                    Mevcut rezervasyon kayıtları korunur.
                </p>

                <p className="font-medium text-red-700">
                    Bu işlem geri alınamaz.
                </p>
            </div>

            {errorMessage && (
                <div
                    role="alert"
                    className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                    {errorMessage}
                </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                    ref={cancelButtonRef}
                    type="button"
                    disabled={isSubmitting}
                    onClick={onCancel}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285344] disabled:cursor-not-allowed disabled:opacity-50"
                >
                    Vazgeç
                </button>

                <button
                    type="button"
                    disabled={
                        isSubmitting || confirmDisabled
                    }
                    onClick={onConfirm}
                    className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {isSubmitting
                        ? "Siliniyor..."
                        : "Lokasyonu sil"}
                </button>
            </div>
        </dialog>
    );
}