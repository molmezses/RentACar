"use client";

import type {
    PublicExtraService,
} from "@/types/public-catalog";

import type {
    BookingExtraSelection,
} from "@/types/booking";

import type {
    VehicleCurrency,
} from "@/types/vehicle";

import {
    getCompatibleExtraServices,
    getMaxSelectableExtraQuantity,
    validateExtraSelections,
    MAX_PUBLIC_EXTRA_SELECTIONS,
} from "@/lib/public-site/extra-service-utils";

import {
    EXTRA_SERVICE_PRICING_TYPE_LABELS,
} from "@/lib/extra-services/constants";

type PublicExtraServicesProps = {
    services: PublicExtraService[];
    currency: VehicleCurrency;
    selections: BookingExtraSelection[];
    onChange: (selections: BookingExtraSelection[]) => void;
};

export default function PublicExtraServices({
    services,
    currency,
    selections,
    onChange,
}: PublicExtraServicesProps) {

    const compatibleServices =
        getCompatibleExtraServices(services, currency);

    const selectionError =
        validateExtraSelections(
            selections,
            services,
            currency,
        );
    //yeni ek hizmet seçimlerini üst bileşene göndermeden önce doğrular
    function updateSelections(
        nextSelections: BookingExtraSelection[],
    ) {
        const error = validateExtraSelections(
            nextSelections,
            services,
            currency,
        );

        if (error !== null) {
            return;
        }

        onChange(nextSelections);
    }
    //Müşterinin bir hizmeti eklemesini veya kaldırmasını sağlar
    function handleToggle(
        service: PublicExtraService,
    ) {
        const selected = selections.some(
            (selection) =>
                selection.extraServiceId === service.id,
        );

        if (selected) {
            updateSelections(
                selections.filter(
                    (selection) =>
                        selection.extraServiceId !== service.id,
                ),
            );

            return;
        }

        updateSelections([
            ...selections,
            {
                extraServiceId: service.id,
                quantity: 1,
            },
        ]);
    }

    function handleQuantityChange(
        service: PublicExtraService,
        quantity: number,
    ) {
        updateSelections(
            selections.map((selection) =>
                selection.extraServiceId === service.id
                    ? {
                        ...selection,
                        quantity,
                    }
                    : selection,
            ),
        );
    }

    return (
        <section
            className="space-y-5 rounded-xl border
                border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
            <div>
                <h2 className="text-xl font-semibold text-slate-900">
                    Ek hizmetler
                </h2>

                <p className="mt-1 text-sm text-slate-600">
                    Kiralamanıza ihtiyacınız olan ek hizmetleri
                    ekleyebilirsiniz.
                </p>
            </div>

            {selectionError && (
                <div
                    role="alert"
                    className="space-y-3 rounded-lg border
                        border-red-200 bg-red-50 p-4 text-sm text-red-800"
                >
                    <p>{selectionError}</p>

                    <button
                        type="button"
                        onClick={() => onChange([])}
                        className="font-semibold underline"
                    >
                        Ek hizmet seçimlerini temizle
                    </button>
                </div>
            )}

            {compatibleServices.length === 0 ? (
                <p className="rounded-lg bg-slate-50 p-4
                    text-sm text-slate-600">
                    Bu araç için uygun ek hizmet bulunmuyor.
                    Ek hizmet seçmeden devam edebilirsiniz.
                </p>
            ) : (
                <div className="space-y-4">
                    {compatibleServices.map((service) => {

                        const selection = selections.find(
                            (item) =>
                                item.extraServiceId === service.id,
                        );

                        const isSelected =
                            selection !== undefined;

                        const quantity =
                            selection?.quantity ?? 0;

                        const maxQuantity =
                            getMaxSelectableExtraQuantity(service);

                        const priceLabel =
                            new Intl.NumberFormat("tr-TR", {
                                style: "currency",
                                currency: service.currency,
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                            }).format(Number(service.price));

                        const selectionLimitReached =
                            selections.length >=
                            MAX_PUBLIC_EXTRA_SELECTIONS;

                        return (
                            <article
                                key={service.id}
                                className={`space-y-4 rounded-xl
                                    border p-4 ${
                                        isSelected
                                            ? "border-emerald-600 bg-emerald-50"
                                            : "border-slate-200"
                                    }`}
                            >
                                <div className="flex flex-col
                                    justify-between gap-3 sm:flex-row">

                                    <div>
                                        <h3 className="font-semibold
                                            text-slate-900">
                                            {service.name}
                                        </h3>

                                        {service.description && (
                                            <p className="mt-1 text-sm
                                                text-slate-600">
                                                {service.description}
                                            </p>
                                        )}
                                    </div>

                                    <div className="shrink-0">
                                        <p className="font-semibold
                                            text-emerald-800">
                                            {priceLabel}
                                        </p>

                                        <p className="text-sm
                                            text-slate-600">
                                            {
                                                EXTRA_SERVICE_PRICING_TYPE_LABELS[
                                                    service.pricingType
                                                ]
                                            }
                                            {" / adet"}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-wrap
                                    items-center justify-between gap-3">

                                    <p className="text-sm text-slate-600">
                                        En fazla {maxQuantity} adet
                                    </p>

                                    <div className="flex flex-wrap
                                        items-center gap-3">

                                        {isSelected && (
                                            <div className="flex
                                                items-center gap-3">

                                                <button
                                                    type="button"
                                                    aria-label={
                                                        `${service.name} adedini azalt`
                                                    }
                                                    disabled={
                                                        quantity <= 1 ||
                                                        selectionError !== null
                                                    }
                                                    onClick={() =>
                                                        handleQuantityChange(
                                                            service,
                                                            quantity - 1,
                                                        )
                                                    }
                                                    className="h-11 w-11
                                                        rounded-lg border
                                                        border-slate-300 bg-white
                                                        disabled:opacity-40"
                                                >
                                                    −
                                                </button>

                                                <span
                                                    aria-live="polite"
                                                    className="min-w-8
                                                        text-center font-semibold"
                                                >
                                                    Adet: {quantity}
                                                </span>

                                                <button
                                                    type="button"
                                                    aria-label={
                                                        `${service.name} adedini artır`
                                                    }
                                                    disabled={
                                                        quantity >= maxQuantity ||
                                                        selectionError !== null
                                                    }
                                                    onClick={() =>
                                                        handleQuantityChange(
                                                            service,
                                                            quantity + 1,
                                                        )
                                                    }
                                                    className="h-11 w-11
                                                        rounded-lg border
                                                        border-slate-300 bg-white
                                                        disabled:opacity-40"
                                                >
                                                    +
                                                </button>
                                            </div>
                                        )}

                                        <button
                                            type="button"
                                            aria-label={
                                                `${service.name} seçimi`
                                            }
                                            aria-pressed={isSelected}
                                            disabled={
                                                selectionError !== null ||
                                                (
                                                    !isSelected &&
                                                    selectionLimitReached
                                                )
                                            }
                                            onClick={() =>
                                                handleToggle(service)
                                            }
                                            className={`rounded-lg px-4
                                                py-2 text-sm font-semibold
                                                disabled:opacity-40 ${
                                                    isSelected
                                                        ? "border border-slate-300 bg-white"
                                                        : "bg-emerald-700 text-white hover:bg-emerald-800"
                                                }`}
                                        >
                                            {isSelected
                                                ? "Kaldır"
                                                : "Ekle"}
                                        </button>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {selections.length >= MAX_PUBLIC_EXTRA_SELECTIONS && (
                <p role="status" className="text-sm text-slate-600">
                    Maksimum ek hizmet seçim sayısına ulaştınız.
                </p>
            )}
        </section>
    );
}