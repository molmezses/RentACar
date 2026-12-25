import {
    parsePublicAvailabilityQuery,
} from "@/lib/public-site/availability-query";

import {
    fetchPublicAvailability,
} from "@/lib/public-site/public-api";

import {
    publicJsonResponse,
    publicErrorResponse,
} from "@/lib/public-site/bff-response";

//Nextjs in dinamik URL üzerinden bize vereceği route parametreleri
type RouteContext = {
    params: Promise<{
        slug: string;
    }>;
};

//İlgili endpointe gönderilen HTTP GET isteğini karşılar ve isteğe uygun HTTP response döndürür
export async function GET(
    request: Request,  //tarayıcıdan gelen http isteği
    { params }: RouteContext,
): Promise<Response> {

    try {
        //params içinden destructuring ile slug değerini alıyoruz
        const { slug } = await params;

        //url oluşturma. new URL ile bu stringi yönetebileceğimiz bir URL nesnesine dönüştürüyoruz
        const url = new URL(request.url);

        //query parametrelerini doğrulamak
        const query = parsePublicAvailabilityQuery(
            url.searchParams,
        );

        //Backende istek gönder. doğrulanan query nesnesini ve urlden alınan slugu parametre olarak verdik
        const availability = await fetchPublicAvailability(
            slug,
            query,
        );
        //mevcut veriyi HTTP responsea dönüştürür
        return publicJsonResponse(availability);

    } catch (error) {
        return publicErrorResponse(error);
    }
}