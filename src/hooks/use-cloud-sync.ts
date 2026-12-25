"use client";

import { useCallback, useEffect, useRef } from "react";
import { signIn, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { mergePlanData, type MergeableRecord, type PlanData } from "@/lib/merge-plan-data";
import { cleanEmptyWedding, defaultFamilyQuota, officialAdminSteps } from "@/lib/default-templates";
import { logger } from "@/lib/logger";
import type {
  ActivityLog,
  AdminStep,
  AlignmentTopic,
  BudgetCategory,
  ChecklistItem,
  FamilyQuota,
  GuestItem,
  LifeSavingsGoal,
  PostWeddingItem,
  RundownItem,
  SavingContribution,
  SeserahanItem,
  User,
  VendorMilestone,
  WeddingProject,
} from "@/types";

const STORAGE_KEY_PREFIX = "HAJAT_KITA_CACHE_V3:";
const GUEST_STORAGE_KEY = "HAJAT_KITA_GUEST_V3";
const SYNC_CHANNEL_NAME = "hajat_kita_sync_v2";
const POLL_INTERVAL_MS = 6000;
const DEBOUNCE_SAVE_MS = 450;
const CACHE_DEBOUNCE_MS = 400;
const MAX_409_RETRIES = 3;
const RETRY_DELAYS_MS = [150, 400, 900];
const MAX_KEEPALIVE_BYTES = 60 * 1024;

export interface WorkspaceSnapshot {
  wedding: WeddingProject;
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
  deletedItemIds: string[];
  resetAt?: number;
}

interface UseCloudSyncParams {
  isInitialized: boolean;
  isLoggedIn: boolean;
  currentUser: User | null;
  setCurrentUser: React.Dispatch<React.SetStateAction<User | null>>;
  snapshotRef: React.MutableRefObject<WorkspaceSnapshot>;
  localRevisionRef: React.MutableRefObject<number>;
  applyRemoteState: (wedding: WeddingProject, planData: PlanData, user?: User | null) => void;
  resetLocalState: (keepUser?: boolean) => void;
  setIsAuthModalOpen: (open: boolean) => void;
  setGuestEnteredWorkspace: (entered: boolean) => void;
}

function getCacheKey(email?: string | null): string {
  const clean = (email || "").toLowerCase().trim();
  return clean ? `${STORAGE_KEY_PREFIX}${clean}` : GUEST_STORAGE_KEY;
}

function buildSyncBody(
  snapshot: WorkspaceSnapshot,
  user: User | null,
  baseVersion: number
): Record<string, unknown> {
  return {
    baseVersion,
    ...(snapshot.resetAt ? { resetAt: snapshot.resetAt } : {}),
    wedding: snapshot.wedding,
    user: user
      ? {
          name: user.name,
          nickname: user.nickname,
          email: user.email,
          image: user.image,
          avatarCardId: user.avatarCardId,
          role: user.role,
          phone: user.phone,
          bio: user.bio,
        }
      : null,
    savingContributions: snapshot.savingContributions,
    checklist: snapshot.checklist,
    seserahan: snapshot.seserahan,
    postWedding: snapshot.postWedding,
    guests: snapshot.guests,
    familyQuota: snapshot.familyQuota,
    rundown: snapshot.rundown,
    budgetCategories: snapshot.budgetCategories,
    vendors: snapshot.vendors,
    alignmentTopics: snapshot.alignmentTopics,
    adminSteps: snapshot.adminSteps,
    activityLogs: snapshot.activityLogs,
    lifeGoals: snapshot.lifeGoals,
    deletedItemIds: snapshot.deletedItemIds,
  };
}

function snapshotToPlanData(s: WorkspaceSnapshot): PlanData {
  return {
    ...(s.resetAt ? { resetAt: s.resetAt } : {}),
    savingContributions: s.savingContributions as unknown as MergeableRecord[],
    checklist: s.checklist as unknown as MergeableRecord[],
    seserahan: s.seserahan as unknown as MergeableRecord[],
    postWedding: s.postWedding as unknown as MergeableRecord[],
    guests: s.guests as unknown as MergeableRecord[],
    familyQuota: s.familyQuota as unknown as MergeableRecord,
    rundown: s.rundown as unknown as MergeableRecord[],
    budgetCategories: s.budgetCategories as unknown as MergeableRecord[],
    vendors: s.vendors as unknown as MergeableRecord[],
    alignmentTopics: s.alignmentTopics as unknown as MergeableRecord[],
    adminSteps: s.adminSteps as unknown as MergeableRecord[],
    activityLogs: s.activityLogs as unknown as MergeableRecord[],
    lifeGoals: s.lifeGoals as unknown as MergeableRecord[],
    deletedItemIds: s.deletedItemIds,
  };
}

function clearHajatStorageKeys(): void {
  try {
    for (const store of [localStorage, sessionStorage]) {
      const keysToRemove: string[] = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (k && (k.startsWith("HAJAT_") || k.startsWith("hajat_"))) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => store.removeItem(k));
    }
  } catch (err) {
    logger.warn("Could not clear HajatKita storage keys on logout", err);
  }
}

