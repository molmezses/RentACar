"use client";

import {
    useState,
    useEffect,
    useMemo,
} from "react";

import type {
    PublicAvailabilityQuery,
    PublicAvailabilityResponse,
} from "@/types/public-availability";

import {
    fetchPublicAvailabilityClient,
} from "./client-api";

import { PublicApiError } from "./error-utils";

export const AVAILABILITY_DEBOUNCE_MS = 350;

//Availability sorgusunun hangi durumda olduğunu temsil eder
export type AvailabilityState =
    | { status: "idle" } //henüz geeçrli sorgu oluşturulmadı
    | { status: "loading" } //sorgu bekliyor ve çalışıyor
    | {
        status: "success"; //araç listesi başarıyla getirildi
        data: PublicAvailabilityResponse;
    }
    | {
        status: "error"; //sorgu sırasında hata oluştu
        error: PublicApiError;
    };

//AvailabilityState içerisnde sadece tanımladığımız 2 durumu seçer
type SettledAvailabilityState = Extract<
    AvailabilityState,
    { status: "success" | "error" }
>;

//Bir availability isteği hangi tenant,lokasyon,tarih,sayfalama bilgilerine ait
type AvailabilityRequest = {
    slug: string;
    query: PublicAvailabilityQuery;
    retryVersion: number;  //kullanıcı aynı sorguyu tekrar çalıştırmak isterse yeni istek oluşturabilmeyi sağlar
};

//API sonucunun hangi isteğe ait olduğunu saklamamızı sağlar
type AvailabilityResult = {
    request: AvailabilityRequest;
    state: SettledAvailabilityState;
};

//Müşterinin istekleri değiştiğinde müsait araç sorgularını yönetir
//Gereksiz sorguları engeller, eski sorguları iptal eder ve arayüzün göstereceği güncel state'i döndürür
export function useAvailability(
    slug: string, //ilgili şirketin slug değeri
    query: PublicAvailabilityQuery | null, //backende gönderilecek doğrulanmış sorgu bilgileri
) {
    //sayaç statei
    const [retryVersion, setRetryVersion] = useState(0);
    //tamamlanan API sonucunu ve sonucun hangi isteğe ait olduğunu saklar
    const [result, setResult] =
        useState<AvailabilityResult | null>(null);

    const pickupLocationId = query?.pickupLocationId;
    const returnLocationId = query?.returnLocationId;
    const pickupAt = query?.pickupAt;
    const returnAt = query?.returnAt;

    const page = query?.page ?? 1;
    const limit = query?.limit ?? 20;

    //useMemo, belirttiğimiz bağımlılıklar değişmediği sürece önceki hesaplanan değeri yeniden kullanabilmemizi sağlar
    const request = useMemo<AvailabilityRequest | null>(() => {

        if (
            pickupLocationId === undefined ||
            returnLocationId === undefined ||
            pickupAt === undefined ||
            returnAt === undefined
        ) {
            return null;
        }

        return {
            slug,
            query: {
                pickupLocationId,
                returnLocationId,
                pickupAt,
                returnAt,
                page,
                limit,
            },
            retryVersion,
        };

    }, [
        slug,
        pickupLocationId,
        returnLocationId,
        pickupAt,
        returnAt,
        page,
        limit,
        retryVersion,
    ]);

    //useEffect, React bileşenimizi dış sistemlerle senkronize etmek için kullanılan hook'tur
    useEffect(() => {

        if (request === null) {
            return;
        }

        const controller = new AbortController();

        //mevcut effect içerisindeki sorgu hala geçerli mi
        let active = true;

        async function loadAvailability() {

            if (request === null) {
                return;
            }

            try {
                const data =
                    await fetchPublicAvailabilityClient(
                        request.slug,
                        request.query,
                        controller.signal,
                    );

                //API cevabı geldiğinde önceki sorgunun hala aktif olup olmadığını kontrol ederiz
                if (!active || controller.signal.aborted) {
                    return;
                }

                setResult({
                    request,
                    state: {
                        status: "success",
                        data,
                    },
                });

            } catch (error) {

                if (!active || controller.signal.aborted) {
                    return;
                }

                setResult({
                    request,
                    state: {
                        status: "error",
                        error:
                            error instanceof PublicApiError
                                ? error
                                : new PublicApiError(
                                    502,
                                    "INTERNAL_ERROR",
                                ),
                    },
                });
            }
        }

        const timeoutId = setTimeout(() => {
            void loadAvailability();
        }, AVAILABILITY_DEBOUNCE_MS);

        //cleanup function
        return () => {
            active = false;

            clearTimeout(timeoutId);

            controller.abort();
        };

    }, [request]);

    //Güncel statein belirlenmesi
    let state: AvailabilityState;

    if (request === null) {
        state = { status: "idle" };

    } else if (result?.request !== request) {
        state = { status: "loading" };

    } else {
        state = result.state;
    }

    //Kullanıcı yeniden dene butonuna bastığında retry sayacını artırır
    //Sayaç değiştiği için request nesnesi yeniden oluşturulur. Bu da effect'in tekrar çalışmasını sağlar
    function retry() {
        setRetryVersion((previous) => previous + 1);
    }

    return {
        state,
        retry,
    };
}