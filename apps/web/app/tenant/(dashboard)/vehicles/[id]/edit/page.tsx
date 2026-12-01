"use client";

import { useEffect, useRef, useState, useLayoutEffect } from "react";
import { useParams, useRouter } from "next/navigation";

import VehicleForm from "@/components/vehicles/VehicleForm";

import {
    fetchVehicle,
    updateVehicle,
    VehicleApiError,
} from "@/lib/vehicles/api";

import {
    vehicleToFormValues,
    formValuesToCreateInput,
    getVehicleUpdateInput,
} from "@/lib/vehicles/form-utils";

import type {
    Vehicle,
    CreateVehicleInput,
    VehicleFormValues,
    UpdateVehicleInput,
} from "@/types/vehicle";

import type { VehicleValidationErrors } from "@/lib/vehicles/validation";
import { mapVehicleApiErrors } from "@/lib/vehicles/error-utils";
import VehicleUpdateConfirmationDialog from "@/components/vehicles/VehicleUpdateConfirmationDialog";


//2 asenkron işlem var
//GET: araç bilgilerini yükleme
//PATCH: araç bilgilerini güncelleme
export default function TenantVehicleEditPage() {
    const router = useRouter();
    const { id } = useParams<{ id: string }>();

    const [vehicle, setVehicle] =
        useState<Omit<Vehicle, "tenantId"> | null>(null);

    const [isLoading, setIsLoading] = useState(true);

    const [loadError, setLoadError] =
        useState<string | null>(null);

    const [isSubmitting, setIsSubmitting] = useState(false);

    const [pendingUpdate, setPendingUpdate] =
        useState<UpdateVehicleInput | null>(null);

    const [isUpdateSuccessful, setIsUpdateSuccessful] =
        useState(false);

    const [submitError, setSubmitError] =
        useState<string | null>(null);

    const [serverErrors, setServerErrors] =
        useState<VehicleValidationErrors>({});

    const submittingRef = useRef(false);
    const updateRequestVersionRef = useRef(0);

    useLayoutEffect(() => {
        return () => {
            updateRequestVersionRef.current += 1;

            setPendingUpdate(null);
            setIsUpdateSuccessful(false);
            setIsSubmitting(false);
            submittingRef.current = false;
        };
    }, [id]);

    useEffect(() => {
        const controller = new AbortController();

        async function loadVehicle() {
            setIsLoading(true);
            setLoadError(null);
            setVehicle(null);

            try {
                const data = await fetchVehicle(
                    id,
                    controller.signal,
                );

                if (controller.signal.aborted) {
                    return;
                }

                setVehicle(data);
            } catch (error) {
                if (controller.signal.aborted) {
                    return;
                }

                if (error instanceof VehicleApiError) {
                    if (error.status === 401) {
                        router.replace("/tenant/session");
                        return;
                    }

                    if (error.status === 403) {
                        setLoadError(
                            "Bu aracı görüntüleme yetkiniz bulunmuyor.",
                        );
                        return;
                    }

                    if (error.status === 404) {
                        setLoadError("Düzenlemek istediğiniz araç bulunamadı.");
                        return;
                    }

                    setLoadError(error.message);
                } else {
                    setLoadError(
                        "Araç bilgileri yüklenirken beklenmeyen bir hata oluştu.",
                    );
                }
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            }
        }

        void loadVehicle();

        return () => {
            controller.abort();
        };
    }, [id, router]);

    //yönlendirme için zamanlayıcı
    useEffect(() => {
        if (!isUpdateSuccessful) return;

        const timeoutId = window.setTimeout(() => {
            router.push(`/tenant/vehicles/${encodeURIComponent(id)}`);
        }, 3000);

        return () => {
            window.clearTimeout(timeoutId);
        };
    }, [isUpdateSuccessful, id, router]);

    //Değişiklikleri belirler ve onaya hazırlar.
    function handleSubmit(values: CreateVehicleInput) {
        if (submittingRef.current ||
            isUpdateSuccessful ||
            !vehicle ||
            vehicle.id !== id) {
            return;
        }

        setSubmitError(null);
        setServerErrors({});

        const initialValues = vehicleToFormValues(vehicle);

        const initialInput = formValuesToCreateInput(initialValues);

        const updateInput = getVehicleUpdateInput(initialInput, values);

        if (Object.keys(updateInput).length === 0) {
            setSubmitError(
                "Güncellenecek herhangi bir değişiklik bulunmuyor.",
            );
            return;
        }
        setPendingUpdate(updateInput);
    }
    //Onaylanan değişiklikleri backend'e gönderir.

    async function handleConfirmUpdate() {
        if (
            submittingRef.current ||
            isUpdateSuccessful ||
            !pendingUpdate ||
            !vehicle ||
            vehicle.id !== id
        ) {
            return;
        }

        const updateInput = pendingUpdate;

        const requestVersion = ++updateRequestVersionRef.current;

        submittingRef.current = true;
        setIsSubmitting(true);

        try {
            await updateVehicle(id, updateInput);

            // Eski isteklerin güncel sayfayı etkilemesini engelle.
            if (
                requestVersion !== updateRequestVersionRef.current
            ) {
                return;
            }

            setIsUpdateSuccessful(true);
        } catch (error) {
            // Sayfadan ayrıldıysak veya araç değiştiyse
            // eski isteğin hata yanıtını işleme.
            if (
                requestVersion !== updateRequestVersionRef.current
            ) {
                return;
            }

            if (error instanceof VehicleApiError) {
                if (error.status === 401) {
                    router.replace("/tenant/session");
                    return;
                }

                if (error.status === 403) {
                    setSubmitError(
                        "Bu aracı güncelleme yetkiniz bulunmuyor.",
                    );
                } else if (error.status === 404) {
                    setSubmitError(
                        "Güncellemek istediğiniz araç bulunamadı.",
                    );
                } else {
                    const { fieldErrors, generalError } =
                        mapVehicleApiErrors(error);

                    setServerErrors(fieldErrors);
                    setSubmitError(generalError);
                }
            } else {
                setSubmitError(
                    "Araç güncellenirken beklenmeyen bir hata oluştu.",
                );
            }
        } finally {
            if (
                requestVersion === updateRequestVersionRef.current
            ) {
                setPendingUpdate(null);
                submittingRef.current = false;
                setIsSubmitting(false);
            }
        }
    }

    //Onay bekleyen işlemi iptal eder.
    function handleCancelUpdate() {
        if (submittingRef.current) {
            return;
        }

        setPendingUpdate(null);
    }

    function handleFieldChange(field: keyof VehicleFormValues) {
        setServerErrors((previous) => ({
            ...previous,
            [field]: undefined,
        }));
    }

    function handleCancel() {
        router.push(`/tenant/vehicles/${encodeURIComponent(id)}`);
    }

    if (isLoading) {
        return (
            <div className="w-full min-w-0 px-5 py-6 md:px-8 xl:px-10">
                <p role="status" className="text-sm text-slate-600">
                    Araç bilgileri yükleniyor...
                </p>
            </div>
        );
    }

    if (loadError || !vehicle) {
        return (
            <div className="w-full min-w-0 px-5 py-6 md:px-8 xl:px-10">
                <div
                    role="alert"
                    className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
                >
                    {loadError ?? "Araç bulunamadı."}
                </div>

                <button
                    type="button"
                    onClick={() => router.push("/tenant/vehicles")}
                    className="mt-4 rounded-lg bg-[#17674c] px-4 py-2 text-sm font-medium text-white"
                >
                    Araç Listesine Dön
                </button>
            </div>
        );
    }

    return (
        <div className="w-full min-w-0 px-5 py-6 md:px-8 xl:px-10">
            {isUpdateSuccessful && (
                <div
                    role="status"
                    className="fixed right-4 top-20 z-50 flex max-w-[calc(100%-2rem)] items-start gap-3 rounded-xl border border-emerald-200 bg-white p-4 shadow-lg sm:right-8"
                >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                        <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="h-6 w-6"
                        >
                            <circle cx="12" cy="12" r="9" />
                            <path d="m8 12 3 3 5-6" />
                        </svg>
                    </div>

                    <div>
                        <p className="text-sm font-semibold text-emerald-800">
                            Araç başarıyla güncellendi.
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                            Araç detay sayfasına yönlendiriliyorsunuz.
                        </p>
                    </div>
                </div>
            )}
            <div className="mx-auto max-w-5xl space-y-6">
                <div>
                    <h1 className="text-2xl font-semibold text-[#172e26]">
                        Araç Düzenle
                    </h1>

                    <p className="mt-1 text-sm text-slate-500">
                        {vehicle.make} {vehicle.model} — {vehicle.plate}
                    </p>
                </div>

                {submitError && (
                    <div
                        role="alert"
                        className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
                    >
                        {submitError}
                    </div>
                )}

                <VehicleForm
                    key={vehicle.id}
                    initialValues={vehicleToFormValues(vehicle)}
                    onSubmit={handleSubmit}
                    onCancel={handleCancel}
                    isSubmitting={isSubmitting || isUpdateSuccessful}
                    serverErrors={serverErrors}
                    onFieldChange={handleFieldChange}
                    submitLabel={
                        isSubmitting
                            ? "Kaydediliyor..."
                            : "Değişiklikleri Kaydet"
                    }
                />

                <VehicleUpdateConfirmationDialog
                    open={pendingUpdate !== null}
                    vehicleName={`${vehicle.make} ${vehicle.model}`}
                    plate={vehicle.plate}
                    loading={isSubmitting}
                    onConfirm={handleConfirmUpdate}
                    onCancel={handleCancelUpdate}
                />
            </div>
        </div>
    );
}