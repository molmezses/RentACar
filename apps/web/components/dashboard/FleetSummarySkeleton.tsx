export default function FleetSummarySkeleton() {
    return (
        <section
            aria-labelledby="fleet-summary-loading-heading"
            aria-busy="true"
            className="@container rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm"
        >
            <div className="mb-5">
                <h2
                    id="fleet-summary-loading-heading"
                    className="text-base font-semibold text-[#172e26]"
                >
                    Filo Özeti
                </h2>

                <p role="status" className="mt-1 text-sm text-slate-500">
                    Filo bilgileri yükleniyor...
                </p>
            </div>

            <div
                aria-hidden="true"
                className="grid gap-4 motion-safe:animate-pulse @min-[640px]:grid-cols-3"
            >
                {[0, 1, 2].map((item) => (
                    <div
                        key={item}
                        className="flex items-center gap-4 rounded-xl border border-slate-200 p-4"
                    >
                        <div className="h-11 w-11 shrink-0 rounded-xl bg-slate-200" />

                        <div className="min-w-0 flex-1 space-y-2">
                            <div className="h-4 w-24 max-w-full rounded bg-slate-200" />
                            <div className="h-8 w-10 rounded bg-slate-200" />
                        </div>
                    </div>
                ))}
            </div>

            <p className="mt-4 text-xs leading-5 text-slate-500">
                Filo durumu, araçların kiralamaya müsait olduğunu göstermez.
            </p>
        </section>
    );
}