export function useCloudSync({
  isInitialized,
  isLoggedIn,
  currentUser,
  setCurrentUser,
  snapshotRef,
  localRevisionRef,
  applyRemoteState,
  resetLocalState,
  setIsAuthModalOpen,
  setGuestEnteredWorkspace,
}: UseCloudSyncParams) {
  const router = useRouter();
  const baseVersionRef = useRef(0);
  const lastEtagRef = useRef<string | null>(null);
  const syncedRevisionRef = useRef(0);
  const hasLoadedRemoteForEmailRef = useRef<string | null>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cacheTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightSavePromiseRef = useRef<Promise<boolean> | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const postBroadcast = useCallback((type: "SYNCED" | "WORKSPACE_RESET" | "LOGOUT", email?: string) => {
    try {
      channelRef.current?.postMessage({ type, email: email || "", version: baseVersionRef.current });
    } catch (err) {
      logger.warn("BroadcastChannel postMessage failed", err);
    }
  }, []);

  const persistCacheDebounced = useCallback((email?: string | null) => {
    if (typeof window === "undefined") return;
    if (cacheTimeoutRef.current) clearTimeout(cacheTimeoutRef.current);
    cacheTimeoutRef.current = setTimeout(() => {
      try {
        localStorage.setItem(getCacheKey(email), JSON.stringify(snapshotRef.current));
      } catch (err) {
        logger.warn("Failed to cache workspace locally", err);
      }
    }, CACHE_DEBOUNCE_MS);
  }, [snapshotRef]);

  const fetchRemote = useCallback(
    async (options?: { force?: boolean }) => {
      const email = currentUser?.email?.toLowerCase().trim();
      if (!isLoggedIn || !email) return;

      const isInitialForEmail = hasLoadedRemoteForEmailRef.current !== email;
      const headers: HeadersInit = {};
      if (!options?.force && !isInitialForEmail && lastEtagRef.current) {
        headers["If-None-Match"] = lastEtagRef.current;
      }

      try {
        const res = await fetch("/api/wedding/sync", {
          method: "GET",
          credentials: "same-origin",
          headers,
          cache: "no-store",
        });

        if (res.status === 304) return;
        if (!res.ok) return;

        const etag = res.headers.get("ETag");
        if (etag) lastEtagRef.current = etag;

        const data = (await res.json()) as {
          success?: boolean;
          exists?: boolean;
          version?: number;
          wedding?: WeddingProject;
          user?: User | null;
          planData?: PlanData;
        };

        if (!data.success) return;

        if (!data.exists) {
          if (!isInitialForEmail) {
            resetLocalState(true);
            syncedRevisionRef.current = localRevisionRef.current;
          }
          hasLoadedRemoteForEmailRef.current = email;
          return;
        }

        const remoteWedding = data.wedding || cleanEmptyWedding;
        const remotePlan = data.planData || {};
        const remoteVersion = typeof data.version === "number" ? data.version : Number(remoteWedding.version ?? 0);
        const isDirty = localRevisionRef.current !== syncedRevisionRef.current;

        if (isInitialForEmail || !isDirty) {
          // Authoritative replace prevents guest-to-login leak and mirrors deletes/resets identically
          baseVersionRef.current = remoteVersion;
          applyRemoteState(remoteWedding, remotePlan, data.user ?? undefined);
          syncedRevisionRef.current = localRevisionRef.current;
          hasLoadedRemoteForEmailRef.current = email;
          persistCacheDebounced(email);
        } else {
          const merged = mergePlanData(remotePlan, snapshotToPlanData(snapshotRef.current));
          baseVersionRef.current = remoteVersion;
          applyRemoteState(remoteWedding, merged, data.user ?? undefined);
          persistCacheDebounced(email);
        }
      } catch (err) {
        logger.warn("Failed to fetch remote wedding workspace", err);
      }
    },
    [
      isLoggedIn,
      currentUser?.email,
      applyRemoteState,
      resetLocalState,
      localRevisionRef,
      snapshotRef,
      persistCacheDebounced,
    ]
  );

  const executeSave = useCallback(
    async (retryCount = 0): Promise<boolean> => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
      }

      const email = currentUser?.email?.toLowerCase().trim();
      if (!isLoggedIn || !email) return false;

      if (inFlightSavePromiseRef.current && retryCount === 0) {
        return inFlightSavePromiseRef.current;
      }

      const revisionBeingSaved = localRevisionRef.current;

      const runPromise = (async (): Promise<boolean> => {
        try {
          const body = buildSyncBody(snapshotRef.current, currentUser, baseVersionRef.current);
          const res = await fetch("/api/wedding/sync", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });

          if (res.status === 409 && retryCount < MAX_409_RETRIES) {
            const conflictData = (await res.json()) as {
              code?: string;
              version?: number;
              wedding?: WeddingProject;
              planData?: PlanData;
              user?: User | null;
            };
            if (conflictData.code === "SLUG_TAKEN") {
              return false;
            }
            const serverVersion = Number(conflictData.version ?? baseVersionRef.current);
            baseVersionRef.current = serverVersion;
            const merged = mergePlanData(
              conflictData.planData || {},
              snapshotToPlanData(snapshotRef.current)
            );
            applyRemoteState(
              conflictData.wedding || snapshotRef.current.wedding,
              merged,
              conflictData.user ?? undefined
            );
            const delay = RETRY_DELAYS_MS[retryCount] ?? 900;
            await new Promise((resolve) => setTimeout(resolve, delay));
            return await executeSave(retryCount + 1);
          }

          if (!res.ok) {
            logger.warn("Sync save rejected by server", { status: res.status });
            return false;
          }

          const etag = res.headers.get("ETag");
          if (etag) lastEtagRef.current = etag;

          const resData = (await res.json()) as {
            success?: boolean;
            version?: number;
            inviteCode?: string;
            wedding?: WeddingProject;
            user?: User | null;
            planData?: PlanData;
          };

          if (typeof resData.version === "number") {
            baseVersionRef.current = resData.version;
          }
          if (resData.wedding && resData.planData) {
            const nextWedding = resData.inviteCode
              ? { ...resData.wedding, inviteCode: resData.inviteCode }
              : resData.wedding;
            applyRemoteState(nextWedding, resData.planData, resData.user ?? undefined);
          }
          if (localRevisionRef.current === revisionBeingSaved) {
            syncedRevisionRef.current = revisionBeingSaved;
          }
          persistCacheDebounced(email);
          postBroadcast("SYNCED", email);
          return true;
        } catch (err) {
          logger.warn("Sync save failed", err);
          return false;
        } finally {
          if (retryCount === 0) {
            inFlightSavePromiseRef.current = null;
          }
        }
      })();

      if (retryCount === 0) {
        inFlightSavePromiseRef.current = runPromise;
      }
      return runPromise;
    },
    [
      isLoggedIn,
      currentUser,
      localRevisionRef,
      snapshotRef,
      applyRemoteState,
      persistCacheDebounced,
      postBroadcast,
    ]
  );

  const scheduleSave = useCallback(() => {
    persistCacheDebounced(currentUser?.email);
    if (!isLoggedIn || !isInitialized) return;
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      void executeSave(0);
    }, DEBOUNCE_SAVE_MS);
  }, [isLoggedIn, isInitialized, currentUser?.email, executeSave, persistCacheDebounced]);

  const syncNow = useCallback(async (): Promise<boolean> => {
    if (!isLoggedIn) return false;
    return executeSave(0);
  }, [isLoggedIn, executeSave]);

  const refreshWorkspace = useCallback(async (): Promise<void> => {
    await fetchRemote({ force: true });
  }, [fetchRemote]);

  // Initial load & visibility-aware polling + BroadcastChannel + focus/online/pagehide
  useEffect(() => {
    if (!isInitialized || !isLoggedIn || !currentUser?.email) return;
    const email = currentUser.email.toLowerCase().trim();
    void fetchRemote({ force: true });

    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        void fetchRemote();
      }
    }, POLL_INTERVAL_MS);

    const onVisibility = () => {
      if (!document.hidden) void fetchRemote();
    };
    const onFocus = () => void fetchRemote();
    const onOnline = () => void fetchRemote({ force: true });
    const onPageHide = () => {
      if (localRevisionRef.current === syncedRevisionRef.current) return;
      const bodyStr = JSON.stringify(buildSyncBody(snapshotRef.current, currentUser, baseVersionRef.current));
      if (bodyStr.length <= MAX_KEEPALIVE_BYTES) {
        void fetch("/api/wedding/sync", {
          method: "POST",
          credentials: "same-origin",
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body: bodyStr,
        });
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    window.addEventListener("pagehide", onPageHide);

    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (event: MessageEvent<{ type?: string; email?: string }>) => {
        if (event.data?.type === "LOGOUT" && event.data?.email === email) {
          resetLocalState(false);
        } else if (
          (event.data?.type === "SYNCED" || event.data?.type === "WORKSPACE_RESET") &&
          event.data?.email === email
        ) {
          void fetchRemote({ force: true });
        }
      };
    }

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("pagehide", onPageHide);
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [isInitialized, isLoggedIn, currentUser, fetchRemote, localRevisionRef, snapshotRef, resetLocalState]);

  const loginWithGoogle = useCallback(() => {
    const callbackUrl =
      typeof window !== "undefined"
        ? `${window.location.pathname}${window.location.search}`
        : "/";
    void signIn("google", { callbackUrl });
  }, []);

  const login = useCallback(() => {
    setIsAuthModalOpen(true);
  }, [setIsAuthModalOpen]);

  const logout = useCallback(async (): Promise<void> => {
    const email = currentUser?.email?.toLowerCase().trim() || "";
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    if (isLoggedIn && localRevisionRef.current !== syncedRevisionRef.current) {
      await syncNow();
    }
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    } catch (err) {
      logger.warn("Server logout request failed", err);
    }
    clearHajatStorageKeys();
    try {
      await signOut({ redirect: false });
    } catch (err) {
      logger.warn("NextAuth signOut failed", err);
    }
    hasLoadedRemoteForEmailRef.current = null;
    lastEtagRef.current = null;
    baseVersionRef.current = 0;
    syncedRevisionRef.current = 0;
    localRevisionRef.current = 0;
    postBroadcast("LOGOUT", email);
    resetLocalState(false);
    setGuestEnteredWorkspace(false);
    router.push("/");
  }, [
    currentUser?.email,
    isLoggedIn,
    localRevisionRef,
    syncNow,
    postBroadcast,
    resetLocalState,
    setGuestEnteredWorkspace,
    router,
  ]);

  const pairWithPartner = useCallback(
    async (inviteCode: string): Promise<{ success: boolean; message: string }> => {
      try {
        const res = await fetch("/api/partner/pair", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            inviteCode: inviteCode.trim().toUpperCase(),
            userName: currentUser?.name,
            userAvatarCardId: currentUser?.avatarCardId,
          }),
        });
        const data = (await res.json()) as {
          success?: boolean;
          message?: string;
          version?: number;
          wedding?: WeddingProject;
          user?: User | null;
          planData?: PlanData;
        };
        if (!res.ok || !data.success) {
          return { success: false, message: data.message || "Gagal menghubungkan pasangan." };
        }
        if (typeof data.version === "number") baseVersionRef.current = data.version;
        if (data.user) setCurrentUser(data.user);
        if (data.wedding) {
          applyRemoteState(data.wedding, data.planData || {}, data.user ?? undefined);
        }
        syncedRevisionRef.current = localRevisionRef.current;
        return { success: true, message: data.message || "Berhasil terhubung dengan pasangan." };
      } catch (err) {
        logger.warn("pairWithPartner failed", err);
        return { success: false, message: "Terjadi kendala jaringan saat menghubungkan pasangan." };
      }
    },
    [currentUser?.name, currentUser?.avatarCardId, setCurrentUser, applyRemoteState, localRevisionRef]
  );

  const unpairPartner = useCallback(async (): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/partner/unpair", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weddingId: snapshotRef.current.wedding.id || undefined }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        message?: string;
        version?: number;
        inviteCode?: string;
      };
      if (!res.ok || !data.success) {
        return { success: false, message: data.message || "Gagal memutus koneksi pasangan." };
      }
      if (typeof data.version === "number") baseVersionRef.current = data.version;
      const nextWedding: WeddingProject = {
        ...snapshotRef.current.wedding,
        isPartnerConnected: false,
        partnerInfo: undefined,
        couple: undefined,
        inviteCode: data.inviteCode || snapshotRef.current.wedding.inviteCode,
        version: data.version ?? snapshotRef.current.wedding.version,
      };
      applyRemoteState(nextWedding, snapshotToPlanData(snapshotRef.current));
      return { success: true, message: data.message || "Koneksi pasangan berhasil diputus." };
    } catch (err) {
      logger.warn("unpairPartner failed", err);
      return { success: false, message: "Terjadi kendala jaringan saat memutus koneksi." };
    }
  }, [snapshotRef, applyRemoteState]);

  const generateNewInviteCode = useCallback(async (): Promise<void> => {
    if (!isLoggedIn) return;
    try {
      const res = await fetch("/api/wedding/invite-code", {
        method: "POST",
        credentials: "same-origin",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { success?: boolean; inviteCode?: string; version?: number };
      if (data.success && data.inviteCode) {
        if (typeof data.version === "number") baseVersionRef.current = data.version;
        applyRemoteState(
          {
            ...snapshotRef.current.wedding,
            inviteCode: data.inviteCode,
            version: data.version ?? baseVersionRef.current,
          },
          snapshotToPlanData(snapshotRef.current)
        );
      }
    } catch (err) {
      logger.warn("generateNewInviteCode failed", err);
    }
  }, [isLoggedIn, snapshotRef, applyRemoteState]);

  const clearAllData = useCallback(async (): Promise<boolean> => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    if (!isLoggedIn) {
      resetLocalState(true);
      return true;
    }
    try {
      const res = await fetch("/api/wedding/reset", {
        method: "POST",
        credentials: "same-origin",
      });
      if (!res.ok) return false;
      const data = (await res.json()) as {
        success?: boolean;
        version?: number;
        wedding?: WeddingProject;
        planData?: PlanData;
      };
      if (!data.success) return false;
      if (typeof data.version === "number") baseVersionRef.current = data.version;
      applyRemoteState(
        data.wedding || { ...cleanEmptyWedding, targetBudget: 0, currentSavings: 0 },
        data.planData || {
          familyQuota: defaultFamilyQuota as unknown as MergeableRecord,
          adminSteps: officialAdminSteps as unknown as MergeableRecord[],
          resetAt: Date.now(),
        }
      );
      syncedRevisionRef.current = localRevisionRef.current;
      postBroadcast("WORKSPACE_RESET", currentUser?.email);
      return true;
    } catch (err) {
      logger.warn("clearAllData reset failed", err);
      return false;
    }
  }, [isLoggedIn, currentUser?.email, resetLocalState, applyRemoteState, localRevisionRef, postBroadcast]);

  return {
    scheduleSave,
    syncNow,
    refreshWorkspace,
    login,
    loginWithGoogle,
    logout,
    pairWithPartner,
    unpairPartner,
    generateNewInviteCode,
    clearAllData,
  };
}
