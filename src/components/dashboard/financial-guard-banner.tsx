"use client";

import React from "react";
import { ShieldCheck, ArrowRight, Home, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useWedding } from "@/context/wedding-context";
import { formatRupiah } from "@/lib/utils";

export function FinancialGuardBanner() {
  const { wedding, budgetCategories = [], lifeGoals = [] } = useWedding();

  const targetBudget = wedding.targetBudget || 0;
  const currentSavings = wedding.currentSavings || 0;

  const receptionCeiling = Math.round(targetBudget * 0.7);
  const recommendedPostWeddingFund = Math.round(targetBudget * 0.3);

  const totalBudgetSpent = budgetCategories.reduce((acc, c) => acc + (c.spent || 0), 0);
  const totalLifeSavings = lifeGoals.reduce((acc, g) => acc + (g.currentAmount || 0), 0);

  const outerProgress =
    targetBudget > 0
      ? Math.min(
          1,
          Math.max(0, (totalBudgetSpent > 0 ? totalBudgetSpent : currentSavings) / (receptionCeiling || 1))
        )
      : 1;
  const outerArcRatio = targetBudget > 0 ? outerProgress * 0.7 : 0.7;

  const innerProgress =
    targetBudget > 0
      ? Math.min(
          1,
          Math.max(
            0,
            (totalLifeSavings > 0 ? totalLifeSavings : Math.max(0, currentSavings - totalBudgetSpent)) /
              (recommendedPostWeddingFund || 1)
          )
        )
      : 1;
  const innerArcRatio = targetBudget > 0 ? innerProgress * 0.3 : 0.3;

  const isHealthy = targetBudget === 0 ? true : totalBudgetSpent <= receptionCeiling;

  const outerCircumference = 2 * Math.PI * 38;
  const innerCircumference = 2 * Math.PI * 26;

  return (
    <section className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E6DFD3] shadow-editorial-sm flex flex-col justify-between gap-4">
      <div className="flex items-start gap-3.5 min-w-0">
        <div
          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
            isHealthy
              ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#166534]"
              : "bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]"
          }`}
        >
          {isHealthy ? (
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          ) : (
            <ShieldAlert className="w-5 h-5" aria-hidden="true" />
          )}
        </div>

        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm sm:text-base font-bold text-[#1C1917] font-serif">
              Proteksi Rasio 70/30
            </h2>
            <span
              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap ${
                isHealthy
                  ? "bg-[#ECFDF5] text-[#166534]"
                  : "bg-[#FEF3C7] text-[#92400E]"
              }`}
            >
              {targetBudget === 0
                ? "Panduan"
                : isHealthy
                ? "Sehat"
                : "Melebihi 70%"}
            </span>
          </div>

          <p className="text-xs text-[#57534E] leading-relaxed">
            {targetBudget > 0 ? (
              <>
                Plafon resepsi maksimal{" "}
                <strong className="text-[#1C1917] font-semibold font-mono tabular-nums">
                  {formatRupiah(receptionCeiling)}
                </strong>{" "}
                (70%) agar minimal{" "}
                <strong className="text-[#1C1917] font-semibold font-mono tabular-nums">
                  {formatRupiah(recommendedPostWeddingFund)}
                </strong>{" "}
                (30%) tetap aman untuk pasca-nikah.
              </>
            ) : (
              <>
                Batasi resepsi maksimal 70% modal agar minimal 30% tetap tersimpan untuk hunian, perabot, dan dana darurat pasca-nikah.
              </>
            )}
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row xl:flex-col items-start sm:items-center xl:items-stretch gap-4 pt-3 border-t border-[#E6DFD3]">
        <div className="flex items-center gap-4 w-full min-w-0">
          <div className="relative w-16 h-16 shrink-0 flex items-center justify-center" aria-hidden="true">
            <svg className="w-16 h-16 -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="38" fill="none" stroke="#F3EFE8" strokeWidth="8" />
              <circle
                cx="50"
                cy="50"
                r="38"
                fill="none"
                stroke={totalBudgetSpent > receptionCeiling && targetBudget > 0 ? "#991B1B" : "#1E3A5F"}
                strokeWidth="8"
                strokeDasharray={outerCircumference}
                strokeDashoffset={outerCircumference * (1 - outerArcRatio)}
                strokeLinecap="round"
                className="transition-[stroke-dashoffset] duration-500 ease-out"
              />
              <circle cx="50" cy="50" r="26" fill="none" stroke="#F3EFE8" strokeWidth="8" />
              <circle
                cx="50"
                cy="50"
                r="26"
                fill="none"
                stroke="#166534"
                strokeWidth="8"
                strokeDasharray={innerCircumference}
                strokeDashoffset={innerCircumference * (1 - innerArcRatio)}
                strokeLinecap="round"
                className="transition-[stroke-dashoffset] duration-500 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className="text-[11px] font-bold text-[#1C1917] font-mono tabular-nums">
                70/30
              </span>
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-2 text-xs">
            <div className="space-y-0.5">
              <span className="flex items-center gap-1.5 text-[#57534E] font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1E3A5F] shrink-0" aria-hidden="true" />
                Resepsi (Maks. 70%)
              </span>
              <span className="font-mono font-semibold text-[#1C1917] tabular-nums block break-words">
                {targetBudget > 0
                  ? `${formatRupiah(totalBudgetSpent)} / ${formatRupiah(receptionCeiling)}`
                  : "70% Target"}
              </span>
            </div>
            <div className="space-y-0.5">
              <span className="flex items-center gap-1.5 text-[#166534] font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-[#166534] shrink-0" aria-hidden="true" />
                Pasca-Nikah (Min. 30%)
              </span>
              <span className="font-mono font-semibold text-[#166534] tabular-nums block break-words">
                {targetBudget > 0
                  ? `${formatRupiah(totalLifeSavings)} / ${formatRupiah(recommendedPostWeddingFund)}`
                  : "30% Target"}
              </span>
            </div>
          </div>
        </div>

        <Link
          href="/post-wedding"
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#1C1917] font-semibold text-xs border border-[#D5CBB8] shrink-0 w-full sm:w-auto xl:w-full transition-colors whitespace-nowrap"
        >
          <Home className="w-4 h-4 text-[#8C3B2B] shrink-0" aria-hidden="true" />
          <span>Wishlist Rumah</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
