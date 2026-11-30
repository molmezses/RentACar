import type { ReactNode } from "react";
import Link from "next/link";

import type { VehicleSummary } from "@/types/vehicle";
import TenantNavIcon from "@/app/tenant/tenant-nav-icon";
import DashboardIcon from "./DashboardIcon";
import FleetSummaryRetry from "./FleetSummaryRetry";

type FleetStatCardProps = {
  label: string;
  value: number;
  icon: ReactNode;
  iconClassName: string;
};

function FleetStatCard({
  label,
  value,
  icon,
  iconClassName,
}: FleetStatCardProps) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 p-4">
      <dt className="flex items-center gap-4 text-sm font-medium text-slate-500">
        <span
          aria-hidden="true"
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconClassName}`}
        >
          {icon}
        </span>

        <span className="min-w-0">{label}</span>
      </dt>

      <dd className="-mt-3 ml-[60px] break-words text-2xl font-bold tabular-nums text-[#172e26]">
        {value}
      </dd>
    </div>
  );
}

type FleetSummaryProps = {
  summary: VehicleSummary | null;
};

export default function FleetSummary({
  summary,
}: FleetSummaryProps) {
  // API hata durumu
  if (summary === null) {
    return (
      <section
        aria-labelledby="fleet-summary-heading"
        className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm"
      >
        <h2
          id="fleet-summary-heading"
          className="text-base font-semibold text-[#172e26]"
        >
          Filo Özeti
        </h2>

        <div className="mt-5 flex flex-col gap-4 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div role="alert">
            <p className="text-sm font-semibold text-amber-900">
              Filo bilgileri alınamadı.
            </p>

            <p className="mt-1 text-sm text-amber-800">
              Araç sayılarına şu anda ulaşılamıyor.
              Lütfen tekrar deneyin.
            </p>
          </div>

          <FleetSummaryRetry />
        </div>
      </section>
    );
  }

  // Boş filo kontrolü
  const isEmpty = summary.totalVehicles === 0;

  return (
    <section
      aria-labelledby="fleet-summary-heading"
      className="@container rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm"
    >
      <div className="mb-5">
        <h2
          id="fleet-summary-heading"
          className="text-base font-semibold text-[#172e26]"
        >
          Filo Özeti
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Filonuzun güncel araç durumları.
        </p>
      </div>

      <dl className="grid gap-4 @min-[640px]:grid-cols-3">
        <FleetStatCard
          label="Toplam Araç"
          value={summary.totalVehicles}
          icon={<TenantNavIcon name="car" />}
          iconClassName="bg-slate-100 text-slate-600"
        />

        <FleetStatCard
          label="Aktif Araç"
          value={summary.activeVehicles}
          icon={<DashboardIcon name="check" />}
          iconClassName="bg-emerald-50 text-emerald-700"
        />

        <FleetStatCard
          label="Pasif Araç"
          value={summary.inactiveVehicles}
          icon={<DashboardIcon name="pause" />}
          iconClassName="bg-rose-50 text-rose-700"
        />
      </dl>

      {/* Boş filo görünümü */}
      {isEmpty && (
        <div className="mt-5 flex flex-col gap-4 rounded-xl border border-slate-200 bg-[#f6f8f7] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#172e26]">
              Henüz aracınız bulunmuyor
            </h3>

            <p className="mt-1 text-sm leading-6 text-slate-500">
              İlk aracınızı ekleyerek filonuzu oluşturmaya başlayın.
            </p>
          </div>

          <Link
            href="/tenant/vehicles/new"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#285344] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1e4035] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
          >
            <DashboardIcon name="plus" className="h-4 w-4" />
            Araç Ekle
          </Link>
        </div>
      )}

      <p className="mt-4 text-xs leading-5 text-slate-500">
        Filo durumu, araçların kiralamaya müsait olduğunu göstermez.
      </p>
    </section>
  );
}