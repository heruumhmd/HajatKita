"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { signIn, signOut } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { mergePlanData, type MergeableRecord, type PlanData } from "@/lib/merge-plan-data";
import { cleanEmptyWedding, defaultFamilyQuota, officialAdminSteps } from "@/lib/default-templates";
import { logger } from "@/lib/logger";
import { showToastError, showToastInfo, showToastSuccess } from "@/lib/swal";
import {
  buildPartnerSnapshot,
  usePartnerActions,
  type PartnerSnapshotState,
} from "@/hooks/use-partner-actions";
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

const SYNC_CHANNEL_NAME = "hajat_kita_sync_v2";
const ACCOUNT_POLL_INTERVAL_MS = 3000;
const DEFAULT_POLL_INTERVAL_MS = 6000;
const FOCUS_REVALIDATE_COOLDOWN_MS = 1500;
const DEBOUNCE_SAVE_MS = 450;
const MAX_409_RETRIES = 3;
const RETRY_DELAYS_MS = [150, 400, 900];
const MAX_KEEPALIVE_BYTES = 60 * 1024;

export type SyncStatus = "idle" | "syncing" | "synced" | "offline";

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
  snapshotRef: React.MutableRefObject<WorkspaceSnapshot>;
  localRevisionRef: React.MutableRefObject<number>;
  profileRevisionRef: React.MutableRefObject<number>;
  weddingRevisionRef: React.MutableRefObject<number>;
  applyRemoteState: (wedding: WeddingProject, planData: PlanData, user?: User | null) => void;
  resetLocalState: (keepUser?: boolean) => void;
  setIsAuthModalOpen: (open: boolean) => void;
  setGuestEnteredWorkspace: (entered: boolean) => void;
}

