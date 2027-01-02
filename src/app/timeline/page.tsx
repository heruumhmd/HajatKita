"use client";

import React, { useId, useState } from "react";
import Link from "next/link";
import { MapPin, Check, Plus, User, Trash2, Edit2, Activity } from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { ChecklistItem, TaskCategory } from "@/types";
import { showToastSuccess, showToastWarning, showToastInfo, showConfirmDialog } from "@/lib/swal";
import { PageHeader } from "@/components/ui/page-header";
import { Modal } from "@/components/ui/modal";

export default function TimelinePage() {
  const {
    checklist,
    addChecklist,
    editChecklist,
    toggleChecklist,
    deleteChecklist,
    wedding,
    requireAuth,
  } = useWedding();

  const [selectedTimeline, setSelectedTimeline] = useState<string>("ALL");
  const [filterCategory, setFilterCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ChecklistItem | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<TaskCategory>("ADMINISTRASI_KUA");
  const [timelineTag, setTimelineTag] = useState("H-3 Bulan");
  const [assignedTo, setAssignedTo] = useState("Bersama");
  const [isOfficialKUA, setIsOfficialKUA] = useState(false);

  const formId = useId();
  const titleId = useId();
  const descId = useId();
  const timelineId = useId();
  const catId = useId();
  const picId = useId();
  const kuaId = useId();
  const filterCatId = useId();
  const searchId = useId();

  const completedCount = checklist.filter((i) => i.status === "COMPLETED").length;
  const progressPercent =
    checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const filteredItems = checklist.filter((item) => {
    const matchTimeline = selectedTimeline === "ALL" || item.timelineTag === selectedTimeline;
    const matchCat = filterCategory === "ALL" || item.category === filterCategory;
    const matchSearch =
      !trimmedQuery ||
      item.title.toLowerCase().includes(trimmedQuery) ||
      (item.description || "").toLowerCase().includes(trimmedQuery);
    return matchTimeline && matchCat && matchSearch;
  });

  const handleOpenAdd = () => {
    if (!requireAuth()) return;
    setEditingItem(null);
    setTitle("");
    setDescription("");
    setCategory("ADMINISTRASI_KUA");
    setTimelineTag("H-3 Bulan");
    setAssignedTo("Bersama");
    setIsOfficialKUA(false);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: ChecklistItem) => {
    if (!requireAuth()) return;
    setEditingItem(item);
    setTitle(item.title);
    setDescription(item.description);
    setCategory(item.category);
    setTimelineTag(item.timelineTag);
    setAssignedTo(item.assignedTo);
    setIsOfficialKUA(Boolean(item.isOfficialKUA));
    setIsModalOpen(true);
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth()) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      showToastWarning("Judul tugas wajib diisi.");
      return;
    }

    if (editingItem) {
      editChecklist({
        ...editingItem,
        title: cleanTitle,
        description,
        category,
        timelineTag,
        assignedTo,
        isOfficialKUA,
      });
      showToastSuccess(`Tugas "${cleanTitle}" berhasil diperbarui.`);
    } else {
      addChecklist({
        title: cleanTitle,
        description,
        category,
        timelineTag,
        status: "TODO",
        assignedTo,
        isOfficialKUA,
      });
      showToastSuccess(`Tugas "${cleanTitle}" berhasil ditambahkan.`);
    }

    setIsModalOpen(false);
    setEditingItem(null);
    setTitle("");
    setDescription("");
  };

  const handleToggleTask = (item: ChecklistItem) => {
    if (!requireAuth()) return;
    toggleChecklist(item.id);
    const willBeDone = item.status !== "COMPLETED";
    if (willBeDone) {
      showToastSuccess(`Tugas selesai: "${item.title}".`);
    } else {
      showToastInfo(`Status tugas dikembalikan: "${item.title}".`);
    }
  };

  const handleDeleteTask = async (item: ChecklistItem) => {
    if (!requireAuth()) return;
    const isConfirmed = await showConfirmDialog({
      title: "Hapus Tugas Checklist?",
      text: `Apakah Anda yakin ingin menghapus tugas "${item.title}"?`,
      confirmButtonText: "Ya, Hapus",
      isDestructive: true,
    });
    if (!isConfirmed) return;
    deleteChecklist(item.id);
    showToastSuccess(`Tugas "${item.title}" berhasil dihapus.`);
  };

  return (
    <div className="space-y-6 min-w-0">
      <PageHeader
        accent="soga"
        icon={<MapPin className="w-4 h-4" />}
        eyebrow="Roadmap Persiapan"
        title="Peta Persiapan & Checklist"
        description="Langkah terarah dari H-12 bulan, berkas resmi KUA, hingga minggu hari bahagia."
        actions={
          <>
            <Link
              href="/activity"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-[#F3EFE8] text-[#1C1917] font-semibold text-xs border border-[#D5CBB8] transition-colors whitespace-nowrap"
            >
              <Activity className="w-4 h-4 text-[#8C3B2B]" aria-hidden="true" />
              <span>Riwayat Audit</span>
            </Link>
            <button
              id="tour-timeline-add"
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Tugas</span>
            </button>
          </>
        }
      />

      {/* Progress & Filter Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div
          id="tour-timeline-progress"
          className="lg:col-span-4 bg-white p-5 rounded-2xl border border-[#E6DFD3] shadow-editorial-sm flex flex-col justify-center gap-2"
        >
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-[#57534E]">Kesiapan Checklist</span>
            <span className="text-[#8C3B2B] font-bold font-mono tabular-nums">
              {progressPercent}%
            </span>
          </div>
          <div className="w-full bg-[#F3EFE8] h-2 rounded-full overflow-hidden">
            <div
              className="bg-[#8C3B2B] h-full rounded-full transition-[width] duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span className="text-xs text-[#57534E] tabular-nums">
            {completedCount} dari {checklist.length} tugas selesai
          </span>
        </div>

        <div className="lg:col-span-8 bg-white rounded-2xl p-4 sm:p-5 border border-[#E6DFD3] shadow-editorial-sm flex flex-col justify-center gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {["ALL", "H-12 Bulan", "H-6 Bulan", "H-3 Bulan", "H-2 Bulan", "H-1 Bulan", "Minggu H"].map(
              (tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTimeline(tag)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
                    selectedTimeline === tag
                      ? "bg-[#8C3B2B] text-white"
                      : "bg-[#F3EFE8] text-[#57534E] hover:text-[#1C1917]"
                  }`}
                >
                  {tag === "ALL" ? "Semua Waktu" : tag}
                </button>
              )
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <label htmlFor={searchId} className="sr-only">
              Cari tugas checklist
            </label>
            <input
              id={searchId}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari tugas..."
              className="flex-1 min-w-0 min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2 text-[#1C1917] placeholder:text-[#78716C] focus:border-[#8C3B2B] focus:outline-none"
            />
            <label htmlFor={filterCatId} className="sr-only">
              Filter kategori tugas
            </label>
            <select
              id={filterCatId}
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="w-full sm:w-56 shrink-0 min-h-[44px] text-base sm:text-sm font-medium bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            >
              <option value="ALL">Semua Kategori</option>
              <option value="ADMINISTRASI_KUA">Administrasi KUA</option>
              <option value="VENUE_CATERING">Venue &amp; Katering</option>
              <option value="BUSANA_MUA">Busana &amp; Rias</option>
              <option value="UNDANGAN_SOUVENIR">Undangan &amp; Souvenir</option>
              <option value="DEKORASI">Dekorasi</option>
              <option value="DOKUMENTASI">Foto &amp; Video</option>
              <option value="LAINNYA">Lainnya</option>
            </select>
          </div>
        </div>
      </div>

      {/* Checklist Task Items */}
      <div id="tour-timeline-list">
        {filteredItems.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center border border-dashed border-[#D5CBB8] space-y-3">
            <MapPin className="w-9 h-9 text-[#78716C] mx-auto" aria-hidden="true" />
            {checklist.length > 0 &&
            (selectedTimeline !== "ALL" || filterCategory !== "ALL" || Boolean(trimmedQuery)) ? (
              <>
                <h2 className="font-bold text-[#1C1917] text-sm">Tidak Ada Tugas Sesuai Filter</h2>
                <p className="text-xs text-[#57534E] max-w-sm mx-auto">
                  Ubah rentang waktu, kategori, atau kata kunci untuk melihat tugas lainnya.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTimeline("ALL");
                    setFilterCategory("ALL");
                    setSearchQuery("");
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#1C1917] font-semibold text-xs transition-colors"
                >
                  <span>Reset Filter</span>
                </button>
              </>
            ) : (
              <>
                <h2 className="font-bold text-[#1C1917] text-sm">Belum Ada Tugas Checklist</h2>
                <p className="text-xs text-[#57534E] max-w-sm mx-auto">
                  Tambahkan tugas baru untuk persiapan H-12 hingga hari H.
                </p>
                <button
                  type="button"
                  onClick={handleOpenAdd}
                  className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Tambah Tugas Pertama</span>
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredItems.map((item) => {
              const isDone = item.status === "COMPLETED";

              return (
                <article
                  key={item.id}
                  className={`bg-white rounded-2xl p-4 sm:p-5 border transition-colors shadow-editorial-sm flex flex-col justify-between gap-3 min-w-0 ${
                    isDone ? "border-[#A7F3D0] bg-[#ECFDF5]/25" : "border-[#E6DFD3]"
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleToggleTask(item)}
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                        isDone
                          ? "bg-[#166534] border-[#166534] text-white"
                          : "border-[#D5CBB8] hover:border-[#8C3B2B] bg-[#FAF8F5]"
                      }`}
                      aria-label={`Tandai selesai: ${item.title}`}
                      aria-pressed={isDone}
                    >
                      {isDone ? <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" /> : null}
                    </button>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.isOfficialKUA ? (
                          <span className="text-[11px] font-semibold uppercase bg-[#FBF5E8] text-[#855F22] px-2 py-0.5 rounded-md">
                            Legal KUA
                          </span>
                        ) : null}
                        <span className="text-[11px] font-semibold text-[#8C3B2B] bg-[#F8ECE9] px-2 py-0.5 rounded-md">
                          {item.timelineTag}
                        </span>
                      </div>

                      <h3
                        className={`font-bold text-sm sm:text-base leading-snug break-words ${
                          isDone ? "line-through text-[#78716C]" : "text-[#1C1917]"
                        }`}
                      >
                        {item.title}
                      </h3>
                      {item.description ? (
                        <p className="text-xs text-[#57534E] leading-relaxed break-words">
                          {item.description}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E6DFD3]">
                    <span className="text-xs text-[#57534E] inline-flex items-center gap-1.5 min-w-0 truncate">
                      <User className="w-3.5 h-3.5 shrink-0 text-[#78716C]" aria-hidden="true" />
                      <span className="truncate">{item.assignedTo}</span>
                    </span>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(item)}
                        className="flex h-10 w-10 items-center justify-center text-[#57534E] hover:text-[#8C3B2B] hover:bg-[#F3EFE8] rounded-xl transition-colors"
                        title="Edit Tugas"
                        aria-label={`Edit tugas ${item.title}`}
                      >
                        <Edit2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTask(item)}
                        className="flex h-10 w-10 items-center justify-center text-[#57534E] hover:text-[#991B1B] hover:bg-[#FEF2F2] rounded-xl transition-colors"
                        title="Hapus Tugas"
                        aria-label={`Hapus tugas ${item.title}`}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? "Edit Tugas Checklist" : "Tambah Tugas Checklist Baru"}
        description="Atur target waktu, kategori, dan penanggung jawab tugas."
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
              {editingItem ? "Simpan Perubahan" : "Simpan Tugas"}
            </button>
          </>
        }
      >
        <form id={formId} onSubmit={handleSaveTask} className="space-y-4">
          <div>
            <label htmlFor={titleId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Judul Tugas *
            </label>
            <input
              id={titleId}
              type="text"
              required
              placeholder="Contoh: Tes Kesehatan Elsimil, Fitting Baju Akad"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor={descId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Rincian Instruksi / Catatan
            </label>
            <textarea
              id={descId}
              rows={2}
              placeholder="Bawa fotokopi KTP, KK, dan pas foto 2x3 latar biru..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl p-3 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={timelineId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Timeline Target
              </label>
              <select
                id={timelineId}
                value={timelineTag}
                onChange={(e) => setTimelineTag(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              >
                <option value="H-12 Bulan">H-12 Bulan</option>
                <option value="H-6 Bulan">H-6 Bulan</option>
                <option value="H-3 Bulan">H-3 Bulan</option>
                <option value="H-2 Bulan">H-2 Bulan</option>
                <option value="H-1 Bulan">H-1 Bulan</option>
                <option value="Minggu H">Minggu Hari H</option>
              </select>
            </div>

            <div>
              <label htmlFor={catId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Kategori Tugas
              </label>
              <select
                id={catId}
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              >
                <option value="ADMINISTRASI_KUA">Administrasi KUA</option>
                <option value="VENUE_CATERING">Venue &amp; Katering</option>
                <option value="BUSANA_MUA">Busana &amp; Rias</option>
                <option value="UNDANGAN_SOUVENIR">Undangan &amp; Souvenir</option>
                <option value="DEKORASI">Dekorasi</option>
                <option value="DOKUMENTASI">Foto &amp; Video</option>
                <option value="LAINNYA">Lainnya</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label htmlFor={picId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Penanggung Jawab
              </label>
              <select
                id={picId}
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              >
                <option value="Bersama">Bersama</option>
                <option
                  value={wedding.groomName ? `Suami (${wedding.groomName.split(" ")[0]})` : "Calon Suami"}
                >
                  {wedding.groomName ? `Calon Suami (${wedding.groomName.split(" ")[0]})` : "Calon Suami"}
                </option>
                <option
                  value={wedding.brideName ? `Istri (${wedding.brideName.split(" ")[0]})` : "Calon Istri"}
                >
                  {wedding.brideName ? `Calon Istri (${wedding.brideName.split(" ")[0]})` : "Calon Istri"}
                </option>
                {assignedTo &&
                assignedTo !== "Bersama" &&
                assignedTo !== (wedding.groomName ? `Suami (${wedding.groomName.split(" ")[0]})` : "Calon Suami") &&
                assignedTo !== (wedding.brideName ? `Istri (${wedding.brideName.split(" ")[0]})` : "Calon Istri") ? (
                  <option value={assignedTo}>{assignedTo}</option>
                ) : null}
              </select>
            </div>

            <label
              htmlFor={kuaId}
              className="flex items-center gap-2.5 min-h-[44px] px-3 rounded-xl bg-[#FAF8F5] cursor-pointer text-xs font-semibold text-[#1C1917]"
            >
              <input
                type="checkbox"
                id={kuaId}
                checked={isOfficialKUA}
                onChange={(e) => setIsOfficialKUA(e.target.checked)}
                className="h-4 w-4 accent-[#8C3B2B] rounded"
              />
              <span>Syarat Resmi KUA</span>
            </label>
          </div>
        </form>
      </Modal>
    </div>
  );
}
