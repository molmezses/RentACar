import { Suspense } from "react";

import TenantExtraServiceEditClient from "./extra-service-edit-client";

type PageProps = {
    params: Promise<{
        id: string;
    }>;
};

async function ExtraServiceEditContent({
    params,
}: PageProps) {
    //destructuring ile id yi alıyoruz
    const { id } = await params;

    //id yi düzenleme işlemine gönderme
    return (
        <TenantExtraServiceEditClient
            key={id} //React'in farklı ID'ye sahip bir ek hizmete geçildiğinde bileşeni yeniden oluşturmasını sağlıyor
            id={id}  //Düzenleme bileşeninin hangi ek hizmet için GET ve PATCH isteği göndereceğini belirtiyor
        />
    );
}

//ilgili route un sayfası
export default function TenantExtraServiceEditPage({
    params,
}: PageProps) {
    return (
        <Suspense
            fallback={
                <main className="p-6">
                    <p className="text-sm text-slate-500">
                        Ek hizmet bilgileri yükleniyor...
                    </p>
                </main>
            }
        >
            <ExtraServiceEditContent params={params} />
        </Suspense>
    );
}