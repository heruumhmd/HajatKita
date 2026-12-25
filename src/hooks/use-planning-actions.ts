"use client";

import { useCallback } from "react";
import type {
  ActivityActionType,
  ActivityModule,
  AdminStep,
  AlignmentTopic,
  BudgetCategory,
  ChecklistItem,
  WeddingProject,
} from "@/types";
import { defaultAlignmentTopics } from "@/lib/default-templates";

export type AddActivityFn = (
  userName: string,
  userRole: "GROOM" | "BRIDE" | "COLLABORATOR",
  action: string,
  options?: {
    actionType?: ActivityActionType;
    module?: ActivityModule;
    details?: string;
  }
) => void;

interface UsePlanningActionsParams {
  actorName: string;
  actorRole: "GROOM" | "BRIDE" | "COLLABORATOR";
  setWedding: React.Dispatch<React.SetStateAction<WeddingProject>>;
  setChecklist: React.Dispatch<React.SetStateAction<ChecklistItem[]>>;
  setBudgetCategories: React.Dispatch<React.SetStateAction<BudgetCategory[]>>;
  setAlignmentTopics: React.Dispatch<React.SetStateAction<AlignmentTopic[]>>;
  setAdminSteps: React.Dispatch<React.SetStateAction<AdminStep[]>>;
  trackDeletedId: (id: string) => void;
  markDirty: () => void;
  onWeddingMutated?: (patch: Partial<WeddingProject>) => void;
  addActivity: AddActivityFn;
}

