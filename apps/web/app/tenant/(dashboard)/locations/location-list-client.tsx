"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";

import type {
    Location,
    LocationListQuery,
    LocationListResponse,
} from "@/types/location";

import {
    LOCATION_DEFAULT_PAGE_SIZE,
} from "@/lib/locations/constants";

import {
    fetchLocations,
    updateLocation,
    deleteLocation,
} from "@/lib/locations/api";

import {
    LocationApiError,
    getLocationErrorMessage,
} from "@/lib/locations/error-utils";

import LocationList from "@/components/locations/LocationList";

import LocationFilters, {
    type LocationFilterValues,
} from "@/components/locations/LocationFilters";

import LocationPagination from "@/components/locations/LocationPagination";
import LocationDeleteConfirmationDialog from "@/components/locations/LocationDeleteConfirmationDialog";
import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from "react";

type LocationListState =
    | { status: "loading" }
    | { status: "success"; data: LocationListResponse }
    | { status: "error"; message: string };

const DEFAULT_FILTERS: LocationFilterValues = {
    search: "",
    type: "",
    status: "",
    sort: "newest",
};

const SEARCH_DEBOUNCE_MS = 350;

function LocationListSkeleton() {
    return (
        <div
            role="status"
            aria-label="Lokasyonlar yükleniyor"
        >
            <span className="sr-only">
                Lokasyonlar yükleniyor.
            </span>

            <div
                aria-hidden="true"
                className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
            >
                {Array.from({ length: 6 }, (_, index) => (
                    <div
                        key={index}
                        className="rounded-2xl border border-slate-200 bg-white p-5 motion-safe:animate-pulse"
                    >
                        <div className="flex gap-3">
                            <div className="h-11 w-11 rounded-xl bg-slate-200" />

                            <div className="flex-1 space-y-3">
                                <div className="h-4 w-3/4 rounded bg-slate-200" />
                                <div className="h-3 w-1/2 rounded bg-slate-100" />
                            </div>
                        </div>

                        <div className="mt-6 space-y-3">
                            <div className="h-3 w-1/4 rounded bg-slate-200" />
                            <div className="h-4 w-full rounded bg-slate-100" />
                            <div className="h-4 w-2/3 rounded bg-slate-100" />
                        </div>

                        <div className="mt-6 space-y-4 border-t border-slate-100 pt-4">
                            <div className="h-4 rounded bg-slate-100" />
                            <div className="h-4 rounded bg-slate-100" />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

function buildQuery(
    filters: LocationFilterValues,
    page: number,
): LocationListQuery {
    return {
        page,
        limit: LOCATION_DEFAULT_PAGE_SIZE,
        search: filters.search.trim() || undefined,
        type: filters.type || undefined,
        isActive:
            filters.status === ""
                ? undefined
                : filters.status === "active",
        sortBy:
            filters.sort === "name-asc" ||
                filters.sort === "name-desc"
                ? "name"
                : "createdAt",
        sortOrder:
            filters.sort === "oldest" ||
                filters.sort === "name-asc"
                ? "asc"
                : "desc",
    };
}

export default function TenantLocationListClient() {
    const router = useRouter();

    const [state, setState] =
        useState<LocationListState>({
            status: "loading",
        });

    const [filters, setFilters] =
        useState<LocationFilterValues>({
            ...DEFAULT_FILTERS,
        });

    const [debouncedSearch, setDebouncedSearch] =
        useState("");

    const [page, setPage] = useState(1);

    const [reloadKey, setReloadKey] = useState(0);

    const [busyLocationId, setBusyLocationId] =
        useState<string | null>(null);

    const [deleteTarget, setDeleteTarget] =
        useState<Location | null>(null);

    const [deleteError, setDeleteError] =
        useState<string | null>(null);

    const [deleteOutcomeUncertain, setDeleteOutcomeUncertain] =
        useState(false);

    const [actionError, setActionError] =
        useState<string | null>(null);

    const [actionSuccess, setActionSuccess] =
        useState<string | null>(null);

    const [actionsRequireRefresh, setActionsRequireRefresh] =
        useState(false);

    const mutationLockRef = useRef(false);

    const mutationRequestRef =
        useRef<AbortController | null>(null);

    const lifecycleVersionRef = useRef(0);

    const interruptedMutationRef = useRef(false);
    const reloadOnActivationRef = useRef(false);

    const listRequestRef =
        useRef<AbortController | null>(null);

    const actionsDisabled =
        busyLocationId !== null ||
        actionsRequireRefresh ||
        deleteTarget !== null;

    const searchPending =
        filters.search.trim() !== debouncedSearch;

    const hasActiveFilters =
        filters.search.trim() !== "" ||
        filters.type !== "" ||
        filters.status !== "";

    useLayoutEffect(() => {
        if (interruptedMutationRef.current) {
            interruptedMutationRef.current = false;

            setBusyLocationId(null);
            setDeleteTarget(null);
            setDeleteError(null);
            setDeleteOutcomeUncertain(false);
            setActionSuccess(null);
            setActionsRequireRefresh(true);

            setActionError(
                "Önceki işlemin sonucu doğrulanamadı. Devam etmeden önce lokasyon listesini yenileyin.",
            );
        }

        if (reloadOnActivationRef.current) {
            reloadOnActivationRef.current = false;

            setDeleteTarget(null);
            setDeleteError(null);
            setDeleteOutcomeUncertain(false);
            setState({ status: "loading" });
        }

        return () => {
            lifecycleVersionRef.current += 1;

            reloadOnActivationRef.current = true;

            if (mutationRequestRef.current) {
                interruptedMutationRef.current = true;

                mutationRequestRef.current.abort();
            }

            mutationRequestRef.current = null;
            mutationLockRef.current = false;
        };
    }, []);

    useEffect(() => {
        const timeoutId = setTimeout(() => {
            setDebouncedSearch(filters.search.trim());
        }, SEARCH_DEBOUNCE_MS);

        return () => {
            clearTimeout(timeoutId);
        };
    }, [filters.search]);

    useEffect(() => {
        if (searchPending) {
            return;
        }

        const controller = new AbortController();

        listRequestRef.current = controller;

        async function loadLocations() {
            try {
                const data = await fetchLocations(
                    buildQuery(
                        {
                            search: debouncedSearch,
                            type: filters.type,
                            status: filters.status,
                            sort: filters.sort,
                        },
                        page,
                    ),
                    controller.signal,
                );

                if (controller.signal.aborted) {
                    return;
                }

                const lastPage = Math.max(
                    1,
                    Math.min(
                        data.pagination.totalPages,
                        100_000,
                    ),
                );

                if (page > lastPage) {
                    setState({
                        status: "loading",
                    });

                    setPage(lastPage);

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
            } finally {
                if (
                    listRequestRef.current === controller
                ) {
                    listRequestRef.current = null;
                }
            }
        }

        void loadLocations();

        return () => {
            controller.abort();

            if (
                listRequestRef.current === controller
            ) {
                listRequestRef.current = null;
            }
        };
    }, [
        debouncedSearch,
        filters.type,
        filters.status,
        filters.sort,
        searchPending,
        page,
        reloadKey,
        router,
    ]);

    function cancelPendingListRequest() {
        listRequestRef.current?.abort();

        listRequestRef.current = null;
    }

    function handleFilterChange(
        nextFilters: LocationFilterValues,
    ) {
        if (
            mutationLockRef.current ||
            deleteTarget
        ) {
            return;
        }

        setActionSuccess(null);

        const queryChanged =
            nextFilters.search.trim() !==
            filters.search.trim() ||
            nextFilters.type !== filters.type ||
            nextFilters.status !== filters.status ||
            nextFilters.sort !== filters.sort;

        if (queryChanged) {
            cancelPendingListRequest();

            setState({
                status: "loading",
            });

            setPage(1);
        }

        setFilters(nextFilters);
    }

    function handleResetFilters() {
        if (
            mutationLockRef.current ||
            deleteTarget
        ) {
            return;
        }

        cancelPendingListRequest();

        setActionSuccess(null);

        setFilters({
            ...DEFAULT_FILTERS,
        });

        setDebouncedSearch("");

        setPage(1);

        setState({
            status: "loading",
        });

        setReloadKey(
            (current) => current + 1,
        );
    }

    function handlePageChange(nextPage: number) {
        if (
            mutationLockRef.current ||
            deleteTarget ||
            state.status !== "success" ||
            searchPending ||
            nextPage < 1 ||
            nextPage > state.data.pagination.totalPages ||
            nextPage > 100_000 ||
            nextPage === page
        ) {
            return;
        }

        cancelPendingListRequest();

        setActionSuccess(null);

        setState({
            status: "loading",
        });

        setPage(nextPage);
    }

    function handleRetry() {
        refreshLocationList();
    }

    function refreshLocationList() {
        cancelPendingListRequest();

        setState({
            status: "loading",
        });

        setReloadKey(
            (current) => current + 1,
        );
    }

    function handleRefreshActions() {
        if (mutationLockRef.current) {
            return;
        }

        setActionError(null);
        setActionSuccess(null);
        setActionsRequireRefresh(false);

        refreshLocationList();
    }

    function startMutation(id: string) {
        mutationLockRef.current = true;

        setBusyLocationId(id);
        setActionError(null);
        setActionSuccess(null);

        const controller = new AbortController();

        mutationRequestRef.current = controller;

        return {
            controller,
            version: lifecycleVersionRef.current,
        };
    }

    function isCurrentMutation(
        controller: AbortController,
        version: number,
    ): boolean {
        return (
            !controller.signal.aborted &&
            version === lifecycleVersionRef.current
        );
    }

    function finishMutation(version: number) {
        if (version !== lifecycleVersionRef.current) {
            return;
        }

        mutationRequestRef.current = null;
        mutationLockRef.current = false;

        setBusyLocationId(null);
    }

    async function handleToggleStatus(location: Location) {
        if (
            mutationLockRef.current ||
            actionsRequireRefresh ||
            deleteTarget
        ) {
            return;
        }

        const { controller, version } =
            startMutation(location.id);

        try {
            const updated = await updateLocation(
                location.id,
                {
                    isActive: !location.isActive,
                },
                controller.signal,
            );

            if (!isCurrentMutation(controller, version)) {
                return;
            }

            setActionSuccess(
                updated.isActive
                    ? "Lokasyon aktif edildi."
                    : "Lokasyon pasife alındı.",
            );

            refreshLocationList();
        } catch (error) {
            if (!isCurrentMutation(controller, version)) {
                return;
            }

            const status =
                error instanceof LocationApiError
                    ? error.status
                    : 502;

            if (status === 401) {
                setActionsRequireRefresh(true);

                setState({
                    status: "error",
                    message: getLocationErrorMessage(401),
                });

                router.replace("/tenant/session");

                return;
            }

            if (status === 0 || status >= 500) {
                setActionsRequireRefresh(true);

                setActionError(
                    "Durum değiştirme işleminin sonucu doğrulanamadı. Tekrar işlem yapmadan önce listeyi yenileyin.",
                );

                return;
            }

            setActionError(
                error instanceof LocationApiError
                    ? error.message
                    : getLocationErrorMessage(502),
            );

            if (status === 404) {
                refreshLocationList();
            }
        } finally {
            finishMutation(version);
        }
    }

    function handleOpenDelete(location: Location) {
        if (
            mutationLockRef.current ||
            actionsRequireRefresh ||
            deleteTarget
        ) {
            return;
        }

        setActionError(null);
        setActionSuccess(null);
        setDeleteError(null);
        setDeleteOutcomeUncertain(false);
        setDeleteTarget(location);
    }

    function handleCloseDelete() {
        if (mutationLockRef.current) {
            return;
        }

        setDeleteTarget(null);
        setDeleteError(null);
        setDeleteOutcomeUncertain(false);
    }

    async function handleConfirmDelete() {
        if (
            !deleteTarget ||
            mutationLockRef.current ||
            deleteOutcomeUncertain ||
            actionsRequireRefresh
        ) {
            return;
        }

        const target = deleteTarget;

        setDeleteError(null);

        const { controller, version } =
            startMutation(target.id);

        try {
            await deleteLocation(
                target.id,
                controller.signal,
            );

            if (!isCurrentMutation(controller, version)) {
                return;
            }

            setDeleteTarget(null);

            setActionSuccess(
                "Lokasyon başarıyla silindi.",
            );

            refreshLocationList();
        } catch (error) {
            if (!isCurrentMutation(controller, version)) {
                return;
            }

            const status =
                error instanceof LocationApiError
                    ? error.status
                    : 502;

            if (status === 401) {
                setDeleteTarget(null);
                setActionsRequireRefresh(true);

                setState({
                    status: "error",
                    message: getLocationErrorMessage(401),
                });

                router.replace("/tenant/session");

                return;
            }

            if (status === 404) {
                setDeleteTarget(null);

                setActionError(
                    getLocationErrorMessage(404),
                );

                refreshLocationList();

                return;
            }

            if (status === 409) {
                setDeleteError(
                    "Lokasyon mevcut kayıtlarla çakıştığı için silinemedi.",
                );

                return;
            }

            if (status === 0 || status >= 500) {
                setDeleteOutcomeUncertain(true);
                setActionsRequireRefresh(true);

                setDeleteError(
                    "Silme işleminin sonucu doğrulanamadı. Pencereyi kapatıp lokasyon listesini yenileyin.",
                );

                setActionError(
                    "Silme işleminin sonucunu kontrol etmek için listeyi yenileyin.",
                );

                return;
            }

            setDeleteError(
                error instanceof LocationApiError
                    ? error.message
                    : getLocationErrorMessage(502),
            );
        } finally {
            finishMutation(version);
        }
    }

    return (
        <section
            aria-labelledby="locations-heading"
            className="min-w-0 space-y-6 p-4 sm:p-6 lg:p-8"
        >
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1
                        id="locations-heading"
                        tabIndex={-1}
                        className="text-2xl font-semibold tracking-tight text-slate-900"
                    >
                        Lokasyonlar
                    </h1>

                    <p className="mt-1 text-sm text-slate-500">
                        Araç teslim alma ve iade noktalarınızı yönetin.
                    </p>
                </div>

                <Link
                    href="/tenant/locations/new"
                    aria-disabled={actionsDisabled}
                    tabIndex={actionsDisabled ? -1 : undefined}
                    onClick={(event) => {
                        if (
                            mutationLockRef.current ||
                            actionsDisabled
                        ) {
                            event.preventDefault();
                        }
                    }}
                    className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#285344] px-4 py-2.5 text-sm font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285344] ${actionsDisabled
                        ? "pointer-events-none opacity-50"
                        : "hover:bg-[#1d4033]"
                        }`}
                >
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M12 5v14" />
                        <path d="M5 12h14" />
                    </svg>

                    Yeni lokasyon
                </Link>
            </header>

            <LocationFilters
                values={filters}
                onChange={handleFilterChange}
                onReset={handleResetFilters}
                disabled={
                    busyLocationId !== null ||
                    deleteTarget !== null
                }
            />

            {actionSuccess && (
                <div
                    role="status"
                    className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800"
                >
                    {actionSuccess}
                </div>
            )}

            {actionError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                    <p
                        role="alert"
                        className="text-sm text-red-700"
                    >
                        {actionError}
                    </p>

                    {actionsRequireRefresh && (
                        <button
                            type="button"
                            onClick={handleRefreshActions}
                            disabled={busyLocationId !== null}
                            className="mt-3 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:opacity-50"
                        >
                            Lokasyon listesini yenile
                        </button>
                    )}
                </div>
            )}

            {(state.status === "loading" || searchPending) && (
                <LocationListSkeleton />
            )}

            {!searchPending && state.status === "error" && (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
                    <div role="alert">
                        <h2 className="font-semibold text-red-800">
                            Lokasyonlar yüklenemedi
                        </h2>

                        <p className="mt-1 text-sm text-red-700">
                            {state.message}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={handleRetry}
                        className="mt-4 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                    >
                        Tekrar dene
                    </button>
                </div>
            )}

            {!searchPending && state.status === "success" && (
                <>
                    <div
                        aria-live="polite"
                        className="text-sm text-slate-500"
                    >
                        Toplam{" "}
                        <span className="font-semibold text-slate-900">
                            {state.data.pagination.total}
                        </span>{" "}
                        lokasyon
                    </div>

                    <LocationList
                        locations={state.data.items}
                        hasActiveFilters={hasActiveFilters}
                        onResetFilters={handleResetFilters}
                        busyLocationId={busyLocationId}
                        actionsDisabled={actionsDisabled}
                        onToggleStatus={handleToggleStatus}
                        onDelete={handleOpenDelete}
                    />

                    <LocationPagination
                        pagination={state.data.pagination}
                        onPageChange={handlePageChange}
                        disabled={
                            busyLocationId !== null ||
                            deleteTarget !== null
                        }
                    />
                </>
            )}

            {deleteTarget && (
                <LocationDeleteConfirmationDialog
                    location={deleteTarget}
                    isSubmitting={busyLocationId !== null}
                    errorMessage={deleteError}
                    confirmDisabled={deleteOutcomeUncertain}
                    onConfirm={handleConfirmDelete}
                    onCancel={handleCloseDelete}
                />
            )}
        </section>
    );
}