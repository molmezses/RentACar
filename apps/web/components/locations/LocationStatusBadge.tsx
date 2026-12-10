type LocationStatusBadgeProps = {
    isActive: boolean;
};

export default function LocationStatusBadge({
    isActive,
}: LocationStatusBadgeProps) {
    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                isActive
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-600"
            }`}
        >
            <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                    isActive
                        ? "bg-emerald-500"
                        : "bg-slate-400"
                }`}
            />

            {isActive ? "Aktif" : "Pasif"}
        </span>
    );
}