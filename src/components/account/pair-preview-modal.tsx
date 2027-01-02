"use client";

import React, { useEffect, useState } from "react";
import { Check, Layers, ShieldCheck, Sparkles, User as UserIcon } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { formatRupiah } from "@/lib/utils";
import type { PairMergeStrategy } from "@/lib/workspace-reconciler";
import type {
  PairPreviewResponse,
  PairPreviewSideSummary,
} from "@/hooks/use-partner-actions";

interface PairPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  preview: PairPreviewResponse | null;
  isSubmitting: boolean;
  onConfirm: (strategy: PairMergeStrategy) => void;
}

const MODULE_LABELS: Array<{ key: keyof PairPreviewSideSummary["breakdown"]; label: string }> = [
  { key: "budget", label: "Budget" },
  { key: "savings", label: "Tabungan" },
  { key: "guests", label: "Tamu" },
  { key: "checklist", label: "Checklist" },
  { key: "vendors", label: "Vendor" },
  { key: "seserahan", label: "Seserahan" },
  { key: "rundown", label: "Rundown" },
  { key: "postWedding", label: "Kado" },
  { key: "lifeGoals", label: "Tabungan Masa Depan" },
  { key: "alignment", label: "Pojok Bicara" },
  { key: "adminDone", label: "KUA" },
];

