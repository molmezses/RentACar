//Page ilgili sayfanın içeriğini gösterir
import { Suspense } from "react";

import { connection } from "next/server";

import type {
    PublicLocation,
} from "@/types/public-catalog";

import {
    fetchPublicLocations,
} from "@/lib/public-site/public-api";

import {
    PublicApiError,
} from "@/lib/public-site/error-utils";

import PublicAvailabilitySearch from "@/components/public-site/PublicAvailabilitySearch";

import PublicLocationsLoadError from "@/components/public-site/PublicLocationsLoadError";

type PublicTenantPageProps = {
    params: Promise<{
        slug: string;
    }>;
};

async function PublicBookingContent({
    params,
}: PublicTenantPageProps) {
    await connection();

    const { slug } = await params;

    let locations: PublicLocation[];

    try {
        locations = await fetchPublicLocations(slug);
    } catch (error) {
        const publicError =
            error instanceof PublicApiError
                ? error
                : new PublicApiError(
                    502,
                    "INTERNAL_ERROR",
                );

        return (
            <PublicLocationsLoadError
                status={publicError.status}
                code={publicError.code}
                retryAfter={publicError.retryAfter}
            />
        );
    }

    return (
        <PublicAvailabilitySearch
            locations={locations}
        />
    );
}

export default function PublicTenantPage({
    params,
}: PublicTenantPageProps) {
    return (
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-10">
            <header className="mb-8">
                <h1 className="text-3xl font-bold text-slate-900">
                    Araç Kiralama
                </h1>

                <p className="mt-2 text-slate-600">
                    Kiralama bilgilerinizi seçerek müsait
                    araçları görüntüleyin.
                </p>
            </header>

            <Suspense
                fallback={
                    <div
                        role="status"
                        aria-busy="true"
                        className="rounded-xl border border-slate-200
                            bg-white p-8 text-center"
                    >
                        Lokasyonlar yükleniyor...
                    </div>
                }
            >
                <PublicBookingContent
                    params={params}
                />
            </Suspense>
        </main>
    );
}