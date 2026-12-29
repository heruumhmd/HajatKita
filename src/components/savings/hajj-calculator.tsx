"use client";

import React, { useId, useState, useMemo } from "react";
import { Plus } from "lucide-react";
import { formatRupiah, formatShortRupiah } from "@/lib/utils";
import { LifeSavingsCategory } from "@/types";

interface HajjCalculatorProps {
  onSetGoal: (category: LifeSavingsCategory, title: string, amount: number) => void;
}

export function HajjCalculator({ onSetGoal }: HajjCalculatorProps) {
  const [hajjType, setHajjType] = useState<"HAJI_REGULER" | "HAJI_PLUS" | "UMROH_DUO">("HAJI_REGULER");
  const [hajjPersons, setHajjPersons] = useState("2");
  const typeId = useId();
  const personsId = useId();

  const hajjCalculations = useMemo(() => {
    const rawPersons = parseInt(hajjPersons, 10);
    const persons = Number.isFinite(rawPersons) ? Math.max(1, rawPersons) : 1;
    let porsiPerPerson = 25000000;
    let totalEstPelunasanPerPerson = 55000000;

    if (hajjType === "HAJI_PLUS") {
      porsiPerPerson = 65000000;
      totalEstPelunasanPerPerson = 180000000;
    } else if (hajjType === "UMROH_DUO") {
      porsiPerPerson = 35000000;
      totalEstPelunasanPerPerson = 35000000;
    }

    const totalSetoranAwal = porsiPerPerson * persons;
    const totalEstBiaya = totalEstPelunasanPerPerson * persons;

    return {
      totalSetoranAwal,
      totalEstBiaya,
      porsiPerPerson,
      persons,
    };
  }, [hajjType, hajjPersons]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-6 space-y-4">
        <div>
          <label htmlFor={typeId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
            Jenis Ibadah ke Tanah Suci
          </label>
          <select
            id={typeId}
            value={hajjType}
            onChange={(e) => setHajjType(e.target.value as "HAJI_REGULER" | "HAJI_PLUS" | "UMROH_DUO")}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm font-medium text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
          >
            <option value="HAJI_REGULER">Haji Reguler Kemenag (Setoran Awal Rp 25 Jt)</option>
            <option value="HAJI_PLUS">Haji Khusus / Plus / Furoda</option>
            <option value="UMROH_DUO">Paket Umroh Honeymoon Berdua</option>
          </select>
        </div>

        <div>
          <label htmlFor={personsId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
            Jumlah Jamaah (Orang)
          </label>
          <input
            id={personsId}
            type="number"
            min="1"
            value={hajjPersons}
            onChange={(e) => setHajjPersons(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm font-mono font-semibold tabular-nums text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
          />
        </div>
      </div>

      <div className="lg:col-span-6 bg-[#FAF8F5] p-5 sm:p-6 rounded-2xl border border-[#E6DFD3] space-y-4">
        <span className="text-[11px] font-semibold uppercase tracking-widest text-[#855F22] block">
          Target Tabungan Porsi Haji / Umroh
        </span>

        <div className="space-y-2.5 text-xs divide-y divide-[#E6DFD3]">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FBF5E8] p-3 rounded-xl border-none">
            <span className="font-semibold text-[#1C1917]">
              Target Setoran Awal BPIH (Dapat Nomor Porsi)
            </span>
            <span className="font-bold font-mono tabular-nums text-[#8C3B2B] text-sm">
              {formatRupiah(hajjCalculations.totalSetoranAwal)}
            </span>
          </div>
          <div className="flex justify-between gap-3 py-1.5">
            <span className="text-[#57534E]">Estimasi Pelunasan H-Keberangkatan</span>
            <span className="font-semibold font-mono tabular-nums text-[#1C1917]">
              {formatRupiah(hajjCalculations.totalEstBiaya)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onSetGoal(
              "HAJI_UMROH",
              `Setoran Awal Porsi ${hajjType === "UMROH_DUO" ? "Umroh" : "Haji"} (${hajjCalculations.persons} Orang)`,
              Math.round(hajjCalculations.totalSetoranAwal)
            )
          }
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Jadikan Target Setoran Awal ({formatShortRupiah(hajjCalculations.totalSetoranAwal)})</span>
        </button>
      </div>
    </div>
  );
}
