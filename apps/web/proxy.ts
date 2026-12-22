import { NextRequest, NextResponse } from "next/server";

import {
    resolvePublicSiteContext,
} from "@/lib/public-site/tenant-resolver";

import {
    PublicApiError,
} from "@/lib/public-site/error-utils";

import {
    publicErrorResponse,
} from "@/lib/public-site/bff-response";

export async function proxy(request: NextRequest) {
    try {
        const slug = decodeURIComponent(
            request.nextUrl.pathname.split("/")[2] ?? "",
        );

        await resolvePublicSiteContext({
            kind: "slug",
            slug,
        });

        return NextResponse.next();
    } catch (error) {
        if (
            error instanceof URIError ||
            (
                error instanceof PublicApiError &&
                error.status === 404
            )
        ) {
            return new NextResponse(
                "Şirket bulunamadı.",
                {
                    status: 404,
                    headers: {
                        "Content-Type": "text/plain; charset=utf-8",
                        "Cache-Control": "no-store",
                    },
                },
            );
        }

        return publicErrorResponse(error);
    }
}

export const config = {
    matcher: "/book/:slug/:path*",
};