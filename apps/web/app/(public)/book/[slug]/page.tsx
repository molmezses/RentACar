//Page ilgili sayfanın içeriğini gösterir
import { Suspense } from "react";

import { connection } from "next/server";

import {
    fetchPublicLocations,
    fetchPublicExtraServices,
} from "@/lib/public-site/public-api";

import {
    PublicApiError,
} from "@/lib/public-site/error-utils";

import PublicAvailabilitySearch, {
    type PublicExtraServiceCatalog,
} from "@/components/public-site/PublicAvailabilitySearch";

import PublicLocationsLoadError from "@/components/public-site/PublicLocationsLoadError";

type PublicTenantPageProps = {
    params: Promise<{
        slug: string;
    }>;
};

// Ortak güvenli hata dönüşümü.
function toPublicApiError(
    error: unknown,
): PublicApiError {

    return error instanceof PublicApiError
        ? error
        : new PublicApiError(
            502,
            "INTERNAL_ERROR",
        );
}

async function PublicBookingContent({
    params,
}: PublicTenantPageProps) {

    await connection();

    const { slug } = await params;

    // İki bağımsız katalog isteğini paralel olarak gerçekleştir.
    const [
        locationsResult,
        extraServicesResult,
    ] = await Promise.allSettled([
        fetchPublicLocations(slug),
        fetchPublicExtraServices(slug),
    ]);

    if (locationsResult.status === "rejected") {

        const error = toPublicApiError(
            locationsResult.reason,
        );

        return (
            <PublicLocationsLoadError
                status={error.status}
                code={error.code}
                retryAfter={error.retryAfter}
            />
        );
    }

    let extraServicesCatalog:
        PublicExtraServiceCatalog;

    if (extraServicesResult.status === "fulfilled") {

        extraServicesCatalog = {
            status: "success",
            services: extraServicesResult.value,
        };

    } else {

        const error = toPublicApiError(
            extraServicesResult.reason,
        );

        extraServicesCatalog = {
            status: "error",
            error: {
                status: error.status,
                code: error.code,
                retryAfter: error.retryAfter,
            },
        };
    }

    return (
        <PublicAvailabilitySearch
            locations={locationsResult.value}
            extraServicesCatalog={extraServicesCatalog}
        />
    );
}

export default function PublicTenantPage({
    params,
}: PublicTenantPageProps) {

    return (
        <main className="mx-auto max-w-7xl
            px-4 py-8 sm:px-6 lg:px-10">

            <header className="mb-8">

                <h1 className="text-3xl font-bold
                    text-slate-900">

                    Araç Kiralama

                </h1>

                <p className="mt-2 text-slate-600">

                    Kiralama bilgilerinizi seçerek
                    müsait araçları görüntüleyin.

                </p>

            </header>

            <Suspense
                fallback={
                    <div
                        role="status"
                        aria-busy="true"
                        className="rounded-xl border
                            border-slate-200 bg-white
                            p-8 text-center"
                    >

                        Rezervasyon bilgileri yükleniyor...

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