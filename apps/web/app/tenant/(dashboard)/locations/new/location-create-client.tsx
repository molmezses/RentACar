"use client";

import {
    useLayoutEffect,
    useRef,
    useState,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import type {
    LocationFormValues,
} from "@/types/location";

import LocationForm from "@/components/locations/LocationForm";

import {
    DEFAULT_LOCATION_FORM_VALUES,
    formValuesToCreateInput,
} from "@/lib/locations/form-utils";

import {
    createLocation,
} from "@/lib/locations/api";

import {
    LocationApiError,
    getLocationErrorMessage,
} from "@/lib/locations/error-utils";

export default function TenantLocationCreateClient() {
    const router = useRouter();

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

    const [formKey, setFormKey] = useState(0);

    useLayoutEffect(() => {
        if (interruptedSubmissionRef.current) {
            interruptedSubmissionRef.current = false;

            setIsSubmitting(false);
            setOutcomeUncertain(true);

            setErrorMessage(
                "Önceki oluşturma işleminin sonucu doğrulanamadı. Tekrar lokasyon oluşturmadan önce listeyi kontrol edin.",
            );
        } else if (completedSubmissionRef.current) {
            completedSubmissionRef.current = false;

            setIsSubmitting(false);
            setOutcomeUncertain(false);
            setErrorMessage(null);

            setFormKey(
                (current) => current + 1,
            );
        }

        return () => {
            lifecycleVersionRef.current += 1;

            if (requestRef.current) {
                interruptedSubmissionRef.current = true;
                requestRef.current.abort();
            }

            requestRef.current = null;
            submitLockRef.current = false;
        };
    }, []);

    async function handleSubmit(
        values: LocationFormValues,
    ) {
        if (
            submitLockRef.current ||
            outcomeUncertain
        ) {
            return;
        }

        submitLockRef.current = true;

        setIsSubmitting(true);
        setErrorMessage(null);

        const controller = new AbortController();

        requestRef.current = controller;

        const lifecycleVersion =
            lifecycleVersionRef.current;

        let navigating = false;

        try {
            const input =
                formValuesToCreateInput(values);

            await createLocation(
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

            if (
                status === 0 ||
                status >= 500
            ) {
                setOutcomeUncertain(true);

                setErrorMessage(
                    "Lokasyon oluşturma işleminin sonucu doğrulanamadı. Aynı lokasyonu tekrar oluşturmadan önce lokasyon listesini kontrol edin.",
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
            aria-labelledby="location-create-heading"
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
                        id="location-create-heading"
                        className="text-2xl font-semibold tracking-tight text-slate-900"
                    >
                        Yeni lokasyon
                    </h1>

                    <p className="mt-1 text-sm leading-relaxed text-slate-500">
                        Araç teslim alma veya iade işlemleri
                        için yeni bir lokasyon oluşturun.
                    </p>
                </div>
            </header>

            <LocationForm
                key={formKey}
                initialValues={{
                    ...DEFAULT_LOCATION_FORM_VALUES,
                }}
                onSubmit={handleSubmit}
                onCancel={handleCancel}
                isSubmitting={isSubmitting}
                errorMessage={errorMessage}
                submitLabel="Lokasyon oluştur"
                submittingLabel="Lokasyon oluşturuluyor..."
                submitDisabled={outcomeUncertain}
            />
        </section>
    );
}