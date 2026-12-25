"use client";

import React, { useState, useEffect, useId } from "react";
import { Gem, Utensils, Heart, Edit2, Check } from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { showErrorAlert, showToastSuccess } from "@/lib/swal";
import { PageHeader } from "@/components/ui/page-header";

export default function CeremonyPage() {
  const { wedding, requireAuth, syncNow, getLastSyncError } = useWedding();

  const [isEditingCeremony, setIsEditingCeremony] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [mahar, setMahar] = useState(wedding.maharDetails || "");
  const [wali, setWali] = useState(wedding.waliNikah || "");
  const [penghulu, setPenghulu] = useState(wedding.penghulu || "");
  const [saksi, setSaksi] = useState(wedding.saksiNikah || "");

  const maharId = useId();
  const waliId = useId();
  const penghuluId = useId();
  const saksiId = useId();
  const invitationsId = useId();
  const familyId = useId();
  const friendsId = useId();
  const outOfTownId = useId();

  useEffect(() => {
    if (!isEditingCeremony) {
      setMahar(wedding.maharDetails || "");
      setWali(wedding.waliNikah || "");
      setPenghulu(wedding.penghulu || "");
      setSaksi(wedding.saksiNikah || "");
    }
  }, [
    wedding.maharDetails,
    wedding.waliNikah,
    wedding.penghulu,
    wedding.saksiNikah,
    isEditingCeremony,
  ]);

  const [invitationsCount, setInvitationsCount] = useState(300);
  const [familyRatio, setFamilyRatio] = useState(40);
  const [friendsRatio, setFriendsRatio] = useState(40);
  const [outOfTownRatio, setOutOfTownRatio] = useState(20);

  const totalRatio = familyRatio + friendsRatio + outOfTownRatio;
  const headsFromFamily = Math.round(invitationsCount * (familyRatio / 100) * 1.8);
  const headsFromFriends = Math.round(invitationsCount * (friendsRatio / 100) * 1.3);
  const headsFromOutOfTown = Math.round(invitationsCount * (outOfTownRatio / 100) * 0.65);
  const totalEstimatedHeads = headsFromFamily + headsFromFriends + headsFromOutOfTown;

  const recommendedBuffetPax = totalEstimatedHeads;
  const recommendedStallPax = totalEstimatedHeads * 4;

  const handleCancelEdit = () => {
    setMahar(wedding.maharDetails || "");
    setWali(wedding.waliNikah || "");
    setPenghulu(wedding.penghulu || "");
    setSaksi(wedding.saksiNikah || "");
    setIsEditingCeremony(false);
  };

  const handleSaveCeremony = async () => {
    if (isSaving) return;
    if (!requireAuth()) return;
    setIsSaving(true);
    const ok = await syncNow({
      explicitProfileSave: true,
      weddingPatch: {
        maharDetails: mahar.trim(),
        waliNikah: wali.trim(),
        penghulu: penghulu.trim(),
        saksiNikah: saksi.trim(),
      },
    });
    setIsSaving(false);
    if (ok) {
      showToastSuccess("Detail sakral akad nikah berhasil disimpan.");
      setIsEditingCeremony(false);
    } else {
      await showErrorAlert(
        "Gagal Menyimpan",
        getLastSyncError() ||
          "Detail akad nikah belum berhasil disinkronkan ke server. Silakan coba lagi."
      );
    }
  };

  return (
    <div className="space-y-6 min-w-0">
      <PageHeader
        accent="champagne"
        icon={<Gem className="w-4 h-4" />}
        eyebrow="Akad & Resepsi"
        title="Prosesi Akad & Kalkulator Katering"
        description="Catat detail sakral ijab qabul dan hitung porsi buffet maupun gubukan agar mencukupi seluruh tamu."
      />

      {/* Wide Desktop 2-Column Layout: Akad Details (5) + Catering Calculator (7) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section
          id="tour-ceremony-form"
          className="xl:col-span-5 bg-white rounded-2xl p-5 sm:p-6 border border-[#E6DFD3] shadow-editorial-sm space-y-4 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E6DFD3]">
            <div className="flex items-center gap-2 text-[#1C1917]">
              <Heart className="w-4 h-4 fill-[#8C3B2B] text-[#8C3B2B] shrink-0" aria-hidden="true" />
              <h2 className="text-base sm:text-lg font-bold font-serif">Detail Sakral Akad</h2>
            </div>

            <div className="flex items-center gap-2">
              {isEditingCeremony ? (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleCancelEdit}
                  className="inline-flex min-h-[40px] items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F3EFE8] text-[#57534E] text-xs font-semibold border border-[#D5CBB8] transition-colors disabled:opacity-60"
                >
                  <span>Batal</span>
                </button>
              ) : null}
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  if (!requireAuth()) return;
                  if (isEditingCeremony) {
                    void handleSaveCeremony();
                  } else {
                    setIsEditingCeremony(true);
                  }
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#1C1917] text-xs font-semibold border border-[#D5CBB8] transition-colors disabled:opacity-60"
              >
                {isEditingCeremony ? (
                  <Check className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
                ) : (
                  <Edit2 className="w-3.5 h-3.5 text-[#8C3B2B]" aria-hidden="true" />
                )}
                <span>{isEditingCeremony ? (isSaving ? "Menyimpan..." : "Simpan") : "Ubah"}</span>
              </button>
            </div>
          </div>

          {isEditingCeremony ? (
            <div className="space-y-3.5">
              <div>
                <label htmlFor={maharId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                  Mahar / Mas Kawin
                </label>
                <input
                  id={maharId}
                  type="text"
                  value={mahar}
                  onChange={(e) => setMahar(e.target.value)}
                  placeholder="Logam Mulia 10 Gram & Seperangkat Alat Sholat"
                  className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor={waliId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                  Wali Nikah Sah
                </label>
                <input
                  id={waliId}
                  type="text"
                  value={wali}
                  onChange={(e) => setWali(e.target.value)}
                  placeholder="Nama lengkap wali nikah"
                  className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor={penghuluId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                  Penghulu / Petugas KUA
                </label>
                <input
                  id={penghuluId}
                  type="text"
                  value={penghulu}
                  onChange={(e) => setPenghulu(e.target.value)}
                  placeholder="Nama petugas KUA"
                  className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor={saksiId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                  Saksi Akad Nikah
                </label>
                <input
                  id={saksiId}
                  type="text"
                  value={saksi}
                  onChange={(e) => setSaksi(e.target.value)}
                  placeholder="Nama kedua saksi nikah"
                  className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-3">
              {[
                { label: "Mahar / Mas Kawin", value: wedding.maharDetails || mahar, warm: true },
                { label: "Wali Nikah Sah", value: wedding.waliNikah || wali, warm: false },
                { label: "Penghulu / Petugas KUA", value: wedding.penghulu || penghulu, warm: false },
                { label: "Saksi Akad Nikah", value: wedding.saksiNikah || saksi, warm: false },
              ].map((item) => (
                <div
                  key={item.label}
                  className={`p-4 rounded-xl ${item.warm ? "bg-[#FBF5E8]" : "bg-[#FAF8F5]"}`}
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E] block mb-1">
                    {item.label}
                  </span>
                  <p className="text-sm font-semibold text-[#1C1917] break-words">
                    {item.value || (
                      <span className="text-[#78716C] font-normal italic">Belum diisi</span>
                    )}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section
          id="tour-ceremony-catering"
          className="xl:col-span-7 bg-white rounded-2xl p-5 sm:p-6 border border-[#E6DFD3] shadow-editorial-sm space-y-5 min-w-0"
        >
          <div className="flex items-start gap-3 pb-3 border-b border-[#E6DFD3]">
            <div className="w-10 h-10 rounded-xl bg-[#F8ECE9] flex items-center justify-center text-[#8C3B2B] shrink-0">
              <Utensils className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1C1917] font-serif">
                Kalkulator Porsi Katering Safety-Buffer
              </h2>
              <p className="text-xs text-[#57534E]">
                Formula praktis yang memperhitungkan tamu membawa pasangan (+1) dan keluarga.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 p-4 sm:p-5 rounded-xl bg-[#FAF8F5]">
            <div className="md:col-span-4 space-y-2">
              <label htmlFor={invitationsId} className="block text-xs font-semibold text-[#1C1917]">
                Jumlah Undangan Disebar
              </label>
              <input
                id={invitationsId}
                type="number"
                value={invitationsCount}
                onChange={(e) => setInvitationsCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                className="w-full min-h-[48px] text-lg font-bold font-mono tabular-nums bg-white border border-[#D5CBB8] rounded-xl px-3.5 py-2 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
              <span className="text-xs text-[#57534E] block">Undangan fisik / digital</span>
            </div>

            <div className="md:col-span-8 space-y-3 text-xs">
              <div>
                <div className="flex justify-between gap-2 font-semibold mb-1">
                  <label htmlFor={familyId} className="text-[#57534E]">
                    Tamu Keluarga (1.8x)
                  </label>
                  <span className="font-mono tabular-nums text-[#1C1917]">
                    {familyRatio}% ({headsFromFamily} org)
                  </span>
                </div>
                <input
                  id={familyId}
                  type="range"
                  min="0"
                  max="100"
                  value={familyRatio}
                  onChange={(e) => setFamilyRatio(parseInt(e.target.value, 10))}
                  className="w-full accent-[#8C3B2B]"
                />
              </div>

              <div>
                <div className="flex justify-between gap-2 font-semibold mb-1">
                  <label htmlFor={friendsId} className="text-[#57534E]">
                    Teman / Rekan Kerja (1.3x)
                  </label>
                  <span className="font-mono tabular-nums text-[#1C1917]">
                    {friendsRatio}% ({headsFromFriends} org)
                  </span>
                </div>
                <input
                  id={friendsId}
                  type="range"
                  min="0"
                  max="100"
                  value={friendsRatio}
                  onChange={(e) => setFriendsRatio(parseInt(e.target.value, 10))}
                  className="w-full accent-[#8C3B2B]"
                />
              </div>

              <div>
                <div className="flex justify-between gap-2 font-semibold mb-1">
                  <label htmlFor={outOfTownId} className="text-[#57534E]">
                    Tamu Luar Kota (0.65x)
                  </label>
                  <span className="font-mono tabular-nums text-[#1C1917]">
                    {outOfTownRatio}% ({headsFromOutOfTown} org)
                  </span>
                </div>
                <input
                  id={outOfTownId}
                  type="range"
                  min="0"
                  max="100"
                  value={outOfTownRatio}
                  onChange={(e) => setOutOfTownRatio(parseInt(e.target.value, 10))}
                  className="w-full accent-[#8C3B2B]"
                />
              </div>

              <div
                className={`p-2.5 rounded-lg text-[11px] font-semibold flex items-center justify-between gap-2 ${
                  totalRatio === 100
                    ? "bg-[#ECFDF5] text-[#166534]"
                    : "bg-[#FEF3C7] text-[#92400E]"
                }`}
                role={totalRatio === 100 ? "status" : "alert"}
              >
                <span>Total proporsi tamu:</span>
                <span className="font-mono tabular-nums">
                  {totalRatio}%{totalRatio !== 100 ? " (idealnya 100%)" : ""}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="p-4 sm:p-5 rounded-xl bg-[#EDF2F7]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1E3A5F] block mb-1">
                Estimasi Hadir
              </span>
              <span className="text-2xl font-bold font-mono tabular-nums text-[#1C1917] block">
                {totalEstimatedHeads} <span className="text-xs font-sans font-medium text-[#57534E]">orang</span>
              </span>
            </div>

            <div className="p-4 sm:p-5 rounded-xl bg-[#FBF5E8]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#855F22] block mb-1">
                Prasmanan (Buffet)
              </span>
              <span className="text-2xl font-bold font-mono tabular-nums text-[#1C1917] block">
                {recommendedBuffetPax} <span className="text-xs font-sans font-medium text-[#57534E]">porsi</span>
              </span>
            </div>

            <div className="p-4 sm:p-5 rounded-xl bg-[#ECFDF5]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#166534] block mb-1">
                Gubukan (Stall)
              </span>
              <span className="text-2xl font-bold font-mono tabular-nums text-[#1C1917] block">
                {recommendedStallPax} <span className="text-xs font-sans font-medium text-[#57534E]">porsi</span>
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
