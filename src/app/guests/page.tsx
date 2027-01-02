"use client";

import React, { useState, useEffect, useId, useDeferredValue, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Users, Plus, Share2, Search, ExternalLink, Trash2, Edit2 } from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { getCoupleDisplayName } from "@/lib/partner-helper";
import { GuestItem, GuestSide, RSVPStatus } from "@/types";
import { formatRupiah, formatWhatsAppPhone } from "@/lib/utils";
import { showToastSuccess, showToastWarning, showToastInfo, showConfirmDialog } from "@/lib/swal";
import { PageHeader } from "@/components/ui/page-header";
import { Modal } from "@/components/ui/modal";

function GuestsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tabParam = searchParams.get("tab");
  const validTab =
    tabParam === "GUESTS" || tabParam === "QUOTA" || tabParam === "AMPLOP_LEDGER"
      ? tabParam
      : "GUESTS";

  const {
    guests,
    addGuest,
    editGuest,
    deleteGuest,
    recordEnvelope,
    familyQuota,
    updateFamilyQuota,
    wedding,
    currentUser,
    isLoggedIn,
    isHydratingWorkspace,
    requireAuth,
  } = useWedding();

  const { groomShort, brideShort } = getCoupleDisplayName(wedding, currentUser);

  const [activeTab, setActiveTab] = useState<"GUESTS" | "QUOTA" | "AMPLOP_LEDGER">(validTab);
  const [search, setSearch] = useState("");
  const [filterRsvp, setFilterRsvp] = useState<"ALL" | RSVPStatus>("ALL");
  const [filterSide, setFilterSide] = useState<"ALL" | GuestSide>("ALL");

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingGuest, setEditingGuest] = useState<GuestItem | null>(null);
  const [recordingEnvelopeId, setRecordingEnvelopeId] = useState<string | null>(null);
  const [envelopeInput, setEnvelopeInput] = useState("");
  const [giftInput, setGiftInput] = useState("");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [side, setSide] = useState<GuestSide>("BOTH");
  const [category, setCategory] = useState("Sahabat");
  const [paxInput, setPaxInput] = useState("2");
  const [rsvpStatus, setRsvpStatus] = useState<RSVPStatus>("PENDING");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const guestFormId = useId();
  const guestNameId = useId();
  const guestPhoneId = useId();
  const guestPaxId = useId();
  const guestSideId = useId();
  const guestCategoryId = useId();
  const guestRsvpId = useId();

  const envFormId = useId();
  const envAmountId = useId();
  const envGiftId = useId();

  const venueCapacityId = useId();
  const groomQuotaId = useId();
  const brideQuotaId = useId();
  const groomParentsQuotaId = useId();
  const brideParentsQuotaId = useId();
  const costPerPaxId = useId();
  const searchId = useId();
  const filterRsvpId = useId();
  const filterSideId = useId();

  const switchTab = (tab: "GUESTS" | "QUOTA" | "AMPLOP_LEDGER") => {
    setActiveTab(tab);
    router.replace(`/guests?tab=${tab}`);
  };

  useEffect(() => {
    if (tabParam && (tabParam === "GUESTS" || tabParam === "QUOTA" || tabParam === "AMPLOP_LEDGER")) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const costPerPax = familyQuota.costPerPax ?? 85000;
  const totalAllocatedQuota =
    familyQuota.groomQuota +
    familyQuota.brideQuota +
    familyQuota.groomParentsQuota +
    familyQuota.brideParentsQuota;
  const quotaDifference = totalAllocatedQuota - familyQuota.venueCapacity;

  const deferredSearch = useDeferredValue(search);
  const s = (deferredSearch || "").toLowerCase();
  const safeGuestList = Array.isArray(guests) ? guests : [];

  const filteredGuests = safeGuestList.filter((g) => {
    if (!g) return false;
    const matchSearch =
      !s ||
      (g.name || "").toLowerCase().includes(s) ||
      (g.category || "").toLowerCase().includes(s);
    const matchRsvp = filterRsvp === "ALL" || g.rsvpStatus === filterRsvp;
    const matchSide = filterSide === "ALL" || g.side === filterSide;
    return matchSearch && matchRsvp && matchSide;
  });
  const hasGuestFilters = Boolean(search.trim()) || filterRsvp !== "ALL" || filterSide !== "ALL";

  const totalInvitedPax = safeGuestList.reduce((acc, curr) => acc + (curr?.pax || 0), 0);
  const confirmedPax = safeGuestList
    .filter((g) => g && g.rsvpStatus === "CONFIRMED_ATTENDING")
    .reduce((acc, curr) => acc + (curr?.pax || 0), 0);
  const totalEnvelopes = safeGuestList
    .filter((g) => g && g.envelopeAmount)
    .reduce((acc, curr) => acc + (curr?.envelopeAmount || 0), 0);

  const handleOpenAdd = () => {
    if (!requireAuth()) return;
    setEditingGuest(null);
    setName("");
    setPhone("");
    setSide("BOTH");
    setCategory("Sahabat");
    setPaxInput("2");
    setRsvpStatus("PENDING");
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (g: GuestItem) => {
    if (!requireAuth()) return;
    setEditingGuest(g);
    setName(g.name);
    setPhone(g.phone);
    setSide(g.side);
    setCategory(g.category);
    setPaxInput(String(g.pax));
    setRsvpStatus(g.rsvpStatus);
    setIsAddModalOpen(true);
  };

  const handleSaveGuest = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!requireAuth()) return;
    const cleanName = name.trim();
    if (!cleanName) {
      showToastWarning("Nama tamu wajib diisi.");
      return;
    }

    setIsSubmitting(true);
    try {
      const parsedPax = parseInt(paxInput, 10);
      const safePax = Number.isFinite(parsedPax) && parsedPax >= 1 ? parsedPax : 1;
      if (editingGuest) {
        editGuest({
          ...editingGuest,
          name: cleanName,
          phone: phone.trim() || "-",
          side,
          category,
          pax: safePax,
          rsvpStatus,
        });
        showToastSuccess(`Data tamu "${cleanName}" berhasil diperbarui.`);
      } else {
        addGuest({
          name: cleanName,
          phone: phone.trim() || "-",
          side,
          category,
          pax: safePax,
          rsvpStatus,
        });
        showToastSuccess(`Tamu "${cleanName}" berhasil ditambahkan.`);
      }
      setIsAddModalOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteGuest = async (guest: GuestItem) => {
    if (!requireAuth()) return;
    const isConfirmed = await showConfirmDialog({
      title: "Hapus Tamu Undangan?",
      text: `Apakah Anda yakin ingin menghapus data undangan "${guest.name}"?`,
      confirmButtonText: "Ya, Hapus",
      isDestructive: true,
    });
    if (!isConfirmed) return;
    deleteGuest(guest.id);
    showToastSuccess(`Tamu "${guest.name}" berhasil dihapus.`);
  };

  const handleSaveEnvelope = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth()) return;
    if (!recordingEnvelopeId) return;
    const rawAmount = envelopeInput.trim() === "" ? 0 : parseFloat(envelopeInput);
    if (!Number.isFinite(rawAmount) || rawAmount < 0) {
      showToastWarning("Nominal amplop tidak boleh negatif.");
      return;
    }
    recordEnvelope(recordingEnvelopeId, rawAmount, giftInput.trim());
    showToastSuccess("Catatan amplop & kado berhasil disimpan.");
    setRecordingEnvelopeId(null);
    setEnvelopeInput("");
    setGiftInput("");
  };

  const generateWhatsAppMessage = (guest: GuestItem) => {
    if (!wedding.slug) {
      showToastWarning("Atur slug tautan publik di menu Akun & Pasangan terlebih dahulu.");
      return;
    }
    const waPhone = formatWhatsAppPhone(guest.phone || "");
    if (!waPhone) {
      showToastWarning(`Nomor WhatsApp untuk ${guest.name} belum valid.`);
      return;
    }
    showToastInfo(`Membuka WhatsApp untuk mengirim undangan ke ${guest.name}...`);
    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    const inviteUrl = `${origin}/invitation/${wedding.slug}`;

    const formattedDate = wedding.weddingDate
      ? new Date(
          wedding.weddingDate.includes("T")
            ? wedding.weddingDate
            : `${wedding.weddingDate}T00:00:00`
        ).toLocaleDateString("id-ID", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      : "Segera Diumumkan";

    const groomFullName = wedding.groomName || "Mempelai Pria";
    const brideFullName = wedding.brideName || "Mempelai Wanita";
    const closingSignature =
      wedding.groomName && wedding.brideName
        ? `${wedding.groomName.split(" ")[0]} & ${wedding.brideName.split(" ")[0]}`
        : "Kedua Mempelai";

    const text = `Assalamu'alaikum Wr. Wb. / Salam Sejahtera\n\nKepada Yth. *${guest.name}*,\n\nDengan penuh rasa syukur, kami mengundang Bapak/Ibu/Sahabat untuk hadir dan memberikan doa restu pada pernikahan kami:\n\n*${groomFullName} & ${brideFullName}*\n${formattedDate}\n${wedding.venueName || "Lokasi Akad/Resepsi"}\n\nDetail undangan digital & konfirmasi kehadiran (RSVP):\n${inviteUrl}\n\nMerupakan suatu kehormatan dan kebahagiaan bagi kami apabila berkenan hadir.\n\nTerima kasih,\n${closingSignature}`;

    window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const sideLabel = (sideVal: GuestSide) =>
    sideVal === "GROOM"
      ? `Pria${groomShort ? ` (${groomShort})` : ""}`
      : sideVal === "BRIDE"
      ? `Wanita${brideShort ? ` (${brideShort})` : ""}`
      : "Bersama";

  const rsvpBadgeClass = (status: RSVPStatus) =>
    status === "CONFIRMED_ATTENDING"
      ? "bg-[#ECFDF5] text-[#166534]"
      : status === "DECLINED"
      ? "bg-[#FEF2F2] text-[#991B1B]"
      : "bg-[#F3EFE8] text-[#57534E]";

  const rsvpText = (status: RSVPStatus) =>
    status === "CONFIRMED_ATTENDING"
      ? "Hadir"
      : status === "DECLINED"
      ? "Tidak Hadir"
      : "Menunggu";

  return (
    <div className="space-y-6 min-w-0">
      <PageHeader
        accent="indigo"
        icon={<Users className="w-4 h-4" />}
        eyebrow="Undangan & Hadiah"
        title="Tamu, Kuota 4 Pilar & Buku Amplop"
        description="Kelola daftar undangan digital, pembagian kuota keluarga, dan catatan tanda kasih tamu."
        actions={
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3EFE8] rounded-xl max-w-full">
            <button
              type="button"
              onClick={() => switchTab("GUESTS")}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === "GUESTS"
                  ? "bg-white text-[#1C1917] shadow-editorial-sm"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              Daftar Tamu ({guests.length})
            </button>
            <button
              id="tour-guests-quota"
              type="button"
              onClick={() => switchTab("QUOTA")}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === "QUOTA"
                  ? "bg-white text-[#1C1917] shadow-editorial-sm"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              Kuota 4 Pilar
            </button>
            <button
              id="tour-guests-ledger"
              type="button"
              onClick={() => switchTab("AMPLOP_LEDGER")}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === "AMPLOP_LEDGER"
                  ? "bg-white text-[#1C1917] shadow-editorial-sm"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              Buku Amplop
            </button>
          </div>
        }
      />

      {activeTab === "GUESTS" ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-[#E6DFD3] shadow-editorial-sm min-w-0">
              <span className="text-[11px] uppercase tracking-wider text-[#57534E] font-semibold block">
                Total Diundang
              </span>
              <span className="text-2xl font-bold font-mono tabular-nums text-[#1C1917] mt-1 block">
                {guests.length} <span className="text-sm font-sans font-medium text-[#57534E]">Undangan</span>
              </span>
              <span className="text-xs text-[#57534E] tabular-nums">Estimasi {totalInvitedPax} pax</span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-[#E6DFD3] shadow-editorial-sm min-w-0">
              <span className="text-[11px] uppercase tracking-wider text-[#57534E] font-semibold block">
                Konfirmasi Hadir
              </span>
              <span className="text-2xl font-bold font-mono tabular-nums text-[#166534] mt-1 block">
                {confirmedPax} <span className="text-sm font-sans font-medium text-[#57534E]">Pax</span>
              </span>
              <span className="text-xs text-[#166534] tabular-nums">
                {guests.filter((g) => g.rsvpStatus === "CONFIRMED_ATTENDING").length} undangan pasti hadir
              </span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-[#E6DFD3] shadow-editorial-sm min-w-0">
              <span className="text-[11px] uppercase tracking-wider text-[#57534E] font-semibold block">
                Undangan Digital
              </span>
              {wedding.slug ? (
                <>
                  <a
                    href={`/invitation/${wedding.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    title={`/invitation/${wedding.slug}`}
                    className="text-sm font-semibold text-[#8C3B2B] hover:underline inline-flex items-center gap-1.5 mt-2 max-w-full min-w-0"
                  >
                    <span className="truncate">/invitation/{wedding.slug}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </a>
                  <span className="text-xs text-[#57534E] block mt-1">Tautan RSVP publik untuk tamu</span>
                </>
              ) : isHydratingWorkspace ? (
                <>
                  <span className="text-sm font-semibold text-[#57534E] inline-block mt-2">
                    Memuat tautan publik...
                  </span>
                  <span className="text-xs text-[#57534E] block mt-1">
                    Menyinkronkan data undangan digital Anda
                  </span>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => router.push("/account")}
                    className="text-sm font-semibold text-[#8C3B2B] hover:underline inline-flex items-center gap-1.5 mt-2"
                  >
                    <span>Atur Slug di Akun</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                  <span className="text-xs text-[#57534E] block mt-1">
                    Simpan slug publik terlebih dahulu untuk mengaktifkan RSVP
                  </span>
                </>
              )}
            </div>
          </div>

          <section className="bg-white p-4 sm:p-6 rounded-2xl border border-[#E6DFD3] shadow-editorial-sm space-y-4">
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              <div className="relative flex-1 min-w-0">
                <label htmlFor={searchId} className="sr-only">
                  Cari nama tamu atau kategori
                </label>
                <Search
                  className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id={searchId}
                  type="text"
                  placeholder="Cari nama tamu atau kategori..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full min-h-[44px] text-base sm:text-sm pl-10 pr-4 py-2.5 bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                <label htmlFor={filterRsvpId} className="sr-only">
                  Filter status RSVP
                </label>
                <select
                  id={filterRsvpId}
                  value={filterRsvp}
                  onChange={(e) => setFilterRsvp(e.target.value as "ALL" | RSVPStatus)}
                  className="min-h-[44px] flex-1 sm:flex-initial text-base sm:text-xs font-medium bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                >
                  <option value="ALL">Semua RSVP</option>
                  <option value="CONFIRMED_ATTENDING">Hadir</option>
                  <option value="PENDING">Menunggu</option>
                  <option value="DECLINED">Tidak Hadir</option>
                </select>

                <label htmlFor={filterSideId} className="sr-only">
                  Filter pihak keluarga
                </label>
                <select
                  id={filterSideId}
                  value={filterSide}
                  onChange={(e) => setFilterSide(e.target.value as "ALL" | GuestSide)}
                  className="min-h-[44px] flex-1 sm:flex-initial text-base sm:text-xs font-medium bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                >
                  <option value="ALL">Semua Pihak</option>
                  <option value="GROOM">Pihak Pria</option>
                  <option value="BRIDE">Pihak Wanita</option>
                  <option value="BOTH">Bersama</option>
                </select>

                <button
                  id="tour-guests-add"
                  type="button"
                  onClick={handleOpenAdd}
                  className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs sm:text-sm transition-colors shrink-0 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Tambah Tamu</span>
                </button>
              </div>
            </div>

            {filteredGuests.length === 0 ? (
              hasGuestFilters && safeGuestList.length > 0 ? (
                <div className="bg-[#FAF8F5] rounded-xl p-8 text-center border border-dashed border-[#D5CBB8] space-y-3">
                  <h2 className="font-bold text-[#1C1917] text-sm">Tidak Ada Tamu Sesuai Filter</h2>
                  <p className="text-xs text-[#57534E]">
                    Ubah kata kunci pencarian atau reset filter RSVP/Pihak.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setFilterRsvp("ALL");
                      setFilterSide("ALL");
                    }}
                    className="inline-flex min-h-[40px] items-center justify-center px-4 py-2 rounded-xl bg-[#F3EFE8] hover:bg-[#E6DFD3] text-[#1C1917] font-semibold text-xs transition-colors"
                  >
                    Reset Filter
                  </button>
                </div>
              ) : (
                <div className="bg-[#FAF8F5] rounded-xl p-10 text-center border border-dashed border-[#D5CBB8] space-y-3">
                  <Users className="w-9 h-9 text-[#78716C] mx-auto" aria-hidden="true" />
                  <h2 className="font-bold text-[#1C1917] text-sm">Belum Ada Daftar Tamu</h2>
                  <p className="text-xs text-[#57534E] max-w-sm mx-auto">
                    Tambahkan kerabat, sahabat, atau kolega kerja untuk mengelola kuota dan mengirim undangan WhatsApp.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenAdd}
                    className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Tambah Tamu Pertama</span>
                  </button>
                </div>
              )
            ) : (
              <>
                {/* Desktop Full Table (>= lg) */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[740px]">
                    <thead>
                      <tr className="border-b border-[#E6DFD3] text-[#57534E] font-semibold uppercase tracking-wider text-[11px]">
                        <th className="pb-3 px-3">Nama Tamu</th>
                        <th className="pb-3 px-3">Kategori</th>
                        <th className="pb-3 px-3">Pihak</th>
                        <th className="pb-3 px-3 text-center">Pax</th>
                        <th className="pb-3 px-3 text-center">RSVP</th>
                        <th className="pb-3 px-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6DFD3]">
                      {filteredGuests.map((guest) => (
                        <tr key={guest.id} className="hover:bg-[#FAF8F5] transition-colors">
                          <td className="py-3.5 px-3">
                            <p className="font-semibold text-[#1C1917] text-sm">{guest.name}</p>
                            {guest.phone && guest.phone.trim() !== "-" ? (
                              <p className="text-xs text-[#57534E] font-mono tabular-nums">
                                {guest.phone}
                              </p>
                            ) : null}
                          </td>
                          <td className="py-3.5 px-3 text-[#57534E]">{guest.category}</td>
                          <td className="py-3.5 px-3 text-[#1C1917] font-medium">
                            {sideLabel(guest.side)}
                          </td>
                          <td className="py-3.5 px-3 text-center font-mono font-semibold tabular-nums text-[#1C1917]">
                            {guest.pax}
                          </td>
                          <td className="py-3.5 px-3 text-center">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${rsvpBadgeClass(
                                guest.rsvpStatus
                              )}`}
                            >
                              {rsvpText(guest.rsvpStatus)}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => generateWhatsAppMessage(guest)}
                                className="inline-flex min-h-[40px] items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#166534] text-xs font-semibold transition-colors whitespace-nowrap"
                              >
                                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Kirim WA</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(guest)}
                                className="flex h-10 w-10 items-center justify-center text-[#57534E] hover:text-[#8C3B2B] hover:bg-[#F3EFE8] rounded-lg transition-colors"
                                title="Edit Tamu"
                                aria-label={`Edit tamu ${guest.name}`}
                              >
                                <Edit2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteGuest(guest)}
                                className="flex h-10 w-10 items-center justify-center text-[#57534E] hover:text-[#991B1B] hover:bg-[#FEF2F2] rounded-lg transition-colors"
                                title="Hapus Tamu"
                                aria-label={`Hapus tamu ${guest.name}`}
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile (1-col) & Tablet Portrait (2-col) Cards (< lg) */}
                <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredGuests.map((guest) => (
                    <div
                      key={guest.id}
                      className="bg-[#FAF8F5] rounded-2xl p-4 flex flex-col justify-between gap-3 min-w-0"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-[#57534E] bg-white px-2 py-0.5 rounded-md">
                              {guest.category}
                            </span>
                            <span className="text-[11px] font-medium text-[#1E3A5F] bg-[#EDF2F7] px-2 py-0.5 rounded-md">
                              {sideLabel(guest.side)}
                            </span>
                          </div>
                          <span
                            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap ${rsvpBadgeClass(
                              guest.rsvpStatus
                            )}`}
                          >
                            {rsvpText(guest.rsvpStatus)}
                          </span>
                        </div>

                        <h3 className="font-bold text-[#1C1917] text-sm break-words">{guest.name}</h3>
                        <p className="text-xs text-[#57534E] font-mono tabular-nums">
                          {guest.phone && guest.phone.trim() !== "-"
                            ? `${guest.phone} · ${guest.pax} pax`
                            : `${guest.pax} pax`}
                        </p>
                        {guest.notes ? (
                          <p className="text-xs text-[#57534E] italic bg-white p-2 rounded-lg break-words [overflow-wrap:anywhere]">
                            &quot;{guest.notes}&quot;
                          </p>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-[#E6DFD3]">
                        <button
                          type="button"
                          onClick={() => generateWhatsAppMessage(guest)}
                          className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#166534] border border-[#A7F3D0] text-xs font-semibold transition-colors"
                        >
                          <Share2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Kirim WA</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(guest)}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white border border-[#D5CBB8] text-[#57534E] hover:text-[#8C3B2B] transition-colors"
                          aria-label={`Edit tamu ${guest.name}`}
                        >
                          <Edit2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteGuest(guest)}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white border border-[#FECACA] text-[#991B1B] hover:bg-[#FEF2F2] transition-colors"
                          aria-label={`Hapus tamu ${guest.name}`}
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      ) : null}

      {activeTab === "QUOTA" ? (
        <section className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E6DFD3] shadow-editorial-sm space-y-6">
          <div className="space-y-1 pb-3 border-b border-[#E6DFD3]">
            <h2 className="text-base sm:text-lg font-bold text-[#1C1917] font-serif">
              Simulasi Kuota 4 Pilar Keluarga
            </h2>
            <p className="text-xs text-[#57534E]">
              Membagi porsi undangan secara adil antara calon mempelai dan kedua pihak orang tua.
            </p>
          </div>

          {!isLoggedIn ? (
            <div className="rounded-xl bg-[#FBF5E8] px-4 py-3 text-xs text-[#6B4B1B]">
              Mode Tamu: Angka kuota di bawah ini dapat disimulasikan secara bebas. Masuk dengan Google agar pembagian kuota tersimpan permanen.
            </div>
          ) : null}

          <div className="rounded-xl bg-[#FAF8F5] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#57534E]">
              Daftar tamu tercatat saat ini:
            </span>
            <span className="font-semibold text-[#1C1917] font-mono tabular-nums">
              {totalInvitedPax} pax ({safeGuestList.length} undangan) vs kuota {totalAllocatedQuota} pax
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              {
                id: groomQuotaId,
                label: "Keluarga / Teman Calon Suami",
                sub: "Porsi calon pria",
                value: familyQuota.groomQuota,
                onChange: (v: number) => updateFamilyQuota({ groomQuota: v }, { silent: true }),
              },
              {
                id: brideQuotaId,
                label: "Keluarga / Teman Calon Istri",
                sub: "Porsi calon wanita",
                value: familyQuota.brideQuota,
                onChange: (v: number) => updateFamilyQuota({ brideQuota: v }, { silent: true }),
              },
              {
                id: groomParentsQuotaId,
                label: "Undangan Orang Tua Pria",
                sub: "Relasi ortu suami",
                value: familyQuota.groomParentsQuota,
                onChange: (v: number) => updateFamilyQuota({ groomParentsQuota: v }, { silent: true }),
              },
              {
                id: brideParentsQuotaId,
                label: "Undangan Orang Tua Wanita",
                sub: "Relasi ortu istri",
                value: familyQuota.brideParentsQuota,
                onChange: (v: number) => updateFamilyQuota({ brideParentsQuota: v }, { silent: true }),
              },
            ].map((field) => (
              <div key={field.id} className="p-4 bg-[#FAF8F5] rounded-xl space-y-2">
                <label htmlFor={field.id} className="text-xs font-semibold text-[#1C1917] block">
                  {field.label}
                </label>
                <input
                  id={field.id}
                  type="number"
                  min="0"
                  value={field.value}
                  onChange={(e) => {
                    field.onChange(Math.max(0, parseInt(e.target.value, 10) || 0));
                  }}
                  className="w-full min-h-[44px] text-base font-bold font-mono tabular-nums bg-white border border-[#D5CBB8] rounded-xl px-3 py-2 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                />
                <span className="text-[11px] text-[#57534E] block">{field.sub}</span>
              </div>
            ))}
          </div>

          <div className="p-5 bg-[#FBF5E8] rounded-xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#855F22]">
                  Total Alokasi vs Kapasitas Venue
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-[#1C1917] mt-0.5">
                  {totalAllocatedQuota} / {familyQuota.venueCapacity} pax
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                <div className="w-full sm:w-44">
                  <label
                    htmlFor={venueCapacityId}
                    className="text-xs text-[#6B4B1B] font-semibold block mb-1"
                  >
                    Kapasitas Venue (Pax)
                  </label>
                  <input
                    id={venueCapacityId}
                    type="number"
                    min="0"
                    value={familyQuota.venueCapacity}
                    onChange={(e) => {
                      updateFamilyQuota(
                        { venueCapacity: Math.max(0, parseInt(e.target.value, 10) || 0) },
                        { silent: true }
                      );
                    }}
                    className="w-full min-h-[44px] text-base sm:text-sm font-mono font-semibold tabular-nums bg-white border border-[#E8CF9A] rounded-xl px-3 py-2 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                  />
                </div>

                <div className="w-full sm:w-52">
                  <label
                    htmlFor={costPerPaxId}
                    className="text-xs text-[#6B4B1B] font-semibold block mb-1"
                  >
                    Estimasi Biaya per Pax (Rp)
                  </label>
                  <input
                    id={costPerPaxId}
                    type="number"
                    min="0"
                    value={costPerPax}
                    onChange={(e) => {
                      updateFamilyQuota(
                        { costPerPax: Math.max(0, parseInt(e.target.value, 10) || 0) },
                        { silent: true }
                      );
                    }}
                    className="w-full min-h-[44px] text-base sm:text-sm font-mono font-semibold tabular-nums bg-white border border-[#E8CF9A] rounded-xl px-3 py-2 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {quotaDifference > 0 ? (
              <p className="text-xs text-[#6B4B1B] leading-relaxed">
                Kelebihan kuota <strong>{quotaDifference} undangan</strong> memerlukan tambahan estimasi katering{" "}
                <strong className="font-mono font-bold text-[#991B1B] tabular-nums">
                  {formatRupiah(quotaDifference * costPerPax)}
                </strong>
                . Pihak yang menambah kuota dianjurkan membantu biaya porsi tambahan.
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      {activeTab === "AMPLOP_LEDGER" ? (
        <section className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E6DFD3] shadow-editorial-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E6DFD3]">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1C1917] font-serif">
                Buku Catatan Amplop &amp; Kado Masuk
              </h2>
              <p className="text-xs text-[#57534E]">
                Dokumentasi tanda kasih tamu untuk menjaga silaturahmi di masa mendatang.
              </p>
            </div>

            <div className="text-left sm:text-right shrink-0">
              <span className="text-xs text-[#57534E]">Total Terdata: </span>
              <span className="text-sm font-bold font-mono tabular-nums text-[#166534]">
                {formatRupiah(totalEnvelopes)}
              </span>
            </div>
          </div>

          {guests.length === 0 ? (
            <p className="text-center py-8 text-xs text-[#57534E]">
              Tambahkan tamu terlebih dahulu untuk mulai mencatat amplop dan kado masuk.
            </p>
          ) : (
            <>
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[660px]">
                  <thead>
                    <tr className="border-b border-[#E6DFD3] text-[#57534E] font-semibold uppercase tracking-wider text-[11px]">
                      <th className="pb-3 px-3">Nama Tamu</th>
                      <th className="pb-3 px-3">Kategori</th>
                      <th className="pb-3 px-3">Pihak</th>
                      <th className="pb-3 px-3">Nominal Amplop</th>
                      <th className="pb-3 px-3">Deskripsi Kado</th>
                      <th className="pb-3 px-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6DFD3]">
                    {guests.map((g) => (
                      <tr key={g.id} className="hover:bg-[#FAF8F5] transition-colors">
                        <td className="py-3.5 px-3 font-semibold text-[#1C1917]">{g.name}</td>
                        <td className="py-3.5 px-3 text-[#57534E]">{g.category}</td>
                        <td className="py-3.5 px-3 text-[#57534E]">{sideLabel(g.side)}</td>
                        <td className="py-3.5 px-3 font-mono font-bold tabular-nums text-[#166534]">
                          {g.envelopeAmount ? formatRupiah(g.envelopeAmount) : "-"}
                        </td>
                        <td className="py-3.5 px-3 text-[#57534E]">{g.giftDescription || "-"}</td>
                        <td className="py-3.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              if (!requireAuth()) return;
                              setRecordingEnvelopeId(g.id);
                              setEnvelopeInput(g.envelopeAmount ? String(g.envelopeAmount) : "");
                              setGiftInput(g.giftDescription || "");
                            }}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#F8ECE9] hover:bg-[#F1D7D1] text-[#8C3B2B] font-semibold text-xs transition-colors"
                          >
                            {g.envelopeAmount || g.giftDescription ? "Edit" : "+ Catat"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {guests.map((g) => (
                  <div
                    key={g.id}
                    className="p-4 rounded-2xl bg-[#FAF8F5] flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-sm text-[#1C1917] break-words">{g.name}</h3>
                        <span className="text-[11px] font-medium text-[#57534E] bg-white px-2 py-0.5 rounded-md shrink-0">
                          {g.category}
                        </span>
                      </div>
                      <p className="text-xs text-[#57534E]">{sideLabel(g.side)}</p>
                      <p
                        className={`text-sm pt-1 ${
                          g.envelopeAmount
                            ? "font-mono font-bold tabular-nums text-[#166534]"
                            : g.giftDescription
                            ? "font-medium text-[#1C1917]"
                            : "font-medium text-[#78716C]"
                        }`}
                      >
                        {g.envelopeAmount
                          ? formatRupiah(g.envelopeAmount)
                          : g.giftDescription
                          ? "Tercatat sebagai kado"
                          : "Belum tercatat"}
                      </p>
                      {g.giftDescription ? (
                        <p className="text-xs text-[#57534E]">{g.giftDescription}</p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!requireAuth()) return;
                        setRecordingEnvelopeId(g.id);
                        setEnvelopeInput(g.envelopeAmount ? String(g.envelopeAmount) : "");
                        setGiftInput(g.giftDescription || "");
                      }}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#D5CBB8] hover:bg-[#F3EFE8] text-[#8C3B2B] font-semibold text-xs transition-colors"
                    >
                      {g.envelopeAmount || g.giftDescription ? "Edit Catatan" : "+ Catat Amplop / Kado"}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      ) : null}

      <Modal
        isOpen={Boolean(recordingEnvelopeId)}
        onClose={() => setRecordingEnvelopeId(null)}
        title="Catat Amplop / Kado"
        description="Simpan nominal amplop atau keterangan kado dari tamu undangan."
        maxWidthClass="max-w-sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setRecordingEnvelopeId(null)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[#57534E] hover:bg-[#F3EFE8] transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              form={envFormId}
              className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold bg-[#8C3B2B] hover:bg-[#732F22] text-white transition-colors"
            >
              Simpan Amplop
            </button>
          </>
        }
      >
        <form id={envFormId} onSubmit={handleSaveEnvelope} className="space-y-4">
          <div>
            <label htmlFor={envAmountId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Nominal Amplop (Rp)
            </label>
            <input
              id={envAmountId}
              type="number"
              min="0"
              placeholder="500000"
              value={envelopeInput}
              onChange={(e) => setEnvelopeInput(e.target.value)}
              className="w-full min-h-[44px] text-base sm:text-sm font-mono font-bold tabular-nums bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor={envGiftId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Keterangan Kado (Jika Barang)
            </label>
            <input
              id={envGiftId}
              type="text"
              placeholder="Contoh: Set Sprei / Microwave"
              value={giftInput}
              onChange={(e) => setGiftInput(e.target.value)}
              className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={editingGuest ? "Edit Tamu Undangan" : "Tambah Tamu Undangan Baru"}
        description="Lengkapi informasi tamu untuk undangan WhatsApp dan perhitungan porsi."
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[#57534E] hover:bg-[#F3EFE8] transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              form={guestFormId}
              disabled={isSubmitting}
              className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold bg-[#8C3B2B] hover:bg-[#732F22] disabled:opacity-50 text-white transition-colors"
            >
              {isSubmitting ? "Menyimpan..." : editingGuest ? "Simpan Perubahan" : "Tambah Tamu"}
            </button>
          </>
        }
      >
        <form id={guestFormId} onSubmit={handleSaveGuest} className="space-y-4">
          <div>
            <label htmlFor={guestNameId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Nama Lengkap / Gelar *
            </label>
            <input
              id={guestNameId}
              type="text"
              required
              placeholder="Contoh: Bpk. H. Hendra Wijaya & Keluarga"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={guestPhoneId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Nomor WhatsApp / HP
              </label>
              <input
                id={guestPhoneId}
                type="tel"
                placeholder="081234567890"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor={guestPaxId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Jumlah Pax *
              </label>
              <input
                id={guestPaxId}
                type="number"
                min="1"
                required
                value={paxInput}
                onChange={(e) => setPaxInput(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm font-mono font-bold tabular-nums bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={guestSideId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Pihak Mempelai
              </label>
              <select
                id={guestSideId}
                value={side}
                onChange={(e) => setSide(e.target.value as GuestSide)}
                className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              >
                <option value="BOTH">Rekan Bersama</option>
                <option value="GROOM">
                  Pihak Pria{groomShort ? ` (${groomShort})` : ""}
                </option>
                <option value="BRIDE">
                  Pihak Wanita{brideShort ? ` (${brideShort})` : ""}
                </option>
              </select>
            </div>

            <div>
              <label htmlFor={guestCategoryId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Kategori Tamu
              </label>
              <select
                id={guestCategoryId}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              >
                <option value="Keluarga Inti">Keluarga Inti</option>
                <option value="Keluarga Besar">Keluarga Besar</option>
                <option value="Sahabat">Sahabat</option>
                <option value="Rekan Kantor">Rekan Kantor</option>
                <option value="Tetangga">Tetangga</option>
                <option value="VIP">Tamu VIP</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor={guestRsvpId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Status Kehadiran
            </label>
            <select
              id={guestRsvpId}
              value={rsvpStatus}
              onChange={(e) => setRsvpStatus(e.target.value as RSVPStatus)}
              className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            >
              <option value="PENDING">Menunggu Konfirmasi</option>
              <option value="CONFIRMED_ATTENDING">Pasti Hadir</option>
              <option value="DECLINED">Berhalangan Hadir</option>
            </select>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function GuestsPage() {
  return (
    <Suspense
      fallback={<div className="p-8 text-center text-xs text-[#57534E]">Memuat data tamu...</div>}
    >
      <GuestsContent />
    </Suspense>
  );
}
