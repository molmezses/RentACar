import {
    fetchPublicLocations,
} from "@/lib/public-site/public-api";

import {
    publicJsonResponse,
    publicErrorResponse,
} from "@/lib/public-site/bff-response";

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
        const { slug } = await params;

        const locations = await fetchPublicLocations(slug);

        return publicJsonResponse(locations);

    } catch (error) {
        return publicErrorResponse(error);
    }
}