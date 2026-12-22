//Şirkete ait front sayfa adreslerini tek bir yerden oluşturmak
import { isValidPublicTenantSlug } from "./slug";

//Döndürülecek nesnenin tipi ne olacak
export type PublicSiteRoutes = {
    booking: string;  //rezervasyon sayfasının adresi
    tracking: string; //rezervasyon takip sayfasının adresi
};

//geçerli bir slug üzerinden frontend sayfa adreslerini oluştur
export function buildPublicSiteRoutes(
    slug: string,
): PublicSiteRoutes {
    if (!isValidPublicTenantSlug(slug)) {
        throw new Error("Geçersiz tenant slug değeri.");
    }

    //Temel adresi oluşturma
    const basePath =
        `/book/${encodeURIComponent(slug)}`;

    return {
        booking: basePath,
        tracking: `${basePath}/track`,
    };
}