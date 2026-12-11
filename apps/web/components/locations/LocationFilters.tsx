import type { LocationType } from "@/types/location";

import {
    LOCATION_TYPES,
    LOCATION_TYPE_LABELS,
    LOCATION_SEARCH_MAX_LENGTH,
} from "@/lib/locations/constants";

export type LocationFilterValues = {
    search: string;
    type: LocationType | "";
    status: "" | "active" | "inactive";
    sort: "newest" | "oldest" | "name-asc" | "name-desc";
};

type LocationFiltersProps = {
    values: LocationFilterValues;
    onChange: (values: LocationFilterValues) => void;
    onReset: () => void;
    disabled?: boolean;
};

const INPUT_CLASS =
    "h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none transition-colors focus:border-[#285344] focus:ring-2 focus:ring-[#285344]/15 disabled:opacity-60";

export default function LocationFilters({
    values,
    onChange,
    onReset,
    disabled = false,
}: LocationFiltersProps) {
    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr]">
                <div className="min-w-0">
                    <label
                        htmlFor="location-search"
                        className="mb-2 block text-sm font-medium text-slate-700"
                    >
                        Lokasyon ara
                    </label>

                    <div className="relative">
                        <svg
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                            aria-hidden="true"
                        >
                            <circle cx="11" cy="11" r="7" />
                            <path d="m20 20-4-4" />
                        </svg>

                        <input
                            id="location-search"
                            type="search"
                            value={values.search}
                            maxLength={LOCATION_SEARCH_MAX_LENGTH}
                            placeholder="Lokasyon adı veya adres"
                            disabled={disabled}
                            onChange={(event) =>
                                onChange({
                                    ...values,
                                    search: event.target.value,
                                })
                            }
                            className={`${INPUT_CLASS} pl-10`}
                        />
                    </div>
                </div>

                <div>
                    <label
                        htmlFor="location-type"
                        className="mb-2 block text-sm font-medium text-slate-700"
                    >
                        Lokasyon türü
                    </label>

                    <select
                        id="location-type"
                        value={values.type}
                        disabled={disabled}
                        onChange={(event) =>
                            onChange({
                                ...values,
                                type: event.target.value as LocationFilterValues["type"],
                            })
                        }
                        className={INPUT_CLASS}
                    >
                        <option value="">Tüm türler</option>

                        {LOCATION_TYPES.map((type) => (
                            <option key={type} value={type}>
                                {LOCATION_TYPE_LABELS[type]}
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label
                        htmlFor="location-status"
                        className="mb-2 block text-sm font-medium text-slate-700"
                    >
                        Durum
                    </label>

                    <select
                        id="location-status"
                        value={values.status}
                        disabled={disabled}
                        onChange={(event) =>
                            onChange({
                                ...values,
                                status: event.target.value as LocationFilterValues["status"],
                            })
                        }
                        className={INPUT_CLASS}
                    >
                        <option value="">Tüm durumlar</option>
                        <option value="active">Aktif</option>
                        <option value="inactive">Pasif</option>
                    </select>
                </div>

                <div>
                    <label
                        htmlFor="location-sort"
                        className="mb-2 block text-sm font-medium text-slate-700"
                    >
                        Sıralama
                    </label>

                    <select
                        id="location-sort"
                        value={values.sort}
                        disabled={disabled}
                        onChange={(event) =>
                            onChange({
                                ...values,
                                sort: event.target.value as LocationFilterValues["sort"],
                            })
                        }
                        className={INPUT_CLASS}
                    >
                        <option value="newest">En yeni</option>
                        <option value="oldest">En eski</option>
                        <option value="name-asc">İsim (A-Z)</option>
                        <option value="name-desc">İsim (Z-A)</option>
                    </select>
                </div>
            </div>

            <div className="mt-4 flex justify-end">
                <button
                    type="button"
                    onClick={onReset}
                    disabled={disabled}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-[#285344] transition-colors hover:bg-[#e8f1ed] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285344] disabled:opacity-50"
                >
                    Filtreleri temizle
                </button>
            </div>
        </div>
    );
}