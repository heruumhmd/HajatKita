"use client";

import { useCallback } from "react";
import type {
  LifeSavingsDeposit,
  LifeSavingsGoal,
  SavingContribution,
  WeddingProject,
} from "@/types";
import type { AddActivityFn } from "@/hooks/use-planning-actions";
import { formatRupiah } from "@/lib/utils";

interface UseSavingsActionsParams {
  actorName: string;
  actorRole: "GROOM" | "BRIDE" | "COLLABORATOR";
  setWedding: React.Dispatch<React.SetStateAction<WeddingProject>>;
  setSavingContributions: React.Dispatch<React.SetStateAction<SavingContribution[]>>;
  setLifeGoals: React.Dispatch<React.SetStateAction<LifeSavingsGoal[]>>;
  getSavingContributions: () => SavingContribution[];
  getLifeGoals: () => LifeSavingsGoal[];
  trackDeletedId: (id: string) => void;
  markDirty: () => void;
  addActivity: AddActivityFn;
}

export const DEFAULT_LIFE_GOAL_TEMPLATES: Array<
  Omit<LifeSavingsGoal, "id" | "createdAt" | "updatedAt" | "deposits" | "currentAmount">
> = [
  {
    title: "Dana Darurat Keluarga",
    category: "DANA_DARURAT",
    targetAmount: 60000000,
    instrument: "RDPU / Tabungan Terpisah",
    priority: "HIGH",
    notes: "Minimal 6 bulan pengeluaran rutin rumah tangga.",
  },
  {
    title: "DP Rumah Pertama",
    category: "RUMAH_KPR",
    targetAmount: 100000000,
    instrument: "Reksadana Pendapatan Tetap",
    priority: "HIGH",
    notes: "Target uang muka dan biaya akad KPR.",
  },
  {
    title: "Porsi Haji / Umroh Pasangan",
    category: "HAJI_UMROH",
    targetAmount: 50000000,
    instrument: "Tabungan Haji Syariah",
    priority: "MEDIUM",
    notes: "Setoran awal pendaftaran porsi untuk 2 orang.",
  },
];

