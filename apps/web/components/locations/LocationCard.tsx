import type { Location } from "@/types/location";
import Link from "next/link";
import LocationStatusBadge from "./LocationStatusBadge";
import LocationTypeBadge from "./LocationTypeBadge";

type LocationCardProps = {
    location: Location;
    isBusy?: boolean;
    actionsDisabled?: boolean;
    onToggleStatus: (location: Location) => void;
    onDelete: (location: Location) => void;
};

export default function LocationCard({
    location,
    isBusy = false,
    actionsDisabled = false,
    onToggleStatus,
    onDelete,
}: LocationCardProps) {
    return (
        <article className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e8f1ed] text-[#285344]">
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="23"
                        height="23"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M20 10c0 5-8 10-8 10S4 15 4 10a8 8 0 1 1 16 0Z" />
                        <circle cx="12" cy="10" r="2.5" />
                    </svg>
                </div>

                <div className="min-w-0 flex-1">
                    <h2 className="wrap-break-word text-base font-semibold text-slate-900">
                        {location.name}
                    </h2>

                    <div className="mt-2 flex flex-wrap gap-2">
                        <LocationTypeBadge
                            type={location.type}
                        />

                        <LocationStatusBadge
                            isActive={location.isActive}
                        />
                    </div>
                </div>
            </div>

            <div className="mt-5 flex-1">
                <p className="text-xs font-medium text-slate-500">
                    Adres
                </p>

                <p className="mt-1 whitespace-pre-wrap wrap-break-word text-sm leading-relaxed text-slate-700">
                    {location.address || "Adres belirtilmemiş."}
                </p>
            </div>

            <dl className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-sm">
                <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-600">
                        Araç teslim alma
                    </dt>

                    <dd
                        className={
                            location.allowsPickup
                                ? "font-medium text-emerald-700"
                                : "font-medium text-slate-500"
                        }
                    >
                        {location.allowsPickup
                            ? "İzin var"
                            : "İzin yok"}
                    </dd>
                </div>

                <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-600">
                        Araç iade etme
                    </dt>

                    <dd
                        className={
                            location.allowsReturn
                                ? "font-medium text-emerald-700"
                                : "font-medium text-slate-500"
                        }
                    >
                        {location.allowsReturn
                            ? "İzin var"
                            : "İzin yok"}
                    </dd>
                </div>
            </dl>

            <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
                <div className="grid grid-cols-2 gap-2">
                    <Link
                        href={`/tenant/locations/${encodeURIComponent(location.id)}/edit`}
                        aria-label={`${location.name} lokasyonunu düzenle`}
                        aria-disabled={actionsDisabled}
                        tabIndex={actionsDisabled ? -1 : undefined}
                        onClick={(event) => {
                            if (actionsDisabled) {
                                event.preventDefault();
                            }
                        }}
                        className={`inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285344] ${actionsDisabled
                                ? "pointer-events-none opacity-50"
                                : "hover:border-[#285344] hover:bg-[#f5faf7]"
                            }`}
                    >
                        <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <path d="m16 3 5 5L8 21H3v-5L16 3Z" />
                            <path d="m13 6 5 5" />
                        </svg>

                        Düzenle
                    </Link>

                    <button
                        type="button"
                        disabled={actionsDisabled}
                        aria-label={`${location.name} lokasyonunu sil`}
                        onClick={() => onDelete(location)}
                        className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <svg
                            width="16"
                            height="16"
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

                        Sil
                    </button>
                </div>

                <button
                    type="button"
                    disabled={actionsDisabled}
                    aria-label={
                        `${location.name} lokasyonunu ${location.isActive
                            ? "pasife al"
                            : "aktif et"
                        }`
                    }
                    onClick={() => onToggleStatus(location)}
                    className={`inline-flex w-full items-center justify-center rounded-lg border px-4 py-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285344] disabled:cursor-not-allowed disabled:opacity-50 ${location.isActive
                            ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        }`}
                >
                    {isBusy
                        ? "İşlem yapılıyor..."
                        : location.isActive
                            ? "Pasife al"
                            : "Aktif et"}
                </button>
            </div>
        </article>
    );
}