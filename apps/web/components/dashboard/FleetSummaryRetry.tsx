"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

import DashboardIcon from "./DashboardIcon";

export default function FleetSummaryRetry() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleRetry() {
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={handleRetry}
      disabled={isPending}
      aria-busy={isPending}
      className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-[#172e26] transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
    >
      <DashboardIcon
        name="refresh"
        className={`h-4 w-4 ${
          isPending ? "motion-safe:animate-spin" : ""
        }`}
      />

      {isPending ? "Yenileniyor..." : "Tekrar Dene"}
    </button>
  );
}