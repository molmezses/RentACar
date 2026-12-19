import "server-only";

import type {
    PublicTenant,
} from "@/types/public-catalog";

import {
    fetchPublicTenant,
} from "./public-api";

import {
    isValidPublicTenantSlug,
} from "./slug";

import {
    PublicApiError,
} from "./error-utils";

// Şirketin hangi yöntemle çözümlenecek - Resolvera ne göndercez
export type PublicSiteSource = {
    kind: "slug";
    slug: unknown;
};

// Public sitenin doğrulanmış şirket bilgileri hangi yapıda döncek - Resolverdan ne döndürücez
export type PublicSiteContext = {
    tenant: PublicTenant;
    tenantKey: string;
};

// Public tenant çözümleme işlemi.
export async function resolvePublicSiteContext(
    source: PublicSiteSource,
): Promise<PublicSiteContext> {

    // Desteklenmeyen çözümleme yöntemlerini reddet.
    if (source.kind !== "slug") {
        throw new PublicApiError(
            404,
            "RESOURCE_NOT_FOUND",
        );
    }

    // Slug doğrulaması.
    if (!isValidPublicTenantSlug(source.slug)) {
        throw new PublicApiError(
            404,
            "RESOURCE_NOT_FOUND",
        );
    }

    // Gerçek şirket bilgilerini backend'den getir.
    const tenant = await fetchPublicTenant(
        source.slug,
    );

    // İstenen şirket ile döndürülen şirketi karşılaştır.
    if (tenant.slug !== source.slug) {
        throw new PublicApiError(
            502,
            "INTERNAL_ERROR",
        );
    }

    // Public site context oluştur.
    return {
        tenant,
        tenantKey: `tenant:${tenant.slug}`,
    };
}