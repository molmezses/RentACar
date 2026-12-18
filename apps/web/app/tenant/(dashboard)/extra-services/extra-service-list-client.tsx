"use client";

import {
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import { useRouter } from "next/navigation";

import type {
    ExtraService,
    ExtraServiceListQuery,
    ExtraServiceListResponse,
} from "@/types/extra-service";

import {
    fetchExtraServices,
    updateExtraService,
    deleteExtraService,
} from "@/lib/extra-services/api";

import {
    ExtraServiceApiError,
    getExtraServiceErrorMessage,
} from "@/lib/extra-services/error-utils";

import {
    EXTRA_SERVICE_DEFAULT_PAGE_SIZE,
} from "@/lib/extra-services/constants";

import ExtraServiceList from "@/components/extra-services/ExtraServiceList";

import ExtraServiceFilters, {
    DEFAULT_EXTRA_SERVICE_FILTERS,
    type ExtraServiceFilterValues,
    type ExtraServiceSortOption,
} from "@/components/extra-services/ExtraServiceFilters";

import ExtraServicePagination from "@/components/extra-services/ExtraServicePagination";

import ExtraServiceDeleteConfirmationDialog from "@/components/extra-services/ExtraServiceDeleteConfirmationDialog";

const LIST_URL = "/tenant/extra-services";
const SEARCH_DEBOUNCE_MS = 300;

const SORT_OPTIONS: Record<
    ExtraServiceSortOption,
    Pick<ExtraServiceListQuery, "sortBy" | "sortOrder">
> = {
    newest: {
        sortBy: "createdAt",
        sortOrder: "desc",
    },
    oldest: {
        sortBy: "createdAt",
        sortOrder: "asc",
    },
    "name-asc": {
        sortBy: "name",
        sortOrder: "asc",
    },
    "name-desc": {
        sortBy: "name",
        sortOrder: "desc",
    },
    "price-asc": {
        sortBy: "price",
        sortOrder: "asc",
    },
    "price-desc": {
        sortBy: "price",
        sortOrder: "desc",
    },
};

type ListResult =
    | {
        key: string;
        data: ExtraServiceListResponse;
        error: null;
    }
    | {
        key: string;
        data: null;
        error: string;
    };

type Notice = {
    type: "success" | "error";
    message: string;
};

function getErrorStatus(error: unknown): number | undefined {
    return error instanceof ExtraServiceApiError
        ? error.status
        : undefined;
}

function getSafeErrorMessage(error: unknown): string {
    const status = getErrorStatus(error);

    return status !== undefined
        ? getExtraServiceErrorMessage(status)
        : "Beklenmeyen bir hata oluştu. Lütfen tekrar deneyiniz.";
}

function isUncertainMutationError(error: unknown): boolean {
    const status = getErrorStatus(error);

    return (
        status === undefined ||
        status === 0 ||
        status >= 500
    );
}

export default function TenantExtraServiceListClient() {
    const router = useRouter();

    const [filters, setFilters] =
        useState<ExtraServiceFilterValues>(
            DEFAULT_EXTRA_SERVICE_FILTERS,
        );

    const [appliedSearch, setAppliedSearch] =
        useState("");

    const [page, setPage] = useState(1);

    const [reloadVersion, setReloadVersion] =
        useState(0);

    const [result, setResult] =
        useState<ListResult | null>(null);

    const [notice, setNotice] =
        useState<Notice | null>(null);

    const [isMutating, setIsMutating] =
        useState(false);

    const [requiresReload, setRequiresReload] =
        useState(false);

    const [deleteTarget, setDeleteTarget] =
        useState<ExtraService | null>(null);

    const [deleteError, setDeleteError] =
        useState<string | null>(null);

    const mutationControllerRef =
        useRef<AbortController | null>(null);

    const interruptedMutationRef =
        useRef(false);

    const {
        search,
        pricingType,
        currency,
        status,
        sort,
    } = filters;

    // Arama değerini debounce ile geciktir.

    useEffect(() => {
        const normalizedSearch = search.trim();

        if (normalizedSearch === appliedSearch) {
            return;
        }

        const timeoutId = window.setTimeout(() => {
            setAppliedSearch(normalizedSearch);
            setPage(1);
        }, SEARCH_DEBOUNCE_MS);

        return () => {
            window.clearTimeout(timeoutId);
        };
    }, [search, appliedSearch]);

    // Filtreleri API query parametrelerine dönüştür.

    const query = useMemo<ExtraServiceListQuery>(
        () => ({
            page,
            limit: EXTRA_SERVICE_DEFAULT_PAGE_SIZE,

            search: appliedSearch || undefined,

            pricingType: pricingType || undefined,

            currency: currency || undefined,

            isActive:
                status === ""
                    ? undefined
                    : status === "active",

            ...SORT_OPTIONS[sort],
        }),
        [
            page,
            appliedSearch,
            pricingType,
            currency,
            status,
            sort,
        ],
    );

    const requestKey = JSON.stringify([
        query,
        reloadVersion,
    ]);

    const currentResult =
        result?.key === requestKey
            ? result
            : null;

    const data = currentResult?.data ?? null;

    const errorMessage =
        currentResult?.error ?? null;

    const isLoading = currentResult === null;

    const hasActiveFilters = Boolean(
        search.trim() ||
        pricingType ||
        currency ||
        status ||
        sort !== "newest",
    );

    const isSearching =
        search.trim() !== appliedSearch;

    const actionsDisabled =
        isLoading ||
        isSearching ||
        isMutating ||
        requiresReload ||
        deleteTarget !== null;

    const filtersDisabled =
        isMutating ||
        requiresReload ||
        deleteTarget !== null;

    // Ek hizmet listesini API üzerinden getir.

    useEffect(() => {
        const controller = new AbortController();

        async function loadExtraServices() {
            try {
                const response =
                    await fetchExtraServices(
                        query,
                        controller.signal,
                    );

                if (controller.signal.aborted) {
                    return;
                }

                const lastValidPage = Math.max(
                    1,
                    response.pagination.totalPages,
                );

                // Son sayfadaki son kayıt silinmiş olabilir.

                if (page > lastValidPage) {
                    setPage(lastValidPage);
                    return;
                }

                setResult({
                    key: requestKey,
                    data: response,
                    error: null,
                });

                setRequiresReload(false);

                if (interruptedMutationRef.current) {
                    interruptedMutationRef.current = false;

                    setIsMutating(false);
                    setDeleteTarget(null);
                    setDeleteError(null);

                    setNotice({
                        type: "error",
                        message:
                            "Önceki işlemin sonucu belirsizdi. Liste güncel bilgilerle yenilendi.",
                    });
                }
            } catch (error) {
                if (controller.signal.aborted) {
                    return;
                }

                if (
                    interruptedMutationRef.current
                ) {
                    interruptedMutationRef.current = false;

                    setIsMutating(false);
                    setDeleteTarget(null);
                    setDeleteError(null);
                    setRequiresReload(true);
                }

                if (getErrorStatus(error) === 401) {
                    router.replace("/tenant/session");
                    return;
                }

                setResult({
                    key: requestKey,
                    data: null,
                    error: getSafeErrorMessage(error),
                });
            }
        }

        void loadExtraServices();

        return () => {
            controller.abort();
        };
    }, [
        query,
        requestKey,
        page,
        router,
    ]);

    // Sayfadan ayrılırken PATCH veya DELETE isteğini iptal et.

    useEffect(() => {
        return () => {
            const controller =
                mutationControllerRef.current;

            if (controller) {
                interruptedMutationRef.current = true;

                mutationControllerRef.current = null;

                controller.abort();
            }
        };
    }, []);

    function reloadList() {
        if (mutationControllerRef.current) {
            return;
        }

        setReloadVersion(
            (previous) => previous + 1,
        );
    }

    function handleFilterChange(
        nextFilters: ExtraServiceFilterValues,
    ) {
        if (
            mutationControllerRef.current ||
            filtersDisabled
        ) {
            return;
        }

        const otherFiltersChanged =
            nextFilters.pricingType !== pricingType ||
            nextFilters.currency !== currency ||
            nextFilters.status !== status ||
            nextFilters.sort !== sort;

        setFilters(nextFilters);

        setNotice(null);

        if (otherFiltersChanged) {
            setPage(1);
        }
    }

    function handleResetFilters() {
        if (
            mutationControllerRef.current ||
            filtersDisabled
        ) {
            return;
        }

        setFilters({
            ...DEFAULT_EXTRA_SERVICE_FILTERS,
        });

        setAppliedSearch("");
        setPage(1);
        setNotice(null);
    }

    function handlePageChange(nextPage: number) {
        if (
            mutationControllerRef.current ||
            actionsDisabled ||
            !data
        ) {
            return;
        }

        if (
            !Number.isInteger(nextPage) ||
            nextPage < 1 ||
            nextPage > 100000 ||
            nextPage > data.pagination.totalPages
        ) {
            return;
        }

        setNotice(null);
        setPage(nextPage);
    }

    function handleCreate() {
        if (
            mutationControllerRef.current ||
            isMutating ||
            requiresReload ||
            deleteTarget
        ) {
            return;
        }

        router.push(`${LIST_URL}/new`);
    }

    function handleEdit(id: string) {
        if (
            mutationControllerRef.current ||
            actionsDisabled
        ) {
            return;
        }

        router.push(
            `${LIST_URL}/${encodeURIComponent(id)}/edit`,
        );
    }

    // Aktif / pasif durumunu güncelle.

    async function handleToggleStatus(
        extraService: ExtraService,
    ) {
        if (
            mutationControllerRef.current ||
            actionsDisabled
        ) {
            return;
        }

        const controller = new AbortController();

        mutationControllerRef.current = controller;

        setIsMutating(true);
        setNotice(null);

        try {
            const updated = await updateExtraService(
                extraService.id,
                {
                    isActive: !extraService.isActive,
                },
                controller.signal,
            );

            if (controller.signal.aborted) {
                return;
            }

            setNotice({
                type: "success",
                message: updated.isActive
                    ? "Ek hizmet aktif edildi."
                    : "Ek hizmet pasife alındı.",
            });

            setReloadVersion(
                (previous) => previous + 1,
            );
        } catch (error) {
            if (controller.signal.aborted) {
                return;
            }

            const status = getErrorStatus(error);

            if (status === 401) {
                router.replace("/tenant/session");
                return;
            }

            if (status === 404) {
                setNotice({
                    type: "error",
                    message:
                        "Ek hizmet artık mevcut değil.",
                });

                setReloadVersion(
                    (previous) => previous + 1,
                );

                return;
            }

            if (isUncertainMutationError(error)) {
                setRequiresReload(true);

                setNotice({
                    type: "error",
                    message:
                        "İşlemin sonucu doğrulanamadı. Tekrar işlem yapmadan önce listeyi yenileyiniz.",
                });

                return;
            }

            setNotice({
                type: "error",
                message: getSafeErrorMessage(error),
            });
        } finally {
            if (
                mutationControllerRef.current ===
                controller
            ) {
                mutationControllerRef.current = null;

                setIsMutating(false);
            }
        }
    }

    // Silme onay dialogunu aç.

    function handleDeleteRequest(
        extraService: ExtraService,
    ) {
        if (
            mutationControllerRef.current ||
            actionsDisabled
        ) {
            return;
        }

        setNotice(null);
        setDeleteError(null);

        setDeleteTarget(extraService);
    }

    function handleDeleteCancel() {
        if (
            mutationControllerRef.current ||
            isMutating
        ) {
            return;
        }

        setDeleteTarget(null);
        setDeleteError(null);
    }

    // Onay verildiğinde DELETE isteğini gönder.

    async function handleDeleteConfirm() {
        if (
            !deleteTarget ||
            mutationControllerRef.current ||
            isMutating ||
            requiresReload
        ) {
            return;
        }

        const controller = new AbortController();

        mutationControllerRef.current = controller;

        setIsMutating(true);
        setDeleteError(null);

        try {
            await deleteExtraService(
                deleteTarget.id,
                controller.signal,
            );

            if (controller.signal.aborted) {
                return;
            }

            setDeleteTarget(null);

            setNotice({
                type: "success",
                message:
                    "Ek hizmet başarıyla silindi.",
            });

            setReloadVersion(
                (previous) => previous + 1,
            );
        } catch (error) {
            if (controller.signal.aborted) {
                return;
            }

            const status = getErrorStatus(error);

            if (status === 401) {
                setDeleteTarget(null);

                router.replace("/tenant/session");
                return;
            }

            if (status === 404) {
                setDeleteTarget(null);

                setNotice({
                    type: "error",
                    message:
                        "Ek hizmet artık mevcut değil.",
                });

                setReloadVersion(
                    (previous) => previous + 1,
                );

                return;
            }

            if (isUncertainMutationError(error)) {
                const message =
                    "Silme işleminin sonucu doğrulanamadı. Dialogu kapatıp listeyi yenileyiniz.";

                setRequiresReload(true);

                setDeleteError(message);

                setNotice({
                    type: "error",
                    message,
                });

                return;
            }

            setDeleteError(
                getSafeErrorMessage(error),
            );
        } finally {
            if (
                mutationControllerRef.current ===
                controller
            ) {
                mutationControllerRef.current = null;

                setIsMutating(false);
            }
        }
    }

    return (
        <main className="mx-auto max-w-[1600px] space-y-6 p-4 sm:p-6 lg:p-10">
            {/* Sayfa başlığı */}

            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">
                        Ek Hizmet Yönetimi
                    </h1>

                    <p className="mt-2 text-sm text-slate-500">
                        Kiralama işlemlerinde sunulan ek
                        hizmetleri yönetin.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={handleCreate}
                    disabled={
                        isMutating ||
                        requiresReload ||
                        deleteTarget !== null
                    }
                    className="rounded-xl bg-[#285344] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#1d4034] disabled:cursor-not-allowed disabled:opacity-50"
                >
                    + Yeni Ek Hizmet
                </button>
            </div>

            {/* Arama ve filtreler */}

            <ExtraServiceFilters
                values={filters}
                onChange={handleFilterChange}
                onReset={handleResetFilters}
                disabled={filtersDisabled}
            />

            {/* Başarı ve hata bildirimleri */}

            {notice && (
                <div
                    role={
                        notice.type === "error"
                            ? "alert"
                            : "status"
                    }
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm ${notice.type === "success"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-red-200 bg-red-50 text-red-700"
                        }`}
                >
                    <p>{notice.message}</p>

                    <button
                        type="button"
                        onClick={() => setNotice(null)}
                        aria-label="Bildirimi kapat"
                        className="rounded px-2 py-1 font-medium hover:bg-black/5"
                    >
                        Kapat
                    </button>
                </div>
            )
            }

            {
                requiresReload && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                        <p className="text-sm text-amber-800">
                            Yeni bir işlem yapmadan önce güncel
                            listeyi yükleyiniz.
                        </p>

                        <button
                            type="button"
                            disabled={
                                isLoading ||
                                isMutating ||
                                deleteTarget !== null
                            }
                            onClick={reloadList}
                            className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                        >
                            Listeyi Yenile
                        </button>
                    </div>
                )
            }

            {/* Loading state */}

            {
                isLoading && (
                    <div
                        role="status"
                        className="rounded-2xl border border-slate-200 bg-white p-12 text-center"
                    >
                        <p className="text-sm text-slate-500">
                            Ek hizmetler yükleniyor...
                        </p>
                    </div>
                )
            }

            {/* Listeleme hatası */}

            {
                errorMessage && (
                    <div
                        role="alert"
                        className="rounded-2xl border border-red-200 bg-red-50 p-6"
                    >
                        <p className="text-sm text-red-700">
                            {errorMessage}
                        </p>

                        <button
                            type="button"
                            onClick={reloadList}
                            className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
                        >
                            Tekrar Dene
                        </button>
                    </div>
                )
            }

            {/* Ek hizmet listesi */}

            {
                data && (
                    <div className="space-y-5">
                        <p
                            aria-live="polite"
                            className="text-sm text-slate-500"
                        >
                            Toplam{" "}
                            <strong className="text-slate-900">
                                {data.pagination.total}
                            </strong>{" "}
                            ek hizmet
                        </p>

                        <ExtraServiceList
                            extraServices={data.items}
                            hasActiveFilters={hasActiveFilters}
                            disabled={actionsDisabled}
                            onEdit={handleEdit}
                            onToggleStatus={
                                handleToggleStatus
                            }
                            onDelete={handleDeleteRequest}
                            onResetFilters={
                                handleResetFilters
                            }
                            onCreate={handleCreate}
                        />

                        <ExtraServicePagination
                            pagination={data.pagination}
                            disabled={actionsDisabled}
                            onPageChange={handlePageChange}
                        />
                    </div>
                )
            }

            {/* Silme onay dialogu */}

            {
                deleteTarget && (
                    <ExtraServiceDeleteConfirmationDialog
                        extraService={deleteTarget}
                        isDeleting={isMutating}
                        confirmDisabled={requiresReload}
                        errorMessage={deleteError}
                        onCancel={handleDeleteCancel}
                        onConfirm={handleDeleteConfirm}
                    />
                )
            }
        </main >
    );
}