export function useSavingsActions({
  actorName,
  actorRole,
  setWedding,
  setSavingContributions,
  setLifeGoals,
  getSavingContributions,
  getLifeGoals,
  trackDeletedId,
  markDirty,
  addActivity,
}: UseSavingsActionsParams) {
  const syncTotalSavings = useCallback(
    (items: SavingContribution[]) => {
      const total = items.reduce((acc, c) => acc + (Number(c.amount) || 0), 0);
      setWedding((prev) => ({ ...prev, currentSavings: total }));
    },
    [setWedding]
  );

  const addSavingContribution = useCallback(
    (item: Omit<SavingContribution, "id"> & { id?: string }) => {
      const newItem: SavingContribution = {
        ...item,
        id: item.id || `sav-${crypto.randomUUID()}`,
        amount: Math.max(0, Number(item.amount) || 0),
        _updatedAt: Date.now(),
      };
      setSavingContributions((prev) => {
        const next = [...prev, newItem];
        syncTotalSavings(next);
        return next;
      });
      markDirty();
      addActivity(
        actorName,
        actorRole,
        `Mencatat setoran tabungan "${item.label}" sebesar ${formatRupiah(newItem.amount)}`,
        { actionType: "PAYMENT", module: "SAVINGS" }
      );
    },
    [actorName, actorRole, setSavingContributions, syncTotalSavings, markDirty, addActivity]
  );

  const editSavingContribution = useCallback(
    (idOrIdx: string | number, item: Omit<SavingContribution, "percentage">) => {
      const safeAmount = Math.max(0, Number(item.amount) || 0);
      setSavingContributions((prev) => {
        const next = prev.map((c, idx) => {
          const match = typeof idOrIdx === "string" ? c.id === idOrIdx : idx === idOrIdx;
          if (!match) return c;
          return {
            ...c,
            ...item,
            id: c.id || item.id || `sav-${crypto.randomUUID()}`,
            amount: safeAmount,
            _updatedAt: Date.now(),
          };
        });
        syncTotalSavings(next);
        return next;
      });
      markDirty();
      addActivity(
        actorName,
        actorRole,
        `Memperbarui setoran "${item.label}" menjadi ${formatRupiah(safeAmount)}`,
        { actionType: "UPDATE", module: "SAVINGS" }
      );
    },
    [actorName, actorRole, setSavingContributions, syncTotalSavings, markDirty, addActivity]
  );

  const deleteSavingContribution = useCallback(
    (idOrIdx: string | number) => {
      const current = getSavingContributions();
      const target =
        typeof idOrIdx === "string"
          ? current.find((c) => c.id === idOrIdx)
          : current[idOrIdx];
      if (typeof idOrIdx === "string") {
        trackDeletedId(idOrIdx);
      }
      if (target?.id && target.id !== idOrIdx) {
        trackDeletedId(target.id);
      }
      setSavingContributions((prev) => {
        const next = prev.filter((c, idx) =>
          typeof idOrIdx === "string" ? c.id !== idOrIdx : idx !== idOrIdx
        );
        syncTotalSavings(next);
        return next;
      });
      markDirty();
      addActivity(actorName, actorRole, "Menghapus catatan setoran tabungan", {
        actionType: "DELETE",
        module: "SAVINGS",
      });
    },
    [
      actorName,
      actorRole,
      getSavingContributions,
      setSavingContributions,
      syncTotalSavings,
      trackDeletedId,
      markDirty,
      addActivity,
    ]
  );

  const addLifeGoal = useCallback(
    (
      goal: Omit<LifeSavingsGoal, "id" | "createdAt" | "updatedAt" | "deposits"> & {
        deposits?: LifeSavingsDeposit[];
      }
    ) => {
      const nowIso = new Date().toISOString();
      const deposits = Array.isArray(goal.deposits) ? goal.deposits : [];
      const currentAmount = deposits.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
      const rawTarget = Number(goal.targetAmount);
      const safeTarget = Number.isFinite(rawTarget) && rawTarget >= 1 ? Math.round(rawTarget) : 1;
      const newGoal: LifeSavingsGoal = {
        ...goal,
        id: `lg-${crypto.randomUUID()}`,
        targetAmount: safeTarget,
        currentAmount,
        deposits,
        _updatedAt: Date.now(),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setLifeGoals((prev) => [...prev, newGoal]);
      markDirty();
      addActivity(actorName, actorRole, `Menambahkan target tabungan "${goal.title}"`, {
        actionType: "CREATE",
        module: "LIFE_SAVINGS",
      });
    },
    [actorName, actorRole, setLifeGoals, markDirty, addActivity]
  );

  const updateLifeGoal = useCallback(
    (goal: LifeSavingsGoal) => {
      const nowIso = new Date().toISOString();
      const rawTarget = Number(goal.targetAmount);
      const safeTarget = Number.isFinite(rawTarget) && rawTarget >= 1 ? Math.round(rawTarget) : 1;
      setLifeGoals((prev) =>
        prev.map((g) =>
          g.id === goal.id
            ? {
                ...goal,
                targetAmount: safeTarget,
                updatedAt: nowIso,
                _updatedAt: Date.now(),
              }
            : g
        )
      );
      markDirty();
      addActivity(actorName, actorRole, `Memperbarui target "${goal.title}"`, {
        actionType: "UPDATE",
        module: "LIFE_SAVINGS",
      });
    },
    [actorName, actorRole, setLifeGoals, markDirty, addActivity]
  );

  const deleteLifeGoal = useCallback(
    (id: string) => {
      trackDeletedId(id);
      const target = getLifeGoals().find((g) => g.id === id);
      if (target && Array.isArray(target.deposits)) {
        for (const dep of target.deposits) {
          if (dep.id) trackDeletedId(dep.id);
        }
      }
      setLifeGoals((prev) => prev.filter((g) => g.id !== id));
      markDirty();
      addActivity(actorName, actorRole, "Menghapus target tabungan masa depan", {
        actionType: "DELETE",
        module: "LIFE_SAVINGS",
      });
    },
    [actorName, actorRole, getLifeGoals, setLifeGoals, trackDeletedId, markDirty, addActivity]
  );

  const addLifeGoalDeposit = useCallback(
    (goalId: string, deposit: Omit<LifeSavingsDeposit, "id">) => {
      const nowIso = new Date().toISOString();
      const newDeposit: LifeSavingsDeposit = {
        ...deposit,
        id: `lgd-${crypto.randomUUID()}`,
        amount: Math.max(1, Number(deposit.amount) || 0),
        _updatedAt: Date.now(),
      };
      setLifeGoals((prev) =>
        prev.map((g) => {
          if (g.id !== goalId) return g;
          const nextDeposits = [...(g.deposits || []), newDeposit];
          const currentAmount = nextDeposits.reduce(
            (sum, d) => sum + (Number(d.amount) || 0),
            0
          );
          return {
            ...g,
            deposits: nextDeposits,
            currentAmount,
            updatedAt: nowIso,
            _updatedAt: Date.now(),
          };
        })
      );
      markDirty();
      addActivity(
        actorName,
        actorRole,
        `Menambah setoran tujuan sebesar ${formatRupiah(newDeposit.amount)}`,
        { actionType: "PAYMENT", module: "LIFE_SAVINGS" }
      );
    },
    [actorName, actorRole, setLifeGoals, markDirty, addActivity]
  );

  const deleteLifeGoalDeposit = useCallback(
    (goalId: string, depositId: string) => {
      trackDeletedId(depositId);
      const nowIso = new Date().toISOString();
      setLifeGoals((prev) =>
        prev.map((g) => {
          if (g.id !== goalId) return g;
          const nextDeposits = (g.deposits || []).filter((d) => d.id !== depositId);
          const currentAmount = nextDeposits.reduce(
            (sum, d) => sum + (Number(d.amount) || 0),
            0
          );
          return {
            ...g,
            deposits: nextDeposits,
            currentAmount,
            updatedAt: nowIso,
            _updatedAt: Date.now(),
          };
        })
      );
      markDirty();
      addActivity(actorName, actorRole, "Menghapus riwayat setoran tabungan masa depan", {
        actionType: "DELETE",
        module: "LIFE_SAVINGS",
      });
    },
    [actorName, actorRole, setLifeGoals, trackDeletedId, markDirty, addActivity]
  );

  const loadTemplateLifeGoals = useCallback(() => {
    const nowIso = new Date().toISOString();
    const now = Date.now();
    setLifeGoals((prev) => {
      const existingTitles = new Set(prev.map((g) => g.title.toLowerCase().trim()));
      const additions = DEFAULT_LIFE_GOAL_TEMPLATES.filter(
        (tpl) => !existingTitles.has(tpl.title.toLowerCase().trim())
      ).map((tpl) => ({
        ...tpl,
        id: `lg-${crypto.randomUUID()}`,
        currentAmount: 0,
        deposits: [],
        _updatedAt: now,
        createdAt: nowIso,
        updatedAt: nowIso,
      }));
      return [...prev, ...additions];
    });
    markDirty();
    addActivity(actorName, actorRole, "Memuat template target tabungan masa depan", {
      actionType: "CREATE",
      module: "LIFE_SAVINGS",
    });
  }, [actorName, actorRole, setLifeGoals, markDirty, addActivity]);

  return {
    addSavingContribution,
    editSavingContribution,
    deleteSavingContribution,
    addLifeGoal,
    updateLifeGoal,
    deleteLifeGoal,
    addLifeGoalDeposit,
    deleteLifeGoalDeposit,
    loadTemplateLifeGoals,
  };
}
