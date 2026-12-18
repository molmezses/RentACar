"use client";

import {
    useEffect,
    useRef,
    useState,
} from "react";

import { useRouter } from "next/navigation";

import type {
    ExtraServiceFormValues,
} from "@/types/extra-service";

import ExtraServiceForm from "@/components/extra-services/ExtraServiceForm";

import {
    createExtraService,
} from "@/lib/extra-services/api";

import {
    formValuesToCreateInput,
} from "@/lib/extra-services/form-utils";

import {
    ExtraServiceApiError,
    getExtraServiceErrorMessage,
} from "@/lib/extra-services/error-utils";

const LIST_URL = "/tenant/extra-services";

export default function TenantExtraServiceCreateClient() {
    //sayfalar arası geçiş yapmayı sağlar
    const router = useRouter();

    //ek hizmet oluşturma işlemi devam ediyor mu
    const [isSubmitting, setIsSubmitting] =
        useState(false);

    //kullanıcıya gösterilecek hata mesajı
    const [errorMessage, setErrorMessage] =
        useState<string | null>(null);

    //Oluşturma işleminin sonucunun belirsiz olduğu durumları yönetir-Amaç yanlışlıkla aynı ek hizmetin iki kez oluşturulmasını önlemek
    const [requiresReview, setRequiresReview] =
        useState(false);

    //form bileşenlerini sıfırlamak
    const [formVersion, setFormVersion] =
        useState(0);

    //devam eden http isteğinin controller nesnesini sakladık
    const submissionControllerRef =
        useRef<AbortController | null>(null);

    //sayfa yeniden etkinleştiğinde formun sıfırlanması gerekiyor mu
    const resetOnActivationRef =
        useRef(false);

    //kullanıcının kayıt işlemi devam ederken sayfadan ayrılıp ayrılmadığını takip etmek için oluşturuldu
    const interruptedSubmissionRef =
        useRef(false);

    // Sayfadan ayrılırken devam eden isteği iptal et.
    // Sayfa yeniden etkinleştiğinde eski formu temizle.

    useEffect(() => {
        //effectin hala aktif olup olmadığını takip ediyoruz
        let active = true;

        //formun sıfırlanma kontrolü
        if (resetOnActivationRef.current) {
            resetOnActivationRef.current = false;

            queueMicrotask(() => {
                if (!active) {
                    return;
                }

                //formu sıfırla
                setIsSubmitting(false);

                setFormVersion(
                    (previous) => previous + 1,
                );

                //Kullanıcı daha önce POST isteği devam ederken sayfadan ayrılmışsa bu blok çalışır.
                //Yeni kayıt yapma engellenir ve önce liste kontrolü istenir
                if (interruptedSubmissionRef.current) {
                    interruptedSubmissionRef.current =
                        false;

                    setRequiresReview(true);

                    setErrorMessage(
                        "Önceki kayıt işleminin sonucu doğrulanamadı. Yeni bir kayıt oluşturmadan önce ek hizmet listesini kontrol ediniz.",
                    );
                } else {
                    setRequiresReview(false);
                    setErrorMessage(null);
                }
            });
        }

        //effect temizlendiğinde çalışır
        return () => {
            active = false;

            resetOnActivationRef.current = true;

            //devam eden isteği kontrol et
            const controller =
                submissionControllerRef.current;

            //POST isteğinin controller nesnesi alınır
            if (controller) {
                interruptedSubmissionRef.current =
                    true;

                submissionControllerRef.current =
                    null;

                controller.abort();
            }
        };
    }, []);

    //Kullanıcı Ek Hizmeti Oluştur butonuna bastığında, form validasyonu başarılıysa bu fonksiyon çalışır
    async function handleSubmit(
        values: ExtraServiceFormValues,
    ) {
        //tekrarlanan istekleri engelleme
        if (
            submissionControllerRef.current ||
            isSubmitting ||
            requiresReview
        ) {
            return;
        }

        //İsteği gerektiğinde iptal edebilmek için controller oluşturuyoruz
        const controller =
            new AbortController();

        submissionControllerRef.current =
            controller;

        setIsSubmitting(true); //formu kilitle
        setErrorMessage(null); //vars aönceki hata mesajlarını temizle

        try {
            //form verilerini dönüştürüyoruz backende uygun forma dönüştürüyoruz yani
            const input =
                formValuesToCreateInput(values);

            //POST isteğini gönderiyoruz
            await createExtraService(
                input,
                controller.signal,
            );

            //isteğin iptal edilip edilmediğini kontrol ediyoruz
            if (controller.signal.aborted) {
                return;
            }

            submissionControllerRef.current = null; //Devam eden istek referansını temizle

            setIsSubmitting(false);  //form kilidini kaldır
            setRequiresReview(false);  //İnceleme zorunluluğunu kaldır
            setErrorMessage(null); //Hata mesajını temizle

            //formu sıfırla
            setFormVersion(
                (previous) => previous + 1,
            );

            // Başarılı kayıt sonrasında listeye dön
            router.replace(LIST_URL);
        } catch (error) {
            if (controller.signal.aborted) {
                return;
            }

            if (
                error instanceof ExtraServiceApiError
            ) {
                if (error.status === 401) {
                    router.replace("/tenant/session");
                    return;
                }

                if (
                    error.status === 0 ||
                    error.status >= 500
                ) {
                    setRequiresReview(true);

                    setErrorMessage(
                        "Ek hizmetin oluşturulup oluşturulmadığı doğrulanamadı. Tekrar kayıt yapmadan önce ek hizmet listesini kontrol ediniz.",
                    );

                    return;
                }

                setErrorMessage(
                    getExtraServiceErrorMessage(
                        error.status,
                    ),
                );

                return;
            }

            setRequiresReview(true);

            setErrorMessage(
                "Beklenmeyen bir hata oluştu. Yeni bir kayıt oluşturmadan önce ek hizmet listesini kontrol ediniz.",
            );
        } finally {
            if (
                submissionControllerRef.current ===
                controller
            ) {
                submissionControllerRef.current =
                    null;

                setIsSubmitting(false);
            }
        }
    }

    // Oluşturma işleminden vazgeç.
    function handleCancel() {
        //Kayıt sürüyorsa işlemi engeller.
        if (
            submissionControllerRef.current ||
            isSubmitting
        ) {
            return;
        }

        setErrorMessage(null); //Hata mesajlarını temizler
        setRequiresReview(false);

        //formu sıfırla
        setFormVersion(
            (previous) => previous + 1,
        );
        //Listeleme sayfasına döner.
        router.push(LIST_URL);
    }

    // Kullanıcı formdaki herhangi bir alanı değiştirdiğinde çalışır
    function handleValuesChange() {
        if (
            !isSubmitting &&
            !requiresReview
        ) {
            setErrorMessage(null);
        }
    }

    return (
        <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6 lg:p-10">
            <button
                type="button"
                onClick={handleCancel}
                disabled={isSubmitting}
                className="text-sm font-medium text-slate-600 transition hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
                ← Ek Hizmetlere Dön
            </button>

            <div>
                <h1 className="text-2xl font-bold text-slate-900">
                    Yeni Ek Hizmet
                </h1>

                <p className="mt-2 text-sm text-slate-500">
                    Kiralama işlemlerinde sunulacak yeni
                    bir ek hizmet oluşturun.
                </p>
            </div>

            <ExtraServiceForm
                key={formVersion}
                onSubmit={handleSubmit}
                onCancel={handleCancel}
                onValuesChange={handleValuesChange}
                isSubmitting={isSubmitting}
                submitDisabled={requiresReview}
                errorMessage={errorMessage}
                submitLabel="Ek Hizmeti Oluştur"
                submittingLabel="Oluşturuluyor..."
            />
        </main>
    );
}