import type { Metadata } from "next";

import TenantLocationListClient from "./location-list-client";

export const metadata: Metadata = {
    title: "Lokasyonlar",
};

export default function TenantLocationsPage() {
    return <TenantLocationListClient />;
}