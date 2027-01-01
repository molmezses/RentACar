"use client";

import { useId } from "react";

import type {
    PublicQuoteResponse,
} from "@/types/public-quote";

type QuotePriceSummaryProps = {
    quote: PublicQuoteResponse;
    isConfirmed: boolean;
    priceChanged?: boolean;
    onConfirm: () => void;
};

type PriceRowProps = {
    label: string;
    value: string;
};

// Fiyat özeti içerisindeki ortak bilgi satırı.
function PriceRow({
    label,
    value,
}: PriceRowProps) {

    return (
        <div className="flex flex-wrap items-center
            justify-between gap-x-4 gap-y-1">

            <dt className="text-sm text-slate-600">
                {label}
            </dt>

            <dd className="break-words font-medium text-slate-900">
                {value}
            </dd>

        </div>
    );
}

// Backend tarafından hesaplanmış fiyat teklifini gösterir.
export default function QuotePriceSummary({
    quote,
    isConfirmed,
    priceChanged = false,
    onConfirm,
}: QuotePriceSummaryProps) {

    const headingId = useId();

    const formatter = new Intl.NumberFormat("tr-TR", {
        style: "currency",
        currency: quote.currency,
        currencyDisplay: "code",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

    // Decimal string değerini yalnızca gösterim için formatlar.
    function formatPrice(value: string): string {

        return formatter.format(Number(value));
    }

    return (
        <section
            aria-labelledby={headingId}
            className="rounded-xl border border-slate-200
                bg-white p-5 shadow-sm sm:p-6"
        >

            <h2
                id={headingId}
                className="text-xl font-semibold text-slate-900"
            >
                Fiyat özeti
            </h2>

            {priceChanged && !isConfirmed && (

                <div
                    role="status"
                    className="mt-4 rounded-lg border
                        border-amber-200 bg-amber-50
                        p-3 text-sm text-amber-900"
                >
                    Fiyat teklifiniz güncellendi.
                    Devam etmek için yeni fiyatı
                    inceleyip onaylayınız.
                </div>
            )}

            <dl className="mt-5 space-y-4">

                <PriceRow
                    label="Kiralama süresi"
                    value={`${quote.rentalDays} gün`}
                />

                <PriceRow
                    label="Günlük araç fiyatı"
                    value={formatPrice(quote.dailyPrice)}
                />

                <PriceRow
                    label="Araç kiralama bedeli"
                    value={formatPrice(quote.vehicleTotal)}
                />

                <PriceRow
                    label="Ek hizmetler toplamı"
                    value={formatPrice(quote.extrasTotal)}
                />

                <div className="flex flex-wrap items-center
                    justify-between gap-2
                    border-t border-slate-200 pt-4">

                    <dt className="font-semibold text-slate-900">
                        Toplam kiralama bedeli
                    </dt>

                    <dd className="break-words text-xl
                        font-bold text-emerald-800">

                        {formatPrice(quote.rentalTotal)}

                    </dd>

                </div>

                <div className="space-y-2 rounded-lg
                    bg-slate-50 p-4">

                    <PriceRow
                        label="Depozito"
                        value={
                            quote.depositAmount === null
                                ? "Belirtilmemiş"
                                : formatPrice(
                                    quote.depositAmount,
                                )
                        }
                    />

                    <p className="text-sm text-slate-600">

                        Depozito kiralama toplamına
                        dahil değildir.

                    </p>

                </div>

            </dl>

            <p className="mt-5 text-sm text-slate-600">

                Fiyat teklifinin onaylanması,
                rezervasyonun oluşturulduğu anlamına
                gelmez. Fiyat ve müsaitlik rezervasyon
                gönderiminde yeniden doğrulanacaktır.

            </p>

            {isConfirmed && (

                <p
                    role="status"
                    className="mt-4 text-sm font-medium
                        text-emerald-700"
                >
                    Güncel fiyat teklifini onayladınız.
                </p>
            )}

            <button
                type="button"
                disabled={isConfirmed}
                onClick={onConfirm}
                className="mt-5 w-full rounded-lg
                    bg-emerald-700 px-4 py-3
                    text-sm font-semibold text-white
                    hover:bg-emerald-800
                    focus-visible:outline-2
                    focus-visible:outline-offset-2
                    focus-visible:outline-emerald-700
                    disabled:cursor-not-allowed
                    disabled:bg-slate-200
                    disabled:text-slate-600"
            >
                {isConfirmed
                    ? "Fiyat onaylandı"
                    : priceChanged
                        ? "Yeni fiyatı onayla"
                        : "Fiyatı onayla"}
            </button>

        </section>
    );
}