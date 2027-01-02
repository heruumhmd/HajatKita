"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Copy, Check, Share2, Heart, UserX, Link2, ArrowRight } from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { CuteAvatarBadge } from "@/components/profile/cute-card-badge";
import { showToastSuccess, showToastError, showToastInfo, showConfirmDialog, showSuccessAlert, showErrorAlert } from "@/lib/swal";
import { getEffectivePartner } from "@/lib/partner-helper";
import { copyTextToClipboard } from "@/lib/utils";

export function PartnerBanner() {
  const { wedding, currentUser, unpairPartner, requireAuth, setIsAuthModalOpen } = useWedding();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isUnpairing, setIsUnpairing] = useState(false);

  const inviteCode = (wedding.inviteCode || "").trim();
  const hasInviteCode = inviteCode.length > 0;

  const getOrigin = () => {
    return typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  };

  const getJoinUrl = () => {
    return `${getOrigin()}/account?join=${inviteCode}`;
  };

  const copyCodeToClipboard = async () => {
    if (!hasInviteCode) return;
    const ok = await copyTextToClipboard(inviteCode);
    if (ok) {
      setCopiedCode(true);
      showToastSuccess("Kode pasangan disalin ke clipboard.");
      window.setTimeout(() => setCopiedCode(false), 2500);
    } else {
      showToastError("Gagal menyalin kode ke clipboard.");
    }
  };

  const copyLinkToClipboard = async () => {
    if (!hasInviteCode) return;
    const ok = await copyTextToClipboard(getJoinUrl());
    if (ok) {
      setCopiedLink(true);
      showToastSuccess("Tautan gabung disalin ke clipboard.");
      window.setTimeout(() => setCopiedLink(false), 2500);
    } else {
      showToastError("Gagal menyalin tautan ke clipboard.");
    }
  };

  const shareWhatsApp = () => {
    if (!hasInviteCode) return;
    showToastInfo("Membuka WhatsApp untuk berbagi tautan...");
    const message = encodeURIComponent(
      `Halo, mari bergabung ke ruang rencana pernikahan HajatKita.\n\nKlik tautan undangan ini:\n${getJoinUrl()}\n\nAtau masukkan Kode Pasangan: *${inviteCode}* di menu Akun & Pasangan.`
    );
    window.open(`https://wa.me/?text=${message}`, "_blank", "noopener,noreferrer");
  };

  const handleUnpair = async () => {
    if (!requireAuth()) return;
    const isConfirmed = await showConfirmDialog({
      title: "Batalkan Hubungan Pasangan?",
      text: "Seluruh data bersama Anda tidak akan hilang dan tetap tersimpan aman di akun Anda. Data akan dipulihkan otomatis jika Anda terhubung kembali dengan orang yang sama.",
      confirmButtonText: "Ya, Batalkan",
      cancelButtonText: "Kembali",
      isDestructive: true,
      icon: "warning",
    });
    if (!isConfirmed) return;

    setIsUnpairing(true);
    const result = await unpairPartner();
    setIsUnpairing(false);

    if (result.success) {
      showSuccessAlert("Berhasil Membatalkan", result.message);
    } else {
      showErrorAlert("Gagal", result.message);
    }
  };

  const effectivePartner = React.useMemo(() => {
    return getEffectivePartner(wedding, currentUser);
  }, [wedding, currentUser]);

  return (
    <section className="bg-white rounded-2xl p-4 sm:p-6 border border-[#E6DFD3] shadow-editorial-sm">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="relative shrink-0 flex items-center -space-x-2">
            <CuteAvatarBadge
              cardId={
                currentUser?.avatarCardId ||
                (currentUser?.role === "BRIDE" ? "champagne-melati" : "soga-kawung")
              }
              name={currentUser?.name}
              role={currentUser?.role}
              size="sm"
            />
            <div className="w-5 h-5 rounded-full bg-[#F8ECE9] border border-[#E2AFA4] flex items-center justify-center z-10">
              <Heart className="w-3 h-3 fill-[#8C3B2B] text-[#8C3B2B]" aria-hidden="true" />
            </div>
            <CuteAvatarBadge
              cardId={
                effectivePartner?.avatarCardId ||
                (currentUser?.role === "BRIDE" ? "soga-kawung" : "champagne-melati")
              }
              name={effectivePartner?.name}
              role={effectivePartner?.role}
              size="sm"
            />
          </div>

          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-bold text-[#1C1917] text-sm sm:text-base font-serif">
                Ruang Kolaborasi Pasangan
              </h2>
              {wedding.isPartnerConnected ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#166534] bg-[#ECFDF5] px-2.5 py-0.5 rounded-full shrink-0">
                  Saling Terhubung
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#855F22] bg-[#FBF5E8] px-2.5 py-0.5 rounded-full shrink-0">
                  Menunggu Pasangan
                </span>
              )}
            </div>

            <p className="text-xs text-[#57534E] leading-relaxed min-w-0 break-words">
              {wedding.isPartnerConnected && effectivePartner ? (
                <>
                  <strong className="font-semibold text-[#1C1917]">
                    {currentUser?.name || "Anda"}
                  </strong>{" "}
                  dan{" "}
                  <strong className="font-semibold text-[#1C1917]">{effectivePartner.name}</strong>{" "}
                  berbagi satu ruang kerja yang sama.
                </>
              ) : wedding.groomName && wedding.brideName ? (
                <>
                  Calon Mempelai:{" "}
                  <strong className="text-[#1C1917]">{wedding.groomName}</strong> &amp;{" "}
                  <strong className="text-[#1C1917]">{wedding.brideName}</strong>
                </>
              ) : (
                <span>Bagikan kode atau tautan untuk menghubungkan pasangan Anda.</span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-3 xl:pt-0 border-t xl:border-t-0 border-[#E6DFD3]">
          {!hasInviteCode ? (
            currentUser ? (
              <Link
                href="/account"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors shrink-0"
              >
                <span>Siapkan Ruang Pasangan</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors shrink-0"
              >
                <span>Masuk untuk Buat Kode</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )
          ) : (
            <>
              <div className="flex items-center gap-1.5 bg-[#F3EFE8] pl-3 pr-1 rounded-xl shrink-0 min-h-[44px]">
                <span className="text-xs font-medium text-[#57534E]">Kode:</span>
                <span className="text-xs font-mono font-bold text-[#8C3B2B] tabular-nums">
                  {inviteCode}
                </span>
                <button
                  type="button"
                  onClick={() => void copyCodeToClipboard()}
                  className="flex h-10 w-10 items-center justify-center text-[#57534E] hover:text-[#8C3B2B] rounded-lg transition-colors"
                  title="Salin Kode Undangan"
                  aria-label="Salin Kode Undangan"
                >
                  {copiedCode ? (
                    <Check className="w-4 h-4 text-[#166534]" aria-hidden="true" />
                  ) : (
                    <Copy className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => void copyLinkToClipboard()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F3EFE8] text-[#1C1917] font-semibold text-xs border border-[#D5CBB8] transition-colors shrink-0"
                title="Salin Tautan Gabung Pasangan"
              >
                {copiedLink ? (
                  <Check className="w-4 h-4 text-[#166534]" aria-hidden="true" />
                ) : (
                  <Link2 className="w-4 h-4 text-[#57534E]" aria-hidden="true" />
                )}
                <span>{copiedLink ? "Tersalin" : "Salin Link"}</span>
              </button>

              <button
                type="button"
                onClick={shareWhatsApp}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#166534] font-semibold text-xs border border-[#A7F3D0] transition-colors shrink-0"
              >
                <Share2 className="w-4 h-4" aria-hidden="true" />
                <span>Kirim WA</span>
              </button>
            </>
          )}

          {wedding.isPartnerConnected ? (
            <button
              type="button"
              onClick={handleUnpair}
              disabled={isUnpairing}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[#991B1B] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-xs font-semibold transition-colors shrink-0"
              title="Batalkan hubungan pasangan (data tetap aman tersimpan di akun Anda)"
            >
              <UserX className="w-4 h-4" aria-hidden="true" />
              <span>{isUnpairing ? "Memproses..." : "Putuskan"}</span>
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
