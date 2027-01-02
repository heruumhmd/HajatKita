"use client";

import React, { useState, useMemo } from "react";
import dynamic from "next/dynamic";
import {
  TrendingUp,
  Plus,
  Home,
  Car,
  Landmark,
  GraduationCap,
  CheckCircle2,
  Target,
  Calculator,
  Wallet,
  Coins,
} from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import {
  LifeSavingsGoal,
  LifeSavingsCategory,
  LifeSavingsDeposit,
} from "@/types";
import { formatRupiah, formatShortRupiah } from "@/lib/utils";
import { showToastSuccess, showToastInfo, showConfirmDialog } from "@/lib/swal";
import { DEFAULT_LIFE_GOAL_TEMPLATES } from "@/hooks/use-savings-actions";
import { GoalCardsGrid } from "@/components/savings/goal-cards-grid";
import { PageHeader } from "@/components/ui/page-header";

const KprCalculator = dynamic(
  () => import("@/components/savings/kpr-calculator").then((m) => m.KprCalculator),
  { ssr: false }
);
const EducationCalculator = dynamic(
  () => import("@/components/savings/education-calculator").then((m) => m.EducationCalculator),
  { ssr: false }
);
const HajjCalculator = dynamic(
  () => import("@/components/savings/hajj-calculator").then((m) => m.HajjCalculator),
  { ssr: false }
);
const EmergencyFundCalculator = dynamic(
  () => import("@/components/savings/emergency-fund-calculator").then((m) => m.EmergencyFundCalculator),
  { ssr: false }
);
const GoalModal = dynamic(
  () => import("@/components/savings/goal-modal").then((m) => m.GoalModal),
  { ssr: false }
);
const DepositModal = dynamic(
  () => import("@/components/savings/deposit-modal").then((m) => m.DepositModal),
  { ssr: false }
);
const HistoryModal = dynamic(
  () => import("@/components/savings/history-modal").then((m) => m.HistoryModal),
  { ssr: false }
);

const categoryMeta: Record<
  LifeSavingsCategory,
  {
    label: string;
    shortLabel: string;
    icon: React.ElementType;
    color: string;
    bgColor: string;
    borderColor: string;
    textColor: string;
    badgeColor: string;
    defaultInstrument: string;
    description: string;
  }
