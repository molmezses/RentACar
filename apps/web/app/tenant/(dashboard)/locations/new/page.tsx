import type { Metadata } from "next";

import TenantLocationCreateClient from "./location-create-client";

export const metadata: Metadata = {
    title: "Yeni Lokasyon",
};

export default function TenantLocationCreatePage() {
    return <TenantLocationCreateClient />;
}