"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import {
  cleanEmptyWedding,
  defaultFamilyQuota,
  officialAdminSteps,
  defaultAlignmentTopics,
  autoDetectTypeAndModule,
} from "@/lib/default-templates";
import { sortKeysRecursively, canonicalizePlanPayload, hashPayload } from "@/lib/sync-hash";
import { getDefaultCuteCardForRole } from "@/lib/cute-cards";
import { showToastWarning } from "@/lib/swal";
import { UIModalProvider, useUIModals } from "@/context/ui-modal-context";
import { useCloudSync, type WorkspaceSnapshot } from "@/hooks/use-cloud-sync";
import { usePlanningActions } from "@/hooks/use-planning-actions";
import { useSavingsActions } from "@/hooks/use-savings-actions";
import { useGuestActions } from "@/hooks/use-guest-actions";
import type { PlanData } from "@/lib/merge-plan-data";
import type {
  ActivityActionType,
  ActivityLog,
  ActivityModule,
  AdminStep,
  AlignmentTopic,
  BudgetCategory,
  ChecklistItem,
  FamilyQuota,
  GuestItem,
  LifeSavingsDeposit,
  LifeSavingsGoal,
  PostWeddingItem,
  RSVPStatus,
  RundownItem,
  SavingContribution,
  SeserahanItem,
  User,
  VendorMilestone,
  WeddingProject,
} from "@/types";

export {
  cleanEmptyWedding,
  defaultFamilyQuota,
  officialAdminSteps,
  defaultAlignmentTopics,
  autoDetectTypeAndModule,
  sortKeysRecursively,
  canonicalizePlanPayload,
  hashPayload,
  useUIModals,
};

export function generateUniqueInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "HAJAT-";
  const bytes = new Uint8Array(6);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  }
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(bytes[i] % chars.length);
  }
  return result;
}

export interface WeddingContextType {
  isInitialized: boolean;
  wedding: WeddingProject;
  currentUser: User | null;
  isLoggedIn: boolean;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  isProfileModalOpen: boolean;
  setIsProfileModalOpen: (open: boolean) => void;
  isTourOpen: boolean;
  setIsTourOpen: (open: boolean) => void;
  guestEnteredWorkspace: boolean;
  setGuestEnteredWorkspace: (val: boolean) => void;
  savingContributions: SavingContribution[];
  checklist: ChecklistItem[];
  seserahan: SeserahanItem[];
  postWedding: PostWeddingItem[];
  guests: GuestItem[];
  familyQuota: FamilyQuota;
  rundown: RundownItem[];
  budgetCategories: BudgetCategory[];
  vendors: VendorMilestone[];
  alignmentTopics: AlignmentTopic[];
  adminSteps: AdminStep[];
  activityLogs: ActivityLog[];
  lifeGoals: LifeSavingsGoal[];
  login: () => void;
  loginWithGoogle: () => void;
  logout: () => Promise<void>;
  updateUserProfile: (data: Partial<User>) => void;
  requireAuth: (callback?: () => void) => boolean;
  pairWithPartner: (inviteCode: string) => Promise<{ success: boolean; message: string }>;
  unpairPartner: () => Promise<{ success: boolean; message: string }>;
  generateNewInviteCode: () => Promise<void>;
  syncNow: () => Promise<boolean>;
  refreshWorkspace: () => Promise<void>;
  updateWedding: (data: Partial<WeddingProject>) => void;
  addSavingContribution: (item: Omit<SavingContribution, "id"> & { id?: string }) => void;
  editSavingContribution: (idOrIdx: string | number, item: Omit<SavingContribution, "percentage">) => void;
  deleteSavingContribution: (idOrIdx: string | number) => void;
  addChecklist: (item: Omit<ChecklistItem, "id">) => void;
  editChecklist: (item: ChecklistItem) => void;
  toggleChecklist: (id: string) => void;
  deleteChecklist: (id: string) => void;
  addSeserahan: (item: Omit<SeserahanItem, "id">) => void;
  toggleSeserahan: (id: string) => void;
  editSeserahan: (item: SeserahanItem) => void;
  deleteSeserahan: (id: string) => void;
  addPostWedding: (item: Omit<PostWeddingItem, "id">) => void;
  editPostWedding: (item: PostWeddingItem) => void;
  togglePostWedding: (id: string) => void;
  claimPostWedding: (id: string, friendName: string) => void;
  deletePostWedding: (id: string) => void;
  addGuest: (item: Omit<GuestItem, "id">) => void;
  editGuest: (item: GuestItem) => void;
  deleteGuest: (id: string) => void;
  updateGuestRSVP: (id: string, status: RSVPStatus, pax?: number, note?: string) => void;
  recordEnvelope: (guestId: string, amount: number, giftDesc?: string) => void;
  updateFamilyQuota: (quota: Partial<FamilyQuota>, options?: { silent?: boolean }) => void;
  addRundown: (item: Omit<RundownItem, "id">) => void;
  editRundown: (item: RundownItem) => void;
  deleteRundown: (id: string) => void;
  addBudgetCategory: (item: Omit<BudgetCategory, "id">) => void;
  updateBudgetCategory: (item: BudgetCategory) => void;
  deleteBudgetCategory: (id: string) => void;
  addVendor: (item: Omit<VendorMilestone, "id">) => void;
  editVendor: (item: VendorMilestone) => void;
  toggleVendorStage: (vendorId: string, stageIdx: number) => void;
  deleteVendor: (id: string) => void;
  updateAlignmentAnswer: (id: string, role: "GROOM" | "BRIDE", answer: string) => void;
  toggleAlignmentAgreed: (id: string) => void;
  addAlignmentTopic: (question: string, category: AlignmentTopic["category"]) => void;
  editAlignmentTopic: (id: string, question: string, category: AlignmentTopic["category"]) => void;
  deleteAlignmentTopic: (id: string) => void;
  loadRecommendedAlignmentTopics: () => void;
  toggleAdminRequirement: (stepId: string, reqId: string) => void;
  addActivity: (
    userName: string,
    userRole: "GROOM" | "BRIDE" | "COLLABORATOR",
    action: string,
    options?: { actionType?: ActivityActionType; module?: ActivityModule; details?: string }
  ) => void;
  addLifeGoal: (
    goal: Omit<LifeSavingsGoal, "id" | "createdAt" | "updatedAt" | "deposits"> & {
      deposits?: LifeSavingsDeposit[];
    }
  ) => void;
  updateLifeGoal: (goal: LifeSavingsGoal) => void;
  deleteLifeGoal: (id: string) => void;
  addLifeGoalDeposit: (goalId: string, deposit: Omit<LifeSavingsDeposit, "id">) => void;
  deleteLifeGoalDeposit: (goalId: string, depositId: string) => void;
  loadTemplateLifeGoals: () => void;
  clearAllData: () => Promise<boolean>;
  loadTemplateData: () => void;
}