> = {
  RUMAH_KPR: {
    label: "Rumah & DP KPR",
    shortLabel: "Rumah",
    icon: Home,
    color: "text-[#166534]",
    bgColor: "bg-[#ECFDF5]",
    borderColor: "border-[#A7F3D0]",
    textColor: "text-[#166534]",
    badgeColor: "bg-[#ECFDF5] text-[#166534]",
    defaultInstrument: "Reksadana Pasar Uang & Tabungan Bersama",
    description: "DP KPR, biaya notaris, BPHTB, & renovasi rumah pertama",
  },
  KENDARAAN: {
    label: "Kendaraan (Mobil/Motor)",
    shortLabel: "Kendaraan",
    icon: Car,
    color: "text-[#1E3A5F]",
    bgColor: "bg-[#EDF2F7]",
    borderColor: "border-[#B4C9DE]",
    textColor: "text-[#1E3A5F]",
    badgeColor: "bg-[#EDF2F7] text-[#1E3A5F]",
    defaultInstrument: "Tabungan Auto-Debit Berjangka",
    description: "DP mobil keluarga, motor harian, atau beli cash",
  },
  HARI_TUA: {
    label: "Hari Tua & Pensiun",
    shortLabel: "Pensiun",
    icon: Landmark,
    color: "text-[#57534E]",
    bgColor: "bg-[#F3EFE8]",
    borderColor: "border-[#D5CBB8]",
    textColor: "text-[#1C1917]",
    badgeColor: "bg-[#F3EFE8] text-[#57534E]",
    defaultInstrument: "DPLK Syariah, Saham Dividen, & SBN",
    description: "Dana pensiun mandiri, DPLK, dan kebebasan finansial hari tua",
  },
  INVESTASI: {
    label: "Investasi & Portofolio",
    shortLabel: "Investasi",
    icon: TrendingUp,
    color: "text-[#855F22]",
    bgColor: "bg-[#FBF5E8]",
    borderColor: "border-[#E8CF9A]",
    textColor: "text-[#855F22]",
    badgeColor: "bg-[#FBF5E8] text-[#855F22]",
    defaultInstrument: "Emas Batangan Antam, SBN Ritel, & Reksadana",
    description: "Reksadana, saham syariah, SBN, dan logam mulia emas fisik",
  },
  PENDIDIKAN_ANAK: {
    label: "Pendidikan & Buah Hati",
    shortLabel: "Anak",
    icon: GraduationCap,
    color: "text-[#8C3B2B]",
    bgColor: "bg-[#F8ECE9]",
    borderColor: "border-[#E2AFA4]",
    textColor: "text-[#8C3B2B]",
    badgeColor: "bg-[#F8ECE9] text-[#8C3B2B]",
    defaultInstrument: "Reksadana Saham & Asuransi Pendidikan",
    description: "Biaya persalinan, perlengkapan bayi, & dana kuliah anak",
  },
  HAJI_UMROH: {
    label: "Ibadah Haji & Umroh",
    shortLabel: "Haji",
    icon: Landmark,
    color: "text-[#166534]",
    bgColor: "bg-[#ECFDF5]",
    borderColor: "border-[#A7F3D0]",
    textColor: "text-[#166534]",
    badgeColor: "bg-[#ECFDF5] text-[#166534]",
    defaultInstrument: "Tabungan Haji BPKH & Emas Batangan",
    description: "Porsi awal haji reguler/khusus & paket umroh berdua",
  },
  DANA_DARURAT: {
    label: "Dana Darurat Keluarga",
    shortLabel: "Darurat",
    icon: Wallet,
    color: "text-[#1E3A5F]",
    bgColor: "bg-[#EDF2F7]",
    borderColor: "border-[#B4C9DE]",
    textColor: "text-[#1E3A5F]",
    badgeColor: "bg-[#EDF2F7] text-[#1E3A5F]",
    defaultInstrument: "Rekening Tabungan Likuid & Deposito",
    description: "Jaring pengaman 6-12 bulan pengeluaran rumah tangga",
  },
  LAINNYA: {
    label: "Impian & Liburan Lainnya",
    shortLabel: "Lainnya",
    icon: Target,
    color: "text-[#855F22]",
    bgColor: "bg-[#FBF5E8]",
    borderColor: "border-[#E8CF9A]",
    textColor: "text-[#855F22]",
    badgeColor: "bg-[#FBF5E8] text-[#855F22]",
    defaultInstrument: "Tabungan Khusus Liburan",
    description: "Honeymoon impian, modal usaha, atau renovasi samping",
  },
};

