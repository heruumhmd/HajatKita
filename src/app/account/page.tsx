"use client";

import React, { useState, useEffect, useMemo, useRef, Suspense } from "react";
import dynamic from "next/dynamic";
import { useSearchParams, useRouter } from "next/navigation";
import { getEffectivePartner } from "@/lib/partner-helper";
import { copyTextToClipboard } from "@/lib/utils";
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
  RotateCcw,
} from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { CuteAvatarBadge } from "@/components/profile/cute-card-badge";
import { PageHeader } from "@/components/ui/page-header";
import type { PairPreviewResponse } from "@/hooks/use-partner-actions";
import type { PairMergeStrategy } from "@/lib/workspace-reconciler";
import {
  showToastSuccess,
  showToastError,
  showToastInfo,
  showConfirmDialog,
  showSuccessAlert,
  showErrorAlert,
} from "@/lib/swal";

const PairPreviewModal = dynamic(
  () => import("@/components/account/pair-preview-modal").then((m) => m.PairPreviewModal),
  { ssr: false }
);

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
    clearAllData,
    currentUser,
    isAuthLoading,
    isHydratingWorkspace,
    previewPairWithPartner,
    pairWithPartner,
    unpairPartner,
    generateNewInviteCode,
    requireAuth,
    syncNow,
    getLastSyncError,
    refreshWorkspace,
    lastSyncedAt,
    syncStatus,
    setIsAuthModalOpen,
    setGuestEnteredWorkspace,
  } = useWedding();

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [partnerCodeInput, setPartnerCodeInput] = useState(joinParam || "");
  const [pairingLoading, setPairingLoading] = useState(false);
  const [unpairingLoading, setUnpairingLoading] = useState(false);
  const [rotatingCode, setRotatingCode] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);
  const [previewData, setPreviewData] = useState<PairPreviewResponse | null>(null);
  const [pendingPairCode, setPendingPairCode] = useState("");
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [hasRemoteUpdateWhileEditing, setHasRemoteUpdateWhileEditing] = useState(false);

  const [groomName, setGroomName] = useState(wedding.groomName || "");
  const [brideName, setBrideName] = useState(wedding.brideName || "");
  const [weddingDate, setWeddingDate] = useState(
    wedding.weddingDate ? wedding.weddingDate.slice(0, 10) : ""
  );
  const [city, setCity] = useState(wedding.city || "");
  const [venueName, setVenueName] = useState(wedding.venueName || "");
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

    if (!isHydratingWorkspace) {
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
    setTargetBudget(wedding.targetBudget ? String(wedding.targetBudget) : "");
    setSlug(wedding.slug || "");
    lastAppliedProfileKeyRef.current = `${wedding.id}:${wedding.version ?? 0}`;
  }, [wedding, currentUser, effectivePartner, isHydratingWorkspace]);

  // Clear stale pairing error alerts once partner connection changes remotely
  useEffect(() => {
    if (wedding.isPartnerConnected) {
      setFeedbackMessage((prev) => (prev?.type === "error" ? null : prev));
    }
  }, [wedding.isPartnerConnected]);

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

  const inviteCode = (wedding.inviteCode || "").trim();
  const hasInviteCode = inviteCode.length > 0;
  const persistedSlug = (wedding.slug || "").trim();
  const draftSlug = slug.trim();
  const hasUnsavedSlug = Boolean(draftSlug && draftSlug !== persistedSlug);

  const getOrigin = () => {
    return typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  };

  const getJoinUrl = () => {
    return `${getOrigin()}/account?join=${inviteCode}`;
  };

  const copyCode = async () => {
    if (!hasInviteCode) return;
    void syncNow();
    const ok = await copyTextToClipboard(inviteCode);
    if (ok) {
      setCopiedCode(true);
      showToastSuccess("Kode pasangan berhasil disalin.");
      window.setTimeout(() => setCopiedCode(false), 2000);
    } else {
      showToastError("Tidak dapat menyalin kode secara otomatis.");
    }
  };

  const copyLink = async () => {
    if (!hasInviteCode) return;
    void syncNow();
    const ok = await copyTextToClipboard(getJoinUrl());
    if (ok) {
      setCopiedLink(true);
      showToastSuccess("Tautan bergabung berhasil disalin.");
      window.setTimeout(() => setCopiedLink(false), 2000);
    } else {
      showToastError("Tidak dapat menyalin tautan secara otomatis.");
    }
  };

  const shareWhatsApp = () => {
    if (!hasInviteCode) return;
    void syncNow();
    showToastInfo("Membuka WhatsApp untuk berbagi tautan...");
    const message = encodeURIComponent(
      `Halo, mari bergabung ke ruang rencana pernikahan HajatKita.\n\nKlik tautan ini untuk langsung terhubung:\n${getJoinUrl()}\n\nAtau masukkan Kode Pasangan: *${inviteCode}* di menu Akun & Pasangan.`
    );
    window.open(`https://wa.me/?text=${message}`, "_blank", "noopener,noreferrer");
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
    setPendingPairCode("");

    if (res.success) {
      const summaryText = res.reconciliation
        ? ` (${res.reconciliation.mergedItemCount} item rencana tersinkron · prioritas: ${
            res.reconciliation.richestSide === "JOINER"
              ? "ruang kerja Anda"
              : res.reconciliation.richestSide === "TARGET"
              ? "ruang kerja pemilik kode"
              : "seimbang"
          })`
        : "";
      const fullMessage = `${res.message}${summaryText}`;
      setFeedbackMessage({ text: fullMessage, type: "success" });
      setPartnerCodeInput("");
      hasUserEditedRef.current = false;
      setHasRemoteUpdateWhileEditing(false);
      await showSuccessAlert("Berhasil Terhubung", fullMessage);
    } else {
      setFeedbackMessage({ text: res.message, type: "error" });
      await showErrorAlert("Gagal Menghubungkan", res.message);
    }
  };

  const handlePairingWithCode = async (rawCode: string) => {
    if (!requireAuth()) return;
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      await showErrorAlert("Kode Kosong", "Masukkan kode pasangan terlebih dahulu.");
      return;
    }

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
      setPendingPairCode(code);
      setPreviewData(preview);
      setIsPreviewOpen(true);
      return;
    }

    await executePairWithStrategy(code, preview.recommendedStrategy || "AUTO");
  };

  const handlePairing = async (e: React.FormEvent) => {
    e.preventDefault();
    await handlePairingWithCode(partnerCodeInput);
  };

  const handleUnpair = async () => {
    if (!requireAuth()) return;
    const isConfirmed = await showConfirmDialog({
      title: "Batalkan Hubungan Pasangan?",
      text: "Seluruh data rencana bersama Anda tidak hilang dan tetap tersimpan aman di database. Data akan dipulihkan otomatis jika Anda terhubung kembali dengan orang yang sama.",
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
    if (isSavingProfile) return;
    if (!requireAuth()) return;

    const cleanGroom = groomName.trim();
    const cleanBride = brideName.trim();
    const cleanCity = city.trim();
    const cleanVenue = venueName.trim();
    const cleanDate = weddingDate.trim();
    const budgetNum = Number(targetBudget);
    const normalizedSlug = slug
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "");

    if (!cleanGroom || !cleanBride || !cleanCity || !cleanDate) {
      await showErrorAlert(
        "Data Belum Lengkap",
        "Nama calon suami, nama calon istri, tanggal acara, dan kota acara wajib diisi."
      );
      return;
    }

    if (!Number.isFinite(budgetNum) || budgetNum < 0 || budgetNum > 9_999_999_999_999) {
      await showErrorAlert(
        "Target Budget Tidak Valid",
        "Masukkan angka target budget yang valid antara Rp 0 hingga Rp 9,9 triliun."
      );
      return;
    }

    if (!normalizedSlug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalizedSlug)) {
      await showErrorAlert(
        "Slug Tautan Tidak Valid",
        "Slug publik hanya boleh berisi huruf kecil, angka, dan tanda hubung di tengah (contoh: raka-dina)."
      );
      return;
    }

    setSlug(normalizedSlug);
    setIsSavingProfile(true);
    const ok = await syncNow({
      explicitProfileSave: true,
      weddingPatch: {
        groomName: cleanGroom,
        brideName: cleanBride,
        weddingDate: cleanDate.includes("T") ? cleanDate : `${cleanDate}T00:00:00`,
        city: cleanCity,
        venueName: cleanVenue,
        targetBudget: budgetNum,
        slug: normalizedSlug,
      },
    });
    setIsSavingProfile(false);

    if (ok) {
      hasUserEditedRef.current = false;
      setHasRemoteUpdateWhileEditing(false);
      setSaveSuccess(true);
      showToastSuccess("Profil pernikahan berhasil disimpan & disinkronkan.");
      window.setTimeout(() => setSaveSuccess(false), 3000);
    } else {
      hasUserEditedRef.current = true;
      await showErrorAlert(
        "Gagal Menyimpan Profil",
        getLastSyncError() ||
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

    const ok = await clearAllData();
    if (!ok) {
      await showErrorAlert(
        "Gagal Mengosongkan Data",
        getLastSyncError() ||
          "Perubahan belum berhasil disinkronkan ke server. Periksa koneksi Anda lalu coba kembali."
      );
      return;
    }
    await showSuccessAlert(
      "Data Rencana Dikosongkan",
      "Semua data rencana berhasil dikosongkan. Data profil pernikahan Anda tetap tersimpan."
    );
  };

  const syncLabel =
    isHydratingWorkspace || syncStatus === "syncing"
      ? "Menyinkronkan..."
      : syncStatus === "offline"
      ? "Offline"
      : lastSyncedAt
      ? `Tersinkron · ${formatSyncTime(lastSyncedAt)}`
      : "Siap tersinkron";

  return (
    <div className="space-y-6 min-w-0">
      <PageHeader
        accent="soga"
        icon={<User className="w-4 h-4" />}
        eyebrow="Akun & Kolaborasi"
        title="Profil Pernikahan & Pasangan"
        description="Kelola identitas acara, tautan undangan publik, dan sinkronisasi ruang kerja bersama pasangan Anda."
        meta={
          currentUser ? (
            <span className="inline-flex min-h-[36px] items-center gap-2 rounded-full bg-white border border-[#E6DFD3] px-3 py-1.5 text-[11px] font-semibold text-[#57534E] whitespace-nowrap">
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  syncStatus === "offline"
                    ? "bg-[#991B1B]"
                    : syncStatus === "syncing"
                    ? "bg-[#855F22] animate-pulse"
                    : "bg-[#166534]"
                }`}
                aria-hidden="true"
              />
              <span className="font-mono tabular-nums">{syncLabel}</span>
            </span>
          ) : null
        }
        actions={
          <button
            type="button"
            onClick={() => {
              if (!currentUser) {
                setGuestEnteredWorkspace(false);
              }
              router.push("/");
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-[#F3EFE8] border border-[#D5CBB8] text-[#1C1917] font-semibold text-xs transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 text-[#8C3B2B] shrink-0" aria-hidden="true" />
            <span>{currentUser ? "Dashboard" : "Halaman Utama"}</span>
          </button>
        }
      />

      {!currentUser && !isAuthLoading ? (
        <div className="p-4 sm:p-5 bg-[#FBF5E8] border border-[#E8CF9A] rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-[#855F22] shrink-0">
              <Compass className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-[#1C1917] font-serif text-sm">
                Mode Tamu / Offline Aktif
              </p>
              <p className="text-xs text-[#6B4B1B] leading-relaxed">
                Masuk dengan Google agar rencana Anda tersimpan permanen dan tersinkronisasi bersama pasangan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsAuthModalOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors shrink-0"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>Masuk Akun</span>
          </button>
        </div>
      ) : null}

      {saveSuccess ? (
        <div
          role="status"
          className="p-3.5 bg-[#ECFDF5] border border-[#A7F3D0] text-[#166534] rounded-xl text-xs font-semibold flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0">Profil pernikahan berhasil diperbarui dan tersimpan aman di akun Anda.</span>
        </div>
      ) : null}

      {feedbackMessage ? (
        <div
          role={feedbackMessage.type === "error" ? "alert" : "status"}
          className={`p-3.5 rounded-xl text-xs font-semibold flex items-start gap-2 ${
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
          <span className="min-w-0 break-words">{feedbackMessage.text}</span>
        </div>
      ) : null}

      {joinParam && !wedding.isPartnerConnected ? (
        <div className="p-4 sm:p-5 bg-[#FBF5E8] border border-[#C29B52] rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-[#8C3B2B] shrink-0">
              <Heart className="w-4 h-4 fill-[#8C3B2B]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#1C1917] font-serif">
                Undangan Bergabung ke Ruang Pasangan
              </h2>
              <p className="text-xs text-[#6B4B1B] mt-0.5 break-words">
                Kode undangan{" "}
                <strong className="font-mono font-bold text-[#8C3B2B] whitespace-nowrap">
                  {joinParam}
                </strong>{" "}
                siap dihubungkan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handlePairingWithCode(joinParam)}
            disabled={pairingLoading}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] disabled:opacity-60 text-white font-semibold text-xs transition-colors shrink-0"
          >
            {pairingLoading ? "Memeriksa..." : "Hubungkan Sekarang"}
          </button>
        </div>
      ) : null}

      {/* Wide Desktop 2-Column Balanced Workspace (7 / 5) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (7/12): Wedding Profile & Public Links */}
        <section
          id="tour-account-profile"
          className="xl:col-span-7 bg-white rounded-2xl p-5 sm:p-6 border border-[#E6DFD3] shadow-editorial-sm space-y-5 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E6DFD3]">
            <div className="flex items-center gap-2 min-w-0">
              <Heart className="w-4 h-4 fill-[#8C3B2B] text-[#8C3B2B] shrink-0" aria-hidden="true" />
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
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#1C1917] text-xs font-semibold transition-colors shrink-0"
              title="Perbarui biodata dari database"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#8C3B2B]" aria-hidden="true" />
              <span>Muat Ulang</span>
            </button>
          </div>

          {hasRemoteUpdateWhileEditing ? (
            <div className="p-3.5 rounded-xl bg-[#FBF5E8] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6B4B1B]">
              <span>Profil pernikahan baru diperbarui dari perangkat lain.</span>
              <button
                type="button"
                onClick={() => {
                  hasUserEditedRef.current = false;
                  setHasRemoteUpdateWhileEditing(false);
                  syncFormFromWedding();
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white border border-[#E8CF9A] font-semibold text-[#855F22] hover:bg-[#FAF8F5] shrink-0 self-start sm:self-auto"
              >
                Muat Pembaruan
              </button>
            </div>
          ) : null}

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                  <label htmlFor="account-groom-name" className="text-xs font-semibold text-[#1C1917]">
                    Nama Lengkap Calon Suami *
                  </label>
                  {!isHydratingWorkspace && currentUser?.role === "GROOM" ? (
                    <span className="text-[11px] font-medium text-[#57534E]">(Anda)</span>
                  ) : wedding.isPartnerConnected && effectivePartner?.role === "GROOM" ? (
                    <span className="text-[11px] font-medium text-[#8C3B2B]">Pasangan</span>
                  ) : null}
                </div>
                <input
                  id="account-groom-name"
                  type="text"
                  required
                  value={groomName}
                  onChange={(e) => {
                    hasUserEditedRef.current = true;
                    setGroomName(e.target.value);
                  }}
                  placeholder="Masukkan nama lengkap calon suami"
                  className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                />
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                  <label htmlFor="account-bride-name" className="text-xs font-semibold text-[#1C1917]">
                    Nama Lengkap Calon Istri *
                  </label>
                  {!isHydratingWorkspace && currentUser?.role === "BRIDE" ? (
                    <span className="text-[11px] font-medium text-[#57534E]">(Anda)</span>
                  ) : wedding.isPartnerConnected && effectivePartner?.role === "BRIDE" ? (
                    <span className="text-[11px] font-medium text-[#8C3B2B]">Pasangan</span>
                  ) : null}
                </div>
                <input
                  id="account-bride-name"
                  type="text"
                  required
                  value={brideName}
                  onChange={(e) => {
                    hasUserEditedRef.current = true;
                    setBrideName(e.target.value);
                  }}
                  placeholder="Masukkan nama lengkap calon istri"
                  className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="min-w-0">
                <label htmlFor="account-wedding-date" className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                  Tanggal Acara *
                </label>
                <input
                  id="account-wedding-date"
                  type="date"
                  required
                  value={weddingDate}
                  onChange={(e) => {
                    hasUserEditedRef.current = true;
                    setWeddingDate(e.target.value);
                  }}
                  className="w-full min-h-[44px] text-base sm:text-sm font-mono font-medium bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                />
              </div>

              <div className="min-w-0">
                <label htmlFor="account-city" className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                  Kota Acara *
                </label>
                <input
                  id="account-city"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => {
                    hasUserEditedRef.current = true;
                    setCity(e.target.value);
                  }}
                  placeholder="Bandung, Jawa Barat"
                  className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                />
              </div>

              <div className="min-w-0">
                <label htmlFor="account-target-budget" className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                  Target Budget (Rp) *
                </label>
                <input
                  id="account-target-budget"
                  type="number"
                  min="0"
                  max="9999999999999"
                  required
                  value={targetBudget}
                  onChange={(e) => {
                    hasUserEditedRef.current = true;
                    setTargetBudget(e.target.value);
                  }}
                  placeholder="120000000"
                  className="w-full min-h-[44px] text-base sm:text-sm font-mono font-semibold tabular-nums bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="min-w-0">
                <label htmlFor="account-venue-name" className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                  Nama Gedung / Tempat
                </label>
                <input
                  id="account-venue-name"
                  type="text"
                  value={venueName}
                  onChange={(e) => {
                    hasUserEditedRef.current = true;
                    setVenueName(e.target.value);
                  }}
                  placeholder="Grand Ballroom Bandung"
                  className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                />
              </div>

              <div className="min-w-0">
                <label htmlFor="account-slug" className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                  Slug Tautan Publik *
                </label>
                <div className="flex flex-col sm:flex-row items-stretch">
                  <span className="text-xs text-[#57534E] bg-[#F3EFE8] px-3 py-2.5 border border-b-0 sm:border-b sm:border-r-0 border-[#D5CBB8] rounded-t-xl sm:rounded-t-none sm:rounded-l-xl font-mono shrink-0 flex items-center whitespace-nowrap">
                    /invitation/
                  </span>
                  <input
                    id="account-slug"
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => {
                      hasUserEditedRef.current = true;
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
                    }}
                    placeholder="nama-pasangan"
                    className="w-full min-h-[44px] text-base sm:text-sm font-mono font-semibold bg-[#FAF8F5] border border-[#D5CBB8] rounded-b-xl sm:rounded-b-none sm:rounded-r-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none min-w-0"
                  />
                </div>
              </div>
            </div>

            <div className="p-4 bg-[#FAF8F5] rounded-xl space-y-2.5">
              <p className="text-[11px] font-semibold text-[#57534E] uppercase tracking-wider">
                Pratinjau Tautan Publik Anda
              </p>
              {hasUnsavedSlug ? (
                <p className="text-xs text-[#855F22] bg-[#FBF5E8] border border-[#E8CF9A] rounded-lg px-3 py-2 leading-relaxed">
                  Slug baru <strong className="font-mono">{draftSlug}</strong> belum disimpan — klik{" "}
                  <strong>Simpan Profil Pernikahan</strong> agar tautan aktif.
                </p>
              ) : null}
              {persistedSlug ? (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs">
                    <span className="text-[#57534E] min-w-0 truncate" title={`/invitation/${persistedSlug}`}>
                      {hasUnsavedSlug ? "Tautan aktif saat ini: " : "Undangan: "}
                      <strong className="font-mono text-[#8C3B2B]">
                        /invitation/{persistedSlug}
                      </strong>
                    </span>
                    <a
                      href={`/invitation/${persistedSlug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1 text-[#8C3B2B] font-semibold hover:underline shrink-0"
                    >
                      <span>Buka Undangan</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs pt-2 border-t border-[#E6DFD3]">
                    <span className="text-[#57534E] min-w-0 truncate" title={`/registry/${persistedSlug}`}>
                      Registry Kado:{" "}
                      <strong className="font-mono text-[#855F22]">
                        /registry/{persistedSlug}
                      </strong>
                    </span>
                    <a
                      href={`/registry/${persistedSlug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1 text-[#855F22] font-semibold hover:underline shrink-0"
                    >
                      <span>Buka Registry</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </>
              ) : !hasUnsavedSlug ? (
                <p className="text-xs text-[#57534E] leading-relaxed">
                  Isi <strong>Slug Tautan Publik</strong> lalu simpan profil untuk mengaktifkan tautan undangan digital dan registry kado publik Anda.
                </p>
              ) : null}
            </div>

            <div className="pt-1 flex justify-end">
              <button
                type="submit"
                disabled={isSavingProfile}
                className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] disabled:opacity-60 text-white font-semibold text-xs sm:text-sm transition-colors"
              >
                {isSavingProfile ? "Menyimpan..." : "Simpan Profil Pernikahan"}
              </button>
            </div>
          </form>
        </section>

        {/* RIGHT COLUMN (5/12): Duo Collaboration & Data Management */}
        <div className="xl:col-span-5 space-y-6 min-w-0">
          <section
            id="tour-account-pair"
            className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E6DFD3] shadow-editorial-sm space-y-5 min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E6DFD3]">
              <div className="flex items-center gap-2 min-w-0 text-[#1C1917]">
                <ShieldCheck className="w-4 h-4 text-[#166534] shrink-0" aria-hidden="true" />
                <h2 className="text-base sm:text-lg font-bold font-serif">
                  Kolaborasi Pasangan
                </h2>
              </div>
              <span
                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap ${
                  wedding.isPartnerConnected && effectivePartner
                    ? "bg-[#ECFDF5] text-[#166534]"
                    : "bg-[#FBF5E8] text-[#855F22]"
                }`}
              >
                {wedding.isPartnerConnected && effectivePartner
                  ? "Saling Terhubung"
                  : "Menunggu Pasangan"}
              </span>
            </div>

            {wedding.isPartnerConnected && effectivePartner ? (
              <div className="p-4 rounded-xl bg-[#ECFDF5]/60 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2.5">
                  <div className="p-3 bg-white/90 rounded-xl flex items-center gap-3 min-w-0">
                    <CuteAvatarBadge
                      cardId={
                        currentUser?.avatarCardId ||
                        (currentUser?.role === "BRIDE" ? "champagne-melati" : "soga-kawung")
                      }
                      name={currentUser?.name}
                      role={currentUser?.role}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-[#1E3A5F]">
                          {currentUser?.role === "BRIDE" ? "Calon Istri" : "Calon Suami"}
                        </span>
                        <span className="text-[11px] text-[#57534E]">· Anda</span>
                      </div>
                      <p className="text-sm font-bold text-[#1C1917] truncate">
                        {currentUser?.name || "Saya"}
                      </p>
                      <p className="text-[11px] text-[#57534E] truncate">{currentUser?.email}</p>
                    </div>
                  </div>

                  <div className="p-3 bg-white/90 rounded-xl flex items-center gap-3 min-w-0">
                    <CuteAvatarBadge
                      cardId={
                        effectivePartner.avatarCardId ||
                        (effectivePartner.role === "GROOM" ? "soga-kawung" : "champagne-melati")
                      }
                      name={effectivePartner.name}
                      role={effectivePartner.role}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-[#8C3B2B]">
                          {effectivePartner.role === "GROOM" ? "Calon Suami" : "Calon Istri"}
                        </span>
                        <span className="text-[11px] text-[#57534E]">· Pasangan</span>
                      </div>
                      <p className="text-sm font-bold text-[#1C1917] truncate">
                        {effectivePartner.name}
                      </p>
                      <p className="text-[11px] text-[#57534E] truncate">
                        {effectivePartner.email || "Email tersinkron"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
                  <p className="text-xs text-[#166534] leading-snug">
                    Ruang kerja Anda dan pasangan menyatu otomatis di setiap perangkat.
                  </p>
                  <button
                    type="button"
                    onClick={handleUnpair}
                    disabled={unpairingLoading}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#FEF2F2] text-[#991B1B] font-semibold text-xs border border-[#FECACA] transition-colors shrink-0 whitespace-nowrap"
                  >
                    <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{unpairingLoading ? "Memproses..." : "Putuskan"}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#FBF5E8] text-xs text-[#6B4B1B] leading-relaxed">
                Bagikan kode undangan di bawah kepada pasangan. Saat bergabung, data terbanyak otomatis diprioritaskan dan tersinkron di semua perangkat.
              </div>
            )}

            {/* Invite Code Panel (tonal, no nested box border) */}
            <div className="p-4 rounded-xl bg-[#FAF8F5] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                    Kode Undangan Anda
                  </p>
                  <p className="text-xl font-mono font-bold text-[#8C3B2B] tracking-wider whitespace-nowrap tabular-nums mt-0.5">
                    {wedding.inviteCode || "—"}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!hasInviteCode}
                    onClick={copyCode}
                    className="flex h-10 w-10 items-center justify-center text-[#57534E] hover:text-[#8C3B2B] disabled:opacity-40 bg-white rounded-xl border border-[#D5CBB8] transition-colors"
                    title="Salin Kode Pasangan"
                    aria-label="Salin Kode Pasangan"
                  >
                    {copiedCode ? (
                      <Check className="w-4 h-4 text-[#166534]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleRotateInviteCode}
                    disabled={rotatingCode || !currentUser}
                    className="flex h-10 w-10 items-center justify-center text-[#57534E] hover:text-[#1C1917] bg-white rounded-xl border border-[#D5CBB8] transition-colors disabled:opacity-50"
                    title="Buat Kode Baru"
                    aria-label="Buat Kode Undangan Baru"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!hasInviteCode}
                  onClick={copyLink}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F3EFE8] disabled:opacity-40 disabled:cursor-not-allowed text-[#1C1917] font-semibold text-xs border border-[#D5CBB8] transition-colors"
                >
                  {copiedLink ? (
                    <Check className="w-3.5 h-3.5 text-[#166534] shrink-0" aria-hidden="true" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5 text-[#8C3B2B] shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">{copiedLink ? "Tersalin" : "Salin Link"}</span>
                </button>

                <button
                  type="button"
                  disabled={!hasInviteCode}
                  onClick={shareWhatsApp}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#166534] hover:bg-[#14532D] disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-xs transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Kirim WA</span>
                </button>
              </div>
            </div>

            {/* Pair with code form (only shown while waiting for a partner) */}
            {!(wedding.isPartnerConnected && effectivePartner) ? (
              <form onSubmit={handlePairing} className="space-y-2.5">
                <label
                  htmlFor="partner-code-input"
                  className="block text-xs font-semibold text-[#1C1917]"
                >
                  Punya Kode Undangan dari Pasangan?
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="partner-code-input"
                    type="text"
                    placeholder="HAJAT-89X2KP"
                    value={partnerCodeInput}
                    onChange={(e) => setPartnerCodeInput(e.target.value.toUpperCase())}
                    className="flex-1 min-w-0 min-h-[44px] text-base sm:text-sm font-mono font-semibold bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none uppercase"
                  />
                  <button
                    type="submit"
                    disabled={pairingLoading}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1C1917] hover:bg-[#292524] disabled:opacity-60 text-white font-semibold text-xs transition-colors shrink-0 whitespace-nowrap"
                  >
                    {pairingLoading ? "Memeriksa..." : "Sinkronkan"}
                  </button>
                </div>
                <p className="text-[11px] text-[#57534E] leading-relaxed">
                  Jika kedua akun berisi data, Anda dapat membandingkan dan memilih mode penggabungan sebelum dihubungkan. Riwayat ruang kerja sebelumnya selalu terpisah dan tidak pernah tercampur.
                </p>
              </form>
            ) : null}
          </section>

          <section
            id="tour-account-data"
            className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E6DFD3] shadow-editorial-sm space-y-3.5 min-w-0"
          >
            <div className="flex items-center gap-2 pb-3 border-b border-[#E6DFD3] text-[#1C1917]">
              <Database className="w-4 h-4 text-[#855F22] shrink-0" aria-hidden="true" />
              <h2 className="text-base font-bold">Manajemen Data</h2>
            </div>

            <p className="text-xs text-[#57534E] leading-relaxed">
              Seluruh rencana tersimpan aman otomatis di cloud dan konsisten di setiap perangkat. Gunakan tombol di bawah hanya jika ingin memulai ulang daftar rencana.
            </p>

            <button
              type="button"
              onClick={handleClearAll}
              className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] font-semibold text-xs border border-[#FECACA] transition-colors"
            >
              <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kosongkan Semua Data Rencana</span>
            </button>
          </section>
        </div>
      </div>

      {isPreviewOpen ? (
        <PairPreviewModal
          isOpen={isPreviewOpen}
          onClose={() => {
            setIsPreviewOpen(false);
            setPendingPairCode("");
          }}
          preview={previewData}
          isSubmitting={pairingLoading}
          onConfirm={(strategy) => {
            const targetCode = (pendingPairCode || partnerCodeInput).trim().toUpperCase();
            void executePairWithStrategy(targetCode, strategy);
          }}
        />
      ) : null}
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
