import type {
    AvailabilityState,
} from "@/lib/public-site/use-availability";

import PublicVehicleList from "./PublicVehicleList";

import AvailabilityErrorState from "./AvailabilityErrorState";

//Bileşenimizin dışarıdan alacağı bilgiler
type AvailabilityResultsProps = {
    state: AvailabilityState;
    selectedVehicleId: string | null;
    onSelect: (vehicleId: string) => void;
    onPageChange: (page: number) => void;
    onRetry: () => void;
};

export default function AvailabilityResults({
    state,
    selectedVehicleId,
    onSelect,
    onPageChange,
    onRetry,
}: AvailabilityResultsProps) {
    switch (state.status) {
        //Müşteri henüz geçerli bir kiralama sorgusu oluşturmadığında gösterilecek içerik
        case "idle":
            return (
                <section
                    role="status"
                    className="rounded-xl border border-slate-200 bg-white p-8 text-center"
                >
                    <h2 className="text-lg font-semibold text-slate-900">
                        Kiralama bilgilerinizi seçiniz
                    </h2>

                    <p className="mt-2 text-sm text-slate-600">
                        Müsait araçları görmek için alış ve iade
                        lokasyonlarını, tarihlerini ve saatlerini seçiniz.
                    </p>
                </section>
            );
        //Geçerli bir sorgu oluşturulduğunda, debounce süresi boyunca ve API isteği tamamlanana kadar bu durum gösterilecek
        case "loading":
            return (
                <section
                    role="status"
                    aria-busy="true"
                    className="rounded-xl border border-slate-200 bg-white p-8 text-center"
                >
                    <div
                        aria-hidden="true"
                        className="mx-auto mb-4 h-8 w-8 animate-spin
                            rounded-full border-4 border-slate-200
                            border-t-emerald-700
                            motion-reduce:animate-none"
                    />

                    <h2 className="text-lg font-semibold text-slate-900">
                        Müsait araçlar aranıyor
                    </h2>

                    <p className="mt-2 text-sm text-slate-600">
                        Lütfen bekleyiniz.
                    </p>
                </section>
            );

        case "error":
            return (
                <AvailabilityErrorState
                    error={state.error}
                    onRetry={onRetry}
                />
            );
        case "success":
            return (
                <div className="space-y-4">
                    <div className="flex justify-end">
                        <button
                            type="button"
                            onClick={onRetry}
                            className="rounded-lg border border-slate-300
                                bg-white px-4 py-2 text-sm font-medium
                                hover:bg-slate-100
                                focus-visible:outline-2
                                focus-visible:outline-offset-2
                                focus-visible:outline-emerald-700"
                        >
                            Sonuçları yenile
                        </button>
                    </div>

                    <PublicVehicleList
                        data={state.data}
                        selectedVehicleId={selectedVehicleId}
                        onSelect={onSelect}
                        onPageChange={onPageChange}
                    />
                </div>
            );
    }
}