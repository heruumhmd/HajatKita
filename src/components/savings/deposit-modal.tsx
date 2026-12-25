"use client";

import React, { useState, useEffect, useId } from "react";
import { LifeSavingsGoal } from "@/types";
import { formatShortRupiah } from "@/lib/utils";
import { showToastWarning } from "@/lib/swal";
import { Modal } from "@/components/ui/modal";

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

interface DepositModalProps {
  isOpen: boolean;
  targetGoal: LifeSavingsGoal | null;
  defaultContributor?: "GROOM" | "BRIDE" | "BOTH";
  onClose: () => void;
  onSubmit: (
    amount: number,
    date: string,
    contributor: "GROOM" | "BRIDE" | "BOTH",
    notes?: string
  ) => void;
}

export function DepositModal({
  isOpen,
  targetGoal,
  defaultContributor = "BOTH",
  onClose,
  onSubmit,
}: DepositModalProps) {
  const [depositAmount, setDepositAmount] = useState("");
  const [depositDate, setDepositDate] = useState(getLocalTodayIso);
  const [depositContributor, setDepositContributor] = useState<"GROOM" | "BRIDE" | "BOTH">(
    defaultContributor
  );
  const [depositNotes, setDepositNotes] = useState("");

  const formId = useId();
  const amountId = useId();
  const contributorId = useId();
  const dateId = useId();
  const notesId = useId();

  useEffect(() => {
    if (isOpen) {
      setDepositAmount("");
      setDepositDate(getLocalTodayIso());
      setDepositContributor(defaultContributor);
      setDepositNotes("");
    }
  }, [isOpen, defaultContributor]);

  if (!targetGoal) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseFloat(depositAmount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      showToastWarning("Nominal setoran harus berupa angka valid lebih dari Rp 0.");
      return;
    }

    onSubmit(
      amountNum,
      depositDate || getLocalTodayIso(),
      depositContributor,
      depositNotes.trim() || undefined
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={targetGoal.title}
      description="Catat setoran baru untuk menambah progres tabungan impian ini."
      maxWidthClass="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D5CBB8] text-[#57534E] text-sm font-semibold hover:bg-[#F3EFE8] transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            form={formId}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white text-sm font-semibold transition-colors"
          >
            Konfirmasi Setoran
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor={amountId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
            Nominal Setoran (Rp)
          </label>
          <input
            id={amountId}
            type="number"
            min={1}
            step={1}
            required
            value={depositAmount}
            onChange={(e) => setDepositAmount(e.target.value)}
            placeholder="Contoh: 2000000"
            className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] font-mono font-bold tabular-nums text-base text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {[500000, 1000000, 2500000, 5000000, 10000000].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setDepositAmount((prev) => String((Number(prev) || 0) + val))}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#F3EFE8] hover:bg-[#F8ECE9] text-xs font-mono font-semibold tabular-nums text-[#1C1917] hover:text-[#8C3B2B] transition-colors"
              >
                +{formatShortRupiah(val)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor={contributorId}
              className="block text-xs font-semibold text-[#1C1917] mb-1.5"
            >
              Penyetor Dana
            </label>
            <select
              id={contributorId}
              value={depositContributor}
              onChange={(e) =>
                setDepositContributor(e.target.value as "GROOM" | "BRIDE" | "BOTH")
              }
              className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm font-medium text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            >
              <option value="GROOM">Calon Suami</option>
              <option value="BRIDE">Calon Istri</option>
              <option value="BOTH">Tabungan Bersama</option>
            </select>
          </div>

          <div>
            <label htmlFor={dateId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Tanggal Setor
            </label>
            <input
              id={dateId}
              type="date"
              value={depositDate}
              onChange={(e) => setDepositDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm font-medium text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor={notesId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
            Keterangan / Sumber Dana
          </label>
          <input
            id={notesId}
            type="text"
            value={depositNotes}
            onChange={(e) => setDepositNotes(e.target.value)}
            placeholder="Misal: Gaji bulanan, bonus proyek"
            className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
          />
        </div>
      </form>
    </Modal>
  );
}
