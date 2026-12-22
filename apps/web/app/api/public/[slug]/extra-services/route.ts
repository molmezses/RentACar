import {
    fetchPublicExtraServices,
} from "@/lib/public-site/public-api";

import {
    publicJsonResponse,
    publicErrorResponse,
} from "@/lib/public-site/bff-response";

//URL parametresinin tipini tanımladık
type RouteContext = {
    params: Promise<{
        slug: string;
    }>;
};

export async function GET(
    _request: Request,   //gelen http isteği
    { params }: RouteContext, //url parametreleri
): Promise<Response> {
    try {
        //slug değerini alıyoruz paramsdan destructuring ile
        const { slug } = await params;

        //backende istek gönderiyoruz
        const extraServices =
            await fetchPublicExtraServices(slug);
        //front aynıt göndeririz
        return publicJsonResponse(extraServices);

    } catch (error) {
        return publicErrorResponse(error);
    }
}