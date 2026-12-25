"use client";

import { useCallback } from "react";
import type { PlanData } from "@/lib/merge-plan-data";
import type {
  PairMergeStrategy,
  PairScenario,
  WorkspaceRichnessSummary,
} from "@/lib/workspace-reconciler";
import { logger } from "@/lib/logger";
import type { User, WeddingProject } from "@/types";
import type { WorkspaceSnapshot } from "@/hooks/use-cloud-sync";

export interface PairPreviewSideSummary extends WorkspaceRichnessSummary {
  ownerName: string;
  ownerEmail: string;
}

export interface PairPreviewResponse {
  success: boolean;
  message?: string;
  scenario?: PairScenario;
  requiresChoice?: boolean;
  richestSide?: "TARGET" | "JOINER" | "TIE";
  recommendedStrategy?: Exclude<PairMergeStrategy, "AUTO">;
  targetSummary?: PairPreviewSideSummary;
  joinerSummary?: PairPreviewSideSummary;
}

export interface PairReconciliationSummary {
  scenario: PairScenario;
  strategyUsed: Exclude<PairMergeStrategy, "AUTO">;
  richestSide: "TARGET" | "JOINER" | "TIE";
  targetItemCount: number;
  joinerItemCount: number;
  mergedItemCount: number;
}

export interface PairActionResult {
  success: boolean;
  message: string;
  reconciliation?: PairReconciliationSummary;
}

export interface PartnerSnapshotState {
  weddingId: string;
  isConnected: boolean;
  partnerEmail: string;
  partnerName: string;
  partnerAvatar: string;
  partnerRole: string;
}

interface UsePartnerActionsParams {
  isLoggedIn: boolean;
  userEmail: string;
  currentUserRef: React.MutableRefObject<User | null>;
  snapshotRef: React.MutableRefObject<WorkspaceSnapshot>;
  baseVersionRef: React.MutableRefObject<number>;
  lastEtagRef: React.MutableRefObject<string | null>;
  localRevisionRef: React.MutableRefObject<number>;
  syncedRevisionRef: React.MutableRefObject<number>;
  prevPartnerStateRef: React.MutableRefObject<PartnerSnapshotState | null>;
  flushBeforePair: () => Promise<boolean>;
  cancelScheduledSave: () => void;
  applyRemoteState: (wedding: WeddingProject, planData: PlanData, user?: User | null) => void;
  resetLocalState: (keepUser?: boolean) => void;
  persistCacheDebounced: (email?: string | null) => void;
  postBroadcast: (
    type: "SYNCED" | "PARTNER_CHANGED" | "WORKSPACE_RESET" | "LOGOUT",
    email?: string
  ) => void;
  snapshotToPlanData: (s: WorkspaceSnapshot) => PlanData;
}

export function buildPartnerSnapshot(wedding: WeddingProject): PartnerSnapshotState {
  return {
    weddingId: wedding.id || "",
    isConnected: Boolean(wedding.isPartnerConnected),
    partnerEmail: (wedding.partnerInfo?.email || wedding.partnerUserEmail || "").toLowerCase().trim(),
    partnerName: wedding.partnerInfo?.name || "",
    partnerAvatar: wedding.partnerInfo?.avatarCardId || "",
    partnerRole: wedding.partnerInfo?.role || "",
  };
}