const WeddingContext = createContext<WeddingContextType | null>(null);

function WeddingProviderInner({
  children,
  initialAuthenticated = false,
}: {
  children: React.ReactNode;
  initialAuthenticated?: boolean;
}) {
  const { data: session, status: sessionStatus } = useSession();
  const modals = useUIModals();

  const [isInitialized, setIsInitialized] = useState(initialAuthenticated);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [wedding, setWedding] = useState<WeddingProject>(cleanEmptyWedding);
  const [savingContributions, setSavingContributions] = useState<SavingContribution[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [seserahan, setSeserahan] = useState<SeserahanItem[]>([]);
  const [postWedding, setPostWedding] = useState<PostWeddingItem[]>([]);
  const [guests, setGuests] = useState<GuestItem[]>([]);
  const [familyQuota, setFamilyQuota] = useState<FamilyQuota>(defaultFamilyQuota);
  const [rundown, setRundown] = useState<RundownItem[]>([]);
  const [budgetCategories, setBudgetCategories] = useState<BudgetCategory[]>([]);
  const [vendors, setVendors] = useState<VendorMilestone[]>([]);
  const [alignmentTopics, setAlignmentTopics] = useState<AlignmentTopic[]>([]);
  const [adminSteps, setAdminSteps] = useState<AdminStep[]>(officialAdminSteps);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [lifeGoals, setLifeGoals] = useState<LifeSavingsGoal[]>([]);
  const [deletedItemIds, setDeletedItemIds] = useState<string[]>([]);
  const [resetAt, setResetAt] = useState<number | undefined>(undefined);

  const localRevisionRef = useRef(0);
  const deletedItemIdsRef = useRef<Set<string>>(new Set());

  const snapshotRef = useRef<WorkspaceSnapshot>({
    wedding,
    savingContributions,
    checklist,
    seserahan,
    postWedding,
    guests,
    familyQuota,
    rundown,
    budgetCategories,
    vendors,
    alignmentTopics,
    adminSteps,
    activityLogs,
    lifeGoals,
    deletedItemIds,
    resetAt,
  });

  snapshotRef.current = {
    wedding,
    savingContributions,
    checklist,
    seserahan,
    postWedding,
    guests,
    familyQuota,
    rundown,
    budgetCategories,
    vendors,
    alignmentTopics,
    adminSteps,
    activityLogs,
    lifeGoals,
    deletedItemIds,
    resetAt,
  };

  useEffect(() => {
    if (sessionStatus === "loading") return;
    if (session?.user?.email) {
      const email = session.user.email.toLowerCase().trim();
      setCurrentUser((prev) => {
        if (prev && prev.email.toLowerCase() === email) return prev;
        const name = session.user?.name || "Calon Pengantin";
        return {
          id: `u-${email}`,
          name,
          nickname: name.split(" ")[0] || "Saya",
          email,
          image: session.user?.image || undefined,
          avatarCardId: getDefaultCuteCardForRole("GROOM").id,
          role: "GROOM",
          provider: "google",
        };
      });
    } else if (sessionStatus === "unauthenticated") {
      setCurrentUser(null);
    }
    setIsInitialized(true);
  }, [session, sessionStatus]);

  const isLoggedIn = Boolean(currentUser?.email);
  const actorName = currentUser?.name || "Calon Pengantin";
  const actorRole: "GROOM" | "BRIDE" | "COLLABORATOR" =
    currentUser?.role === "BRIDE" ? "BRIDE" : "GROOM";

  const applyRemoteState = useCallback(
    (nextWedding: WeddingProject, planData: PlanData, user?: User | null) => {
      if (user) setCurrentUser(user);
      setWedding(nextWedding);
      if (Array.isArray(planData.savingContributions)) {
        setSavingContributions(planData.savingContributions as unknown as SavingContribution[]);
      }
      if (Array.isArray(planData.checklist)) {
        setChecklist(planData.checklist as unknown as ChecklistItem[]);
      }
      if (Array.isArray(planData.seserahan)) {
        setSeserahan(planData.seserahan as unknown as SeserahanItem[]);
      }
      if (Array.isArray(planData.postWedding)) {
        setPostWedding(planData.postWedding as unknown as PostWeddingItem[]);
      }
      if (Array.isArray(planData.guests)) {
        setGuests(planData.guests as unknown as GuestItem[]);
      }
      if (planData.familyQuota) {
        setFamilyQuota({ ...defaultFamilyQuota, ...(planData.familyQuota as unknown as Partial<FamilyQuota>) });
      }
      if (Array.isArray(planData.rundown)) {
        setRundown(planData.rundown as unknown as RundownItem[]);
      }
      if (Array.isArray(planData.budgetCategories)) {
        setBudgetCategories(planData.budgetCategories as unknown as BudgetCategory[]);
      }
      if (Array.isArray(planData.vendors)) {
        setVendors(planData.vendors as unknown as VendorMilestone[]);
      }
      if (Array.isArray(planData.alignmentTopics)) {
        setAlignmentTopics(planData.alignmentTopics as unknown as AlignmentTopic[]);
      }
      if (Array.isArray(planData.adminSteps) && planData.adminSteps.length > 0) {
        setAdminSteps(planData.adminSteps as unknown as AdminStep[]);
      }
      if (Array.isArray(planData.activityLogs)) {
        setActivityLogs(planData.activityLogs as unknown as ActivityLog[]);
      }
      if (Array.isArray(planData.lifeGoals)) {
        setLifeGoals(planData.lifeGoals as unknown as LifeSavingsGoal[]);
      }
      if (Array.isArray(planData.deletedItemIds)) {
        deletedItemIdsRef.current = new Set(planData.deletedItemIds);
        setDeletedItemIds(planData.deletedItemIds);
      }
      if (typeof planData.resetAt === "number") {
        setResetAt(planData.resetAt);
      }
    },
    []
  );

  const resetLocalState = useCallback((keepUser = false) => {
    if (!keepUser) setCurrentUser(null);
    setWedding(cleanEmptyWedding);
    setSavingContributions([]);
    setChecklist([]);
    setSeserahan([]);
    setPostWedding([]);
    setGuests([]);
    setFamilyQuota(defaultFamilyQuota);
    setRundown([]);
    setBudgetCategories([]);
    setVendors([]);
    setAlignmentTopics([]);
    setAdminSteps(officialAdminSteps);
    setActivityLogs([]);
    setLifeGoals([]);
    deletedItemIdsRef.current.clear();
    setDeletedItemIds([]);
    setResetAt(undefined);
  }, []);

  const sync = useCloudSync({
    isInitialized,
    isLoggedIn,
    currentUser,
    setCurrentUser,
    snapshotRef,
    localRevisionRef,
    applyRemoteState,
    resetLocalState,
    setIsAuthModalOpen: modals.setIsAuthModalOpen,
    setGuestEnteredWorkspace: modals.setGuestEnteredWorkspace,
  });

  const markDirty = useCallback(() => {
    localRevisionRef.current += 1;
    sync.scheduleSave();
  }, [sync]);

  const trackDeletedId = useCallback((id: string) => {
    if (!id) return;
    deletedItemIdsRef.current.add(id);
    setDeletedItemIds(Array.from(deletedItemIdsRef.current).slice(-500));
  }, []);

  const addActivity = useCallback(
    (
      userName: string,
      userRole: "GROOM" | "BRIDE" | "COLLABORATOR",
      action: string,
      options?: { actionType?: ActivityActionType; module?: ActivityModule; details?: string }
    ) => {
      const detected = autoDetectTypeAndModule(action);
      const now = Date.now();
      const entry: ActivityLog = {
        id: `act-${crypto.randomUUID()}`,
        userName,
        userRole,
        action,
        actionType: options?.actionType || detected.actionType,
        module: options?.module || detected.module,
        details: options?.details,
        timeAgo: "Baru saja",
        timestamp: now,
        createdAt: new Date(now).toISOString(),
      };
      setActivityLogs((prev) => [entry, ...prev].slice(0, 200));
    },
    []
  );

  const planning = usePlanningActions({
    actorName,
    actorRole,
    setWedding,
    setChecklist,
    setBudgetCategories,
    setAlignmentTopics,
    setAdminSteps,
    trackDeletedId,
    markDirty,
    addActivity,
  });

  const savings = useSavingsActions({
    actorName,
    actorRole,
    setWedding,
    setSavingContributions,
    setLifeGoals,
    trackDeletedId,
    markDirty,
    addActivity,
  });

  const guestActions = useGuestActions({
    actorName,
    actorRole,
    setSeserahan,
    setPostWedding,
    setGuests,
    setFamilyQuota,
    setRundown,
    setVendors,
    trackDeletedId,
    markDirty,
    addActivity,
  });

  const updateUserProfile = useCallback(
    (data: Partial<User>) => {
      setCurrentUser((prev) => (prev ? { ...prev, ...data } : prev));
      markDirty();
      addActivity(data.name || actorName, data.role || actorRole, "Memperbarui profil akun", {
        actionType: "UPDATE",
        module: "PROFILE",
      });
    },
    [actorName, actorRole, markDirty, addActivity]
  );

  const requireAuth = useCallback(
    (callback?: () => void): boolean => {
      if (!isLoggedIn) {
        showToastWarning("Silakan masuk dengan Google untuk menyimpan perubahan.");
        modals.setIsAuthModalOpen(true);
        return false;
      }
      callback?.();
      return true;
    },
    [isLoggedIn, modals]
  );

  const loadTemplateData = useCallback(() => {
    planning.loadRecommendedAlignmentTopics();
    savings.loadTemplateLifeGoals();
  }, [planning, savings]);

  const value = useMemo<WeddingContextType>(
    () => ({
      isInitialized,
      wedding,
      currentUser,
      isLoggedIn,
      ...modals,
      savingContributions,
      checklist,
      seserahan,
      postWedding,
      guests,
      familyQuota,
      rundown,
      budgetCategories,
      vendors,
      alignmentTopics,
      adminSteps,
      activityLogs,
      lifeGoals,
      login: sync.login,
      loginWithGoogle: sync.loginWithGoogle,
      logout: sync.logout,
      updateUserProfile,
      requireAuth,
      pairWithPartner: sync.pairWithPartner,
      unpairPartner: sync.unpairPartner,
      generateNewInviteCode: sync.generateNewInviteCode,
      syncNow: sync.syncNow,
      refreshWorkspace: sync.refreshWorkspace,
      ...planning,
      ...savings,
      ...guestActions,
      addActivity,
      clearAllData: sync.clearAllData,
      loadTemplateData,
    }),
    [
      isInitialized,
      wedding,
      currentUser,
      isLoggedIn,
      modals,
      savingContributions,
      checklist,
      seserahan,
      postWedding,
      guests,
      familyQuota,
      rundown,
      budgetCategories,
      vendors,
      alignmentTopics,
      adminSteps,
      activityLogs,
      lifeGoals,
      sync,
      updateUserProfile,
      requireAuth,
      planning,
      savings,
      guestActions,
      addActivity,
      loadTemplateData,
    ]
  );

  return <WeddingContext.Provider value={value}>{children}</WeddingContext.Provider>;
}

export function WeddingProvider({
  children,
  initialAuthenticated = false,
}: {
  children: React.ReactNode;
  initialAuthenticated?: boolean;
}) {
  return (
    <UIModalProvider>
      <WeddingProviderInner initialAuthenticated={initialAuthenticated}>
        {children}
      </WeddingProviderInner>
    </UIModalProvider>
  );
}

export function useWedding(): WeddingContextType {
  const ctx = useContext(WeddingContext);
  if (!ctx) {
    throw new Error("useWedding must be used within a WeddingProvider");
  }
  return ctx;
}