function buildSyncBody(
  snapshot: WorkspaceSnapshot,
  user: User | null,
  baseVersion: number,
  options?: { profileExplicit?: boolean; explicitProfileSave?: boolean }
): Record<string, unknown> {
  const profileExplicit = options?.profileExplicit === true;
  return {
    baseVersion,
    ...(snapshot.resetAt ? { resetAt: snapshot.resetAt } : {}),
    ...(options?.explicitProfileSave ? { explicitProfileSave: true } : {}),
    wedding: snapshot.wedding,
    user: user
      ? {
          name: user.name,
          nickname: user.nickname,
          email: user.email,
          image: user.image,
          phone: user.phone,
          bio: user.bio,
          ...(profileExplicit
            ? {
                avatarCardId: user.avatarCardId,
                role: user.role,
                profileExplicit: true,
              }
            : {}),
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
  snapshotRef,
  localRevisionRef,
  profileRevisionRef,
  weddingRevisionRef,
  applyRemoteState,
  resetLocalState,
  setIsAuthModalOpen,
  setGuestEnteredWorkspace,
}: UseCloudSyncParams) {
  const router = useRouter();
  const pathname = usePathname();
  const userEmail = currentUser?.email?.toLowerCase().trim() || "";
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;

  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [hasLoadedRemote, setHasLoadedRemote] = useState(false);
  const lastSyncErrorRef = useRef<string | null>(null);

  const getLastSyncError = useCallback((): string | null => lastSyncErrorRef.current, []);

  const baseVersionRef = useRef(0);
  const lastEtagRef = useRef<string | null>(null);
  const syncedRevisionRef = useRef(0);
  const syncedProfileRevisionRef = useRef(0);
  const syncedWeddingRevisionRef = useRef(0);
  const hasLoadedRemoteForEmailRef = useRef<string | null>(null);
  const prevPartnerStateRef = useRef<PartnerSnapshotState | null>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastFocusFetchAtRef = useRef(0);
  const inFlightSavePromiseRef = useRef<Promise<boolean> | null>(null);
  const pendingSaveAfterFlightRef = useRef(false);
  const pendingExplicitProfileSaveRef = useRef(false);
  const pendingWeddingPatchRef = useRef<Partial<WeddingProject> | null>(null);
  const pendingUserPatchRef = useRef<Partial<User> | null>(null);
  const authEpochRef = useRef(0);
  const isLoggingOutRef = useRef(false);
  const inFlightFetchPromiseRef = useRef<Promise<void> | null>(null);
  const inFlightFetchForcedRef = useRef(false);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const saveAbortRef = useRef<AbortController | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const scheduleSaveRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (userEmail) {
      isLoggingOutRef.current = false;
      setHasLoadedRemote(hasLoadedRemoteForEmailRef.current === userEmail);
    } else {
      setHasLoadedRemote(false);
    }
  }, [userEmail]);

  const cancelScheduledSave = useCallback(() => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
  }, []);

  const overlayRemotePairingFields = useCallback(
    (localWedding: WeddingProject, remoteWedding: WeddingProject): WeddingProject => ({
      ...localWedding,
      id: remoteWedding.id,
      version: remoteWedding.version,
      inviteCode: remoteWedding.inviteCode,
      isPartnerConnected: remoteWedding.isPartnerConnected,
      primaryUserEmail: remoteWedding.primaryUserEmail,
      partnerUserEmail: remoteWedding.partnerUserEmail,
      partnerInfo: remoteWedding.partnerInfo,
      couple: remoteWedding.couple,
    }),
    []
  );

  const postBroadcast = useCallback(
    (
      type: "SYNCED" | "PARTNER_CHANGED" | "WORKSPACE_RESET" | "LOGOUT",
      email?: string
    ) => {
      try {
        channelRef.current?.postMessage({ type, email: email || "", version: baseVersionRef.current });
      } catch (err) {
        logger.warn("BroadcastChannel postMessage failed", err);
      }
    },
    []
  );

  // Write-only localStorage snapshots are intentionally skipped to avoid main-thread JSON.stringify jank.
  const persistCacheDebounced = useCallback((_email?: string | null) => {
    void _email;
  }, []);

  const fetchRemote = useCallback(
    async (options?: {
      force?: boolean;
      preserveLocalEdits?: boolean;
      suppressScheduleSave?: boolean;
    }) => {
      if (!isLoggedIn || !userEmail || isLoggingOutRef.current) return;

      // Coalesce concurrent GET /api/wedding/sync requests instead of aborting in-flight fetches
      if (inFlightFetchPromiseRef.current) {
        if (!options?.force || inFlightFetchForcedRef.current) {
          return inFlightFetchPromiseRef.current;
        }
        await inFlightFetchPromiseRef.current;
        if (!isLoggedIn || !userEmail || isLoggingOutRef.current) return;
      }

      const reqEpoch = authEpochRef.current;
      const isInitialForEmail = hasLoadedRemoteForEmailRef.current !== userEmail;
      const headers: HeadersInit = {};
      if (!options?.force && !isInitialForEmail && lastEtagRef.current) {
        headers["If-None-Match"] = lastEtagRef.current;
      }

      const controller = new AbortController();
      fetchAbortRef.current = controller;
      inFlightFetchForcedRef.current = Boolean(options?.force);

      const runFetch = (async () => {
        try {
          const res = await fetch("/api/wedding/sync", {
            method: "GET",
            credentials: "same-origin",
            headers,
            cache: "no-store",
            signal: controller.signal,
          });

          if (authEpochRef.current !== reqEpoch || isLoggingOutRef.current) return;

          if (res.status === 304) {
            if (localRevisionRef.current !== syncedRevisionRef.current) {
              scheduleSaveRef.current();
            } else {
              setSyncStatus("synced");
            }
            setHasLoadedRemote(true);
            return;
          }
          if (!res.ok) {
            if (res.status === 401) lastEtagRef.current = null;
            setSyncStatus("offline");
            setHasLoadedRemote(true);
            return;
          }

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
          if (authEpochRef.current !== reqEpoch || isLoggingOutRef.current || !data.success) return;

          if (!data.exists) {
            const hasUnsavedProfile = profileRevisionRef.current !== syncedProfileRevisionRef.current;
            if (!isInitialForEmail) {
              resetLocalState(true);
              syncedRevisionRef.current = localRevisionRef.current;
              syncedProfileRevisionRef.current = profileRevisionRef.current;
              syncedWeddingRevisionRef.current = weddingRevisionRef.current;
            }
            if (data.user && !hasUnsavedProfile) {
              applyRemoteState(
                snapshotRef.current.wedding,
                snapshotToPlanData(snapshotRef.current),
                data.user
              );
            }
            prevPartnerStateRef.current = null;
            hasLoadedRemoteForEmailRef.current = userEmail;
            setHasLoadedRemote(true);
            setLastSyncedAt(Date.now());
            setSyncStatus("synced");
            return;
          }

          const remoteWedding = data.wedding || cleanEmptyWedding;
          const remotePlan = data.planData || {};
          const remoteVersion =
            typeof data.version === "number" ? data.version : Number(remoteWedding.version ?? 0);
          const nextSnap = buildPartnerSnapshot(remoteWedding);
          const prevSnap = prevPartnerStateRef.current;
          const isWorkspaceSwitch = Boolean(
            !isInitialForEmail && prevSnap?.weddingId && nextSnap.weddingId && prevSnap.weddingId !== nextSnap.weddingId
          );

          if (!isInitialForEmail && prevSnap) {
            let notified = false;
            if (!prevSnap.isConnected && nextSnap.isConnected) {
              showToastSuccess(
                `Pasangan Anda (${nextSnap.partnerName || "Pasangan"}) baru saja terhubung! Workspace telah diselaraskan.`
              );
              notified = true;
            } else if (prevSnap.isConnected && !nextSnap.isConnected) {
              showToastInfo("Koneksi pasangan telah dibatalkan dari perangkat lain.");
              notified = true;
            } else if (
              prevSnap.isConnected &&
              nextSnap.isConnected &&
              (prevSnap.partnerName !== nextSnap.partnerName ||
                prevSnap.partnerAvatar !== nextSnap.partnerAvatar ||
                prevSnap.partnerRole !== nextSnap.partnerRole)
            ) {
              showToastInfo("Profil pasangan diperbarui dari perangkat lain.");
              notified = true;
            }
            if (isWorkspaceSwitch && !notified) {
              showToastInfo("Workspace diselaraskan dari perangkat lain.");
            }
          }

          const isDirty = localRevisionRef.current !== syncedRevisionRef.current;
          const hasUnsavedProfile = profileRevisionRef.current !== syncedProfileRevisionRef.current;
          const hasUnsavedWedding = weddingRevisionRef.current !== syncedWeddingRevisionRef.current;
          const remoteUserToApply = hasUnsavedProfile && !isWorkspaceSwitch ? undefined : (data.user ?? undefined);
          const preserveDirty = Boolean(options?.preserveLocalEdits && isDirty);

          if ((isInitialForEmail && !preserveDirty) || !isDirty || isWorkspaceSwitch) {
            baseVersionRef.current = remoteVersion;
            applyRemoteState(remoteWedding, remotePlan, remoteUserToApply);
            if (isWorkspaceSwitch) {
              syncedRevisionRef.current = localRevisionRef.current;
              syncedWeddingRevisionRef.current = weddingRevisionRef.current;
            } else if (!isDirty) {
              syncedRevisionRef.current = localRevisionRef.current;
            }
          } else {
            const merged = mergePlanData(remotePlan, snapshotToPlanData(snapshotRef.current));
            const mergedWedding = hasUnsavedWedding
              ? overlayRemotePairingFields(snapshotRef.current.wedding, remoteWedding)
              : remoteWedding;
            baseVersionRef.current = remoteVersion;
            applyRemoteState(mergedWedding, merged, remoteUserToApply);
            if (!options?.suppressScheduleSave) {
              scheduleSaveRef.current();
            }
          }

          prevPartnerStateRef.current = nextSnap;
          hasLoadedRemoteForEmailRef.current = userEmail;
          setHasLoadedRemote(true);
          setLastSyncedAt(Date.now());
          setSyncStatus(isDirty && !isWorkspaceSwitch ? "syncing" : "synced");
          persistCacheDebounced(userEmail);
        } catch (err) {
          if (controller.signal.aborted || authEpochRef.current !== reqEpoch || isLoggingOutRef.current) return;
          setSyncStatus("offline");
          setHasLoadedRemote(true);
          logger.warn("Failed to fetch remote wedding workspace", err);
        } finally {
          if (fetchAbortRef.current === controller) {
            inFlightFetchPromiseRef.current = null;
            inFlightFetchForcedRef.current = false;
          }
        }
      })();

      inFlightFetchPromiseRef.current = runFetch;
      return runFetch;
    },
    [
      isLoggedIn,
      userEmail,
      applyRemoteState,
      resetLocalState,
      localRevisionRef,
      profileRevisionRef,
      weddingRevisionRef,
      overlayRemotePairingFields,
      snapshotRef,
      persistCacheDebounced,
    ]
  );

  const executeSave = useCallback(
    async (
      retryCount = 0,
      options?: {
        explicitProfileSave?: boolean;
        weddingPatch?: Partial<WeddingProject>;
        userPatch?: Partial<User>;
      }
    ): Promise<boolean> => {
      cancelScheduledSave();

      if (retryCount === 0) lastSyncErrorRef.current = null;
      if (!isLoggedIn || !userEmail) {
        lastSyncErrorRef.current = "Silakan masuk dengan Google untuk menyimpan perubahan.";
        return false;
      }
      const reqEpoch = authEpochRef.current;
      if (hasLoadedRemoteForEmailRef.current !== userEmail) {
        await fetchRemote({ force: true, preserveLocalEdits: true, suppressScheduleSave: true });
        if (authEpochRef.current !== reqEpoch || hasLoadedRemoteForEmailRef.current !== userEmail) {
          lastSyncErrorRef.current = "Gagal memuat data awal dari server. Periksa koneksi internet Anda.";
          return false;
        }
      }
      if (inFlightSavePromiseRef.current && retryCount === 0) {
        pendingSaveAfterFlightRef.current = true;
        if (options?.explicitProfileSave) {
          pendingExplicitProfileSaveRef.current = true;
        }
        if (options?.weddingPatch) {
          pendingWeddingPatchRef.current = {
            ...(pendingWeddingPatchRef.current || {}),
            ...options.weddingPatch,
          };
        }
        if (options?.userPatch) {
          pendingUserPatchRef.current = {
            ...(pendingUserPatchRef.current || {}),
            ...options.userPatch,
          };
        }
        await inFlightSavePromiseRef.current;
        if (authEpochRef.current !== reqEpoch) return false;
        if (pendingSaveAfterFlightRef.current) {
          const nextExplicit = pendingExplicitProfileSaveRef.current;
          const nextPatch = pendingWeddingPatchRef.current || undefined;
          const nextUserPatch = pendingUserPatchRef.current || undefined;
          pendingSaveAfterFlightRef.current = false;
          pendingExplicitProfileSaveRef.current = false;
          pendingWeddingPatchRef.current = null;
          pendingUserPatchRef.current = null;
          return executeSave(0, {
            explicitProfileSave: nextExplicit,
            weddingPatch: nextPatch,
            userPatch: nextUserPatch,
          });
        }
        return localRevisionRef.current === syncedRevisionRef.current;
      }

      const revisionBeingSaved = localRevisionRef.current;
      const profileRevBeingSaved = profileRevisionRef.current;
      const weddingRevBeingSaved = weddingRevisionRef.current;
      const shouldSendProfile =
        profileRevBeingSaved !== syncedProfileRevisionRef.current || Boolean(options?.userPatch);
      const controller = new AbortController();
      if (retryCount === 0) saveAbortRef.current = controller;
      setSyncStatus("syncing");

      const effectiveSnapshot: WorkspaceSnapshot = options?.weddingPatch
        ? {
            ...snapshotRef.current,
            wedding: { ...snapshotRef.current.wedding, ...options.weddingPatch },
          }
        : snapshotRef.current;

      const effectiveUser: User | null =
        options?.userPatch && currentUserRef.current
          ? { ...currentUserRef.current, ...options.userPatch }
          : currentUserRef.current;

      const runPromise = (async (): Promise<boolean> => {
        try {
          const body = buildSyncBody(effectiveSnapshot, effectiveUser, baseVersionRef.current, {
            profileExplicit: shouldSendProfile,
            explicitProfileSave: options?.explicitProfileSave,
          });
          const res = await fetch("/api/wedding/sync", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: controller.signal,
          });

          if (authEpochRef.current !== reqEpoch) return false;

          if (res.status === 409) {
            const conflictData = (await res.json()) as {
              code?: string;
              unpaired?: boolean;
              version?: number;
              wedding?: WeddingProject | null;
              planData?: PlanData | null;
              user?: User | null;
              message?: string;
            };
            if (authEpochRef.current !== reqEpoch) return false;

            if (conflictData.code === "SLUG_TAKEN") {
              pendingSaveAfterFlightRef.current = false;
              pendingExplicitProfileSaveRef.current = false;
              pendingWeddingPatchRef.current = null;
              pendingUserPatchRef.current = null;
              const slugMsg =
                conflictData.message || "Slug undangan sudah digunakan oleh pasangan lain.";
              lastSyncErrorRef.current = slugMsg;
              setSyncStatus("synced");
              showToastError(slugMsg);
              return false;
            }

            const switchedWorkspace = Boolean(
              conflictData.unpaired ||
                (conflictData.wedding?.id &&
                  snapshotRef.current.wedding.id &&
                  conflictData.wedding.id !== snapshotRef.current.wedding.id)
            );
            if (switchedWorkspace) {
              pendingSaveAfterFlightRef.current = false;
              pendingExplicitProfileSaveRef.current = false;
              pendingWeddingPatchRef.current = null;
              pendingUserPatchRef.current = null;
              lastSyncErrorRef.current =
                conflictData.message || "Koneksi pasangan telah diputus dari perangkat lain.";
              lastEtagRef.current = null;
              if (conflictData.wedding) {
                baseVersionRef.current = Number(conflictData.version ?? conflictData.wedding.version ?? 0);
                applyRemoteState(
                  conflictData.wedding,
                  conflictData.planData || {},
                  conflictData.user ?? undefined
                );
                prevPartnerStateRef.current = buildPartnerSnapshot(conflictData.wedding);
              } else {
                baseVersionRef.current = 0;
                resetLocalState(true);
                prevPartnerStateRef.current = null;
              }
              syncedRevisionRef.current = localRevisionRef.current;
              syncedWeddingRevisionRef.current = weddingRevisionRef.current;
              syncedProfileRevisionRef.current = Math.max(
                syncedProfileRevisionRef.current,
                shouldSendProfile ? profileRevBeingSaved : syncedProfileRevisionRef.current
              );
              setSyncStatus("synced");
              showToastInfo(
                conflictData.message || "Koneksi pasangan telah diputus dari perangkat lain."
              );
              persistCacheDebounced(userEmail);
              return false;
            }

            if (retryCount < MAX_409_RETRIES && conflictData.wedding) {
              const etag = res.headers.get("ETag");
              if (etag) lastEtagRef.current = etag;
              baseVersionRef.current = Number(conflictData.version ?? baseVersionRef.current);
              const merged = mergePlanData(
                conflictData.planData || {},
                snapshotToPlanData(snapshotRef.current)
              );
              const hasUnsavedWedding =
                weddingRevisionRef.current !== syncedWeddingRevisionRef.current;
              const mergedWedding = hasUnsavedWedding
                ? overlayRemotePairingFields(snapshotRef.current.wedding, conflictData.wedding)
                : conflictData.wedding;
              const hasNewerProfile = profileRevisionRef.current !== syncedProfileRevisionRef.current;
              applyRemoteState(
                mergedWedding,
                merged,
                hasNewerProfile ? undefined : (conflictData.user ?? undefined)
              );
              await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[retryCount] ?? 900));
              if (authEpochRef.current !== reqEpoch) return false;
              return await executeSave(retryCount + 1, options);
            }

            lastSyncErrorRef.current =
              conflictData.message ||
              "Konflik sinkronisasi terjadi berulang. Muat ulang halaman lalu coba kembali.";
            setSyncStatus("offline");
            logger.warn("Sync save failed after max 409 retries", { retryCount });
            return false;
          }

          if (!res.ok) {
            if (res.status === 401) lastEtagRef.current = null;
            const errData = (await res.json().catch(() => null)) as { message?: string } | null;
            const msg =
              errData?.message ||
              (res.status === 401
                ? "Sesi login Anda berakhir. Silakan masuk kembali."
                : res.status === 413
                ? "Ukuran data melebihi batas maksimal server (2MB)."
                : "Perubahan belum berhasil disimpan ke server.");
            lastSyncErrorRef.current = msg;
            setSyncStatus("offline");
            logger.warn("Sync save rejected by server", { status: res.status });
            return false;
          }

          const etag = res.headers.get("ETag");
          if (etag) lastEtagRef.current = etag;
          const resData = (await res.json()) as {
            version?: number;
            inviteCode?: string;
            wedding?: WeddingProject;
            user?: User | null;
            planData?: PlanData;
          };
          if (authEpochRef.current !== reqEpoch) return false;

          if (typeof resData.version === "number") baseVersionRef.current = resData.version;
          if (shouldSendProfile) {
            syncedProfileRevisionRef.current = Math.max(
              syncedProfileRevisionRef.current,
              profileRevBeingSaved
            );
          }
          syncedWeddingRevisionRef.current = Math.max(
            syncedWeddingRevisionRef.current,
            weddingRevBeingSaved
          );

          const hasMoreLocalEdits = localRevisionRef.current !== revisionBeingSaved;
          if (!hasMoreLocalEdits && resData.wedding && resData.planData) {
            const nextWedding = resData.inviteCode
              ? { ...resData.wedding, inviteCode: resData.inviteCode }
              : resData.wedding;
            applyRemoteState(nextWedding, resData.planData, resData.user ?? undefined);
            prevPartnerStateRef.current = buildPartnerSnapshot(nextWedding);
            syncedRevisionRef.current = revisionBeingSaved;
          } else if (resData.wedding) {
            // Preserve newer in-flight local edits while adopting authoritative server metadata
            const updatedWedding = overlayRemotePairingFields(
              snapshotRef.current.wedding,
              resData.inviteCode
                ? { ...resData.wedding, inviteCode: resData.inviteCode }
                : resData.wedding
            );
            snapshotRef.current = { ...snapshotRef.current, wedding: updatedWedding };
            prevPartnerStateRef.current = buildPartnerSnapshot(updatedWedding);
            pendingSaveAfterFlightRef.current = true;
          }

          lastSyncErrorRef.current = null;
          setLastSyncedAt(Date.now());
          setSyncStatus(pendingSaveAfterFlightRef.current ? "syncing" : "synced");
          persistCacheDebounced(userEmail);
          postBroadcast("SYNCED", userEmail);
          return true;
        } catch (err) {
          if (controller.signal.aborted || authEpochRef.current !== reqEpoch) return false;
          lastSyncErrorRef.current = "Gagal terhubung ke server. Periksa koneksi internet Anda.";
          setSyncStatus("offline");
          logger.warn("Sync save failed", err);
          return false;
        } finally {
          if (retryCount === 0) {
            inFlightSavePromiseRef.current = null;
            if (
              authEpochRef.current === reqEpoch &&
              pendingSaveAfterFlightRef.current &&
              !saveTimeoutRef.current
            ) {
              const nextExplicit = pendingExplicitProfileSaveRef.current;
              const nextPatch = pendingWeddingPatchRef.current || undefined;
              const nextUserPatch = pendingUserPatchRef.current || undefined;
              pendingSaveAfterFlightRef.current = false;
              pendingExplicitProfileSaveRef.current = false;
              pendingWeddingPatchRef.current = null;
              pendingUserPatchRef.current = null;
              saveTimeoutRef.current = setTimeout(() => {
                void executeSave(0, {
                  explicitProfileSave: nextExplicit,
                  weddingPatch: nextPatch,
                  userPatch: nextUserPatch,
                });
              }, 50);
            }
          }
        }
      })();

      if (retryCount === 0) inFlightSavePromiseRef.current = runPromise;
      return runPromise;
    },
    [
      isLoggedIn,
      userEmail,
      cancelScheduledSave,
      localRevisionRef,
      profileRevisionRef,
      weddingRevisionRef,
      overlayRemotePairingFields,
      snapshotRef,
      fetchRemote,
      applyRemoteState,
      resetLocalState,
      persistCacheDebounced,
      postBroadcast,
    ]
  );

  const scheduleSave = useCallback(() => {
    persistCacheDebounced(userEmail);
    if (!isLoggedIn || !isInitialized) return;
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      void executeSave(0);
    }, DEBOUNCE_SAVE_MS);
  }, [isLoggedIn, isInitialized, userEmail, executeSave, persistCacheDebounced]);

  scheduleSaveRef.current = scheduleSave;

  const syncNow = useCallback(
    async (options?: {
      explicitProfileSave?: boolean;
      weddingPatch?: Partial<WeddingProject>;
      userPatch?: Partial<User>;
    }): Promise<boolean> => {
      if (!isLoggedIn) {
        lastSyncErrorRef.current = "Silakan masuk dengan Google untuk menyimpan perubahan.";
        return false;
      }
      return executeSave(0, options);
    },
    [isLoggedIn, executeSave]
  );

  const refreshWorkspace = useCallback(async (): Promise<void> => {
    await fetchRemote({ force: true });
  }, [fetchRemote]);

  const isPublicRoute =
    pathname === "/invitation" ||
    pathname.startsWith("/invitation/") ||
    pathname === "/registry" ||
    pathname.startsWith("/registry/") ||
    pathname === "/camera" ||
    pathname.startsWith("/camera/");
  const isAccountRoute = pathname === "/account";

  useEffect(() => {
    if (!isInitialized || !isLoggedIn || !userEmail || isPublicRoute) return;
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
    channelRef.current = ch;
    ch.onmessage = (event: MessageEvent<{ type?: string; email?: string }>) => {
      if (event.data?.email !== userEmail) return;
      if (event.data?.type === "LOGOUT") {
        resetLocalState(false);
      } else if (
        event.data?.type === "SYNCED" ||
        event.data?.type === "PARTNER_CHANGED" ||
        event.data?.type === "WORKSPACE_RESET"
      ) {
        void fetchRemote({ force: true });
      }
    };
    return () => {
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [isInitialized, isLoggedIn, userEmail, isPublicRoute, fetchRemote, resetLocalState]);

  useEffect(() => {
    if (!isInitialized || !isLoggedIn || !userEmail || isPublicRoute) return;
    const pollMs = isAccountRoute ? ACCOUNT_POLL_INTERVAL_MS : DEFAULT_POLL_INTERVAL_MS;
    if (isAccountRoute || hasLoadedRemoteForEmailRef.current !== userEmail) {
      void fetchRemote({ force: true });
    }

    const intervalId = window.setInterval(() => {
      if (!document.hidden) void fetchRemote();
    }, pollMs);

    const triggerFocusFetch = () => {
      const now = Date.now();
      if (now - lastFocusFetchAtRef.current < FOCUS_REVALIDATE_COOLDOWN_MS) return;
      lastFocusFetchAtRef.current = now;
      void fetchRemote();
    };
    const onVisibility = () => {
      if (!document.hidden) triggerFocusFetch();
    };
    const onFocus = () => triggerFocusFetch();
    const onOnline = () => void fetchRemote({ force: true });
    const onPageHide = () => {
      if (hasLoadedRemoteForEmailRef.current !== userEmail) return;
      if (localRevisionRef.current === syncedRevisionRef.current) return;
      const bodyStr = JSON.stringify(
        buildSyncBody(snapshotRef.current, currentUserRef.current, baseVersionRef.current, {
          profileExplicit: profileRevisionRef.current !== syncedProfileRevisionRef.current,
        })
      );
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

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [isInitialized, isLoggedIn, userEmail, isPublicRoute, isAccountRoute, fetchRemote, localRevisionRef, profileRevisionRef, snapshotRef]);

  const partnerActions = usePartnerActions({
    isLoggedIn,
    userEmail,
    currentUserRef,
    snapshotRef,
    baseVersionRef,
    lastEtagRef,
    localRevisionRef,
    syncedRevisionRef,
    prevPartnerStateRef,
    flushBeforePair: () => executeSave(0),
    cancelScheduledSave,
    applyRemoteState,
    resetLocalState,
    persistCacheDebounced,
    postBroadcast,
    snapshotToPlanData,
  });

  const loginWithGoogle = useCallback(() => {
    const callbackUrl =
      typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : "/";
    void signIn("google", { callbackUrl });
  }, []);

  const login = useCallback(() => {
    setIsAuthModalOpen(true);
  }, [setIsAuthModalOpen]);

  const logout = useCallback(async (): Promise<void> => {
    cancelScheduledSave();
    if (isLoggedIn && localRevisionRef.current !== syncedRevisionRef.current) {
      await syncNow();
    }
    isLoggingOutRef.current = true;
    authEpochRef.current += 1;
    fetchAbortRef.current?.abort();
    saveAbortRef.current?.abort();
    inFlightFetchPromiseRef.current = null;
    inFlightFetchForcedRef.current = false;
    pendingSaveAfterFlightRef.current = false;
    pendingExplicitProfileSaveRef.current = false;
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
    setHasLoadedRemote(false);
    prevPartnerStateRef.current = null;
    lastEtagRef.current = null;
    baseVersionRef.current = 0;
    syncedRevisionRef.current = 0;
    localRevisionRef.current = 0;
    profileRevisionRef.current = 0;
    syncedProfileRevisionRef.current = 0;
    weddingRevisionRef.current = 0;
    syncedWeddingRevisionRef.current = 0;
    setLastSyncedAt(null);
    setSyncStatus("idle");
    postBroadcast("LOGOUT", userEmail);
    resetLocalState(false);
    setGuestEnteredWorkspace(false);
    router.push("/");
  }, [
    userEmail,
    isLoggedIn,
    cancelScheduledSave,
    localRevisionRef,
    profileRevisionRef,
    weddingRevisionRef,
    syncNow,
    postBroadcast,
    resetLocalState,
    setGuestEnteredWorkspace,
    router,
  ]);

  const clearAllData = useCallback(async (): Promise<boolean> => {
    cancelScheduledSave();
    pendingSaveAfterFlightRef.current = false;
    pendingExplicitProfileSaveRef.current = false;
    if (inFlightSavePromiseRef.current) {
      await inFlightSavePromiseRef.current.catch(() => false);
    }
    if (!isLoggedIn) {
      resetLocalState(true);
      return true;
    }
    try {
      const res = await fetch("/api/wedding/reset", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseVersion: hasLoadedRemoteForEmailRef.current === userEmail ? baseVersionRef.current : undefined,
        }),
      });
      if (res.status === 409) {
        await fetchRemote({ force: true });
        return false;
      }
      if (!res.ok) return false;
      const data = (await res.json()) as {
        success?: boolean;
        version?: number;
        wedding?: WeddingProject;
        planData?: PlanData;
      };
      if (!data.success) return false;
      lastEtagRef.current = null;
      if (typeof data.version === "number") baseVersionRef.current = data.version;
      applyRemoteState(
        data.wedding || {
          ...snapshotRef.current.wedding,
          currentSavings: 0,
        },
        data.planData || {
          familyQuota: defaultFamilyQuota as unknown as MergeableRecord,
          adminSteps: officialAdminSteps as unknown as MergeableRecord[],
          resetAt: Date.now(),
        }
      );
      syncedRevisionRef.current = localRevisionRef.current;
      syncedWeddingRevisionRef.current = weddingRevisionRef.current;
      clearHajatStorageKeys();
      postBroadcast("WORKSPACE_RESET", userEmail);
      return true;
    } catch (err) {
      logger.warn("clearAllData reset failed", err);
      return false;
    }
  }, [
    isLoggedIn,
    userEmail,
    cancelScheduledSave,
    resetLocalState,
    applyRemoteState,
    fetchRemote,
    snapshotRef,
    localRevisionRef,
    weddingRevisionRef,
    postBroadcast,
  ]);

  return {
    scheduleSave,
    syncNow,
    getLastSyncError,
    refreshWorkspace,
    login,
    loginWithGoogle,
    logout,
    clearAllData,
    lastSyncedAt,
    syncStatus,
    hasLoadedRemote,
    ...partnerActions,
  };
}
