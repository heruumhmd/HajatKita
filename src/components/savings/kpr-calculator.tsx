"use client";

import React, { useId, useState, useMemo } from "react";
import { Plus } from "lucide-react";
import { formatRupiah, formatShortRupiah } from "@/lib/utils";
import { calculateKpr } from "@/lib/calculators";
import { LifeSavingsCategory } from "@/types";

interface KprCalculatorProps {
  onSetGoal: (category: LifeSavingsCategory, title: string, amount: number) => void;
}

export function KprCalculator({ onSetGoal }: KprCalculatorProps) {
  const [kprHomePrice, setKprHomePrice] = useState("650000000");
  const [kprDpPercent, setKprDpPercent] = useState("15");
  const [kprTenor, setKprTenor] = useState("15");
  const [kprInterestRate, setKprInterestRate] = useState("7.25");
  const [kprJointIncome, setKprJointIncome] = useState("18000000");
  const priceId = useId();
  const dpId = useId();
  const tenorId = useId();
  const rateId = useId();
  const incomeId = useId();

  const kprCalculations = useMemo(() => {
    const rawPrice = parseFloat(kprHomePrice);
    const price = Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : 0;
    const rawDp = parseFloat(kprDpPercent);
    const dpPercent = Number.isFinite(rawDp) ? Math.max(0, Math.min(100, rawDp)) : 0;
    const rawTenor = parseInt(kprTenor, 10);
    const tenor = Number.isFinite(rawTenor) && rawTenor > 0 ? rawTenor : 15;
    const rawRate = parseFloat(kprInterestRate);
    const rate = Number.isFinite(rawRate) && rawRate >= 0 ? rawRate : 7.25;
    const rawIncome = parseFloat(kprJointIncome);
    const income = Number.isFinite(rawIncome) && rawIncome > 0 ? rawIncome : 0;

    const result = calculateKpr({
      propertyPrice: price,
      downPaymentPercent: dpPercent,
      tenorYears: tenor,
      annualInterestRatePercent: rate,
      monthlyIncome: income,
    });
    const estimatedExtraFees = Math.round(result.loanAmount * 0.055);
    const totalCashNeededForDP = result.downPaymentAmount + estimatedExtraFees;
    const dsrStatus: "BELUM_DIISI" | "SEHAT" | "WASPADA" | "BERBAHAYA" =
      result.healthStatus === "RISIKO" ? "BERBAHAYA" : result.healthStatus;

    return {
      price,
      dpNominal: result.downPaymentAmount,
      estimatedExtraFees,
      totalCashNeededForDP,
      loanPrincipal: result.loanAmount,
      monthlyInstallment: result.monthlyInstallment,
      dsr: result.dsrPercent.toFixed(1),
      dsrStatus,
    };
  }, [kprHomePrice, kprDpPercent, kprTenor, kprInterestRate, kprJointIncome]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-6 space-y-4">
        <div>
          <label htmlFor={priceId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
            Estimasi Harga Properti Rumah (Rp)
          </label>
          <input
            id={priceId}
            type="number"
            min="0"
            value={kprHomePrice}
            onChange={(e) => setKprHomePrice(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm font-mono font-semibold tabular-nums text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
          />
          <span className="text-[11px] text-[#57534E] font-medium mt-1 block tabular-nums">
            = {formatRupiah(kprCalculations.price)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={dpId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Target Uang Muka (DP %)
            </label>
            <input
              id={dpId}
              type="number"
              min="0"
              max="100"
              value={kprDpPercent}
              onChange={(e) => setKprDpPercent(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm font-mono font-semibold tabular-nums text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor={tenorId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Tenor Pinjaman (Tahun)
            </label>
            <select
              id={tenorId}
              value={kprTenor}
              onChange={(e) => setKprTenor(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm font-medium text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            >
              <option value="5">5 Tahun (60 Bln)</option>
              <option value="10">10 Tahun (120 Bln)</option>
              <option value="15">15 Tahun (180 Bln)</option>
              <option value="20">20 Tahun (240 Bln)</option>
              <option value="25">25 Tahun (300 Bln)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={rateId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Suku Bunga / Margin (%/tahun)
            </label>
            <input
              id={rateId}
              type="number"
              min="0"
              max="100"
              step="0.05"
              value={kprInterestRate}
              onChange={(e) => setKprInterestRate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm font-mono font-semibold tabular-nums text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor={incomeId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Total Gaji Berdua (Joint Income)
            </label>
            <input
              id={incomeId}
              type="number"
              min="0"
              value={kprJointIncome}
              onChange={(e) => setKprJointIncome(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm font-mono font-semibold tabular-nums text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="lg:col-span-6 bg-[#FAF8F5] p-5 sm:p-6 rounded-2xl border border-[#E6DFD3] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-[#855F22]">
            Hasil Simulasi KPR
          </span>
          <span
            className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
              kprCalculations.dsrStatus === "SEHAT"
                ? "bg-[#ECFDF5] text-[#166534]"
                : kprCalculations.dsrStatus === "WASPADA"
                ? "bg-[#FBF5E8] text-[#855F22]"
                : kprCalculations.dsrStatus === "BELUM_DIISI"
                ? "bg-[#F3EFE8] text-[#57534E]"
                : "bg-[#FEF2F2] text-[#991B1B]"
            }`}
          >
            {kprCalculations.dsrStatus === "BELUM_DIISI"
              ? "Isi Gaji Berdua"
              : `DSR ${kprCalculations.dsr}% (${kprCalculations.dsrStatus})`}
          </span>
        </div>

        <div className="space-y-2.5 divide-y divide-[#E6DFD3] text-xs">
          <div className="flex justify-between gap-3 py-1.5">
            <span className="text-[#57534E]">Nominal Uang Muka (DP Murni)</span>
            <span className="font-semibold font-mono tabular-nums text-[#1C1917]">
              {formatRupiah(kprCalculations.dpNominal)}
            </span>
          </div>
          <div className="flex justify-between gap-3 py-1.5">
            <span className="text-[#57534E]">Est. BPHTB, AJB, Notaris &amp; Provisi (5.5%)</span>
            <span className="font-semibold font-mono tabular-nums text-[#1C1917]">
              {formatRupiah(kprCalculations.estimatedExtraFees)}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FBF5E8] p-3 rounded-xl border-none">
            <span className="font-semibold text-[#1C1917]">
              Total Cash Wajib Ditabung (DP + Biaya)
            </span>
            <span className="font-bold font-mono tabular-nums text-[#8C3B2B] text-sm">
              {formatRupiah(kprCalculations.totalCashNeededForDP)}
            </span>
          </div>
          <div className="flex justify-between gap-3 py-1.5">
            <span className="text-[#57534E]">Plafon Pinjaman Bank</span>
            <span className="font-semibold font-mono tabular-nums text-[#1C1917]">
              {formatRupiah(kprCalculations.loanPrincipal)}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F3EFE8] p-3 rounded-xl border-none">
            <span className="font-semibold text-[#1C1917]">Estimasi Cicilan per Bulan</span>
            <span className="font-bold font-mono tabular-nums text-[#1C1917] text-sm">
              {formatRupiah(kprCalculations.monthlyInstallment)} / bulan
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onSetGoal(
              "RUMAH_KPR",
              `DP Rumah Pertama & Biaya KPR (${kprTenor} Thn)`,
              Math.round(kprCalculations.totalCashNeededForDP)
            )
          }
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Jadikan Target Tabungan ({formatShortRupiah(kprCalculations.totalCashNeededForDP)})</span>
        </button>
      </div>
    </div>
  );
}
