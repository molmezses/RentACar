import Link from "next/link";
import TenantNavIcon from "@/app/tenant/tenant-nav-icon";
import DashboardIcon from "./DashboardIcon";

export default function DashboardManagementCards() {
    return (
        <section className="@container">
            <div className="grid gap-5 @min-[640px]:grid-cols-2 @min-[960px]:grid-cols-3">
                {/* Araç Yönetimi */}
                <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
                    <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                        <TenantNavIcon name="car" />
                    </div>

                    <h2 className="text-base font-semibold">
                        Araç Yönetimi
                    </h2>

                    <p className="mt-2 text-sm leading-6 text-slate-500">
                        Filonuzdaki araçları görüntüleyin ve yönetin.
                    </p>

                    <div className="mt-auto pt-5">
                        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-4">
                            <Link
                                href="/tenant/vehicles"
                                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-center text-xs font-medium text-[#285344] transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                            >
                                Araçlar
                                <DashboardIcon
                                    name="arrow-right"
                                    className="h-4 w-4"
                                />
                            </Link>

                            <Link
                                href="/tenant/vehicles/new"
                                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#285344] bg-[#285344] px-3 py-2.5 text-center text-xs font-medium text-white transition-colors hover:bg-[#1e4035] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                            >
                                <DashboardIcon
                                    name="plus"
                                    className="h-4 w-4"
                                />
                                Araç Ekle
                            </Link>
                        </div>
                    </div>
                </div>

                {/* Rezervasyonlar */}
                <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
                    <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                        <TenantNavIcon name="calendar" />
                    </div>

                    <h2 className="text-base font-semibold">
                        Rezervasyonlar
                    </h2>

                    <p className="mt-2 text-sm leading-6 text-slate-500">
                        Kiralama taleplerini ve rezervasyonları takip edin.
                    </p>

                    <div className="mt-auto pt-5">
                        <span className="inline-flex rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
                            Yakında
                        </span>
                    </div>
                </div>

                {/* Müşteriler */}
                <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
                    <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                        <TenantNavIcon name="users" />
                    </div>

                    <h2 className="text-base font-semibold">
                        Müşteriler
                    </h2>

                    <p className="mt-2 text-sm leading-6 text-slate-500">
                        Müşteri kayıtlarını ve kiralama geçmişini yönetin.
                    </p>

                    <div className="mt-auto pt-5">
                        <span className="inline-flex rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
                            Yakında
                        </span>
                    </div>
                </div>
            </div>
        </section>
    );
}