"use client";

import type { ExtraService } from "@/types/extra-service";

import {
    EXTRA_SERVICE_PRICING_TYPE_LABELS,
} from "@/lib/extra-services/constants";

type ExtraServiceCardProps = {
    extraService: ExtraService;
    onEdit: (id: string) => void;
    onToggleStatus: (extraService: ExtraService) => void;
    onDelete: (extraService: ExtraService) => void;
    disabled?: boolean;
};

const CURRENCY_SYMBOLS = {
    TRY: "₺",
    USD: "$",
    EUR: "€",
} as const;

function formatPrice(
    price: ExtraService["price"],
    currency: ExtraService["currency"],
): string {
    const [integerPart, decimalPart = "00"] =
        price.split(".");

    const formattedInteger = integerPart.replace(
        /\B(?=(\d{3})+(?!\d))/g,
        ".",
    );

    return `${CURRENCY_SYMBOLS[currency]}${formattedInteger},${decimalPart}`;
}

const actionClassName =
    "rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-50";

export default function ExtraServiceCard({
    extraService,
    onEdit,
    onToggleStatus,
    onDelete,
    disabled = false,
}: ExtraServiceCardProps) {
    return (
        <article className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="break-words text-lg font-semibold text-slate-900">
                        {extraService.name}
                    </h2>

                    <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-500">
                        {extraService.description ||
                            "Açıklama bulunmuyor."}
                    </p>
                </div>

                <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                        extraService.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                    }`}
                >
                    {extraService.isActive
                        ? "Aktif"
                        : "Pasif"}
                </span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 border-y border-slate-100 py-5 sm:grid-cols-2">
                <div>
                    <p className="text-xs font-medium text-slate-500">
                        Ücret
                    </p>

                    <p className="mt-1 break-all text-xl font-semibold text-slate-900">
                        {formatPrice(
                            extraService.price,
                            extraService.currency,
                        )}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                        {
                            EXTRA_SERVICE_PRICING_TYPE_LABELS[
                                extraService.pricingType
                            ]
                        }
                    </p>
                </div>

                <div>
                    <p className="text-xs font-medium text-slate-500">
                        Maksimum miktar
                    </p>

                    <p className="mt-1 break-all text-xl font-semibold text-slate-900">
                        {extraService.maxQuantity} adet
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                        Rezervasyon başına
                    </p>
                </div>
            </div>

            <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
                <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                        onEdit(extraService.id)
                    }
                    aria-label={`${extraService.name} düzenle`}
                    className={`${actionClassName} text-slate-700`}
                >
                    Düzenle
                </button>

                <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                        onToggleStatus(extraService)
                    }
                    aria-label={`${extraService.name} ${
                        extraService.isActive
                            ? "pasife al"
                            : "aktif et"
                    }`}
                    className={`${actionClassName} ${
                        extraService.isActive
                            ? "text-amber-700"
                            : "text-emerald-700"
                    }`}
                >
                    {extraService.isActive
                        ? "Pasife Al"
                        : "Aktif Et"}
                </button>

                <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                        onDelete(extraService)
                    }
                    aria-label={`${extraService.name} sil`}
                    className={`${actionClassName} ml-auto border-red-200 text-red-600 hover:bg-red-50`}
                >
                    Sil
                </button>
            </div>
        </article>
    );
}