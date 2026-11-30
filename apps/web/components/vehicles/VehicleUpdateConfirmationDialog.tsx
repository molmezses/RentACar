"use client";

import { useEffect, useId, useRef } from "react";

type VehicleUpdateConfirmationDialogProps = {
  open: boolean;
  vehicleName: string;
  plate: string;
  loading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function VehicleUpdateConfirmationDialog({
  open,
  vehicleName,
  plate,
  loading,
  onConfirm,
  onCancel,
}: VehicleUpdateConfirmationDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;
    //açma kaaptma kontrolü
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
    //cleanup fonksiyonu. sayfadan ayrıldığımızda açık dialog elementini kapatırız
    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [open]);

 function handleCancel(event: React.SyntheticEvent<HTMLDialogElement>) {
  // Tarayıcının varsayılan kapatma davranışını engelliyoruz.
  event.preventDefault();

  // API isteği devam etmiyorsa modalı kapatıyoruz.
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
    className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/60"
  >
    <div className="p-6 sm:p-8">
      <h2
        id={titleId}
        className="text-xl font-bold tracking-tight text-slate-900"
      >
        Araç bilgilerini güncelle
      </h2>

      <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Güncellenecek araç
        </p>

        {/*üst bileşenden props olarak gelen aracın marka ve model bilgisini gösterir*/}
        <p className="mt-2 break-words text-base font-semibold text-slate-900">
            {vehicleName}
        </p>

        <p className="mt-1 text-sm text-slate-500">
            {plate}
        </p>
        </div>
      <p
        id={descriptionId}
        className="mt-2 text-sm leading-6 text-slate-600"
      >
        Araç bilgilerini güncellemek istiyor musunuz?
      </p>
      <div className="mt-8 grid grid-cols-1 gap-3 border-t border-slate-100 pt-6 sm:grid-cols-2">
        <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
            Hayır, düzenlemeye dön
        </button>

        <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#17674c] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#14533b] disabled:cursor-not-allowed disabled:opacity-50"
        >
            {loading ? "İşleniyor..." : "Evet, Güncelle"}
        </button>
        </div>
    </div>
  </dialog>
);
}