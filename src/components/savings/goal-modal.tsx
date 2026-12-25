"use client";

import React, { useState, useEffect, useId, useRef } from "react";
import { LifeSavingsGoal, LifeSavingsCategory } from "@/types";
import { formatRupiah } from "@/lib/utils";
import { showToastWarning } from "@/lib/swal";
import { Modal } from "@/components/ui/modal";

interface GoalModalProps {
  isOpen: boolean;
  editingGoal: LifeSavingsGoal | null;
  categoryMeta: Record<LifeSavingsCategory, { label: string; defaultInstrument: string }>;
  initialCategory?: LifeSavingsCategory;
  initialTitle?: string;
  initialTarget?: number;
  onClose: () => void;
  onSave: (goalData: {
    title: string;
    category: LifeSavingsCategory;
    targetAmount: number;
    targetDate?: string;
    monthlyCommitment?: number;
    instrument?: string;
    priority: "HIGH" | "MEDIUM" | "LOW";
    notes?: string;
  }) => void;
}

export function GoalModal({
  isOpen,
  editingGoal,
  categoryMeta,
  initialCategory = "RUMAH_KPR",
  initialTitle = "",
  initialTarget,
  onClose,
  onSave,
}: GoalModalProps) {
  const [goalTitle, setGoalTitle] = useState("");
  const [goalCategory, setGoalCategory] = useState<LifeSavingsCategory>("RUMAH_KPR");
  const [goalTargetAmount, setGoalTargetAmount] = useState("");
  const [goalTargetDate, setGoalTargetDate] = useState("");
  const [goalMonthlyCommitment, setGoalMonthlyCommitment] = useState("");
  const [goalInstrument, setGoalInstrument] = useState("");
  const [goalPriority, setGoalPriority] = useState<"HIGH" | "MEDIUM" | "LOW">("HIGH");
  const [goalNotes, setGoalNotes] = useState("");
  const instrumentEditedRef = useRef(false);

  const formId = useId();
  const catId = useId();
  const titleId = useId();
  const targetId = useId();
  const monthlyId = useId();
  const dateId = useId();
  const priorityId = useId();
  const instrumentId = useId();
  const notesId = useId();

  useEffect(() => {
    if (editingGoal) {
      setGoalTitle(editingGoal.title);
      setGoalCategory(editingGoal.category);
      setGoalTargetAmount(String(editingGoal.targetAmount));
      setGoalTargetDate(editingGoal.targetDate || "");
      setGoalMonthlyCommitment(
        editingGoal.monthlyCommitment ? String(editingGoal.monthlyCommitment) : ""
      );
      setGoalInstrument(
        editingGoal.instrument || categoryMeta[editingGoal.category]?.defaultInstrument || ""
      );
      instrumentEditedRef.current = Boolean(
        editingGoal.instrument &&
          editingGoal.instrument !== categoryMeta[editingGoal.category]?.defaultInstrument
      );
      setGoalPriority(editingGoal.priority);
      setGoalNotes(editingGoal.notes || "");
    } else {
      setGoalTitle(initialTitle || "");
      setGoalCategory(initialCategory);
      setGoalTargetAmount(initialTarget ? String(initialTarget) : "");
      setGoalTargetDate("");
      setGoalMonthlyCommitment("");
      setGoalInstrument(categoryMeta[initialCategory]?.defaultInstrument || "");
      instrumentEditedRef.current = false;
      setGoalPriority("HIGH");
      setGoalNotes("");
    }
  }, [editingGoal, initialCategory, initialTitle, initialTarget, categoryMeta, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = goalTitle.trim();
    if (!cleanTitle) {
      showToastWarning("Judul target impian wajib diisi.");
      return;
    }

    const targetNum = parseFloat(goalTargetAmount);
    if (!Number.isFinite(targetNum) || targetNum < 1) {
      showToastWarning("Target nominal harus lebih dari Rp 0.");
      return;
    }
    const monthlyNum = goalMonthlyCommitment.trim() === "" ? 0 : parseFloat(goalMonthlyCommitment);
    if (!Number.isFinite(monthlyNum) || monthlyNum < 0) {
      showToastWarning("Komitmen tabungan bulanan tidak boleh negatif.");
      return;
    }

    onSave({
      title: cleanTitle,
      category: goalCategory,
      targetAmount: Math.round(targetNum),
      targetDate: goalTargetDate || undefined,
      monthlyCommitment: monthlyNum > 0 ? Math.round(monthlyNum) : undefined,
      instrument: goalInstrument.trim() || categoryMeta[goalCategory]?.defaultInstrument,
      priority: goalPriority,
      notes: goalNotes.trim() || undefined,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingGoal ? "Edit Target Impian" : "Tambah Target Impian Baru"}
      description="Tentukan nominal, target waktu, dan instrumen penyimpanan bersama."
      maxWidthClass="max-w-lg"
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
            {editingGoal ? "Simpan Perubahan" : "Buat Impian"}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor={catId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
            Kategori Impian
          </label>
          <select
            id={catId}
            value={goalCategory}
            onChange={(e) => {
              const c = e.target.value as LifeSavingsCategory;
              setGoalCategory(c);
              if (!instrumentEditedRef.current || !goalInstrument.trim()) {
                setGoalInstrument(categoryMeta[c]?.defaultInstrument || "");
                instrumentEditedRef.current = false;
              }
            }}
            className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm font-medium text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
          >
            {(Object.keys(categoryMeta) as LifeSavingsCategory[]).map((catKey) => (
              <option key={catKey} value={catKey}>
                {categoryMeta[catKey].label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={titleId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
            Judul / Nama Impian
          </label>
          <input
            id={titleId}
            type="text"
            required
            value={goalTitle}
            onChange={(e) => setGoalTitle(e.target.value)}
            placeholder="Misal: DP KPR Rumah Pertama di BSD"
            className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm font-medium text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor={targetId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Target Nominal (Rp)
            </label>
            <input
              id={targetId}
              type="number"
              min="1"
              required
              value={goalTargetAmount}
              onChange={(e) => setGoalTargetAmount(e.target.value)}
              placeholder="120000000"
              className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] font-mono font-bold tabular-nums text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
            {parseFloat(goalTargetAmount) > 0 ? (
              <span className="text-[11px] text-[#57534E] mt-1 block tabular-nums">
                = {formatRupiah(parseFloat(goalTargetAmount))}
              </span>
            ) : null}
          </div>

          <div>
            <label htmlFor={monthlyId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Komitmen Nabung / Bln (Rp)
            </label>
            <input
              id={monthlyId}
              type="number"
              min="0"
              value={goalMonthlyCommitment}
              onChange={(e) => setGoalMonthlyCommitment(e.target.value)}
              placeholder="3000000"
              className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] font-mono font-bold tabular-nums text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor={dateId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Target Tanggal Tercapai
            </label>
            <input
              id={dateId}
              type="date"
              value={goalTargetDate}
              onChange={(e) => setGoalTargetDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor={priorityId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Tingkat Prioritas
            </label>
            <select
              id={priorityId}
              value={goalPriority}
              onChange={(e) => setGoalPriority(e.target.value as "HIGH" | "MEDIUM" | "LOW")}
              className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            >
              <option value="HIGH">Tinggi (Utama)</option>
              <option value="MEDIUM">Sedang (Penting)</option>
              <option value="LOW">Rendah (Fleksibel)</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor={instrumentId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
            Wadah / Rekening Instrumen
          </label>
          <input
            id={instrumentId}
            type="text"
            value={goalInstrument}
            onChange={(e) => setGoalInstrument(e.target.value)}
            placeholder="Misal: Reksadana, Emas, Tabungan Syariah"
            className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor={notesId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
            Catatan Tambahan (Opsional)
          </label>
          <textarea
            id={notesId}
            rows={2}
            value={goalNotes}
            onChange={(e) => setGoalNotes(e.target.value)}
            placeholder="Rencana strategi atau detail spesifik..."
            className="w-full px-3 py-2.5 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none resize-none"
          />
        </div>
      </form>
    </Modal>
  );
}
