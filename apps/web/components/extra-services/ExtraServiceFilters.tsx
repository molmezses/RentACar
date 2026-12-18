"use client";

import type {
    ExtraServiceFormValues,
} from "@/types/extra-service";

import {
    EXTRA_SERVICE_CURRENCIES,
    EXTRA_SERVICE_PRICING_TYPES,
    EXTRA_SERVICE_PRICING_TYPE_LABELS,
    EXTRA_SERVICE_SEARCH_MAX_LENGTH,
} from "@/lib/extra-services/constants";

export type ExtraServiceSortOption =
    | "newest"
    | "oldest"
    | "name-asc"
    | "name-desc"
    | "price-asc"
    | "price-desc";

export type ExtraServiceFilterValues = {
    search: string;
    pricingType:
        | ExtraServiceFormValues["pricingType"]
        | "";
    currency:
        | ExtraServiceFormValues["currency"]
        | "";
    status: "" | "active" | "inactive";
    sort: ExtraServiceSortOption;
};

export const DEFAULT_EXTRA_SERVICE_FILTERS:
    ExtraServiceFilterValues = {
        search: "",
        pricingType: "",
        currency: "",
        status: "",
        sort: "newest",
    };

type ExtraServiceFiltersProps = {
    values: ExtraServiceFilterValues;
    onChange: (values: ExtraServiceFilterValues) => void;
    onReset: () => void;
    disabled?: boolean;
};

const inputClassName =
    "w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 disabled:cursor-not-allowed disabled:bg-slate-100";

const labelClassName =
    "mb-2 block text-xs font-medium text-slate-600";

export default function ExtraServiceFilters({
    values,
    onChange,
    onReset,
    disabled = false,
}: ExtraServiceFiltersProps) {
    function updateFilter<K extends keyof ExtraServiceFilterValues>(
        field: K,
        value: ExtraServiceFilterValues[K],
    ) {
        onChange({
            ...values,
            [field]: value,
        });
    }

    return (
        <fieldset
            disabled={disabled}
            aria-label="Ek hizmet filtreleri"
            className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5"
        >
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
                <div>
                    <label
                        htmlFor="extra-service-search"
                        className={labelClassName}
                    >
                        Ara
                    </label>

                    <input
                        id="extra-service-search"
                        type="search"
                        value={values.search}
                        maxLength={
                            EXTRA_SERVICE_SEARCH_MAX_LENGTH
                        }
                        placeholder="Ek hizmet ara..."
                        onChange={(event) =>
                            updateFilter(
                                "search",
                                event.target.value,
                            )
                        }
                        className={inputClassName}
                    />
                </div>

                <div>
                    <label
                        htmlFor="extra-service-pricing-type"
                        className={labelClassName}
                    >
                        Ücretlendirme
                    </label>

                    <select
                        id="extra-service-pricing-type"
                        value={values.pricingType}
                        onChange={(event) =>
                            updateFilter(
                                "pricingType",
                                event.target.value as ExtraServiceFilterValues["pricingType"],
                            )
                        }
                        className={inputClassName}
                    >
                        <option value="">
                            Tüm ücretlendirmeler
                        </option>

                        {EXTRA_SERVICE_PRICING_TYPES.map(
                            (type) => (
                                <option
                                    key={type}
                                    value={type}
                                >
                                    {
                                        EXTRA_SERVICE_PRICING_TYPE_LABELS[
                                            type
                                        ]
                                    }
                                </option>
                            ),
                        )}
                    </select>
                </div>

                <div>
                    <label
                        htmlFor="extra-service-currency"
                        className={labelClassName}
                    >
                        Para birimi
                    </label>

                    <select
                        id="extra-service-currency"
                        value={values.currency}
                        onChange={(event) =>
                            updateFilter(
                                "currency",
                                event.target.value as ExtraServiceFilterValues["currency"],
                            )
                        }
                        className={inputClassName}
                    >
                        <option value="">
                            Tüm para birimleri
                        </option>

                        {EXTRA_SERVICE_CURRENCIES.map(
                            (currency) => (
                                <option
                                    key={currency}
                                    value={currency}
                                >
                                    {currency}
                                </option>
                            ),
                        )}
                    </select>
                </div>

                <div>
                    <label
                        htmlFor="extra-service-status"
                        className={labelClassName}
                    >
                        Durum
                    </label>

                    <select
                        id="extra-service-status"
                        value={values.status}
                        onChange={(event) =>
                            updateFilter(
                                "status",
                                event.target.value as ExtraServiceFilterValues["status"],
                            )
                        }
                        className={inputClassName}
                    >
                        <option value="">Tüm durumlar</option>
                        <option value="active">Aktif</option>
                        <option value="inactive">Pasif</option>
                    </select>
                </div>

                <div>
                    <label
                        htmlFor="extra-service-sort"
                        className={labelClassName}
                    >
                        Sıralama
                    </label>

                    <select
                        id="extra-service-sort"
                        value={values.sort}
                        onChange={(event) =>
                            updateFilter(
                                "sort",
                                event.target.value as ExtraServiceSortOption,
                            )
                        }
                        className={inputClassName}
                    >
                        <option value="newest">
                            En yeni
                        </option>

                        <option value="oldest">
                            En eski
                        </option>

                        <option value="name-asc">
                            İsim (A → Z)
                        </option>

                        <option value="name-desc">
                            İsim (Z → A)
                        </option>

                        <option value="price-asc">
                            Fiyat (Artan)
                        </option>

                        <option value="price-desc">
                            Fiyat (Azalan)
                        </option>
                    </select>
                </div>
            </div>

            <div className="mt-4 flex justify-end">
                <button
                    type="button"
                    onClick={onReset}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    Filtreleri Temizle
                </button>
            </div>
        </fieldset>
    );
}