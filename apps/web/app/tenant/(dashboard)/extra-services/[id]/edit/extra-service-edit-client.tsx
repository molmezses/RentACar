"use client";

import {
    useEffect,
    useRef,
    useState,
} from "react";

import { useRouter } from "next/navigation";

import type {
    ExtraService,
    ExtraServiceFormValues,
} from "@/types/extra-service";

import ExtraServiceForm from "@/components/extra-services/ExtraServiceForm";

import {
    fetchExtraServiceById,
    updateExtraService,
} from "@/lib/extra-services/api";

import {
    extraServiceToFormValues,
    getExtraServiceUpdateInput,
} from "@/lib/extra-services/form-utils";

import {
    ExtraServiceApiError,
    getExtraServiceErrorMessage,
} from "@/lib/extra-services/error-utils";

const LIST_URL = "/tenant/extra-services";

type TenantExtraServiceEditClientProps = {
    id: string;
};

type LoadResult =
    | {
          key: string;
          extraService: ExtraService;
          error: null;
      }
    | {
          key: string;
          extraService: null;
          error: string;
      };

function getSafeErrorMessage(
    error: unknown,
): string {
    if (error instanceof ExtraServiceApiError) {
        return getExtraServiceErrorMessage(
            error.status,
        );
    }

    return "Beklenmeyen bir hata oluştu. Lütfen tekrar deneyiniz.";
}

