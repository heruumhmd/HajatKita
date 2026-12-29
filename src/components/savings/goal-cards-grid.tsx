"use client";

import React, { useId, useMemo } from "react";
import {
  Layers,
  Plus,
  Trash2,
  Edit3,
  History,
  Coins,
  Wallet,
  Calendar,
  CheckCircle2,
  Filter,
  PiggyBank,
} from "lucide-react";
import { LifeSavingsGoal, LifeSavingsCategory } from "@/types";
import { formatRupiah, formatShortRupiah } from "@/lib/utils";

interface CategoryMetaItem {
  label: string;
  shortLabel?: string;
  color: string;
  bgColor?: string;
  textColor?: string;
  borderColor?: string;
  badgeColor?: string;
  icon: React.ElementType;
  defaultInstrument?: string;
  description?: string;
}

interface GoalCardsGridProps {
  lifeGoals: LifeSavingsGoal[];
  categoryMeta: Record<LifeSavingsCategory, CategoryMetaItem>;
  selectedCategory: LifeSavingsCategory | "ALL";
  setSelectedCategory: (cat: LifeSavingsCategory | "ALL") => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  onOpenAddGoal: (defaultCat?: LifeSavingsCategory, prefillTitle?: string, prefillTarget?: number) => void;
  onOpenEditGoal: (goal: LifeSavingsGoal) => void;
  onDeleteGoal: (goal: LifeSavingsGoal) => void;
  onOpenDeposit: (goal: LifeSavingsGoal) => void;
  onOpenHistory: (goal: LifeSavingsGoal) => void;
  onLoadTemplate: () => void;
}

