import {
    resolvePublicSiteContext,
} from "@/lib/public-site/tenant-resolver";

import {
    publicJsonResponse,
    publicErrorResponse,
} from "@/lib/public-site/bff-response";

//Dinamik url parametremizin tipini tanımladık
type RouteContext = {
    params: Promise<{
        slug: string;
    }>;
};

export async function GET(
    _request: Request,
    { params }: RouteContext,
): Promise<Response> {
    try {
        //params içindne slug değerini alıyoruz
        const { slug } = await params;
        //urldeki slug değerinden gerçek şirket bilgilerini alıyoruz
        const context = await resolvePublicSiteContext({
            kind: "slug",
            slug,
        });
        //sadece public tenant bilgilerini http yanıtı olarak döndürüyoruz
        return publicJsonResponse(context.tenant);

    } catch (error) {
        return publicErrorResponse(error);
    }
}