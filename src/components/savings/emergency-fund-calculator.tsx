"use client";

import React, { useId, useState, useMemo } from "react";
import { Info, Plus } from "lucide-react";
import { formatRupiah, formatShortRupiah } from "@/lib/utils";
import { LifeSavingsCategory } from "@/types";

interface EmergencyFundCalculatorProps {
  onSetGoal: (category: LifeSavingsCategory, title: string, amount: number) => void;
}

export function EmergencyFundCalculator({ onSetGoal }: EmergencyFundCalculatorProps) {
  const [emgMonthlyExpense, setEmgMonthlyExpense] = useState("8500000");
  const [emgMultiplier, setEmgMultiplier] = useState("6");
  const expenseId = useId();
  const multiplierId = useId();

  const emgCalculations = useMemo(() => {
    const monthly = Math.max(0, parseFloat(emgMonthlyExpense) || 0);
    const multiplier = Math.max(1, parseInt(emgMultiplier, 10) || 6);
    const totalTargetEmergency = monthly * multiplier;
    return {
      totalTargetEmergency,
      monthly,
      multiplier,
    };
  }, [emgMonthlyExpense, emgMultiplier]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-6 space-y-4">
        <div>
          <label htmlFor={expenseId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
            Pengeluaran Rutin Bulanan Keluarga (Rp)
          </label>
          <input
            id={expenseId}
            type="number"
            min="0"
            value={emgMonthlyExpense}
            onChange={(e) => setEmgMonthlyExpense(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm font-mono font-semibold tabular-nums text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
          />
          <span className="text-[11px] text-[#57534E] font-medium mt-1 block tabular-nums">
            = {formatRupiah(emgCalculations.monthly)}
          </span>
        </div>

        <div>
          <label htmlFor={multiplierId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
            Faktor Pengali Dana Darurat
          </label>
          <select
            id={multiplierId}
            value={emgMultiplier}
            onChange={(e) => setEmgMultiplier(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm font-medium text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
          >
            <option value="3">3 Bulan (Pasangan baru, belum punya anak, 2 income)</option>
            <option value="6">6 Bulan (Standar ideal pasangan berkeluarga)</option>
            <option value="9">9 Bulan (1 anak, income tunggal)</option>
            <option value="12">12 Bulan (Pekerja lepas / freelancer / wirausaha)</option>
          </select>
        </div>
      </div>

      <div className="lg:col-span-6 bg-[#FAF8F5] p-5 sm:p-6 rounded-2xl border border-[#E6DFD3] space-y-4">
        <span className="text-[11px] font-semibold uppercase tracking-widest text-[#855F22] block">
          Target Dana Darurat Ideal
        </span>

        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FBF5E8] p-3 rounded-xl">
            <span className="font-semibold text-[#1C1917]">
              Total Dana Darurat ({emgCalculations.multiplier}x Pengeluaran)
            </span>
            <span className="font-bold font-mono tabular-nums text-[#8C3B2B] text-base">
              {formatRupiah(emgCalculations.totalTargetEmergency)}
            </span>
          </div>
          <div className="flex items-start gap-2 rounded-xl bg-[#F3EFE8] p-3 text-[11px] text-[#57534E] leading-relaxed">
            <Info className="w-4 h-4 text-[#855F22] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Disarankan menyimpan 20% di rekening operasional dan 80% di Reksadana Pasar Uang (RDPU) yang likuid tanpa biaya penarikan.
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onSetGoal(
              "DANA_DARURAT",
              `Dana Darurat Keluarga (${emgCalculations.multiplier} Bulan)`,
              Math.round(emgCalculations.totalTargetEmergency)
            )
          }
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Jadikan Target Dana Darurat ({formatShortRupiah(emgCalculations.totalTargetEmergency)})</span>
        </button>
      </div>
    </div>
  );
}
