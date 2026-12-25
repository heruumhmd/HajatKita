"use client";

import React, { useState, useEffect, useMemo, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { getEffectivePartner } from "@/lib/partner-helper";
import {
  User,
  Heart,
  Share2,
  Copy,
  Check,
  ShieldCheck,
  Database,
  Trash2,
  RefreshCw,
  ExternalLink,
  Sparkles,
  UserX,
  Link2,
  Compass,
  LogIn,
  LogOut,
  RotateCcw,
} from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { CuteAvatarBadge } from "@/components/profile/cute-card-badge";
import { PageHeader } from "@/components/ui/page-header";
import { PairPreviewModal } from "@/components/account/pair-preview-modal";
import type { PairPreviewResponse } from "@/hooks/use-partner-actions";
import type { PairMergeStrategy } from "@/lib/workspace-reconciler";
import {
  showToastSuccess,
  showToastInfo,
  showConfirmDialog,
  showSuccessAlert,
  showErrorAlert,
} from "@/lib/swal";

function formatSyncTime(epochMs: number | null): string {
  if (!epochMs) return "";
  try {
    return new Date(epochMs).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "";
  }
}

function AccountPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const joinParam = searchParams.get("join")?.trim().toUpperCase();

  const {
    wedding,
    updateWedding,
    clearAllData,
    currentUser,
    previewPairWithPartner,
    pairWithPartner,
    unpairPartner,
    generateNewInviteCode,
    requireAuth,
    syncNow,
    refreshWorkspace,
    lastSyncedAt,
    syncStatus,
    setIsAuthModalOpen,
    setGuestEnteredWorkspace,
    logout,
  } = useWedding();

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [partnerCodeInput, setPartnerCodeInput] = useState(joinParam || "");
  const [pairingLoading, setPairingLoading] = useState(false);
  const [unpairingLoading, setUnpairingLoading] = useState(false);
  const [rotatingCode, setRotatingCode] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [previewData, setPreviewData] = useState<PairPreviewResponse | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [hasRemoteUpdateWhileEditing, setHasRemoteUpdateWhileEditing] = useState(false);

  const [groomName, setGroomName] = useState(wedding.groomName || "");
  const [brideName, setBrideName] = useState(wedding.brideName || "");
  const [weddingDate, setWeddingDate] = useState(
    wedding.weddingDate ? wedding.weddingDate.slice(0, 10) : ""
  );
  const [city, setCity] = useState(wedding.city || "");
  const [venueName, setVenueName] = useState(wedding.venueName || "");
  const [venueAddress, setVenueAddress] = useState(wedding.venueAddress || "");
  const [targetBudget, setTargetBudget] = useState(
    wedding.targetBudget ? String(wedding.targetBudget) : ""
  );
  const [slug, setSlug] = useState(wedding.slug || "");

  const effectivePartner = useMemo(() => {
    return getEffectivePartner(wedding, currentUser);
  }, [wedding, currentUser]);

  const hasUserEditedRef = useRef(false);
  const lastAppliedProfileKeyRef = useRef("");

  const syncFormFromWedding = React.useCallback(() => {
    let effectiveGroom = wedding.groomName || "";
    let effectiveBride = wedding.brideName || "";

    if (!effectiveGroom) {
      if (currentUser?.role === "GROOM" && currentUser?.name) {
        effectiveGroom = currentUser.name;
      } else if (effectivePartner?.role === "GROOM" && effectivePartner?.name) {
        effectiveGroom = effectivePartner.name;
      }
    }

    if (!effectiveBride) {
      if (currentUser?.role === "BRIDE" && currentUser?.name) {
        effectiveBride = currentUser.name;
      } else if (effectivePartner?.role === "BRIDE" && effectivePartner?.name) {
        effectiveBride = effectivePartner.name;
      }
    }

    if (
      effectiveGroom &&
      effectiveBride &&
      effectiveGroom.trim().toLowerCase() === effectiveBride.trim().toLowerCase()
    ) {
      if (currentUser?.role === "BRIDE") {
        effectiveBride = currentUser.name || effectiveBride;
        effectiveGroom =
          effectivePartner?.role === "GROOM" && effectivePartner?.name ? effectivePartner.name : "";
      } else if (currentUser?.role === "GROOM") {
        effectiveGroom = currentUser.name || effectiveGroom;
        effectiveBride =
          effectivePartner?.role === "BRIDE" && effectivePartner?.name ? effectivePartner.name : "";
      }
    }

    setGroomName(effectiveGroom);
    setBrideName(effectiveBride);
    setWeddingDate(wedding.weddingDate ? wedding.weddingDate.slice(0, 10) : "");
    setCity(wedding.city || "");
    setVenueName(wedding.venueName || "");
    setVenueAddress(wedding.venueAddress || "");
    setTargetBudget(wedding.targetBudget ? String(wedding.targetBudget) : "");
    setSlug(wedding.slug || "");
    lastAppliedProfileKeyRef.current = `${wedding.id}:${wedding.version ?? 0}`;
  }, [wedding, currentUser, effectivePartner]);

  const refreshWorkspaceRef = useRef(refreshWorkspace);
  refreshWorkspaceRef.current = refreshWorkspace;

  useEffect(() => {
    void refreshWorkspaceRef.current();
  }, []);

  useEffect(() => {
    if (joinParam) {
      setPartnerCodeInput(joinParam);
    }
  }, [joinParam]);

  useEffect(() => {
    const incomingKey = `${wedding.id}:${wedding.version ?? 0}`;
    if (hasUserEditedRef.current) {
      if (lastAppliedProfileKeyRef.current && incomingKey !== lastAppliedProfileKeyRef.current) {
        setHasRemoteUpdateWhileEditing(true);
      }
      return;
    }
    setHasRemoteUpdateWhileEditing(false);
    syncFormFromWedding();
  }, [wedding.id, wedding.version, syncFormFromWedding]);

  const handleLogout = async () => {
    const isConfirmed = await showConfirmDialog({
      title: "Keluar dari Akun?",
      text: "Apakah Anda yakin ingin keluar? Seluruh rencana Anda tetap tersimpan aman di database cloud.",
      confirmButtonText: "Ya, Keluar",
      cancelButtonText: "Batal",
      isDestructive: true,
      icon: "warning",
    });
    if (!isConfirmed) return;
    setIsLoggingOut(true);
    showToastSuccess("Sedang keluar dari akun...");
    await logout();
  };

  const getOrigin = () => {
    return typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  };

  const getJoinUrl = () => {
    return `${getOrigin()}/account?join=${wedding.inviteCode}`;
  };

  const copyCode = () => {
    void syncNow();
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(wedding.inviteCode);
      setCopiedCode(true);
      showToastSuccess("Kode pasangan berhasil disalin.");
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const copyLink = () => {
    void syncNow();
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(getJoinUrl());
      setCopiedLink(true);
      showToastSuccess("Tautan bergabung berhasil disalin.");
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const shareWhatsApp = () => {
    void syncNow();
    showToastInfo("Membuka WhatsApp untuk berbagi tautan...");
    const message = encodeURIComponent(
      `Halo! Yuk gabung ke Wedding Workspace "Hajat Kita" untuk merencanakan pernikahan kita bersama.\n\nKlik tautan ini untuk langsung terhubung:\n${getJoinUrl()}\n\natau gunakan Kode Pasangan: *${wedding.inviteCode}* di menu Akun & Pasangan.`
    );
    window.open(`https://wa.me/?text=${message}`, "_blank");
  };

  const handleRotateInviteCode = async () => {
    if (!requireAuth()) return;
    const isConfirmed = await showConfirmDialog({
      title: "Buat Kode Undangan Baru?",
      text: "Kode lama tidak akan berlaku lagi setelah diperbarui. Koneksi pasangan yang sudah aktif tidak akan terputus.",
      confirmButtonText: "Ya, Buat Baru",
      cancelButtonText: "Batal",
      icon: "question",
    });
    if (!isConfirmed) return;
    setRotatingCode(true);
    const ok = await generateNewInviteCode();
    setRotatingCode(false);
    if (ok) {
      showToastSuccess("Kode undangan baru berhasil dibuat.");
    } else {
      await showErrorAlert("Gagal Memperbarui Kode", "Tidak dapat membuat kode undangan baru saat ini. Silakan coba lagi.");
    }
  };

  const executePairWithStrategy = async (code: string, strategy: PairMergeStrategy) => {
    setPairingLoading(true);
    setFeedbackMessage(null);
    const res = await pairWithPartner(code, strategy);
    setPairingLoading(false);
    setIsPreviewOpen(false);
    setPreviewData(null);

    if (res.success) {
      const summaryText = res.reconciliation
        ? ` (${res.reconciliation.mergedItemCount} item rencana tersinkron · prioritas: ${
            res.reconciliation.richestSide === "JOINER"
              ? "workspace Anda"
              : res.reconciliation.richestSide === "TARGET"
              ? "workspace pemilik kode"
              : "seimbang"
          })`
        : "";
      const fullMessage = `${res.message}${summaryText}`;
      setFeedbackMessage({ text: fullMessage, type: "success" });
      setPartnerCodeInput("");
      hasUserEditedRef.current = false;
      setHasRemoteUpdateWhileEditing(false);
      await showSuccessAlert("Berhasil Terhubung!", fullMessage);
    } else {
      setFeedbackMessage({ text: res.message, type: "error" });
      await showErrorAlert("Gagal Menghubungkan", res.message);
    }
  };

  const handlePairing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth()) return;
    const code = partnerCodeInput.trim().toUpperCase();
    if (!code) return;

    setPairingLoading(true);
    setFeedbackMessage(null);

    const preview = await previewPairWithPartner(code);
    if (!preview.success) {
      setPairingLoading(false);
      const errMsg = preview.message || "Gagal memeriksa kode pasangan.";
      setFeedbackMessage({ text: errMsg, type: "error" });
      await showErrorAlert("Gagal Memeriksa Kode", errMsg);
      return;
    }

    if (preview.requiresChoice) {
      setPairingLoading(false);
      setPreviewData(preview);
      setIsPreviewOpen(true);
      return;
    }

    await executePairWithStrategy(code, preview.recommendedStrategy || "AUTO");
  };

  const handleUnpair = async () => {
    if (!requireAuth()) return;
    const isConfirmed = await showConfirmDialog({
      title: "Batalkan Hubungan Pasangan?",
      text: "Seluruh data rencana bersama Anda TIDAK HILANG dan tetap tersimpan aman di database. Data akan dipulihkan otomatis jika Anda terhubung kembali dengan orang yang sama.",
      confirmButtonText: "Ya, Batalkan",
      cancelButtonText: "Kembali",
      isDestructive: true,
      icon: "warning",
    });
    if (!isConfirmed) return;

    setUnpairingLoading(true);
    setFeedbackMessage(null);
    const res = await unpairPartner();
    setUnpairingLoading(false);

    if (res.success) {
      hasUserEditedRef.current = false;
      setHasRemoteUpdateWhileEditing(false);
      setFeedbackMessage({ text: res.message, type: "success" });
      await showSuccessAlert("Berhasil Membatalkan", res.message);
    } else {
      setFeedbackMessage({ text: res.message, type: "error" });
      await showErrorAlert("Gagal", res.message);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth()) return;
    hasUserEditedRef.current = false;
    setHasRemoteUpdateWhileEditing(false);
    updateWedding({
      groomName,
      brideName,
      weddingDate: weddingDate
        ? weddingDate.includes("T")
          ? weddingDate
          : `${weddingDate}T00:00:00`
        : "",
      city,
      venueName,
      venueAddress,
      targetBudget: parseFloat(targetBudget) || 0,
      slug: slug ? slug.toLowerCase().replace(/[^a-z0-9-]/g, "-") : "",
    });

    const ok = await syncNow({ explicitProfileSave: true });
    if (ok) {
      setSaveSuccess(true);
      showToastSuccess("Profil pernikahan berhasil disimpan & disinkronkan.");
      setTimeout(() => setSaveSuccess(false), 3000);
    } else {
      hasUserEditedRef.current = true;
      await showErrorAlert(
        "Gagal Menyimpan Profil",
        "Perubahan belum berhasil disinkronkan ke server. Periksa slug atau koneksi internet Anda lalu coba kembali."
      );
    }
  };

  const handleClearAll = async () => {
    if (!requireAuth()) return;
    const isConfirmed = await showConfirmDialog({
      title: "Kosongkan Semua Data Rencana?",
      text: "Apakah Anda yakin ingin mengosongkan semua data rencana? Seluruh data tamu, budget, checklist, rundown, vendor, dan seserahan akan dihapus bersih (data profil pernikahan Anda tetap aman).",
      confirmButtonText: "Ya, Kosongkan",
      isDestructive: true,
      icon: "warning",
    });
    if (!isConfirmed) return;

    await clearAllData();
    setTargetBudget("");
    await showSuccessAlert(
      "Data Rencana Dikosongkan",
      "Semua data rencana berhasil dikosongkan. Data profil pernikahan Anda tetap tersimpan!"
    );
  };

  const syncLabel =
    syncStatus === "syncing"
      ? "Menyinkronkan..."
      : syncStatus === "offline"
      ? "Offline"
      : lastSyncedAt
      ? `Tersinkron · ${formatSyncTime(lastSyncedAt)}`
      : "Siap tersinkron";

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeader
        accent="soga"
        icon={<User className="w-5 h-5" />}
        eyebrow="Akun & Kolaborasi"
        title="Profil Pernikahan & Sinkronisasi Pasangan"
        description="Sinkronisasi real-time antar perangkat, deteksi pasangan otomatis, dan rekonsiliasi data terbanyak."
        meta={
          currentUser ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF8F5] border border-[#E6DFD3] px-3 py-1.5 text-[11px] font-semibold text-[#57534E] shrink-0">
              <span
                className={`h-2 w-2 rounded-full ${
                  syncStatus === "offline"
                    ? "bg-[#991B1B]"
                    : syncStatus === "syncing"
                    ? "bg-[#855F22] animate-pulse"
                    : "bg-[#166534]"
                }`}
                aria-hidden="true"
              />
              <span className="font-mono">{syncLabel}</span>
            </span>
          ) : null
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setGuestEnteredWorkspace(false);
                router.push("/");
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F3EFE8] border border-[#D5CBB8] text-[#1C1917] font-semibold text-xs transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#8C3B2B]" aria-hidden="true" />
              <span>Halaman Utama</span>
            </button>

            {currentUser ? (
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#991B1B] font-semibold text-xs transition-colors disabled:opacity-50"
                title="Keluar dari sesi akun ini"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isLoggingOut ? "Keluar..." : "Keluar Akun"}</span>
              </button>
            ) : null}
          </div>
        }
      />

      {/* Offline Guest Mode Alert Banner */}
      {!currentUser ? (
        <div className="p-4 sm:p-5 bg-[#FBF5E8] border border-[#E8CF9A] rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white border border-[#E8CF9A] flex items-center justify-center text-[#855F22] shrink-0">
              <Compass className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <span className="font-bold text-[#1C1917] block font-serif text-sm">
                Mode Tamu / Offline Aktif
              </span>
              <span className="text-[#6B4B1B] text-[11px] leading-relaxed">
                Anda sedang mengelola data lokal di peramban ini. Masuk dengan Google untuk mengunci sinkronisasi permanen bersama pasangan.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto pt-1 sm:pt-0">
            <button
              type="button"
              onClick={() => {
                setGuestEnteredWorkspace(false);
                router.push("/");
              }}
              className="px-3 py-2 rounded-xl bg-white border border-[#D5CBB8] text-[#1C1917] hover:bg-[#F3EFE8] font-semibold text-xs transition-colors"
            >
              ← Landing Page
            </button>
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Masuk Akun</span>
            </button>
          </div>
        </div>
      ) : null}

      {saveSuccess ? (
        <div className="p-4 bg-[#ECFDF5] border border-[#A7F3D0] text-[#166534] rounded-2xl text-xs font-semibold flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Profil pernikahan berhasil diperbarui dan tersimpan permanen di database.</span>
        </div>
      ) : null}

      {feedbackMessage ? (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex items-start gap-2 ${
            feedbackMessage.type === "success"
              ? "bg-[#ECFDF5] border border-[#A7F3D0] text-[#166534]"
              : "bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]"
          }`}
        >
          {feedbackMessage.type === "success" ? (
            <Check className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <UserX className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{feedbackMessage.text}</span>
        </div>
      ) : null}

      {joinParam && !wedding.isPartnerConnected ? (
        <div className="p-4 sm:p-5 bg-[#FBF5E8] border-2 border-[#E8CF9A] rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white border border-[#E8CF9A] flex items-center justify-center text-[#8C3B2B] shrink-0">
              <Heart className="w-4 h-4 fill-[#8C3B2B]" aria-hidden="true" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-[#1C1917] font-serif">
                Undangan Bergabung ke Duo Workspace Pasangan
              </h4>
              <p className="text-xs text-[#6B4B1B] mt-0.5">
                Kode Undangan: <strong className="font-mono font-bold text-[#8C3B2B]">{joinParam}</strong> sudah terpasang. Klik tombol untuk memeriksa dan menghubungkan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handlePairing}
            disabled={pairingLoading}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] disabled:opacity-60 text-white font-semibold text-xs transition-colors shrink-0"
          >
            {pairingLoading ? "Memeriksa..." : "Hubungkan Sekarang"}
          </button>
        </div>
      ) : null}

      {/* 1. Duo Workspace & Partner Synchronization Card */}
      <section
        id="tour-account-pair"
        className="bg-white rounded-2xl p-4 sm:p-6 border border-[#E6DFD3] shadow-editorial-sm space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E6DFD3]">
          <div className="flex items-center gap-2 text-[#1C1917]">
            <ShieldCheck className="w-5 h-5 text-[#166534] shrink-0" aria-hidden="true" />
            <h2 className="text-base sm:text-lg font-bold font-serif">
              Kolaborasi Pasangan (Duo Workspace)
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-[#57534E] bg-[#F3EFE8] px-2.5 py-1 rounded-full self-start sm:self-center">
            Deteksi Cross-Device Otomatis
          </span>
        </div>

        {wedding.isPartnerConnected && effectivePartner ? (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#ECFDF5]/60 border border-[#A7F3D0] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#A7F3D0]/80">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#166534] font-serif">
                <Heart className="w-4 h-4 fill-[#8C3B2B] text-[#8C3B2B] shrink-0" aria-hidden="true" />
                <span>Akun Saling Terhubung (Duo Workspace Aktif)</span>
              </div>
              <span className="text-[11px] font-semibold text-[#166534] bg-white border border-[#A7F3D0] px-2.5 py-0.5 rounded-full self-start sm:self-center">
                Saling Terhubung
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-7 gap-3 items-center">
              <div className="md:col-span-3 p-3.5 bg-white rounded-xl border border-[#E6DFD3] flex items-center gap-3">
                <CuteAvatarBadge cardId={currentUser?.avatarCardId || "soga-kawung"} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-[#EDF2F7] text-[#1E3A5F] border border-[#B4C9DE]">
                      {currentUser?.role === "BRIDE" ? "Calon Istri" : "Calon Suami"}
                    </span>
                    <span className="text-[10px] text-[#57534E]">(Anda)</span>
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#1C1917] font-serif truncate mt-0.5">
                    {currentUser?.name || "Saya"}
                  </h4>
                  <p className="text-[11px] text-[#57534E] truncate">{currentUser?.email}</p>
                </div>
              </div>

              <div className="md:col-span-1 flex flex-col items-center justify-center gap-1 py-1">
                <div className="w-9 h-9 rounded-xl bg-white border border-[#E2AFA4] flex items-center justify-center text-[#8C3B2B]">
                  <Heart className="w-4 h-4 fill-[#8C3B2B]" aria-hidden="true" />
                </div>
                <span className="text-[10px] font-semibold text-[#8C3B2B]">Terhubung</span>
              </div>

              <div className="md:col-span-3 p-3.5 bg-white rounded-xl border border-[#E6DFD3] flex items-center gap-3">
                <CuteAvatarBadge cardId={effectivePartner.avatarCardId || "champagne-melati"} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-[#F8ECE9] text-[#8C3B2B] border border-[#E2AFA4]">
                      {effectivePartner.role === "GROOM" ? "Calon Suami" : "Calon Istri"}
                    </span>
                    <span className="text-[10px] text-[#8C3B2B] font-semibold">Pasangan</span>
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#1C1917] font-serif truncate mt-0.5">
                    {effectivePartner.name}
                  </h4>
                  <p className="text-[11px] text-[#57534E] truncate">
                    {effectivePartner.email || "Email tersinkron"}
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <p className="text-[11px] text-[#166534]">
                Ruang kerja Anda dan pasangan telah menyatu. Semua perubahan tersinkron otomatis di setiap perangkat.
              </p>

              <button
                type="button"
                onClick={handleUnpair}
                disabled={unpairingLoading}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white hover:bg-[#FEF2F2] text-[#991B1B] font-semibold text-xs border border-[#FECACA] transition-colors shrink-0"
              >
                <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{unpairingLoading ? "Memproses..." : "Batalkan Hubungan"}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-[#FBF5E8] border border-[#E8CF9A] text-xs text-[#6B4B1B] leading-relaxed">
            <strong>Menunggu Pasangan:</strong> Anda belum terhubung dengan pasangan. Bagikan kode atau tautan undangan di bawah. Saat pasangan bergabung, data terbanyak otomatis diprioritaskan dan langsung tampil di seluruh perangkat Anda.
          </div>
        )}

        {/* Unique Invite Code Showcase Box */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF8F5] border border-[#E6DFD3] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs text-[#57534E] font-medium">Kode Pasangan Unik Anda:</span>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xl sm:text-2xl font-mono font-bold text-[#8C3B2B] tracking-wider tabular-nums">
                {wedding.inviteCode || "—"}
              </p>
              <button
                type="button"
                onClick={copyCode}
                className="p-2 text-[#57534E] hover:text-[#8C3B2B] bg-white rounded-lg border border-[#D5CBB8] transition-colors"
                title="Salin Kode Saja"
                aria-label="Salin Kode Pasangan"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-[#166534]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleRotateInviteCode}
                disabled={rotatingCode || !currentUser}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#57534E] hover:text-[#1C1917] bg-white rounded-lg border border-[#D5CBB8] transition-colors disabled:opacity-50"
                title="Buat kode undangan baru"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>{rotatingCode ? "Memperbarui..." : "Buat Kode Baru"}</span>
              </button>
            </div>
            <p className="text-[11px] text-[#57534E] leading-relaxed max-w-md">
              Kirim tautan via WhatsApp atau salin tautan agar pasangan dapat langsung bergabung.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 md:pt-0">
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F3EFE8] text-[#1C1917] font-semibold text-xs border border-[#D5CBB8] transition-colors shrink-0"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-[#166534]" /> : <Link2 className="w-3.5 h-3.5 text-[#8C3B2B]" />}
              <span>{copiedLink ? "Link Tersalin!" : "Salin Link Gabung"}</span>
            </button>

            <button
              type="button"
              onClick={shareWhatsApp}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-xs transition-colors shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kirim via WA</span>
            </button>
          </div>
        </div>

        {/* Input Pair with another code */}
        <form onSubmit={handlePairing} className="pt-2 space-y-2">
          <label htmlFor="partner-code-input" className="block text-xs font-bold text-[#1C1917]">
            Punya Kode Undangan dari Pasangan?
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="partner-code-input"
              aria-label="Kode Undangan Pasangan"
              type="text"
              placeholder="Contoh: HAJAT-89X2KP"
              value={partnerCodeInput}
              onChange={(e) => setPartnerCodeInput(e.target.value.toUpperCase())}
              className="flex-1 min-h-[44px] text-xs font-mono font-bold bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#8C3B2B]/30 uppercase"
            />
            <button
              type="submit"
              disabled={pairingLoading}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1C1917] hover:bg-[#292524] disabled:opacity-60 text-white font-semibold text-xs transition-colors shrink-0 text-center"
            >
              {pairingLoading ? "Memeriksa..." : "Sinkronkan Sekarang"}
            </button>
          </div>
          <p className="text-[11px] text-[#57534E] leading-snug">
            <strong>Prinsip Aman Hajat Kita:</strong> Jika kedua akun sudah berisi data, Anda akan melihat ringkasan perbandingan dan dapat memilih mode penggabungan. Data mantan pasangan selalu terisolasi 100%.
          </p>
        </form>
      </section>

      {/* 2. Form Edit Profil Pernikahan */}
      <section
        id="tour-account-profile"
        className="bg-white rounded-2xl p-4 sm:p-6 border border-[#E6DFD3] shadow-editorial-sm space-y-5"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E6DFD3]">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 fill-[#8C3B2B] text-[#8C3B2B] shrink-0" aria-hidden="true" />
            <h2 className="text-base sm:text-lg font-bold text-[#1C1917] font-serif">
              Identitas Calon Mempelai &amp; Acara
            </h2>
          </div>
          <button
            type="button"
            onClick={async () => {
              await refreshWorkspace();
              showToastSuccess("Data berhasil disinkronkan dari database.");
            }}
            className="inline-flex min-h-[36px] items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#1C1917] text-xs font-semibold border border-[#D5CBB8] transition-colors shrink-0"
            title="Perbarui biodata dari database"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#8C3B2B]" aria-hidden="true" />
            <span className="hidden sm:inline">Sinkronkan Ulang</span>
          </button>
        </div>

        {hasRemoteUpdateWhileEditing ? (
          <div className="p-3.5 rounded-xl bg-[#FBF5E8] border border-[#E8CF9A] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6B4B1B]">
            <span>Profil pernikahan baru diperbarui dari perangkat lain.</span>
            <button
              type="button"
              onClick={() => {
                hasUserEditedRef.current = false;
                setHasRemoteUpdateWhileEditing(false);
                syncFormFromWedding();
              }}
              className="px-3 py-1.5 rounded-lg bg-white border border-[#E8CF9A] font-semibold text-[#855F22] hover:bg-[#FAF8F5] shrink-0 self-start sm:self-auto"
            >
              Muat Pembaruan
            </button>
          </div>
        ) : null}

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="account-groom-name" className="text-xs font-bold text-[#1C1917]">
                  Nama Lengkap Calon Suami *
                </label>
                {currentUser?.role === "GROOM" ? (
                  <span className="text-[10px] font-medium text-[#57534E] bg-[#F3EFE8] px-2 py-0.5 rounded">
                    (Anda)
                  </span>
                ) : null}
                {wedding.isPartnerConnected && effectivePartner?.role === "GROOM" ? (
                  <span className="text-[10px] font-medium text-[#8C3B2B] bg-[#F8ECE9] border border-[#E2AFA4] px-2 py-0.5 rounded">
                    Pasangan: {effectivePartner.name}
                  </span>
                ) : null}
              </div>
              <input
                id="account-groom-name"
                aria-label="Nama Lengkap Calon Suami"
                type="text"
                required
                value={groomName}
                onChange={(e) => {
                  hasUserEditedRef.current = true;
                  setGroomName(e.target.value);
                }}
                placeholder="Masukkan nama lengkap calon suami"
                className="w-full min-h-[44px] text-xs font-medium bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#8C3B2B]/30"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="account-bride-name" className="text-xs font-bold text-[#1C1917]">
                  Nama Lengkap Calon Istri *
                </label>
                {currentUser?.role === "BRIDE" ? (
                  <span className="text-[10px] font-medium text-[#57534E] bg-[#F3EFE8] px-2 py-0.5 rounded">
                    (Anda)
                  </span>
                ) : null}
                {wedding.isPartnerConnected && effectivePartner?.role === "BRIDE" ? (
                  <span className="text-[10px] font-medium text-[#8C3B2B] bg-[#F8ECE9] border border-[#E2AFA4] px-2 py-0.5 rounded">
                    Pasangan: {effectivePartner.name}
                  </span>
                ) : null}
              </div>
              <input
                id="account-bride-name"
                aria-label="Nama Lengkap Calon Istri"
                type="text"
                required
                value={brideName}
                onChange={(e) => {
                  hasUserEditedRef.current = true;
                  setBrideName(e.target.value);
                }}
                placeholder="Masukkan nama lengkap calon istri"
                className="w-full min-h-[44px] text-xs font-medium bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#8C3B2B]/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="account-wedding-date" className="block text-xs font-bold text-[#1C1917] mb-1">
                Tanggal Akad / Resepsi *
              </label>
              <input
                id="account-wedding-date"
                aria-label="Tanggal Akad atau Resepsi"
                type="date"
                required
                value={weddingDate}
                onChange={(e) => {
                  hasUserEditedRef.current = true;
                  setWeddingDate(e.target.value);
                }}
                className="w-full min-h-[44px] text-xs font-mono font-bold bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#8C3B2B]/30"
              />
            </div>

            <div>
              <label htmlFor="account-city" className="block text-xs font-bold text-[#1C1917] mb-1">
                Kota / Lokasi Acara *
              </label>
              <input
                id="account-city"
                aria-label="Kota atau Lokasi Acara"
                type="text"
                required
                value={city}
                onChange={(e) => {
                  hasUserEditedRef.current = true;
                  setCity(e.target.value);
                }}
                placeholder="Contoh: Bandung, Jawa Barat"
                className="w-full min-h-[44px] text-xs font-medium bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#8C3B2B]/30"
              />
            </div>

            <div>
              <label htmlFor="account-target-budget" className="block text-xs font-bold text-[#1C1917] mb-1">
                Target Anggaran Total (Rp) *
              </label>
              <input
                id="account-target-budget"
                aria-label="Target Anggaran Total"
                type="number"
                required
                value={targetBudget}
                onChange={(e) => {
                  hasUserEditedRef.current = true;
                  setTargetBudget(e.target.value);
                }}
                placeholder="Contoh: 120000000"
                className="w-full min-h-[44px] text-xs font-mono font-bold bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#8C3B2B]/30 tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="account-venue-name" className="block text-xs font-bold text-[#1C1917] mb-1">
                Nama Gedung / Tempat Acara
              </label>
              <input
                id="account-venue-name"
                aria-label="Nama Gedung atau Tempat Acara"
                type="text"
                value={venueName}
                onChange={(e) => {
                  hasUserEditedRef.current = true;
                  setVenueName(e.target.value);
                }}
                placeholder="Contoh: Grand Ballroom Bandung"
                className="w-full min-h-[44px] text-xs font-medium bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#8C3B2B]/30"
              />
            </div>

            <div>
              <label htmlFor="account-slug" className="block text-xs font-bold text-[#1C1917] mb-1">
                Slug Tautan Dinamis Publik *
              </label>
              <div className="flex flex-col sm:flex-row items-stretch">
                <span className="text-xs text-[#57534E] bg-[#F3EFE8] px-3 py-2.5 border sm:border-r-0 border-[#D5CBB8] rounded-t-xl sm:rounded-t-none sm:rounded-l-xl font-mono shrink-0 flex items-center">
                  /invitation/
                </span>
                <input
                  id="account-slug"
                  aria-label="Slug Tautan Dinamis Publik"
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => {
                    hasUserEditedRef.current = true;
                    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
                  }}
                  placeholder="nama-kamu-dan-pasangan"
                  className="w-full min-h-[44px] text-xs font-mono font-bold bg-[#FAF8F5] border border-[#D5CBB8] rounded-b-xl sm:rounded-b-none sm:rounded-r-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#8C3B2B]/30 min-w-0"
                />
              </div>
            </div>
          </div>

          <div className="p-4 bg-[#FAF8F5] rounded-2xl border border-[#E6DFD3] space-y-2">
            <span className="text-[11px] font-bold text-[#57534E] uppercase tracking-wider block">
              Pratinjau Tautan Dinamis Anda:
            </span>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
              <span className="text-[#57534E] truncate max-w-full">
                Undangan Digital:{" "}
                <strong className="font-mono text-[#8C3B2B]">
                  /invitation/{slug || "undangan-kami"}
                </strong>
              </span>
              <a
                href={`/invitation/${slug || "undangan-kami"}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#8C3B2B] font-semibold hover:underline shrink-0"
              >
                <span>Buka Undangan</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
              <span className="text-[#57534E] truncate max-w-full">
                Registry Wishlist Kado:{" "}
                <strong className="font-mono text-[#855F22]">
                  /registry/{slug || "registry-kami"}
                </strong>
              </span>
              <a
                href={`/registry/${slug || "registry-kami"}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#855F22] font-semibold hover:underline shrink-0"
              >
                <span>Buka Registry</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors text-center"
            >
              Simpan Profil Pernikahan
            </button>
          </div>
        </form>
      </section>

      {/* 3. Manajemen Data */}
      <section
        id="tour-account-data"
        className="bg-white rounded-2xl p-4 sm:p-6 border border-[#E6DFD3] shadow-editorial-sm space-y-4"
      >
        <div className="flex items-center gap-2 pb-3 border-b border-[#E6DFD3] text-[#1C1917]">
          <Database className="w-5 h-5 text-[#855F22] shrink-0" aria-hidden="true" />
          <h2 className="text-base sm:text-lg font-bold font-serif">
            Sinkronisasi Database &amp; Manajemen Data
          </h2>
        </div>

        <p className="text-xs text-[#57534E] leading-relaxed">
          Seluruh data rencana pernikahan Anda tersimpan otomatis di PostgreSQL cloud. Anda dapat mengakses data yang sama dari perangkat mana pun secara konsisten.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleClearAll}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] font-semibold text-xs border border-[#FECACA] transition-colors w-full sm:w-auto text-center"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>Kosongkan Semua Data Rencana</span>
          </button>
        </div>
      </section>

      <PairPreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        preview={previewData}
        isSubmitting={pairingLoading}
        onConfirm={(strategy) => {
          void executePairWithStrategy(partnerCodeInput.trim().toUpperCase(), strategy);
        }}
      />
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-xs text-[#57534E]">Memuat data akun...</div>
      }
    >
      <AccountPageContent />
    </Suspense>
  );
}
