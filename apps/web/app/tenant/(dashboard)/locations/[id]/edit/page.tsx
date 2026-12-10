import { Suspense } from "react";
import type { Metadata } from "next";

import TenantLocationEditClient from "./location-edit-client";

export const metadata: Metadata = {
    title: "Lokasyonu Düzenle",
};

type LocationEditPageProps = {
    params: Promise<{
        id: string;
    }>;
};

async function LocationEditContent({
    params,
}: LocationEditPageProps) {
    const { id } = await params;

    return (
        <TenantLocationEditClient
            key={id}
            id={id}
        />
    );
}

export default function TenantLocationEditPage({
    params,
}: LocationEditPageProps) {
    return (
        <Suspense
            fallback={
                <div
                    role="status"
                    className="mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500"
                >
                    Lokasyon düzenleme ekranı yükleniyor...
                </div>
            }
        >
            <LocationEditContent params={params} />
        </Suspense>
    );
}