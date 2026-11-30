import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import type { UpdateVehicleStatusInput } from "@/types/vehicle";

//url içinde bulunan araç idsinin tipini belirledik
type VehicleStatusRouteContext = {
    params: Promise<{ id: string }>;
};

function errorResponse(
    message: string,
    status: number,
) {
    return NextResponse.json(
        { message },
        {
            status,
            headers: { "Cache-Control": "no-store" },
        },
    );
}

export async function PATCH(
    request: Request,
    { params }: VehicleStatusRouteContext,
) {
    const { id } = await params;
    //araç idsini kontrol ediyoruz
    if (!id.trim() || id.length > 128) {
        return errorResponse("Geçersiz araç kimliği.", 400);
    }

    //access token kontrolü
    const cookieStore = await cookies();

    const accessToken = cookieStore.get(
        "rentacar_tenant_access",
    )?.value;

    if (!accessToken) {
        return errorResponse(
            "Oturum bulunamadı. Lütfen tekrar giriş yapın.",
            401,
        );
    }

    //jsondan gelen verinin hangi tipte olduğunu bilmediğimiz için unknown kulandık
    //unknown typescriptin bu veriyi kontrol etmeden kullanmamamıza izin vermemesini sağlar
    let body: unknown;
    //request.json() la fronttan gelen veriyi okuruz
    try {
        body = await request.json();
    } catch {
        return errorResponse(
            "Gönderilen araç durumu geçersiz JSON formatında.",
            400,
        );
    }

    if (
        typeof body !== "object" ||
        body === null ||
        Array.isArray(body) ||
        !("fleetStatus" in body) ||
        Object.keys(body).length !== 1 ||
        (
            body.fleetStatus !== "ACTIVE" &&
            body.fleetStatus !== "INACTIVE"
        )
    ) {
        return errorResponse(
            "Araç durumu ACTIVE veya INACTIVE olmalıdır.",
            400,
        );
    }

    const input: UpdateVehicleStatusInput = {
        fleetStatus: body.fleetStatus,
    };

    const apiUrl =
        process.env.API_INTERNAL_URL ?? "http://localhost:3001";

    const backendUrl = new URL(
        `/tenant/vehicles/${encodeURIComponent(id)}/status`,
        apiUrl,
    );

    let response: Response;

    try {
        response = await fetch(backendUrl, {
            method: "PATCH",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json", //gönderilen verinin json olduğunu belirtir
            },
            body: JSON.stringify(input),
            cache: "no-store",
            signal: AbortSignal.timeout(10000),
        });
    } catch {
        return errorResponse(
            "Araç servisine ulaşılamadı. Lütfen tekrar deneyin.",
            502,
        );
    }

    if (response.status === 401) {
        return errorResponse(
            "Oturum süresi dolmuş. Lütfen tekrar giriş yapın.",
            401,
        );
    }

    if (response.status === 403) {
        return errorResponse(
            "Araç durumunu değiştirme yetkiniz bulunmuyor.",
            403,
        );
    }

    if (response.status === 404) {
        return errorResponse(
            "Araç bulunamadı.",
            404,
        );
    }

    if (response.status === 400) {
        return errorResponse(
            "Gönderilen araç durumu geçersiz.",
            400,
        );
    }

    if (response.status === 409) {
        return errorResponse(
            "Araç durumu mevcut verilerle çakışıyor.",
            409,
        );
    }
    //HTTP durum kodu 200–299 arasındaysa true diğer durumlarda false döndürür
    if (!response.ok) {
        return errorResponse(
            "Araç durumu güncellenirken bir hata oluştu.",
            502,
        );
    }

    let data: unknown;
    //response.json() la backendden dönen veriyi okuruz
    try {
        data = await response.json();
    } catch {
        return errorResponse(
            "Araç servisinden geçersiz yanıt alındı.",
            502,
        );
    }

    if (
        typeof data !== "object" ||
        data === null ||
        Array.isArray(data) ||
        !("id" in data) ||
        data.id !== id ||
        !("plate" in data) ||
        typeof data.plate !== "string" ||
        !("make" in data) ||
        typeof data.make !== "string" ||
        !("model" in data) ||
        typeof data.model !== "string" ||
        !("fleetStatus" in data) ||
        data.fleetStatus !== input.fleetStatus ||
        !("deactivatedAt" in data) ||
        (
            data.fleetStatus === "ACTIVE"
                ? data.deactivatedAt !== null
                : typeof data.deactivatedAt !== "string" ||
                Number.isNaN(Date.parse(data.deactivatedAt))
        )
    ) {
        return errorResponse(
            "Güncellenen araç durumu beklenen biçimde değil.",
            502,
        );
    }
    //backendden aldığımız ve kontrollerini yaptığımız araç nesnesini json formatında frontendne veriyoruz
    return NextResponse.json(data, {
        status: 200,
        headers: { "Cache-Control": "no-store" },
    });
}