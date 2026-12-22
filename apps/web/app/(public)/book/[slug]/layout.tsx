import type { ReactNode } from "react";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import {
    resolvePublicSiteContext,
} from "@/lib/public-site/tenant-resolver";

import {
    PublicApiError,
} from "@/lib/public-site/error-utils";
import PublicHeader from "@/components/public-site/PublicHeader";
import PublicFooter from "@/components/public-site/PublicFooter";
import {
    buildPublicSiteRoutes,
} from "@/lib/public-site/routes";
import BookingProvider from "@/components/public-site/BookingProvider";

//ŞİRKETİ BULUR SAYFA İSKELETİNİ OLUŞTURUR

//children:layout içerisinde gösterilecek alt sayfa içeriği
type PublicLayoutProps = {
    children: ReactNode;
    params: Promise<{
        slug: string;
    }>;
};

//Backend'den şirket bilgilerini alır ve gerçek layout'u oluşturur
async function PublicSiteFrame({
    children, //layout içerisinde göterilecek sayfanın içeriği
    params, //url üzerinden gelen dinamik parametreler
}: PublicLayoutProps) {
    //Şirket bilgilerini önceden sabit bir sayfa oluştururken değil gelen istek sırasında çözümle
    await connection();
    //destructuringle slugı al
    const { slug } = await params;

    //Şirketi paramsdan aldığımız slugla ve hangi yöntemle bulacağını söylüyoruz resolvera
    const context = await resolvePublicSiteContext({
        kind: "slug",
        slug,
    }).catch((error: unknown) => {
        if (
            error instanceof PublicApiError &&
            error.status === 404
        ) {
            notFound();
        }

        throw error;
    });

    const routes = buildPublicSiteRoutes(
        context.tenant.slug,
    );

    return (
        <div
            key={context.tenantKey}
            className="flex min-h-screen flex-col bg-slate-50 text-slate-900"
        >
            <PublicHeader
                companyName={context.tenant.name}
                bookingHref={routes.booking}
                trackingHref={routes.tracking}
            />

            <div className="flex-1">
                <BookingProvider
                    tenant={context.tenant}
                    tenantKey={context.tenantKey}
                >
                    {children}
                </BookingProvider>
            </div>

            <PublicFooter
                companyName={context.tenant.name}
            />
        </div>
    );
}

//Suspense ve yüklenme ekranını yönetir
export default function PublicTenantLayout({
    children,  //açılan sayfanın içeriği
    params,  //urlden gelen slug bilgisi
}: PublicLayoutProps) {
    return (
        //gösterilcek bileşen henüz hazır olmadığında geçici içerik göstermemizi sağlar
        <Suspense
            fallback={ //bekleme sırasında gösterilcek içerik
                <div className="p-6">
                    Şirket bilgileri yükleniyor...
                </div>
            }
        >
            <PublicSiteFrame params={params}>
                {children}
            </PublicSiteFrame>
        </Suspense>
    );
}