export function usePartnerActions({
  isLoggedIn,
  userEmail,
  currentUserRef,
  snapshotRef,
  baseVersionRef,
  lastEtagRef,
  localRevisionRef,
  syncedRevisionRef,
  prevPartnerStateRef,
  flushBeforePair,
  cancelScheduledSave,
  applyRemoteState,
  resetLocalState,
  persistCacheDebounced,
  postBroadcast,
  snapshotToPlanData,
}: UsePartnerActionsParams) {
  const previewPairWithPartner = useCallback(
    async (inviteCode: string): Promise<PairPreviewResponse> => {
      try {
        if (isLoggedIn && localRevisionRef.current !== syncedRevisionRef.current) {
          await flushBeforePair();
        }
        const res = await fetch("/api/partner/pair/preview", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ inviteCode: inviteCode.trim().toUpperCase() }),
        });
        const data = (await res.json()) as PairPreviewResponse;
        if (!res.ok || !data.success) {
          return {
            success: false,
            message: data.message || "Gagal memeriksa kode pasangan.",
          };
        }
        return data;
      } catch (err) {
        logger.warn("previewPairWithPartner failed", err);
        return {
          success: false,
          message: "Terjadi kendala jaringan saat memeriksa kode pasangan.",
        };
      }
    },
    [isLoggedIn, localRevisionRef, syncedRevisionRef, flushBeforePair]
  );

  const pairWithPartner = useCallback(
    async (inviteCode: string, strategy?: PairMergeStrategy): Promise<PairActionResult> => {
      try {
        if (isLoggedIn && localRevisionRef.current !== syncedRevisionRef.current) {
          await flushBeforePair();
        }
        cancelScheduledSave();
        const activeUser = currentUserRef.current;
        const res = await fetch("/api/partner/pair", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            inviteCode: inviteCode.trim().toUpperCase(),
            strategy: strategy || "AUTO",
            userName: activeUser?.name,
            userAvatarCardId: activeUser?.avatarCardId,
          }),
        });
        const data = (await res.json()) as {
          success?: boolean;
          message?: string;
          version?: number;
          wedding?: WeddingProject;
          user?: User | null;
          planData?: PlanData;
          reconciliation?: PairReconciliationSummary;
        };
        if (!res.ok || !data.success) {
          return { success: false, message: data.message || "Gagal menghubungkan pasangan." };
        }
        lastEtagRef.current = null;
        if (typeof data.version === "number") baseVersionRef.current = data.version;
        if (data.wedding) {
          applyRemoteState(data.wedding, data.planData || {}, data.user ?? undefined);
          prevPartnerStateRef.current = buildPartnerSnapshot(data.wedding);
        }
        syncedRevisionRef.current = localRevisionRef.current;
        persistCacheDebounced(userEmail);
        postBroadcast("PARTNER_CHANGED", userEmail);
        return {
          success: true,
          message: data.message || "Berhasil terhubung dengan pasangan.",
          reconciliation: data.reconciliation,
        };
      } catch (err) {
        logger.warn("pairWithPartner failed", err);
        return { success: false, message: "Terjadi kendala jaringan saat menghubungkan pasangan." };
      }
    },
    [
      isLoggedIn,
      userEmail,
      currentUserRef,
      localRevisionRef,
      syncedRevisionRef,
      baseVersionRef,
      lastEtagRef,
      prevPartnerStateRef,
      flushBeforePair,
      cancelScheduledSave,
      applyRemoteState,
      persistCacheDebounced,
      postBroadcast,
    ]
  );

  const unpairPartner = useCallback(async (): Promise<{ success: boolean; message: string }> => {
    try {
      cancelScheduledSave();
      const res = await fetch("/api/partner/unpair", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weddingId: snapshotRef.current.wedding.id || undefined }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        exists?: boolean;
        message?: string;
        version?: number;
        inviteCode?: string;
        wedding?: WeddingProject | null;
        planData?: PlanData | null;
        user?: User | null;
      };
      if (!res.ok || !data.success) {
        return { success: false, message: data.message || "Gagal memutus koneksi pasangan." };
      }
      lastEtagRef.current = null;
      if (data.exists === false) {
        baseVersionRef.current = 0;
        resetLocalState(true);
        prevPartnerStateRef.current = null;
      } else if (data.wedding) {
        baseVersionRef.current = typeof data.version === "number" ? data.version : baseVersionRef.current;
        applyRemoteState(data.wedding, data.planData || {}, data.user ?? undefined);
        prevPartnerStateRef.current = buildPartnerSnapshot(data.wedding);
      } else {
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
        prevPartnerStateRef.current = buildPartnerSnapshot(nextWedding);
      }
      syncedRevisionRef.current = localRevisionRef.current;
      persistCacheDebounced(userEmail);
      postBroadcast("PARTNER_CHANGED", userEmail);
      return { success: true, message: data.message || "Koneksi pasangan berhasil diputus." };
    } catch (err) {
      logger.warn("unpairPartner failed", err);
      return { success: false, message: "Terjadi kendala jaringan saat memutus koneksi." };
    }
  }, [
    userEmail,
    snapshotRef,
    baseVersionRef,
    lastEtagRef,
    localRevisionRef,
    syncedRevisionRef,
    prevPartnerStateRef,
    cancelScheduledSave,
    resetLocalState,
    applyRemoteState,
    snapshotToPlanData,
    persistCacheDebounced,
    postBroadcast,
  ]);

  const generateNewInviteCode = useCallback(async (): Promise<boolean> => {
    if (!isLoggedIn) return false;
    try {
      const res = await fetch("/api/wedding/invite-code", {
        method: "POST",
        credentials: "same-origin",
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { success?: boolean; inviteCode?: string; version?: number };
      if (data.success && data.inviteCode) {
        lastEtagRef.current = null;
        if (typeof data.version === "number") baseVersionRef.current = data.version;
        applyRemoteState(
          {
            ...snapshotRef.current.wedding,
            inviteCode: data.inviteCode,
            version: data.version ?? baseVersionRef.current,
          },
          snapshotToPlanData(snapshotRef.current)
        );
        syncedRevisionRef.current = localRevisionRef.current;
        postBroadcast("PARTNER_CHANGED", userEmail);
        return true;
      }
      return false;
    } catch (err) {
      logger.warn("generateNewInviteCode failed", err);
      return false;
    }
  }, [
    isLoggedIn,
    userEmail,
    snapshotRef,
    baseVersionRef,
    lastEtagRef,
    localRevisionRef,
    syncedRevisionRef,
    applyRemoteState,
    snapshotToPlanData,
    postBroadcast,
  ]);

  return {
    previewPairWithPartner,
    pairWithPartner,
    unpairPartner,
    generateNewInviteCode,
  };
}