export default function SavingsPage() {
  const {
    lifeGoals,
    addLifeGoal,
    updateLifeGoal,
    deleteLifeGoal,
    addLifeGoalDeposit,
    deleteLifeGoalDeposit,
    loadTemplateLifeGoals,
    requireAuth,
    currentUser,
  } = useWedding();

  const [activeTab, setActiveTab] = useState<"GOALS" | "CALCULATOR">("GOALS");
  const [calcType, setCalcType] = useState<"KPR" | "EDUCATION" | "HAJJ" | "EMERGENCY">("KPR");
  const [selectedCategory, setSelectedCategory] = useState<LifeSavingsCategory | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals state
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<LifeSavingsGoal | null>(null);
  const [prefillCat, setPrefillCat] = useState<LifeSavingsCategory>("RUMAH_KPR");
  const [prefillTitle, setPrefillTitle] = useState("");
  const [prefillTarget, setPrefillTarget] = useState<number | undefined>(undefined);

  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [depositTargetGoal, setDepositTargetGoal] = useState<LifeSavingsGoal | null>(null);

  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [historyTargetGoalId, setHistoryTargetGoalId] = useState<string | null>(null);
  const historyTargetGoal = useMemo(
    () => (historyTargetGoalId ? lifeGoals.find((g) => g.id === historyTargetGoalId) || null : null),
    [historyTargetGoalId, lifeGoals]
  );

  // Aggregate Metrics
  const totalTarget = useMemo(() => lifeGoals.reduce((acc, g) => acc + g.targetAmount, 0), [lifeGoals]);
  const totalCurrent = useMemo(() => lifeGoals.reduce((acc, g) => acc + g.currentAmount, 0), [lifeGoals]);
  const totalMonthlyCommitment = useMemo(
    () => lifeGoals.reduce((acc, g) => acc + (g.monthlyCommitment || 0), 0),
    [lifeGoals]
  );
  const overallPercentage = totalTarget > 0 ? ((totalCurrent / totalTarget) * 100).toFixed(1) : "0";
  const completedGoalsCount = useMemo(() => lifeGoals.filter((g) => g.currentAmount >= g.targetAmount).length, [lifeGoals]);

  // Open Add Goal Modal
  const handleOpenAddGoal = (defaultCat?: LifeSavingsCategory, titlePrefill?: string, targetPrefill?: number) => {
    if (!requireAuth()) return;
    setEditingGoal(null);
    setPrefillCat(defaultCat || "RUMAH_KPR");
    setPrefillTitle(titlePrefill || "");
    setPrefillTarget(targetPrefill);
    setIsGoalModalOpen(true);
  };

  // Open Edit Goal Modal
  const handleOpenEditGoal = (goal: LifeSavingsGoal) => {
    if (!requireAuth()) return;
    setEditingGoal(goal);
    setIsGoalModalOpen(true);
  };

  // Save Goal Handler
  const handleSaveGoal = (goalData: {
    title: string;
    category: LifeSavingsCategory;
    targetAmount: number;
    targetDate?: string;
    monthlyCommitment?: number;
    instrument?: string;
    priority: "HIGH" | "MEDIUM" | "LOW";
    notes?: string;
  }) => {
    if (editingGoal) {
      updateLifeGoal({
        ...editingGoal,
        ...goalData,
      });
      showToastSuccess(`Target impian "${goalData.title}" berhasil diperbarui.`);
    } else {
      addLifeGoal({
        ...goalData,
        currentAmount: 0,
      });
      showToastSuccess(`Target impian "${goalData.title}" berhasil ditambahkan.`);
    }
    setIsGoalModalOpen(false);
  };

  // Delete Goal
  const handleDeleteGoal = async (goal: LifeSavingsGoal) => {
    if (!requireAuth()) return;
    const isConfirmed = await showConfirmDialog({
      title: "Hapus Target Impian?",
      text: `Apakah Anda yakin ingin menghapus target tabungan "${goal.title}"? Riwayat setoran untuk impian ini juga akan dihapus.`,
      confirmButtonText: "Ya, Hapus",
      isDestructive: true,
    });
    if (!isConfirmed) return;
    deleteLifeGoal(goal.id);
    showToastSuccess(`Target impian "${goal.title}" berhasil dihapus`);
  };

  // Open Deposit Modal
  const handleOpenDeposit = (goal: LifeSavingsGoal) => {
    if (!requireAuth()) return;
    setDepositTargetGoal(goal);
    setIsDepositModalOpen(true);
  };

  // Submit Deposit
  const handleSubmitDeposit = (
    amountNum: number,
    date: string,
    contributor: "GROOM" | "BRIDE" | "BOTH",
    notes?: string
  ) => {
    if (!depositTargetGoal) return;

    addLifeGoalDeposit(depositTargetGoal.id, {
      date,
      amount: amountNum,
      contributor,
      notes,
    });

    const newEstimatedTotal = depositTargetGoal.currentAmount + amountNum;
    if (newEstimatedTotal >= depositTargetGoal.targetAmount) {
      void import("canvas-confetti")
        .then((mod) => {
          const fire = mod.default.create(undefined, {
            resize: true,
            useWorker: false,
            disableForReducedMotion: true,
          });
          fire({
            particleCount: 80,
            spread: 80,
            origin: { y: 0.6 },
          });
        })
        .catch(() => {
          // Confetti is decorative only
        });
      showToastSuccess(`Target "${depositTargetGoal.title}" tercapai 100%.`);
    } else {
      showToastSuccess(`Setoran ${formatRupiah(amountNum)} berhasil dicatat.`);
    }

    setIsDepositModalOpen(false);
  };

  // Open History Modal
  const handleOpenHistory = (goal: LifeSavingsGoal) => {
    setHistoryTargetGoalId(goal.id);
    setIsHistoryModalOpen(true);
  };

  // Delete Deposit from history
  const handleDeleteDeposit = async (goalId: string, deposit: LifeSavingsDeposit) => {
    if (!requireAuth()) return;
    const isConfirmed = await showConfirmDialog({
      title: "Hapus Setoran?",
      text: `Hapus catatan setoran ${formatRupiah(deposit.amount)} tanggal ${deposit.date}?`,
      confirmButtonText: "Ya, Hapus",
      isDestructive: true,
    });
    if (!isConfirmed) return;
    deleteLifeGoalDeposit(goalId, deposit.id);
    showToastSuccess("Setoran berhasil dihapus");
  };

  const handleLoadTemplateGoals = () => {
    if (!requireAuth()) return;
    const existingTitles = new Set(lifeGoals.map((g) => g.title.toLowerCase().trim()));
    const toAdd = DEFAULT_LIFE_GOAL_TEMPLATES.filter(
      (tpl) => !existingTitles.has(tpl.title.toLowerCase().trim())
    ).length;
    if (toAdd === 0) {
      showToastInfo("Seluruh template impian sudah ada di daftar Anda.");
      return;
    }
    loadTemplateLifeGoals();
    showToastSuccess(`${toAdd} template target impian berhasil ditambahkan.`);
  };

  return (
    <div className="space-y-6 min-w-0">
      <PageHeader
        accent="success"
        icon={<TrendingUp className="w-4 h-4" />}
        eyebrow="Tabungan Pasca-Nikah"
        title="Tabungan Masa Depan & Life Goals"
        description="Rencanakan DP Rumah / KPR, kendaraan, pendidikan anak, dana darurat, dan porsi haji berdua."
        actions={
          <>
            <button
              type="button"
              onClick={() => setActiveTab(activeTab === "GOALS" ? "CALCULATOR" : "GOALS")}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-[#F3EFE8] border border-[#D5CBB8] text-[#1C1917] font-semibold text-xs transition-colors whitespace-nowrap"
            >
              <Calculator className="w-4 h-4 text-[#8C3B2B]" aria-hidden="true" />
              <span>{activeTab === "GOALS" ? "Buka Kalkulator" : "Kembali ke Impian"}</span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenAddGoal()}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Impian</span>
            </button>
          </>
        }
      />

      {/* 2. Top Aggregate Metrics Cards */}
      <div className="grid grid-cols-1 xs:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E6DFD3] shadow-editorial-sm flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2 text-[#57534E] mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Terkumpul</span>
            <div className="w-8 h-8 rounded-xl bg-[#ECFDF5] flex items-center justify-center text-[#166534] shrink-0">
              <Coins className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-base sm:text-xl font-bold font-mono tabular-nums text-[#166534] break-words">
              {formatRupiah(totalCurrent)}
            </div>
            <p className="text-xs text-[#57534E] mt-0.5 tabular-nums">
              dari target {formatShortRupiah(totalTarget)}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E6DFD3] shadow-editorial-sm flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2 text-[#57534E] mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Progres</span>
            <div className="w-8 h-8 rounded-xl bg-[#F8ECE9] flex items-center justify-center text-[#8C3B2B] shrink-0">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div>
            <div className="text-base sm:text-xl font-bold font-mono tabular-nums text-[#8C3B2B]">
              {overallPercentage}%
            </div>
            <div className="w-full bg-[#F3EFE8] rounded-full h-1.5 mt-2 overflow-hidden">
              <div
                className="bg-[#8C3B2B] h-1.5 rounded-full"
                style={{ width: `${Math.min(100, parseFloat(overallPercentage))}%` }}
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E6DFD3] shadow-editorial-sm flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2 text-[#57534E] mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Rutin / Bln</span>
            <div className="w-8 h-8 rounded-xl bg-[#FBF5E8] flex items-center justify-center text-[#855F22] shrink-0">
              <Wallet className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-base sm:text-xl font-bold font-mono tabular-nums text-[#855F22] break-words">
              {formatRupiah(totalMonthlyCommitment)}
            </div>
            <p className="text-xs text-[#57534E] mt-0.5">alokasi gabungan / bulan</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E6DFD3] shadow-editorial-sm flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2 text-[#57534E] mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Tercapai</span>
            <div className="w-8 h-8 rounded-xl bg-[#EDF2F7] flex items-center justify-center text-[#1E3A5F] shrink-0">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div>
            <div className="text-base sm:text-xl font-bold font-mono tabular-nums text-[#1C1917]">
              {completedGoalsCount}/{lifeGoals.length}{" "}
              <span className="text-xs font-sans font-medium text-[#57534E]">Impian</span>
            </div>
            <p className="text-xs text-[#57534E] mt-0.5">
              {lifeGoals.length - completedGoalsCount} sedang berproses
            </p>
          </div>
        </div>
      </div>

      {/* 3. Main Views: GOALS vs CALCULATOR */}
      {activeTab === "CALCULATOR" ? (
        <div className="bg-white rounded-2xl p-4 sm:p-6 lg:p-8 border border-[#E6DFD3] shadow-editorial-sm space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#E6DFD3] pb-4">
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#1C1917] font-serif">
                Kalkulator &amp; Simulasi Finansial Keluarga
              </h2>
              <p className="text-xs text-[#57534E]">
                Hitung estimasi kebutuhan nyata sebelum mengunci target tabungan bersama.
              </p>
            </div>

            <div className="flex flex-wrap lg:flex-nowrap items-center gap-1 p-1 bg-[#F3EFE8] rounded-xl self-stretch lg:self-auto shrink-0">
              {(
                [
                  { id: "KPR", label: "KPR Rumah" },
                  { id: "EDUCATION", label: "Pendidikan" },
                  { id: "HAJJ", label: "Porsi Haji" },
                  { id: "EMERGENCY", label: "Dana Darurat" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCalcType(tab.id)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    calcType === tab.id
                      ? "bg-white text-[#1C1917] shadow-editorial-sm"
                      : "text-[#57534E] hover:text-[#1C1917]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Calculator Content by Type */}
          {calcType === "KPR" && (
            <KprCalculator
              onSetGoal={(category, title, amount) => {
                setActiveTab("GOALS");
                handleOpenAddGoal(category, title, amount);
              }}
            />
          )}

          {calcType === "EDUCATION" && (
            <EducationCalculator
              onSetGoal={(category, title, amount) => {
                setActiveTab("GOALS");
                handleOpenAddGoal(category, title, amount);
              }}
            />
          )}

          {calcType === "HAJJ" && (
            <HajjCalculator
              onSetGoal={(category, title, amount) => {
                setActiveTab("GOALS");
                handleOpenAddGoal(category, title, amount);
              }}
            />
          )}

          {calcType === "EMERGENCY" && (
            <EmergencyFundCalculator
              onSetGoal={(category, title, amount) => {
                setActiveTab("GOALS");
                handleOpenAddGoal(category, title, amount);
              }}
            />
          )}
        </div>
      ) : (
        <GoalCardsGrid
          lifeGoals={lifeGoals}
          categoryMeta={categoryMeta}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onOpenAddGoal={handleOpenAddGoal}
          onOpenEditGoal={handleOpenEditGoal}
          onDeleteGoal={handleDeleteGoal}
          onOpenDeposit={handleOpenDeposit}
          onOpenHistory={handleOpenHistory}
          onLoadTemplate={handleLoadTemplateGoals}
        />
      )}

      {/* Modals */}
      {isGoalModalOpen ? (
        <GoalModal
          isOpen={isGoalModalOpen}
          editingGoal={editingGoal}
          categoryMeta={categoryMeta}
          initialCategory={prefillCat}
          initialTitle={prefillTitle}
          initialTarget={prefillTarget}
          onClose={() => setIsGoalModalOpen(false)}
          onSave={handleSaveGoal}
        />
      ) : null}

      {isDepositModalOpen ? (
        <DepositModal
          isOpen={isDepositModalOpen}
          targetGoal={depositTargetGoal}
          defaultContributor={currentUser?.role === "BRIDE" ? "BRIDE" : "GROOM"}
          onClose={() => setIsDepositModalOpen(false)}
          onSubmit={handleSubmitDeposit}
        />
      ) : null}

      {isHistoryModalOpen ? (
        <HistoryModal
          isOpen={isHistoryModalOpen}
          targetGoal={historyTargetGoal}
          onClose={() => setIsHistoryModalOpen(false)}
          onDeleteDeposit={handleDeleteDeposit}
        />
      ) : null}
    </div>
  );
}
