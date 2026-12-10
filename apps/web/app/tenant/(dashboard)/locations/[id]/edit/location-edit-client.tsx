"use client";

import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import type {
    Location,
    LocationFormValues,
} from "@/types/location";

import LocationForm from "@/components/locations/LocationForm";

import {
    fetchLocationById,
    updateLocation,
} from "@/lib/locations/api";

import {
    locationToFormValues,
    getLocationUpdateInput,
} from "@/lib/locations/form-utils";

import {
    LocationApiError,
    getLocationErrorMessage,
} from "@/lib/locations/error-utils";

type LocationEditClientProps = {
    id: string;
};

type LocationEditState =
    | { status: "loading" }
    | { status: "success"; data: Location }
    | { status: "error"; message: string };

export default function TenantLocationEditClient({
    id,
}: LocationEditClientProps) {
    const router = useRouter();

    const [state, setState] =
        useState<LocationEditState>({
            status: "loading",
        });

    const [reloadKey, setReloadKey] = useState(0);

    const [isSubmitting, setIsSubmitting] =
        useState(false);

    const [errorMessage, setErrorMessage] =
        useState<string | null>(null);

    const [outcomeUncertain, setOutcomeUncertain] =
        useState(false);

    const submitLockRef = useRef(false);

    const requestRef =
        useRef<AbortController | null>(null);

    const lifecycleVersionRef = useRef(0);
    const interruptedSubmissionRef = useRef(false);
    const completedSubmissionRef = useRef(false);
    const reloadOnActivationRef = useRef(false);

    useLayoutEffect(() => {
        if (interruptedSubmissionRef.current) {
            interruptedSubmissionRef.current = false;

            setIsSubmitting(false);
            setOutcomeUncertain(true);

            setErrorMessage(
                "Önceki güncelleme işleminin sonucu doğrulanamadı. Tekrar kaydetmeden önce lokasyon bilgilerini yenileyin.",
            );
        } else if (
            completedSubmissionRef.current ||
            reloadOnActivationRef.current
        ) {
            completedSubmissionRef.current = false;

            setIsSubmitting(false);
            setOutcomeUncertain(false);
            setErrorMessage(null);
            setState({ status: "loading" });

            setReloadKey(
                (current) => current + 1,
            );
        }

        reloadOnActivationRef.current = false;

        return () => {
            lifecycleVersionRef.current += 1;

            reloadOnActivationRef.current = true;

            if (requestRef.current) {
                interruptedSubmissionRef.current = true;
                requestRef.current.abort();
            }

            requestRef.current = null;
            submitLockRef.current = false;
        };
    }, []);

    useEffect(() => {
        const controller = new AbortController();

        async function loadLocation() {
            try {
                const data = await fetchLocationById(
                    id,
                    controller.signal,
                );

                if (controller.signal.aborted) {
                    return;
                }

                setState({
                    status: "success",
                    data,
                });
            } catch (error) {
                if (controller.signal.aborted) {
                    return;
                }

                if (
                    error instanceof LocationApiError &&
                    error.status === 401
                ) {
                    setState({
                        status: "error",
                        message: getLocationErrorMessage(401),
                    });

                    router.replace("/tenant/session");

                    return;
                }

                setState({
                    status: "error",
                    message:
                        error instanceof LocationApiError
                            ? error.message
                            : getLocationErrorMessage(502),
                });
            }
        }

        void loadLocation();

        return () => {
            controller.abort();
        };
    }, [id, reloadKey, router]);

    function handleReload() {
        if (submitLockRef.current) {
            return;
        }

        setErrorMessage(null);
        setOutcomeUncertain(false);
        setIsSubmitting(false);
        setState({ status: "loading" });

        setReloadKey((current) => current + 1);
    }

    async function handleSubmit(
        values: LocationFormValues,
    ) {
        if (
            submitLockRef.current ||
            outcomeUncertain ||
            state.status !== "success"
        ) {
            return;
        }

        setErrorMessage(null);

        const input = getLocationUpdateInput(
            state.data,
            values,
        );

        if (Object.keys(input).length === 0) {
            setErrorMessage(
                "Kaydedilecek herhangi bir değişiklik bulunmuyor.",
            );

            return;
        }

        submitLockRef.current = true;

        setIsSubmitting(true);

        const controller = new AbortController();

        requestRef.current = controller;

        const lifecycleVersion =
            lifecycleVersionRef.current;

        let navigating = false;

        try {
            await updateLocation(
                id,
                input,
                controller.signal,
            );

            if (
                controller.signal.aborted ||
                lifecycleVersion !==
                lifecycleVersionRef.current
            ) {
                return;
            }

            completedSubmissionRef.current = true;

            navigating = true;

            router.replace("/tenant/locations");
        } catch (error) {
            if (
                controller.signal.aborted ||
                lifecycleVersion !==
                lifecycleVersionRef.current
            ) {
                return;
            }

            if (
                error instanceof LocationApiError &&
                error.status === 401
            ) {
                setErrorMessage(
                    getLocationErrorMessage(401),
                );

                navigating = true;

                router.replace("/tenant/session");

                return;
            }

            const status =
                error instanceof LocationApiError
                    ? error.status
                    : 502;

            if (status === 404) {
                setState({
                    status: "error",
                    message: getLocationErrorMessage(404),
                });

                return;
            }

            if (
                status === 0 ||
                status >= 500
            ) {
                setOutcomeUncertain(true);

                setErrorMessage(
                    "Güncelleme işleminin sonucu doğrulanamadı. Tekrar kaydetmeden önce lokasyon bilgilerini yenileyin.",
                );

                return;
            }

            setErrorMessage(
                error instanceof LocationApiError
                    ? error.message
                    : getLocationErrorMessage(502),
            );
        } finally {
            if (
                lifecycleVersion ===
                lifecycleVersionRef.current
            ) {
                requestRef.current = null;

                if (!navigating) {
                    submitLockRef.current = false;
                    setIsSubmitting(false);
                }
            }
        }
    }

    function handleCancel() {
        if (submitLockRef.current) {
            return;
        }

        router.push("/tenant/locations");
    }

    return (
        <section
            aria-labelledby="location-edit-heading"
            className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8"
        >
            <header className="space-y-4">
                <Link
                    href="/tenant/locations"
                    aria-disabled={isSubmitting}
                    tabIndex={isSubmitting ? -1 : undefined}
                    onClick={(event) => {
                        if (submitLockRef.current) {
                            event.preventDefault();
                        }
                    }}
                    className={`inline-flex items-center gap-2 rounded-md text-sm font-medium text-[#285344] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#285344] ${isSubmitting
                        ? "pointer-events-none opacity-50"
                        : "hover:text-[#1d4033]"
                        }`}
                >
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="m12 19-7-7 7-7" />
                        <path d="M19 12H5" />
                    </svg>

                    Lokasyonlara dön
                </Link>

                <div>
                    <h1
                        id="location-edit-heading"
                        className="text-2xl font-semibold tracking-tight text-slate-900"
                    >
                        Lokasyonu düzenle
                    </h1>

                    <p className="mt-1 text-sm leading-relaxed text-slate-500">
                        Lokasyon bilgilerini ve kullanım
                        izinlerini güncelleyin.
                    </p>
                </div>
            </header>

            {state.status === "loading" && (
                <div
                    role="status"
                    aria-label="Lokasyon bilgileri yükleniyor"
                    className="space-y-5"
                >
                    <span className="sr-only">
                        Lokasyon bilgileri yükleniyor.
                    </span>

                    {Array.from({ length: 2 }, (_, index) => (
                        <div
                            key={index}
                            aria-hidden="true"
                            className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 motion-safe:animate-pulse"
                        >
                            <div className="h-5 w-40 rounded bg-slate-200" />

                            <div className="h-3 w-64 max-w-full rounded bg-slate-100" />

                            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                                <div className="h-12 rounded-lg bg-slate-100" />
                                <div className="h-12 rounded-lg bg-slate-100" />
                                <div className="h-24 rounded-lg bg-slate-100 md:col-span-2" />
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {state.status === "error" && (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
                    <div role="alert">
                        <h2 className="font-semibold text-red-800">
                            Lokasyon yüklenemedi
                        </h2>

                        <p className="mt-2 text-sm text-red-700">
                            {state.message}
                        </p>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-3">
                        <button
                            type="button"
                            onClick={handleReload}
                            className="rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                        >
                            Tekrar dene
                        </button>

                        <Link
                            href="/tenant/locations"
                            className="rounded-lg bg-[#285344] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1d4033] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285344]"
                        >
                            Listeye dön
                        </Link>
                    </div>
                </div>
            )}

            {state.status === "success" && (
                <>
                    {outcomeUncertain && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                            <p className="text-sm text-amber-800">
                                Güncel bilgileri yüklemek,
                                kaydedilmemiş form değişikliklerinizi
                                sıfırlayacaktır.
                            </p>

                            <button
                                type="button"
                                onClick={handleReload}
                                disabled={isSubmitting}
                                className="mt-3 rounded-lg border border-amber-300 bg-white px-4 py-2 text-sm font-medium text-amber-800 transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 disabled:opacity-50"
                            >
                                Lokasyon bilgilerini yenile
                            </button>
                        </div>
                    )}

                    <LocationForm
                        key={`${state.data.id}-${reloadKey}`}
                        initialValues={
                            locationToFormValues(state.data)
                        }
                        onSubmit={handleSubmit}
                        onCancel={handleCancel}
                        isSubmitting={isSubmitting}
                        errorMessage={errorMessage}
                        submitLabel="Değişiklikleri kaydet"
                        submittingLabel="Kaydediliyor..."
                        submitDisabled={outcomeUncertain}
                    />
                </>
            )}
        </section>
    );
}