function WorkspaceSummaryCard({
  title,
  summary,
  isRichest,
}: {
  title: string;
  summary: PairPreviewSideSummary;
  isRichest: boolean;
}) {
  const nonZeroModules = MODULE_LABELS.filter((m) => summary.breakdown[m.key] > 0);

  return (
    <div
      className={`rounded-xl p-4 space-y-3 min-w-0 ${
        isRichest ? "bg-[#FBF5E8]" : "bg-[#FAF8F5]"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
            {title}
          </p>
          <h4 className="text-sm font-bold text-[#1C1917] truncate">
            {summary.ownerName}
          </h4>
        </div>
        {isRichest ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EFE2BE] px-2.5 py-0.5 text-[11px] font-semibold text-[#6B4B1B] shrink-0">
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            Isi Terbanyak
          </span>
        ) : null}
      </div>

      <div className="flex items-baseline gap-2">
        <span className="font-mono text-2xl font-bold text-[#1C1917] tabular-nums">
          {summary.contentItemCount}
        </span>
        <span className="text-xs text-[#57534E]">item rencana</span>
      </div>

      <div className="space-y-1 text-xs text-[#57534E]">
        <p className="truncate">
          Kota: <strong className="text-[#1C1917]">{summary.city || "Belum diisi"}</strong>
        </p>
        <p className="truncate">
          Tanggal:{" "}
          <strong className="font-mono text-[#1C1917]">
            {summary.weddingDate ? summary.weddingDate.slice(0, 10) : "Belum diisi"}
          </strong>
        </p>
        <p className="truncate">
          Target Budget:{" "}
          <strong className="font-mono text-[#1C1917] tabular-nums">
            {summary.targetBudget > 0 ? formatRupiah(summary.targetBudget) : "Belum diisi"}
          </strong>
        </p>
      </div>

      {nonZeroModules.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {nonZeroModules.slice(0, 6).map((m) => (
            <span
              key={m.key}
              className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-medium text-[#57534E]"
            >
              {m.label}: <span className="font-mono font-bold tabular-nums text-[#1C1917]">{summary.breakdown[m.key]}</span>
            </span>
          ))}
          {nonZeroModules.length > 6 ? (
            <span className="rounded-lg bg-[#F3EFE8] px-2 py-0.5 text-[11px] font-medium text-[#57534E] tabular-nums">
              +{nonZeroModules.length - 6} lainnya
            </span>
          ) : null}
        </div>
      ) : (
        <p className="text-[11px] italic text-[#78716C]">Belum ada item modul yang terisi.</p>
      )}
    </div>
  );
}

const STRATEGY_OPTIONS: Array<{
  value: Exclude<PairMergeStrategy, "AUTO">;
  title: string;
  description: string;
  recommended?: boolean;
}> = [
  {
    value: "MERGE_RICHEST_PRIORITY",
    title: "Gabung Cerdas (Prioritas Isi Terbanyak)",
    description:
      "Semua item unik dari kedua pasangan digabung tanpa hilang. Jika ada tanggal/kota/budget bentrok, sisi dengan isi terbanyak menang.",
    recommended: true,
  },
  {
    value: "KEEP_RICHEST",
    title: "Pakai Data Terbanyak Saja",
    description:
      "Langsung gunakan seluruh data dari workspace yang isinya paling banyak tanpa mencampur item dari sisi lain.",
  },
  {
    value: "KEEP_TARGET",
    title: "Gunakan Workspace Pemilik Kode",
    description:
      "Workspace bersama akan memakai data pemilik kode undangan. Data solo Anda tetap aman tersimpan terpisah.",
  },
  {
    value: "KEEP_JOINER",
    title: "Gunakan Workspace Saya",
    description:
      "Workspace bersama akan memakai seluruh data yang sudah Anda isi di akun Anda saat ini.",
  },
];

export function PairPreviewModal({
  isOpen,
  onClose,
  preview,
  isSubmitting,
  onConfirm,
}: PairPreviewModalProps) {
  const [selectedStrategy, setSelectedStrategy] = useState<Exclude<PairMergeStrategy, "AUTO">>(
    "MERGE_RICHEST_PRIORITY"
  );

  useEffect(() => {
    if (preview?.recommendedStrategy) {
      setSelectedStrategy(preview.recommendedStrategy);
    } else {
      setSelectedStrategy("MERGE_RICHEST_PRIORITY");
    }
  }, [preview]);

  if (!preview || !preview.targetSummary || !preview.joinerSummary) {
    return null;
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Pilih Cara Menggabungkan Data Pasangan"
      description="Kedua akun sudah memiliki data rencana. Pilih strategi paling sesuai sebelum menghubungkan."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        {preview.scenario === "RECONNECT" ? (
          <div className="flex items-start gap-2.5 rounded-xl bg-[#ECFDF5] p-3 text-xs text-[#166534]">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Riwayat hubungan yang sama terdeteksi. Data bersama sebelumnya akan dipulihkan dan dapat digabung dengan progres terbaru Anda.
            </span>
          </div>
        ) : preview.scenario === "NEW_PARTNER_ISOLATED" ? (
          <div className="flex items-start gap-2.5 rounded-xl bg-[#FBF5E8] p-3 text-xs text-[#6B4B1B]">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Riwayat ruang kerja pemilik kode sebelumnya terpisah sepenuhnya dan tidak akan dibawa. Hanya data rencana pribadi Anda yang dipakai di ruang baru ini.
            </span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <WorkspaceSummaryCard
            title="Workspace Pemilik Kode"
            summary={preview.targetSummary}
            isRichest={preview.richestSide === "TARGET"}
          />
          <WorkspaceSummaryCard
            title="Workspace Anda"
            summary={preview.joinerSummary}
            isRichest={preview.richestSide === "JOINER"}
          />
        </div>

        <fieldset className="space-y-2">
          <legend className="text-xs font-bold text-[#1C1917] flex items-center gap-1.5 mb-2">
            <Layers className="w-3.5 h-3.5 text-[#8C3B2B]" aria-hidden="true" />
            Mode Rekonsiliasi Data
          </legend>
          {STRATEGY_OPTIONS.map((opt) => {
            const active = selectedStrategy === opt.value;
            const inputId = `pair-strategy-${opt.value.toLowerCase()}`;
            return (
              <label
                key={opt.value}
                htmlFor={inputId}
                className={`flex items-start gap-3 rounded-xl p-3 cursor-pointer transition-colors ${
                  active
                    ? "bg-[#F8ECE9] ring-2 ring-[#8C3B2B]"
                    : "bg-[#FAF8F5] hover:bg-[#F3EFE8]"
                }`}
              >
                <input
                  id={inputId}
                  type="radio"
                  name="pair-merge-strategy"
                  value={opt.value}
                  checked={active}
                  onChange={() => setSelectedStrategy(opt.value)}
                  className="mt-1 accent-[#8C3B2B]"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#1C1917]">{opt.title}</span>
                    {opt.recommended ? (
                      <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#166534]">
                        Direkomendasikan
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[11px] text-[#57534E] leading-relaxed">{opt.description}</p>
                </div>
                {active ? <Check className="w-4 h-4 text-[#8C3B2B] shrink-0 mt-0.5" aria-hidden="true" /> : null}
              </label>
            );
          })}
        </fieldset>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 pt-2 border-t border-[#E6DFD3]">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D5CBB8] bg-white hover:bg-[#F3EFE8] text-[#1C1917] text-xs font-semibold transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => onConfirm(selectedStrategy)}
            disabled={isSubmitting}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] disabled:opacity-60 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
          >
            <UserIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isSubmitting ? "Menghubungkan..." : "Hubungkan & Terapkan Pilihan"}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
