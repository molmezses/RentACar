import type { LocationType } from "@/types/location";

import {
    LOCATION_TYPE_LABELS,
} from "@/lib/locations/constants";

type LocationTypeBadgeProps = {
    type: LocationType;
};

const TYPE_STYLES: Record<LocationType, string> = {
    BRANCH: "bg-blue-50 text-blue-700",
    AIRPORT: "bg-violet-50 text-violet-700",
    HOTEL: "bg-amber-50 text-amber-700",
    OTHER: "bg-slate-100 text-slate-600",
};

export default function LocationTypeBadge({
    type,
}: LocationTypeBadgeProps) {
    return (
        <span
            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${TYPE_STYLES[type]}`}
        >
            {LOCATION_TYPE_LABELS[type]}
        </span>
    );
}