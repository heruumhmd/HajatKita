"use client";

import React, { useId, useState, useMemo } from "react";
import { Plus } from "lucide-react";
import { formatRupiah, formatShortRupiah } from "@/lib/utils";
import { calculateEducationFund } from "@/lib/calculators";
import { LifeSavingsCategory } from "@/types";

interface EducationCalculatorProps {
  onSetGoal: (category: LifeSavingsCategory, title: string, amount: number) => void;
}

export function EducationCalculator({ onSetGoal }: EducationCalculatorProps) {
  const [eduTargetStage, setEduTargetStage] = useState<"PERSALINAN" | "SD" | "SMP" | "SMA" | "KULIAH">("SD");
  const [eduCurrentAge, setEduCurrentAge] = useState("0");
  const [eduInflationRate, setEduInflationRate] = useState("10");
  const [eduPresentCost, setEduPresentCost] = useState("35000000");
  const stageId = useId();
  const ageId = useId();
  const inflationId = useId();
  const costId = useId();

  const eduCalculations = useMemo(() => {
    const rawAge = parseInt(eduCurrentAge, 10);
    const currentAge = Number.isFinite(rawAge) && rawAge >= 0 ? rawAge : 0;
    const rawCost = parseFloat(eduPresentCost);
    const presentCost = Number.isFinite(rawCost) && rawCost >= 0 ? rawCost : 0;
    const rawInflation = parseFloat(eduInflationRate);
    const inflationPercent = Number.isFinite(rawInflation) && rawInflation >= 0 ? rawInflation : 10;

    let targetAge = 7;
    if (eduTargetStage === "PERSALINAN") targetAge = 1;
    if (eduTargetStage === "SD") targetAge = 7;
    if (eduTargetStage === "SMP") targetAge = 13;
    if (eduTargetStage === "SMA") targetAge = 16;
    if (eduTargetStage === "KULIAH") targetAge = 18;

    const stagePassed = currentAge >= targetAge;
    const yearsRemaining = Math.min(30, Math.max(1, targetAge - currentAge));
    const { futureCost, monthlySavingNeeded } = calculateEducationFund({
      currentCost: presentCost,
      yearsUntilNeeded: yearsRemaining,
      annualInflationPercent: inflationPercent,
    });

    return {
      presentCost,
      yearsRemaining,
      stagePassed,
      futureCost,
      monthlyNeeded: monthlySavingNeeded,
      inflationPercent: Math.min(50, inflationPercent),
      inflationCapped: inflationPercent > 50,
    };
  }, [eduCurrentAge, eduTargetStage, eduPresentCost, eduInflationRate]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-6 space-y-4">
        <div>
          <label htmlFor={stageId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
            Jenjang Pendidikan yang Dituju
          </label>
          <select
            id={stageId}
            value={eduTargetStage}
            onChange={(e) => setEduTargetStage(e.target.value as "PERSALINAN" | "SD" | "SMP" | "SMA" | "KULIAH")}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm font-medium text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
          >
            <option value="PERSALINAN">Persalinan &amp; Aqiqah (Tahun 1)</option>
            <option value="SD">Uang Pangkal SD (Usia 7 Tahun)</option>
            <option value="SMP">Uang Pangkal SMP (Usia 13 Tahun)</option>
            <option value="SMA">Uang Pangkal SMA (Usia 16 Tahun)</option>
            <option value="KULIAH">Kuliah S1 (Usia 18 Tahun)</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={ageId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Usia Anak Saat Ini (Tahun)
            </label>
            <input
              id={ageId}
              type="number"
              min="0"
              value={eduCurrentAge}
              onChange={(e) => setEduCurrentAge(e.target.value)}
              placeholder="0 jika belum lahir"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm font-mono font-semibold tabular-nums text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor={inflationId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Asumsi Inflasi Biaya (%/thn)
            </label>
            <input
              id={inflationId}
              type="number"
              min="0"
              max="50"
              step="0.5"
              value={eduInflationRate}
              onChange={(e) => setEduInflationRate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm font-mono font-semibold tabular-nums text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>
        </div>
        {eduCalculations.stagePassed ? (
          <p className="text-[11px] font-medium text-[#6B4B1B] bg-[#FBF5E8] rounded-xl px-3.5 py-2.5">
            Usia saat ini sudah melewati atau setara target jenjang ini; simulasi dihitung untuk 1 tahun ke depan.
          </p>
        ) : null}
        {eduCalculations.inflationCapped ? (
          <p className="text-[11px] font-medium text-[#6B4B1B] bg-[#FBF5E8] rounded-xl px-3.5 py-2.5">
            Asumsi inflasi dibatasi maksimal 50%/tahun agar proyeksi tetap realistis.
          </p>
        ) : null}

        <div>
          <label htmlFor={costId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
            Estimasi Biaya Jenjang Tersebut Saat Ini (Rp)
          </label>
          <input
            id={costId}
            type="number"
            min="0"
            value={eduPresentCost}
            onChange={(e) => setEduPresentCost(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm font-mono font-semibold tabular-nums text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
          />
          <span className="text-[11px] text-[#57534E] font-medium mt-1 block tabular-nums">
            = {formatRupiah(eduCalculations.presentCost)}
          </span>
        </div>
      </div>

      <div className="lg:col-span-6 bg-[#FAF8F5] p-5 sm:p-6 rounded-2xl border border-[#E6DFD3] space-y-4">
        <span className="text-[11px] font-semibold uppercase tracking-widest text-[#855F22] block">
          Estimasi Biaya Masa Depan (FV)
        </span>

        <div className="space-y-2.5 text-xs divide-y divide-[#E6DFD3]">
          <div className="flex justify-between gap-3 py-1.5">
            <span className="text-[#57534E]">Sisa Waktu Menabung</span>
            <span className="font-semibold text-[#1C1917] tabular-nums">{eduCalculations.yearsRemaining} Tahun</span>
          </div>
          <div className="flex justify-between gap-3 py-1.5">
            <span className="text-[#57534E]">Biaya Standar Hari Ini</span>
            <span className="font-semibold font-mono tabular-nums text-[#1C1917]">
              {formatRupiah(eduCalculations.presentCost)}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FBF5E8] p-3 rounded-xl border-none">
            <span className="font-semibold text-[#1C1917]">
              Total Biaya Masa Depan (Inflasi {eduCalculations.inflationPercent}%)
            </span>
            <span className="font-bold font-mono tabular-nums text-[#8C3B2B] text-sm">
              {formatRupiah(eduCalculations.futureCost)}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F3EFE8] p-3 rounded-xl border-none">
            <span className="font-semibold text-[#1C1917]">Rekomendasi Nabung Bulanan</span>
            <span className="font-bold font-mono tabular-nums text-[#1C1917] text-sm">
              {formatRupiah(eduCalculations.monthlyNeeded)} / bulan
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onSetGoal(
              "PENDIDIKAN_ANAK",
              `Dana Pendidikan (${eduTargetStage})`,
              Math.round(eduCalculations.futureCost)
            )
          }
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Jadikan Target Tabungan ({formatShortRupiah(eduCalculations.futureCost)})</span>
        </button>
      </div>
    </div>
  );
}
