"use client";

import React, { useId, useState } from "react";
import { GitFork, Clock, User, Phone, MapPin, Printer, Plus, Trash2, Edit2 } from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { RundownItem } from "@/types";
import { formatWhatsAppPhone } from "@/lib/utils";
import { showToastSuccess, showToastInfo, showToastWarning, showConfirmDialog } from "@/lib/swal";
import { PageHeader } from "@/components/ui/page-header";
import { Modal } from "@/components/ui/modal";

export default function RundownPage() {
  const { rundown, addRundown, editRundown, deleteRundown, requireAuth } = useWedding();

  const [filterPhase, setFilterPhase] = useState<string>("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RundownItem | null>(null);

  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [activity, setActivity] = useState("");
  const [picName, setPicName] = useState("");
  const [picPhone, setPicPhone] = useState("");
  const [location, setLocation] = useState("");
  const [phase, setPhase] = useState<RundownItem["phase"]>("Akad Nikah");

  const formId = useId();
  const startId = useId();
  const endId = useId();
  const activityId = useId();
  const phaseId = useId();
  const locationId = useId();
  const picNameId = useId();
  const picPhoneId = useId();

  const filteredItems = rundown
    .filter((i) => filterPhase === "ALL" || i.phase === filterPhase)
    .sort((a, b) => (a.startTime || "").localeCompare(b.startTime || ""));

  const formatTime = (timeStr: string) => {
    const trimmed = (timeStr || "").trim();
    if (!trimmed) return "";
    const parts = trimmed.split(":");
    if (parts.length === 2) {
      return `${parts[0].padStart(2, "0")}:${parts[1].padStart(2, "0")}`;
    }
    return trimmed;
  };

  const handleOpenAdd = () => {
    if (!requireAuth()) return;
    setEditingItem(null);
    setStartTime("");
    setEndTime("");
    setActivity("");
    setPicName("");
    setPicPhone("");
    setLocation("");
    setPhase("Akad Nikah");
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: RundownItem) => {
    if (!requireAuth()) return;
    setEditingItem(item);
    setStartTime(item.startTime);
    setEndTime(item.endTime);
    setActivity(item.activity);
    setPicName(item.picName);
    setPicPhone(item.picPhone);
    setLocation(item.location);
    setPhase(item.phase);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth()) return;
    const cleanActivity = activity.trim();
    if (!cleanActivity) {
      showToastWarning("Nama aktivitas rundown wajib diisi.");
      return;
    }

    const formattedStart = formatTime(startTime);
    const formattedEnd = formatTime(endTime);

    if (formattedStart && formattedEnd && formattedEnd < formattedStart) {
      showToastWarning("Waktu Tidak Valid", "Jam selesai tidak boleh lebih awal dari jam mulai.");
      return;
    }

    if (editingItem) {
      editRundown({
        ...editingItem,
        startTime: formattedStart,
        endTime: formattedEnd,
        activity: cleanActivity,
        picName: picName.trim() || "Panitia Acara",
        picPhone: picPhone.trim() || "-",
        location: location.trim() || "Venue Utama",
        phase,
      });
      showToastSuccess(`Agenda "${cleanActivity}" berhasil diperbarui.`);
    } else {
      addRundown({
        startTime: formattedStart,
        endTime: formattedEnd,
        activity: cleanActivity,
        picName: picName.trim() || "Panitia Acara",
        picPhone: picPhone.trim() || "-",
        location: location.trim() || "Venue Utama",
        phase,
      });
      showToastSuccess(`Agenda "${cleanActivity}" berhasil ditambahkan.`);
    }

    setIsModalOpen(false);
  };

  const handleDeleteRundown = async (item: RundownItem) => {
    if (!requireAuth()) return;
    const isConfirmed = await showConfirmDialog({
      title: "Hapus Agenda Rundown?",
      text: `Apakah Anda yakin ingin menghapus agenda "${item.activity}" (${item.startTime} - ${item.endTime})?`,
      confirmButtonText: "Ya, Hapus",
      isDestructive: true,
    });
    if (!isConfirmed) return;
    deleteRundown(item.id);
    showToastSuccess(`Agenda "${item.activity}" berhasil dihapus.`);
  };

  const handlePrint = () => {
    showToastInfo("Mempersiapkan pratinjau cetak rundown / PDF...");
    window.print();
  };

  return (
    <div className="space-y-6 min-w-0">
      <PageHeader
        accent="champagne"
        icon={<GitFork className="w-4 h-4" />}
        eyebrow="Hari H"
        title="Alur Acara & Rundown"
        description="Jadwal pelaksanaan jam per jam, PIC keluarga, dan kontak darurat siap cetak A4 untuk WO."
        actions={
          <>
            <button
              type="button"
              onClick={handlePrint}
              disabled={rundown.length === 0}
              className="no-print inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-[#F3EFE8] disabled:opacity-50 disabled:cursor-not-allowed text-[#1C1917] font-semibold text-xs border border-[#D5CBB8] transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4 text-[#8C3B2B]" aria-hidden="true" />
              <span>Cetak / PDF</span>
            </button>
            <button
              id="tour-rundown-add"
              type="button"
              onClick={handleOpenAdd}
              className="no-print inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Agenda</span>
            </button>
          </>
        }
      />

      <div id="tour-rundown-filter" className="no-print flex flex-wrap items-center gap-1.5">
        {["ALL", "Akad Nikah", "Adat & Sungkeman", "Resepsi Siang", "Resepsi Malam"].map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setFilterPhase(p)}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
              filterPhase === p
                ? "bg-[#8C3B2B] text-white"
                : "bg-white text-[#57534E] border border-[#E6DFD3] hover:bg-[#F3EFE8]"
            }`}
          >
            {p === "ALL" ? "Semua Sesi Acara" : p}
          </button>
        ))}
      </div>

      <div id="tour-rundown-items">
        {filteredItems.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center border border-dashed border-[#D5CBB8] space-y-3">
            <GitFork className="w-9 h-9 text-[#78716C] mx-auto" aria-hidden="true" />
            <h2 className="font-bold text-[#1C1917] text-sm">Belum Ada Agenda Rundown</h2>
            <p className="text-xs text-[#57534E] max-w-sm mx-auto">
              Susun jadwal prosesi akad nikah, make up, sungkeman adat, dan resepsi hari H.
            </p>
            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Agenda Pertama</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredItems.map((item) => (
              <article
                key={item.id}
                className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E6DFD3] shadow-editorial-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 min-w-0"
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 flex-1 min-w-0">
                  <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F8ECE9] text-[#8C3B2B] font-mono font-bold tabular-nums text-xs sm:text-sm shrink-0 self-start sm:self-center whitespace-nowrap">
                    <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {item.startTime} - {item.endTime} WIB
                    </span>
                  </div>

                  <div className="min-w-0 space-y-1 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#855F22] bg-[#FBF5E8] px-2 py-0.5 rounded-md">
                        {item.phase}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-[#57534E]">
                        <MapPin className="w-3.5 h-3.5 text-[#8C3B2B] shrink-0" aria-hidden="true" />
                        <span>{item.location}</span>
                      </span>
                    </div>
                    <h2 className="font-bold text-[#1C1917] text-base sm:text-lg break-words">
                      {item.activity}
                    </h2>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#E6DFD3] shrink-0">
                  <div className="flex flex-wrap items-center gap-3 text-xs bg-[#FAF8F5] px-3 py-2 rounded-xl">
                    <span className="inline-flex items-center gap-1.5 text-[#1C1917] font-medium">
                      <User className="w-3.5 h-3.5 text-[#8C3B2B]" aria-hidden="true" />
                      <span>{item.picName}</span>
                    </span>
                    {(() => {
                      const waPhone = formatWhatsAppPhone(item.picPhone || "");
                      return waPhone ? (
                        <a
                          href={`https://wa.me/${waPhone}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#166534] font-semibold hover:underline font-mono tabular-nums"
                        >
                          <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{item.picPhone}</span>
                        </a>
                      ) : null;
                    })()}
                  </div>

                  <div className="no-print flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(item)}
                      className="flex h-10 w-10 items-center justify-center text-[#57534E] hover:text-[#8C3B2B] hover:bg-[#F3EFE8] rounded-xl transition-colors"
                      title="Edit Agenda"
                      aria-label={`Edit agenda ${item.activity}`}
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRundown(item)}
                      className="flex h-10 w-10 items-center justify-center text-[#57534E] hover:text-[#991B1B] hover:bg-[#FEF2F2] rounded-xl transition-colors"
                      title="Hapus Agenda"
                      aria-label={`Hapus agenda ${item.activity}`}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? "Edit Agenda Hari H" : "Tambah Agenda Hari H"}
        description="Catat jam mulai, selesai, lokasi, dan PIC penanggung jawab."
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[#57534E] hover:bg-[#F3EFE8] transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              form={formId}
              className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold bg-[#8C3B2B] hover:bg-[#732F22] text-white transition-colors"
            >
              {editingItem ? "Simpan Perubahan" : "Tambah Agenda"}
            </button>
          </>
        }
      >
        <form id={formId} onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={startId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Jam Mulai (WIB) *
              </label>
              <input
                id={startId}
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm font-mono font-semibold bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor={endId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Jam Selesai (WIB) *
              </label>
              <input
                id={endId}
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm font-mono font-semibold bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor={activityId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Nama Kegiatan / Prosesi *
            </label>
            <input
              id={activityId}
              type="text"
              required
              placeholder="Contoh: Ijab Qabul, Sungkeman, Ramah Tamah"
              value={activity}
              onChange={(e) => setActivity(e.target.value)}
              className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={phaseId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Sesi / Fase Acara
              </label>
              <select
                id={phaseId}
                value={phase}
                onChange={(e) => setPhase(e.target.value as RundownItem["phase"])}
                className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              >
                <option value="Akad Nikah">Akad Nikah</option>
                <option value="Adat & Sungkeman">Adat &amp; Sungkeman</option>
                <option value="Resepsi Siang">Resepsi Siang</option>
                <option value="Resepsi Malam">Resepsi Malam</option>
              </select>
            </div>

            <div>
              <label htmlFor={locationId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Lokasi / Ruangan
              </label>
              <input
                id={locationId}
                type="text"
                placeholder="Meja Akad, Pelaminan"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={picNameId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Nama PIC
              </label>
              <input
                id={picNameId}
                type="text"
                placeholder="Mas Arya (WO)"
                value={picName}
                onChange={(e) => setPicName(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor={picPhoneId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Nomor Kontak / WA PIC
              </label>
              <input
                id={picPhoneId}
                type="tel"
                placeholder="081234567890"
                value={picPhone}
                onChange={(e) => setPicPhone(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