export function GoalCardsGrid({
  lifeGoals,
  categoryMeta,
  selectedCategory,
  setSelectedCategory,
  searchQuery,
  setSearchQuery,
  onOpenAddGoal,
  onOpenEditGoal,
  onDeleteGoal,
  onOpenDeposit,
  onOpenHistory,
  onLoadTemplate,
}: GoalCardsGridProps) {
  const searchId = useId();
  const filteredGoals = useMemo(() => {
    return lifeGoals.filter((g) => {
      const matchCategory = selectedCategory === "ALL" || g.category === selectedCategory;
      const matchSearch =
        !searchQuery.trim() ||
        g.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (g.notes && g.notes.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (g.instrument && g.instrument.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchCategory && matchSearch;
    });
  }, [lifeGoals, selectedCategory, searchQuery]);

  return (
    <div className="space-y-5">
      {/* Filter Pills Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-[#E6DFD3] shadow-editorial-sm">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setSelectedCategory("ALL")}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              selectedCategory === "ALL"
                ? "bg-[#8C3B2B] text-white"
                : "bg-[#F3EFE8] hover:bg-[#E6DFD3]/70 text-[#57534E]"
            }`}
          >
            Semua ({lifeGoals.length})
          </button>

          {(Object.keys(categoryMeta) as LifeSavingsCategory[]).map((catKey) => {
            const meta = categoryMeta[catKey];
            const count = lifeGoals.filter((g) => g.category === catKey).length;
            const isSelected = selectedCategory === catKey;
            const Icon = meta.icon;
            return (
              <button
                key={catKey}
                type="button"
                onClick={() => setSelectedCategory(catKey)}
                className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                  isSelected
                    ? `${meta.bgColor} ${meta.textColor}`
                    : "bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#57534E]"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{meta.shortLabel}</span>
                {count > 0 ? (
                  <span className="text-[11px] font-mono tabular-nums px-1.5 bg-white/85 rounded-full text-[#1C1917]">
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative min-w-[200px] shrink-0">
          <label htmlFor={searchId} className="sr-only">
            Cari impian
          </label>
          <input
            id={searchId}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari impian..."
            className="w-full min-h-[40px] pl-8 pr-3 py-1.5 text-base sm:text-xs rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] focus:bg-white focus:border-[#8C3B2B] focus:outline-none text-[#1C1917]"
          />
          <Filter className="w-3.5 h-3.5 text-[#78716C] absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
        </div>
      </div>

      {/* Empty State */}
      {filteredGoals.length === 0 ? (
        lifeGoals.length > 0 ? (
          <div className="bg-white rounded-2xl p-8 sm:p-10 text-center border border-dashed border-[#D5CBB8] space-y-3">
            <h3 className="text-base font-bold text-[#1C1917] font-serif">
              Tidak Ada Target Sesuai Filter
            </h3>
            <p className="text-xs text-[#57534E]">
              Coba ubah kata kunci pencarian atau pilih kategori &ldquo;Semua&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("ALL");
                setSearchQuery("");
              }}
              className="inline-flex min-h-[40px] items-center justify-center px-4 py-2 rounded-xl bg-[#F3EFE8] hover:bg-[#E6DFD3] text-[#1C1917] font-semibold text-xs transition-colors"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-2xl p-8 sm:p-12 text-center border border-dashed border-[#D5CBB8] space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#F8ECE9] flex items-center justify-center text-[#8C3B2B] mx-auto">
              <PiggyBank className="w-7 h-7" aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="text-base sm:text-lg font-bold text-[#1C1917] font-serif">
                Belum Ada Target Impian Terpasang
              </h3>
              <p className="text-xs text-[#57534E] leading-relaxed">
                Mulai petakan rencana kehidupan berdua setelah pernikahan: DP Rumah pertama, tabungan haji, hingga dana darurat.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={onLoadTemplate}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FBF5E8] hover:bg-[#F5E7C8] text-[#855F22] font-semibold text-xs transition-colors"
              >
                <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Muat Template 3 Impian Indonesia</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenAddGoal()}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Tambah Impian Mandiri</span>
              </button>
            </div>
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredGoals.map((goal) => {
            const meta = categoryMeta[goal.category] || categoryMeta.LAINNYA;
            const Icon = meta.icon;
            const percent =
              goal.targetAmount > 0
                ? Math.min(100, (goal.currentAmount / goal.targetAmount) * 100)
                : 0;
            const isCompleted = goal.currentAmount >= goal.targetAmount;
            const remainingAmount = Math.max(0, goal.targetAmount - goal.currentAmount);

            return (
              <div
                key={goal.id}
                className={`rounded-2xl bg-white border p-5 sm:p-6 shadow-editorial-sm transition-colors flex flex-col justify-between ${
                  isCompleted ? "border-[#A7F3D0]" : "border-[#E6DFD3]"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${meta.bgColor} ${meta.color}`}
                      >
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span
                          className={`inline-block text-[11px] font-semibold uppercase px-2 py-0.5 rounded-md ${meta.badgeColor}`}
                        >
                          {meta.shortLabel}
                        </span>
                        {goal.priority === "HIGH" ? (
                          <span className="text-[11px] font-semibold text-[#8C3B2B] bg-[#F8ECE9] px-1.5 py-0.5 rounded-md">
                            Prioritas
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 text-[#57534E] shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenEditGoal(goal)}
                        className="flex h-9 w-9 items-center justify-center hover:text-[#8C3B2B] hover:bg-[#F3EFE8] rounded-lg transition-colors"
                        title="Edit Target"
                        aria-label={`Edit target ${goal.title}`}
                      >
                        <Edit3 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteGoal(goal)}
                        className="flex h-9 w-9 items-center justify-center hover:text-[#991B1B] hover:bg-[#FEF2F2] rounded-lg transition-colors"
                        title="Hapus Target"
                        aria-label={`Hapus target ${goal.title}`}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <h3 className="font-bold text-[#1C1917] text-base font-serif tracking-tight leading-snug break-words">
                    {goal.title}
                  </h3>

                  {goal.notes ? (
                    <p className="text-xs text-[#57534E] mt-1 line-clamp-2 leading-relaxed">
                      {goal.notes}
                    </p>
                  ) : null}

                  <div className="mt-4 pt-3 border-t border-[#E6DFD3] space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[11px] text-[#57534E] font-medium block">Terkumpul</span>
                        <span className="text-base font-bold font-mono tabular-nums text-[#166534]">
                          {formatRupiah(goal.currentAmount)}
                        </span>
                      </div>
                      <div className="text-right min-w-0">
                        <span className="text-[11px] text-[#57534E] font-medium block">Target</span>
                        <span className="text-xs font-semibold font-mono tabular-nums text-[#1C1917]">
                          {formatRupiah(goal.targetAmount)}
                        </span>
                      </div>
                    </div>

                    <div className="w-full bg-[#F3EFE8] rounded-full h-2 overflow-hidden">
                      <div
                        className={`h-2 rounded-full transition-[width] duration-500 ${
                          isCompleted
                            ? "bg-[#166534]"
                            : percent > 50
                            ? "bg-[#8C3B2B]"
                            : "bg-[#C29B52]"
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#57534E] pt-0.5 tabular-nums">
                      <span className="font-semibold text-[#1C1917]">{percent.toFixed(1)}% Tercapai</span>
                      {isCompleted ? (
                        <span className="text-[#166534] font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Lunas / Selesai</span>
                        </span>
                      ) : (
                        <span>Sisa {formatRupiah(remainingAmount)}</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                    {goal.instrument ? (
                      <span
                        title={goal.instrument}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FAF8F5] text-[#57534E] max-w-full"
                      >
                        <Coins className="w-3 h-3 text-[#78716C] shrink-0" aria-hidden="true" />
                        <span className="break-words">{goal.instrument}</span>
                      </span>
                    ) : null}

                    {Boolean(goal.monthlyCommitment && goal.monthlyCommitment > 0) ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FBF5E8] text-[#855F22] tabular-nums">
                        <Wallet className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{formatShortRupiah(goal.monthlyCommitment || 0)}/bln</span>
                      </span>
                    ) : null}

                    {goal.targetDate ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FAF8F5] text-[#57534E] tabular-nums">
                        <Calendar className="w-3 h-3 text-[#78716C] shrink-0" aria-hidden="true" />
                        <span>{goal.targetDate}</span>
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="mt-5 pt-3.5 border-t border-[#E6DFD3] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenHistory(goal)}
                    className="inline-flex min-h-[40px] items-center gap-1 text-xs font-semibold text-[#57534E] hover:text-[#8C3B2B] transition-colors"
                  >
                    <History className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Riwayat ({goal.deposits.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenDeposit(goal)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Setor / Top-up</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