export function usePlanningActions({
  actorName,
  actorRole,
  setWedding,
  setChecklist,
  setBudgetCategories,
  setAlignmentTopics,
  setAdminSteps,
  trackDeletedId,
  markDirty,
  onWeddingMutated,
  addActivity,
}: UsePlanningActionsParams) {
  const updateWedding = useCallback(
    (data: Partial<WeddingProject>) => {
      const sanitized: Partial<WeddingProject> = { ...data };
      if (sanitized.targetBudget !== undefined) {
        const num = Number(sanitized.targetBudget);
        sanitized.targetBudget = Number.isFinite(num) && num >= 0 ? num : 0;
      }
      onWeddingMutated?.(sanitized);
      setWedding((prev) => ({ ...prev, ...sanitized }));
      markDirty();
      addActivity(actorName, actorRole, "Memperbarui informasi pernikahan", {
        actionType: "UPDATE",
        module: "WEDDING",
      });
    },
    [actorName, actorRole, setWedding, onWeddingMutated, markDirty, addActivity]
  );

  const addChecklist = useCallback(
    (item: Omit<ChecklistItem, "id">) => {
      const id = `chk-${crypto.randomUUID()}`;
      setChecklist((prev) => [{ ...item, id, _updatedAt: Date.now() }, ...prev]);
      markDirty();
      addActivity(actorName, actorRole, `Menambahkan tugas "${item.title}"`, {
        actionType: "CREATE",
        module: "CHECKLIST",
      });
    },
    [actorName, actorRole, setChecklist, markDirty, addActivity]
  );

  const editChecklist = useCallback(
    (item: ChecklistItem) => {
      setChecklist((prev) =>
        prev.map((c) => (c.id === item.id ? { ...item, _updatedAt: Date.now() } : c))
      );
      markDirty();
      addActivity(actorName, actorRole, `Memperbarui tugas "${item.title}"`, {
        actionType: "UPDATE",
        module: "CHECKLIST",
      });
    },
    [actorName, actorRole, setChecklist, markDirty, addActivity]
  );

  const toggleChecklist = useCallback(
    (id: string) => {
      setChecklist((prev) =>
        prev.map((c) =>
          c.id === id
            ? {
                ...c,
                status: c.status === "COMPLETED" ? "TODO" : "COMPLETED",
                _updatedAt: Date.now(),
              }
            : c
        )
      );
      markDirty();
      addActivity(actorName, actorRole, "Mengubah status tugas checklist", {
        actionType: "STATUS",
        module: "CHECKLIST",
      });
    },
    [actorName, actorRole, setChecklist, markDirty, addActivity]
  );

  const deleteChecklist = useCallback(
    (id: string) => {
      trackDeletedId(id);
      setChecklist((prev) => prev.filter((c) => c.id !== id));
      markDirty();
      addActivity(actorName, actorRole, "Menghapus tugas dari checklist", {
        actionType: "DELETE",
        module: "CHECKLIST",
      });
    },
    [actorName, actorRole, setChecklist, trackDeletedId, markDirty, addActivity]
  );

  const addBudgetCategory = useCallback(
    (item: Omit<BudgetCategory, "id">) => {
      const id = `bud-${crypto.randomUUID()}`;
      setBudgetCategories((prev) => [...prev, { ...item, id, _updatedAt: Date.now() }]);
      markDirty();
      addActivity(actorName, actorRole, `Menambahkan pos anggaran "${item.name}"`, {
        actionType: "CREATE",
        module: "BUDGET",
      });
    },
    [actorName, actorRole, setBudgetCategories, markDirty, addActivity]
  );

  const updateBudgetCategory = useCallback(
    (item: BudgetCategory) => {
      setBudgetCategories((prev) =>
        prev.map((b) => (b.id === item.id ? { ...item, _updatedAt: Date.now() } : b))
      );
      markDirty();
      addActivity(actorName, actorRole, `Memperbarui pos anggaran "${item.name}"`, {
        actionType: "UPDATE",
        module: "BUDGET",
      });
    },
    [actorName, actorRole, setBudgetCategories, markDirty, addActivity]
  );

  const deleteBudgetCategory = useCallback(
    (id: string) => {
      trackDeletedId(id);
      setBudgetCategories((prev) => prev.filter((b) => b.id !== id));
      markDirty();
      addActivity(actorName, actorRole, "Menghapus pos anggaran", {
        actionType: "DELETE",
        module: "BUDGET",
      });
    },
    [actorName, actorRole, setBudgetCategories, trackDeletedId, markDirty, addActivity]
  );

  const updateAlignmentAnswer = useCallback(
    (id: string, role: "GROOM" | "BRIDE", answer: string) => {
      const now = Date.now();
      setAlignmentTopics((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t;
          return role === "GROOM"
            ? { ...t, groomAnswer: answer, groomUpdatedAt: now, _updatedAt: now }
            : { ...t, brideAnswer: answer, brideUpdatedAt: now, _updatedAt: now };
        })
      );
      markDirty();
      addActivity(
        actorName,
        actorRole,
        answer.trim() ? "Memperbarui jawaban diskusi pranikah" : "Mengosongkan jawaban diskusi pranikah",
        { actionType: "UPDATE", module: "ALIGNMENT" }
      );
    },
    [actorName, actorRole, setAlignmentTopics, markDirty, addActivity]
  );

  const toggleAlignmentAgreed = useCallback(
    (id: string) => {
      const now = Date.now();
      setAlignmentTopics((prev) =>
        prev.map((t) => (t.id === id ? { ...t, isAgreed: !t.isAgreed, _updatedAt: now } : t))
      );
      markDirty();
      addActivity(actorName, actorRole, "Mengubah status kesepakatan pranikah", {
        actionType: "STATUS",
        module: "ALIGNMENT",
      });
    },
    [actorName, actorRole, setAlignmentTopics, markDirty, addActivity]
  );

  const addAlignmentTopic = useCallback(
    (question: string, category: AlignmentTopic["category"]) => {
      const id = `alg-${crypto.randomUUID()}`;
      setAlignmentTopics((prev) => [
        ...prev,
        {
          id,
          question,
          category,
          groomAnswer: "",
          brideAnswer: "",
          isAgreed: false,
          _updatedAt: Date.now(),
        },
      ]);
      markDirty();
      addActivity(actorName, actorRole, `Menambahkan topik diskusi "${question}"`, {
        actionType: "CREATE",
        module: "ALIGNMENT",
      });
    },
    [actorName, actorRole, setAlignmentTopics, markDirty, addActivity]
  );

  const editAlignmentTopic = useCallback(
    (id: string, question: string, category: AlignmentTopic["category"]) => {
      setAlignmentTopics((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, question, category, _updatedAt: Date.now() } : t
        )
      );
      markDirty();
      addActivity(actorName, actorRole, "Memperbarui topik diskusi pranikah", {
        actionType: "UPDATE",
        module: "ALIGNMENT",
      });
    },
    [actorName, actorRole, setAlignmentTopics, markDirty, addActivity]
  );

  const deleteAlignmentTopic = useCallback(
    (id: string) => {
      trackDeletedId(id);
      setAlignmentTopics((prev) => prev.filter((t) => t.id !== id));
      markDirty();
      addActivity(actorName, actorRole, "Menghapus topik diskusi pranikah", {
        actionType: "DELETE",
        module: "ALIGNMENT",
      });
    },
    [actorName, actorRole, setAlignmentTopics, trackDeletedId, markDirty, addActivity]
  );

  const loadRecommendedAlignmentTopics = useCallback(() => {
    const now = Date.now();
    setAlignmentTopics((prev) => {
      const existingQuestions = new Set(prev.map((t) => t.question.toLowerCase().trim()));
      const additions = defaultAlignmentTopics
        .filter((t) => !existingQuestions.has(t.question.toLowerCase().trim()))
        .map((t) => ({ ...t, id: `alg-${crypto.randomUUID()}`, _updatedAt: now }));
      return [...prev, ...additions];
    });
    markDirty();
    addActivity(actorName, actorRole, "Memuat rekomendasi topik diskusi pranikah", {
      actionType: "CREATE",
      module: "ALIGNMENT",
    });
  }, [actorName, actorRole, setAlignmentTopics, markDirty, addActivity]);

  const toggleAdminRequirement = useCallback(
    (stepId: string, reqId: string) => {
      const now = Date.now();
      setAdminSteps((prev) =>
        prev.map((step) => {
          if (step.id !== stepId) return step;
          return {
            ...step,
            requirements: step.requirements.map((r) =>
              r.id === reqId ? { ...r, isDone: !r.isDone, _updatedAt: now } : r
            ),
            _updatedAt: now,
          };
        })
      );
      markDirty();
      addActivity(actorName, actorRole, "Memperbarui checklist dokumen KUA", {
        actionType: "STATUS",
        module: "ADMINISTRATION",
      });
    },
    [actorName, actorRole, setAdminSteps, markDirty, addActivity]
  );

  return {
    updateWedding,
    addChecklist,
    editChecklist,
    toggleChecklist,
    deleteChecklist,
    addBudgetCategory,
    updateBudgetCategory,
    deleteBudgetCategory,
    updateAlignmentAnswer,
    toggleAlignmentAgreed,
    addAlignmentTopic,
    editAlignmentTopic,
    deleteAlignmentTopic,
    loadRecommendedAlignmentTopics,
    toggleAdminRequirement,
  };
}
