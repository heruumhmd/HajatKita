"use client";

import React, { useState, useEffect, useId, useRef } from "react";
import { LogOut, Check, ArrowRight, FileText, Shapes } from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { CuteCardGallery } from "@/components/profile/cute-card-gallery";
import { CuteAvatarBadge } from "@/components/profile/cute-card-badge";
import { getCuteCard, getDefaultCuteCardForRole, resolveAvatarCardId } from "@/lib/cute-cards";
import { showToastSuccess, showToastWarning, showToastError, showConfirmDialog } from "@/lib/swal";
import { Modal } from "@/components/ui/modal";

export function ProfileModal() {
  const {
    currentUser,
    wedding,
    isProfileModalOpen,
    setIsProfileModalOpen,
    updateUserProfile,
    syncNow,
    getLastSyncError,
    logout,
  } = useWedding();

  const [activeTab, setActiveTab] = useState<"BIODATA" | "AVATAR">("BIODATA");
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [role, setRole] = useState<"GROOM" | "BRIDE">("GROOM");
  const [avatarCardId, setAvatarCardId] = useState<string>("soga-kawung");
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const wasOpenRef = useRef(false);

  const nameId = useId();
  const nicknameId = useId();
  const phoneId = useId();
  const roleId = useId();
  const bioId = useId();

  useEffect(() => {
    const justOpened = isProfileModalOpen && !wasOpenRef.current;
    wasOpenRef.current = isProfileModalOpen;
    if (justOpened && currentUser) {
      setName(currentUser.name || "");
      setNickname(currentUser.nickname || "");
      setPhone(currentUser.phone || "");
      setBio(currentUser.bio || "");
      setRole(currentUser.role === "BRIDE" ? "BRIDE" : "GROOM");
      setAvatarCardId(
        resolveAvatarCardId(
          currentUser.avatarCardId || getDefaultCuteCardForRole(currentUser.role).id
        )
      );
      setActiveTab("BIODATA");
      setSavedSuccess(false);
    }
  }, [currentUser, isProfileModalOpen]);

  if (!currentUser) return null;

  const currentCard = getCuteCard(avatarCardId);
  const isPaired = Boolean(wedding.isPartnerConnected);
  const partnerRole = (() => {
    if (!wedding.couple) return undefined;
    const myEmail = currentUser.email.toLowerCase();
    if (wedding.couple.user1.email.toLowerCase() === myEmail) {
      return wedding.couple.user2.role;
    }
    if (wedding.couple.user2.email.toLowerCase() === myEmail) {
      return wedding.couple.user1.role;
    }
    return undefined;
  })();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const cleanName = name.trim();
    if (!cleanName) {
      showToastWarning("Nama lengkap wajib diisi.");
      return;
    }
    const safeRole =
      isPaired && partnerRole && role === partnerRole
        ? currentUser.role === "BRIDE"
          ? "BRIDE"
          : "GROOM"
        : role;

    setIsSaving(true);
    const userPatch = {
      name: cleanName,
      nickname: nickname.trim(),
      phone: phone.trim(),
      bio: bio.trim(),
      role: safeRole,
      avatarCardId,
    };
    updateUserProfile(userPatch);
    const ok = await syncNow({ userPatch });
    setIsSaving(false);
    if (!ok) {
      showToastError(getLastSyncError() || "Profil belum berhasil disinkronkan ke server.");
      return;
    }
    setSavedSuccess(true);
    showToastSuccess("Profil dan emblem berhasil disimpan");
    window.setTimeout(() => {
      setSavedSuccess(false);
      setIsProfileModalOpen(false);
    }, 600);
  };

  const handleLogout = async () => {
    const isConfirmed = await showConfirmDialog({
      title: "Keluar dari Akun?",
      text: "Seluruh rencana Anda tetap tersimpan aman di server.",
      confirmButtonText: "Ya, Keluar",
      cancelButtonText: "Batal",
      isDestructive: true,
      icon: "warning",
    });
    if (!isConfirmed) return;
    setIsLoggingOut(true);
    await logout();
  };

  return (
    <Modal
      isOpen={isProfileModalOpen}
      onClose={() => setIsProfileModalOpen(false)}
      title="Profil & Emblem"
      description="Kelola identitas mempelai dan pilih emblem Nusantara Anda."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        <div
          className="flex items-center p-1 rounded-xl bg-[#F3EFE8] gap-1"
          role="tablist"
          aria-label="Tab profil"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "BIODATA"}
            onClick={() => setActiveTab("BIODATA")}
            className={`flex-1 inline-flex min-h-[40px] items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === "BIODATA"
                ? "bg-white text-[#1C1917] shadow-editorial-sm"
                : "text-[#57534E] hover:text-[#1C1917]"
            }`}
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Biodata</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "AVATAR"}
            onClick={() => setActiveTab("AVATAR")}
            className={`flex-1 inline-flex min-h-[40px] items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === "AVATAR"
                ? "bg-white text-[#1C1917] shadow-editorial-sm"
                : "text-[#57534E] hover:text-[#1C1917]"
            }`}
          >
            <Shapes className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Emblem ({currentCard.monogram})</span>
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {savedSuccess ? (
            <div
              role="status"
              className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2"
            >
              <Check className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>Profil dan emblem berhasil diperbarui.</span>
            </div>
          ) : null}

          {activeTab === "BIODATA" ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setActiveTab("AVATAR")}
                className={`w-full text-left p-3.5 rounded-2xl border ${currentCard.theme.border} ${currentCard.theme.bgClass} flex items-center justify-between gap-3 transition-colors hover:border-[#8C3B2B]`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <CuteAvatarBadge cardId={avatarCardId} name={name} size="md" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#1C1917] truncate">
                      {currentCard.name}
                    </p>
                    <p className="text-[11px] text-[#57534E] truncate">
                      {currentCard.personality}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#8C3B2B] shrink-0">
                  Ubah
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor={nameId} className="block text-xs font-semibold text-[#1C1917] mb-1">
                    Nama Lengkap
                  </label>
                  <input
                    id={nameId}
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor={nicknameId} className="block text-xs font-semibold text-[#1C1917] mb-1">
                    Nama Panggilan
                  </label>
                  <input
                    id={nicknameId}
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    className="w-full rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor={phoneId} className="block text-xs font-semibold text-[#1C1917] mb-1">
                    No. WhatsApp
                  </label>
                  <input
                    id={phoneId}
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812..."
                    className="w-full rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor={roleId} className="block text-xs font-semibold text-[#1C1917] mb-1">
                    Peran Mempelai
                  </label>
                  <select
                    id={roleId}
                    value={role}
                    disabled={isPaired && Boolean(partnerRole)}
                    onChange={(e) => setRole(e.target.value === "BRIDE" ? "BRIDE" : "GROOM")}
                    className="w-full rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none disabled:bg-[#F3EFE8] disabled:text-[#57534E]"
                  >
                    <option value="GROOM">Calon Suami</option>
                    <option value="BRIDE">Calon Istri</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor={bioId} className="block text-xs font-semibold text-[#1C1917] mb-1">
                  Catatan Singkat
                </label>
                <textarea
                  id={bioId}
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Tulis catatan atau harapan singkat..."
                  className="w-full rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 text-base sm:text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#8C3B2B] focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <CuteCardGallery
              selectedCardId={avatarCardId}
              onSelectCard={(cardId) => setAvatarCardId(cardId)}
              userRole={role}
            />
          )}

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-3 border-t border-[#E6DFD3]">
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-60"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>{isLoggingOut ? "Keluar..." : "Keluar Akun"}</span>
            </button>

            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(false)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#D5CBB8] bg-white px-4 py-2 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#F3EFE8]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#8C3B2B] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#732F22] disabled:opacity-60"
              >
                {isSaving ? "Menyimpan..." : "Simpan Profil"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
}