export default function TenantExtraServiceEditClient({
    id,
}: TenantExtraServiceEditClientProps) {
    const router = useRouter();

    const [reloadVersion, setReloadVersion] =
        useState(0);

    const [result, setResult] =
        useState<LoadResult | null>(null);

    const [isSubmitting, setIsSubmitting] =
        useState(false);

    const [errorMessage, setErrorMessage] =
        useState<string | null>(null);

    const [requiresReload, setRequiresReload] =
        useState(false);

    const [hasChanges, setHasChanges] =
        useState(false);

    const [formVersion, setFormVersion] =
        useState(0);

    const loadControllerRef =
        useRef<AbortController | null>(null);

    const submissionControllerRef =
        useRef<AbortController | null>(null);

    const requestKey = JSON.stringify([
        id,
        reloadVersion,
    ]);

    const currentResult =
        result?.key === requestKey
            ? result
            : null;

    const extraService =
        currentResult?.extraService ?? null;

    const loadError =
        currentResult?.error ?? null;

    const isLoading =
        currentResult === null;

    // Ek hizmet bilgilerini yükle.

    useEffect(() => {
        const controller =
            new AbortController();

        loadControllerRef.current =
            controller;

        async function loadExtraService() {
            try {
                const response =
                    await fetchExtraServiceById(
                        id,
                        controller.signal,
                    );

                if (controller.signal.aborted) {
                    return;
                }

                setResult({
                    key: requestKey,
                    extraService: response,
                    error: null,
                });

                setErrorMessage(null);
                setHasChanges(false);
                setRequiresReload(false);
                setIsSubmitting(false);

                setFormVersion(
                    (previous) => previous + 1,
                );
            } catch (error) {
                if (controller.signal.aborted) {
                    return;
                }

                setIsSubmitting(false);
                setHasChanges(false);

                if (
                    error instanceof ExtraServiceApiError &&
                    error.status === 401
                ) {
                    router.replace("/tenant/session");
                    return;
                }

                setResult({
                    key: requestKey,
                    extraService: null,
                    error: getSafeErrorMessage(error),
                });
            } finally {
                if (
                    loadControllerRef.current ===
                    controller
                ) {
                    loadControllerRef.current = null;
                }
            }
        }

        void loadExtraService();

        return () => {
            controller.abort();

            if (
                loadControllerRef.current ===
                controller
            ) {
                loadControllerRef.current = null;
            }
        };
    }, [
        id,
        requestKey,
        router,
    ]);

    // Sayfadan ayrılırken PATCH isteğini iptal et.

    useEffect(() => {
        return () => {
            const controller =
                submissionControllerRef.current;

            submissionControllerRef.current =
                null;

            controller?.abort();
        };
    }, [id]);

    // Güncel bilgileri yeniden yükle.

    function handleReload() {
        if (
            submissionControllerRef.current ||
            isSubmitting
        ) {
            return;
        }

        setErrorMessage(null);
        setHasChanges(false);

        setReloadVersion(
            (previous) => previous + 1,
        );
    }

    // Form değerlerinin değişip değişmediğini kontrol et.

    function handleValuesChange(
        values: ExtraServiceFormValues,
    ) {
        if (!extraService) {
            return;
        }

        const changes =
            getExtraServiceUpdateInput(
                extraService,
                values,
            );

        setHasChanges(
            Object.keys(changes).length > 0,
        );

        if (
            !requiresReload &&
            !isSubmitting
        ) {
            setErrorMessage(null);
        }
    }

    // Ek hizmeti güncelle.

    async function handleSubmit(
        values: ExtraServiceFormValues,
    ) {
        if (
            !extraService ||
            loadControllerRef.current ||
            submissionControllerRef.current ||
            isSubmitting ||
            requiresReload
        ) {
            return;
        }

        const input =
            getExtraServiceUpdateInput(
                extraService,
                values,
            );

        // Değişiklik yoksa PATCH isteği gönderme.

        if (Object.keys(input).length === 0) {
            setHasChanges(false);
            return;
        }

        const controller =
            new AbortController();

        submissionControllerRef.current =
            controller;

        setIsSubmitting(true);
        setErrorMessage(null);

        let succeeded = false;

        try {
            await updateExtraService(
                id,
                input,
                controller.signal,
            );

            if (controller.signal.aborted) {
                return;
            }

            succeeded = true;

            setHasChanges(false);
            setRequiresReload(false);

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

                if (error.status === 404) {
                    setResult({
                        key: requestKey,
                        extraService: null,
                        error:
                            "Ek hizmet artık mevcut değil.",
                    });

                    return;
                }

                if (
                    error.status === 0 ||
                    error.status >= 500
                ) {
                    setRequiresReload(true);

                    setErrorMessage(
                        "Güncelleme işleminin sonucu doğrulanamadı. Tekrar kaydetmeden önce ek hizmet bilgilerini yenileyiniz.",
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

            setRequiresReload(true);

            setErrorMessage(
                "Beklenmeyen bir hata oluştu. Tekrar kaydetmeden önce ek hizmet bilgilerini yenileyiniz.",
            );
        } finally {
            if (
                submissionControllerRef.current ===
                controller
            ) {
                submissionControllerRef.current =
                    null;

                if (!succeeded) {
                    setIsSubmitting(false);
                }
            }
        }
    }

    // Listeye geri dön.

    function handleCancel() {
        if (
            submissionControllerRef.current ||
            isSubmitting
        ) {
            return;
        }

        router.push(LIST_URL);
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
                    Ek Hizmeti Düzenle
                </h1>

                <p className="mt-2 text-sm text-slate-500">
                    Ek hizmet bilgilerini ve ücretlendirme
                    ayarlarını güncelleyin.
                </p>
            </div>

            {/* Loading state */}

            {isLoading && (
                <div
                    role="status"
                    className="rounded-2xl border border-slate-200 bg-white p-12 text-center"
                >
                    <p className="text-sm text-slate-500">
                        Ek hizmet bilgileri yükleniyor...
                    </p>
                </div>
            )}

            {/* GET hata durumu */}

            {loadError && (
                <div
                    role="alert"
                    className="rounded-2xl border border-red-200 bg-red-50 p-5"
                >
                    <p className="text-sm text-red-700">
                        {loadError}
                    </p>

                    <button
                        type="button"
                        onClick={handleReload}
                        disabled={isSubmitting}
                        className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                    >
                        Tekrar Dene
                    </button>
                </div>
            )}

            {/* Sonucu belirsiz PATCH işlemi */}

            {requiresReload && extraService && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <p className="text-sm text-amber-800">
                        Güncel bilgiler yüklenmeden yeni
                        bir güncelleme yapılamaz.
                    </p>

                    <button
                        type="button"
                        onClick={handleReload}
                        disabled={isSubmitting}
                        className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                    >
                        Bilgileri Yenile
                    </button>
                </div>
            )}

            {/* Ek hizmet formu */}

            {extraService && (
                <ExtraServiceForm
                    key={formVersion}
                    initialValues={
                        extraServiceToFormValues(
                            extraService,
                        )
                    }
                    onSubmit={handleSubmit}
                    onCancel={handleCancel}
                    onValuesChange={handleValuesChange}
                    isSubmitting={isSubmitting}
                    submitDisabled={
                        !hasChanges || requiresReload
                    }
                    errorMessage={errorMessage}
                    submitLabel="Değişiklikleri Kaydet"
                    submittingLabel="Güncelleniyor..."
                />
            )}
        </main>
    );
}