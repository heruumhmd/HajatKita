"use client";

import React, { useId, useRef, useState } from "react";
import { Wallet, Plus, TrendingUp, CheckCircle2, Trash2, Edit2 } from "lucide-react";
import { formatRupiah, formatShortRupiah } from "@/lib/utils";
import { useWedding } from "@/context/wedding-context";
import { showToastSuccess, showToastWarning, showConfirmDialog } from "@/lib/swal";
import { Modal } from "@/components/ui/modal";

const EDITORIAL_DONUT_PALETTE = [
  "#8C3B2B",
  "#1E3A5F",
  "#855F22",
  "#166534",
  "#57534E",
];

const formatDefaultContributorLabel = (src: string) =>
  src.startsWith("Tabungan ") ? src : `Tabungan ${src}`;

export function SavingDonutCard() {
  const {
    wedding,
    savingContributions,
    addSavingContribution,
    editSavingContribution,
    deleteSavingContribution,
    requireAuth,
  } = useWedding();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | number | null>(null);
  const [depositAmount, setDepositAmount] = useState("");
  const [contributor, setContributor] = useState("Calon Suami");
  const [customLabel, setCustomLabel] = useState("");
  const isSubmittingRef = useRef(false);

  const contributorId = useId();
  const labelId = useId();
  const amountId = useId();

  const target = wedding.targetBudget && wedding.targetBudget > 0 ? wedding.targetBudget : 0;
  const totalCollected = savingContributions.reduce((acc, curr) => acc + curr.amount, 0);
  const remaining = target > 0 ? Math.max(0, target - totalCollected) : 0;
  const rawPct = target > 0 ? Math.min(100, (totalCollected / target) * 100) : 0;
  const percentage = target > 0 ? ((totalCollected / target) * 100).toFixed(1) : "0.0";

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const totalForChart = target > 0 ? Math.max(target, totalCollected) : Math.max(totalCollected, 1);

  let cumulativeOffset = 0;
  const segments = savingContributions.map((item, idx) => {
    const fraction = Math.max(0, item.amount) / totalForChart;
    const dashLength = fraction * circumference;
    const offset = -cumulativeOffset;
    cumulativeOffset += dashLength;
    return {
      key: item.id || `${item.label}-${idx}`,
      label: item.label,
      color: EDITORIAL_DONUT_PALETTE[idx % EDITORIAL_DONUT_PALETTE.length],
      dashLength,
      offset,
    };
  });

  const handleOpenAdd = () => {
    if (!requireAuth()) return;
    setEditingId(null);
    setDepositAmount("");
    setCustomLabel("");
    setContributor("Calon Suami");
    setIsModalOpen(true);
  };

  const handleOpenEdit = (idOrIdx: string | number) => {
    if (!requireAuth()) return;
    const item = savingContributions.find((c, i) =>
      typeof idOrIdx === "string" ? c.id === idOrIdx : i === idOrIdx
    );
    if (!item) return;
    setEditingId(item.id || idOrIdx);
    setDepositAmount(item.amount.toString());
    const defaultLabelMatch =
      item.label === "Tabungan Bersama" ||
      /^Tabungan (Calon Suami|Calon Istri|Bantuan Keluarga)$/.test(item.label);
    setCustomLabel(defaultLabelMatch ? "" : item.label);
    if (item.label.includes("Calon Istri") || item.label.includes("Istri")) {
      setContributor("Calon Istri");
    } else if (item.label.includes("Keluarga")) {
      setContributor("Bantuan Keluarga");
    } else if (item.label.includes("Bersama")) {
      setContributor("Tabungan Bersama");
    } else {
      setContributor("Calon Suami");
    }
    setIsModalOpen(true);
  };

  const handleSaveDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;
    if (!requireAuth()) return;
    const amountNum = Number(depositAmount);
    if (!Number.isFinite(amountNum) || amountNum < 1) {
      showToastWarning("Nominal setoran harus lebih dari Rp 0.");
      return;
    }

    isSubmittingRef.current = true;
    const label = customLabel.trim() || formatDefaultContributorLabel(contributor);

    if (editingId !== null) {
      const existing = savingContributions.find((c, i) =>
        typeof editingId === "string" ? c.id === editingId : i === editingId
      );
      editSavingContribution(editingId, {
        label,
        amount: amountNum,
        color: existing?.color || EDITORIAL_DONUT_PALETTE[0],
      });
      showToastSuccess(`Setoran ${formatRupiah(amountNum)} berhasil diperbarui`);
    } else {
      const color = EDITORIAL_DONUT_PALETTE[savingContributions.length % EDITORIAL_DONUT_PALETTE.length];
      addSavingContribution({
        label,
        amount: amountNum,
        percentage: 0,
        color,
      });

      void import("canvas-confetti")
        .then((confettiModule) => {
          const fire = confettiModule.default.create(undefined, {
            resize: true,
            useWorker: false,
            disableForReducedMotion: true,
          });
          fire({
            particleCount: 45,
            spread: 60,
            origin: { y: 0.7 },
            colors: ["#8C3B2B", "#1E3A5F", "#C29B52"],
          });
        })
        .catch(() => {
          // Confetti is purely decorative
        });

      showToastSuccess(`Setoran ${formatRupiah(amountNum)} berhasil dicatat`);
    }

    setIsModalOpen(false);
    setEditingId(null);
    setDepositAmount("");
    setCustomLabel("");
    isSubmittingRef.current = false;
  };

  const handleDeleteDeposit = async (idOrIdx: string | number) => {
    if (!requireAuth()) return;
    const item = savingContributions.find((c, i) =>
      typeof idOrIdx === "string" ? c.id === idOrIdx : i === idOrIdx
    );
    if (!item) return;

    const confirmed = await showConfirmDialog({
      title: "Hapus Setoran Tabungan?",
      text: `Hapus catatan "${item.label}" sebesar ${formatRupiah(item.amount)}?`,
      confirmButtonText: "Ya, Hapus",
      isDestructive: true,
    });

    if (confirmed) {
      deleteSavingContribution(idOrIdx);
      showToastSuccess("Catatan setoran dihapus");
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E6DFD3] p-5 sm:p-6 shadow-editorial-sm flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[#1C1917]">
            <Wallet className="w-4 h-4 text-[#8C3B2B]" aria-hidden="true" />
            <h2 className="font-semibold text-base">Tabungan Bersama</h2>
          </div>
          <p className="text-xs text-[#57534E] mt-1">
            {target > 0
              ? `Target anggaran ${formatRupiah(target)}`
              : "Atur target anggaran pernikahan di halaman Akun"}
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white text-xs font-semibold transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Catat Setoran
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[152px_1fr] gap-5 items-center">
        <div
          className="relative w-[152px] h-[152px] mx-auto sm:mx-0 flex items-center justify-center"
          role="img"
          aria-label={
            target > 0
              ? `Progres tabungan ${percentage} persen, terkumpul ${formatRupiah(totalCollected)} dari ${formatRupiah(target)}`
              : `Total tabungan terkumpul ${formatRupiah(totalCollected)}`
          }
        >
          <svg viewBox="0 0 144 144" className="w-full h-full -rotate-90" aria-hidden="true">
            <circle
              cx="72"
              cy="72"
              r={radius}
              fill="none"
              stroke="#F3EFE8"
              strokeWidth="14"
            />
            {segments.map((seg) => (
              <circle
                key={seg.key}
                cx="72"
                cy="72"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth="14"
                strokeDasharray={`${seg.dashLength} ${circumference}`}
                strokeDashoffset={seg.offset}
                strokeLinecap="butt"
              />
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
            <span className="font-mono text-xl font-bold text-[#1C1917] tabular-nums">
              {target > 0 ? `${Math.round(rawPct)}%` : "—"}
            </span>
            <span className="text-[11px] font-medium text-[#57534E]">
              {target > 0 ? "Terkumpul" : "Belum diset"}
            </span>
          </div>
        </div>

        <div className="space-y-3 min-w-0">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#FAF8F5] border border-[#E6DFD3] p-3">
              <p className="text-[11px] font-medium text-[#57534E]">Terkumpul</p>
              <p className="font-mono text-sm sm:text-base font-bold text-[#1C1917] tabular-nums mt-0.5 truncate">
                {formatShortRupiah(totalCollected)}
              </p>
            </div>
            <div className="rounded-xl bg-[#FAF8F5] border border-[#E6DFD3] p-3">
              <p className="text-[11px] font-medium text-[#57534E]">Kekurangan</p>
              <p className="font-mono text-sm sm:text-base font-bold text-[#8C3B2B] tabular-nums mt-0.5 truncate">
                {target > 0 ? formatShortRupiah(remaining) : "—"}
              </p>
            </div>
          </div>

          {savingContributions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D5CBB8] bg-[#FAF8F5] px-3.5 py-3 text-xs text-[#57534E] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#855F22] shrink-0" aria-hidden="true" />
              <span>Belum ada setoran tercatat. Mulai catat kontribusi pertama Anda.</span>
            </div>
          ) : (
            <ul className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
              {savingContributions.map((item, idx) => {
                const key = item.id || `${item.label}-${idx}`;
                const dotColor = EDITORIAL_DONUT_PALETTE[idx % EDITORIAL_DONUT_PALETTE.length];
                return (
                  <li
                    key={key}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E6DFD3] bg-[#FAF8F5] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: dotColor }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-[#1C1917] truncate">{item.label}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="font-mono font-semibold text-[#1C1917] tabular-nums mr-1">
                        {formatShortRupiah(item.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(item.id || idx)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#57534E] transition-colors hover:bg-white hover:text-[#1C1917]"
                        aria-label={`Ubah setoran ${item.label}`}
                      >
                        <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDeposit(item.id || idx)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#57534E] transition-colors hover:bg-red-50 hover:text-red-700"
                        aria-label={`Hapus setoran ${item.label}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {target > 0 && totalCollected >= target ? (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Target tabungan pernikahan sudah tercapai.</span>
            </div>
          ) : null}
        </div>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingId !== null ? "Ubah Catatan Setoran" : "Catat Setoran Tabungan"}
        description="Nominal yang disimpan langsung memperbarui progres tabungan bersama."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveDeposit} className="space-y-4">
          <div>
            <label htmlFor={contributorId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Sumber Kontribusi
            </label>
            <select
              id={contributorId}
              value={contributor}
              onChange={(e) => setContributor(e.target.value)}
              className="w-full rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            >
              <option value="Calon Suami">Calon Suami</option>
              <option value="Calon Istri">Calon Istri</option>
              <option value="Tabungan Bersama">Tabungan Bersama</option>
              <option value="Bantuan Keluarga">Bantuan Keluarga</option>
            </select>
          </div>

          <div>
            <label htmlFor={labelId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Label Setoran (opsional)
            </label>
            <input
              id={labelId}
              type="text"
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              placeholder={`Contoh: ${formatDefaultContributorLabel(contributor)}`}
              className="w-full rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 text-base sm:text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor={amountId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Nominal (Rp)
            </label>
            <input
              id={amountId}
              type="number"
              min={1}
              step={1}
              required
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value)}
              placeholder="Contoh: 2500000"
              className="w-full rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 font-mono text-base sm:text-sm text-[#1C1917] tabular-nums placeholder:text-[#78716C] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#D5CBB8] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#F3EFE8]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#8C3B2B] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#732F22]"
            >
              Simpan Setoran
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
