"use client";

import React, { useId, useState } from "react";
import { Gift, Plus, ExternalLink, Package, Search, Trash2, Edit2, Check } from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { SeserahanItem } from "@/types";
import { formatRupiah, safeUrl } from "@/lib/utils";
import { showToastSuccess, showToastWarning, showToastInfo, showConfirmDialog } from "@/lib/swal";
import { PageHeader } from "@/components/ui/page-header";
import { Modal } from "@/components/ui/modal";

const BOX_NAMES: Record<number, string> = {
  1: "Kotak 1: Perlengkapan Ibadah",
  2: "Kotak 2: Skincare & Body Care",
  3: "Kotak 3: Tas & Sepatu",
  4: "Kotak 4: Busana & Pakaian",
  5: "Kotak 5: Perhiasan & Logam Mulia",
  6: "Kotak 6: Makanan Khas Tradisional",
  7: "Kotak 7: Perlengkapan Mandi",
  8: "Kotak 8: Hobi & Aksesoris Khusus",
};

export default function SeserahanPage() {
  const {
    seserahan,
    addSeserahan,
    toggleSeserahan,
    editSeserahan,
    deleteSeserahan,
    requireAuth,
  } = useWedding();

  const [selectedBox, setSelectedBox] = useState<number | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SeserahanItem | null>(null);

  const [newItemName, setNewItemName] = useState("");
  const [newBrand, setNewBrand] = useState("");
  const [newBoxNumber, setNewBoxNumber] = useState(1);
  const [newCategory, setNewCategory] = useState("Ibadah");
  const [newPrice, setNewPrice] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newNotes, setNewNotes] = useState("");

  const searchId = useId();
  const formId = useId();
  const itemNameId = useId();
  const boxId = useId();
  const brandId = useId();
  const catId = useId();
  const priceId = useId();
  const urlId = useId();
  const notesId = useId();

  const handleOpenAdd = () => {
    if (!requireAuth()) return;
    setEditingItem(null);
    setNewItemName("");
    setNewBrand("");
    setNewBoxNumber(1);
    setNewCategory("Ibadah");
    setNewPrice("");
    setNewUrl("");
    setNewNotes("");
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: SeserahanItem) => {
    if (!requireAuth()) return;
    setEditingItem(item);
    setNewItemName(item.name);
    setNewBrand(item.brand === "Custom" ? "" : item.brand);
    setNewBoxNumber(item.boxNumber);
    setNewCategory(item.category);
    setNewPrice(String(item.estimatedPrice));
    setNewUrl(item.purchaseUrl);
    setNewNotes(item.notes || "");
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth()) return;
    const cleanName = newItemName.trim();
    if (!cleanName) {
      showToastWarning("Nama barang seserahan wajib diisi.");
      return;
    }

    const rawPrice = newPrice.trim() === "" ? 0 : parseFloat(newPrice);
    if (!Number.isFinite(rawPrice) || rawPrice < 0) {
      showToastWarning("Estimasi harga tidak boleh negatif.");
      return;
    }
    const trimmedUrl = newUrl.trim();
    const cleanUrl = trimmedUrl ? safeUrl(trimmedUrl) : "";
    if (trimmedUrl && !cleanUrl) {
      showToastWarning("Tautan toko online harus menggunakan format http:// atau https://.");
      return;
    }

    if (editingItem) {
      editSeserahan({
        ...editingItem,
        boxNumber: newBoxNumber,
        boxName: BOX_NAMES[newBoxNumber] || `Kotak ${newBoxNumber}`,
        name: cleanName,
        brand: newBrand.trim(),
        category: newCategory,
        estimatedPrice: rawPrice,
        purchaseUrl: cleanUrl,
        notes: newNotes,
      });
      showToastSuccess(`Barang "${cleanName}" berhasil diperbarui.`);
    } else {
      addSeserahan({
        boxNumber: newBoxNumber,
        boxName: BOX_NAMES[newBoxNumber] || `Kotak ${newBoxNumber}`,
        name: cleanName,
        brand: newBrand.trim(),
        category: newCategory,
        estimatedPrice: rawPrice,
        purchaseUrl: cleanUrl,
        isPurchased: false,
        notes: newNotes,
      });
      showToastSuccess(
        `Barang "${cleanName}" berhasil ditambahkan ke ${BOX_NAMES[newBoxNumber] || "kotak seserahan"}.`
      );
    }

    setIsModalOpen(false);
  };

  const handleToggleSeserahan = (item: SeserahanItem) => {
    if (!requireAuth()) return;
    toggleSeserahan(item.id);
    if (!item.isPurchased) {
      showToastSuccess(`"${item.name}" ditandai sudah terbeli.`);
    } else {
      showToastInfo(`Status "${item.name}" diubah ke belum terbeli.`);
    }
  };

  const handleDeleteSeserahan = async (item: SeserahanItem) => {
    if (!requireAuth()) return;
    const isConfirmed = await showConfirmDialog({
      title: "Hapus Barang Seserahan?",
      text: `Apakah Anda yakin ingin menghapus barang "${item.name}" dari ${item.boxName}?`,
      confirmButtonText: "Ya, Hapus",
      isDestructive: true,
    });
    if (!isConfirmed) return;
    deleteSeserahan(item.id);
    showToastSuccess(`"${item.name}" berhasil dihapus dari seserahan.`);
  };

  const q = (searchQuery || "").toLowerCase();
  const safeSeserahanList = Array.isArray(seserahan) ? seserahan : [];

  const filteredItems = safeSeserahanList.filter((item) => {
    if (!item) return false;
    const matchBox = selectedBox === "ALL" || item.boxNumber === selectedBox;
    const matchSearch =
      (item.name || "").toLowerCase().includes(q) ||
      (item.brand || "").toLowerCase().includes(q) ||
      (item.category || "").toLowerCase().includes(q);
    return matchBox && matchSearch;
  });

  const totalEstimated = safeSeserahanList.reduce(
    (acc, curr) => acc + (curr?.estimatedPrice || 0),
    0
  );
  const totalPurchased = safeSeserahanList
    .filter((i) => i && i.isPurchased)
    .reduce((acc, curr) => acc + (curr?.actualPrice ?? curr?.estimatedPrice ?? 0), 0);
  const totalRemainingEstimated = safeSeserahanList
    .filter((i) => i && !i.isPurchased)
    .reduce((acc, curr) => acc + (curr?.estimatedPrice ?? 0), 0);
  const purchasedCount = safeSeserahanList.filter((i) => i && i.isPurchased).length;
  const pct =
    safeSeserahanList.length > 0
      ? Math.round((purchasedCount / safeSeserahanList.length) * 100)
      : 0;

  return (
    <div className="space-y-6 min-w-0">
      <PageHeader
        accent="soga"
        icon={<Gift className="w-4 h-4" />}
        eyebrow="Hantaran & Adat"
        title="Katalog Kotak Seserahan"
        description="Rincian barang hantaran per kotak, estimasi anggaran, tautan pembelian, dan checklist belanja."
        actions={
          <button
            id="tour-seserahan-add"
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Tambah Barang</span>
          </button>
        }
      />

      <div id="tour-seserahan-summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-[#E6DFD3] shadow-editorial-sm min-w-0">
          <span className="text-[11px] uppercase tracking-wider text-[#57534E] font-semibold block">
            Progres Pembelian
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#1C1917]">
              {purchasedCount}/{safeSeserahanList.length}
            </span>
            <span className="text-xs text-[#166534] font-semibold tabular-nums">({pct}%)</span>
          </div>
          <div className="w-full bg-[#F3EFE8] h-2 rounded-full mt-3 overflow-hidden">
            <div
              className="bg-[#166534] h-full rounded-full transition-[width] duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E6DFD3] shadow-editorial-sm min-w-0">
          <span className="text-[11px] uppercase tracking-wider text-[#57534E] font-semibold block">
            Estimasi Anggaran
          </span>
          <span className="text-2xl font-bold font-mono tabular-nums text-[#1C1917] mt-1 block break-words">
            {formatRupiah(totalEstimated)}
          </span>
          <span className="text-xs text-[#57534E]">Total seluruh kotak hantaran</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E6DFD3] shadow-editorial-sm min-w-0">
          <span className="text-[11px] uppercase tracking-wider text-[#57534E] font-semibold block">
            Realisasi Terbeli
          </span>
          <span className="text-2xl font-bold font-mono tabular-nums text-[#166534] mt-1 block break-words">
            {formatRupiah(totalPurchased)}
          </span>
          <span className="text-xs text-[#57534E] tabular-nums">
            Sisa: {formatRupiah(Math.max(0, totalRemainingEstimated))}
          </span>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-[#E6DFD3] shadow-editorial-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setSelectedBox("ALL")}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
              selectedBox === "ALL"
                ? "bg-[#8C3B2B] text-white"
                : "bg-[#F3EFE8] text-[#57534E] hover:text-[#1C1917]"
            }`}
          >
            Semua ({safeSeserahanList.length})
          </button>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((boxNum) => {
            const count = safeSeserahanList.filter((i) => i?.boxNumber === boxNum).length;
            return (
              <button
                key={boxNum}
                type="button"
                onClick={() => setSelectedBox(boxNum)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
                  selectedBox === boxNum
                    ? "bg-[#8C3B2B] text-white"
                    : "bg-[#F3EFE8] text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                Kotak {boxNum} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-64 min-w-0 shrink-0">
          <label htmlFor={searchId} className="sr-only">
            Cari barang atau merk seserahan
          </label>
          <Search
            className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            id={searchId}
            type="text"
            placeholder="Cari barang atau merk..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full min-h-[44px] text-base sm:text-sm pl-9 pr-3 py-2 bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
          />
        </div>
      </div>

      <div id="tour-seserahan-boxes">
        {filteredItems.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center border border-dashed border-[#D5CBB8] space-y-3">
            <Package className="w-9 h-9 text-[#78716C] mx-auto" aria-hidden="true" />
            {safeSeserahanList.length > 0 && (selectedBox !== "ALL" || Boolean(searchQuery.trim())) ? (
              <>
                <h2 className="font-bold text-[#1C1917] text-sm">Tidak Ada Barang Sesuai Filter</h2>
                <p className="text-xs text-[#57534E] max-w-sm mx-auto">
                  Coba pilih kotak hantaran lain atau hapus kata kunci pencarian untuk melihat semua barang.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBox("ALL");
                    setSearchQuery("");
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#1C1917] font-semibold text-xs transition-colors"
                >
                  <span>Reset Filter</span>
                </button>
              </>
            ) : (
              <>
                <h2 className="font-bold text-[#1C1917] text-sm">Belum Ada Barang Seserahan</h2>
                <p className="text-xs text-[#57534E] max-w-sm mx-auto">
                  Susun daftar barang hantaran seperti mukena, skincare, sepatu, atau perhiasan per kotak.
                </p>
                <button
                  type="button"
                  onClick={handleOpenAdd}
                  className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Tambah Barang Pertama</span>
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredItems.map((item) => (
              <article
                key={item.id}
                className={`rounded-2xl p-5 border flex flex-col justify-between gap-4 shadow-editorial-sm min-w-0 ${
                  item.isPurchased
                    ? "bg-[#ECFDF5]/35 border-[#A7F3D0]"
                    : "bg-white border-[#E6DFD3]"
                }`}
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#855F22] bg-[#FBF5E8] px-2 py-0.5 rounded-md truncate max-w-full">
                      {(item.boxName || `Kotak ${item.boxNumber}`).replace(/Box/gi, "Kotak")}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${
                        item.isPurchased
                          ? "bg-[#ECFDF5] text-[#166534]"
                          : "bg-[#F3EFE8] text-[#57534E]"
                      }`}
                    >
                      {item.isPurchased ? "Terbeli" : "Rencana Beli"}
                    </span>
                  </div>

                  <h3 className="font-bold text-[#1C1917] text-sm sm:text-base leading-snug break-words">
                    {item.name}
                  </h3>
                  <p className="text-xs text-[#57534E]">
                    {item.brand && item.brand !== "Custom" ? (
                      <>
                        Merk: <strong className="text-[#1C1917]">{item.brand}</strong> ·{" "}
                      </>
                    ) : null}
                    {item.category}
                  </p>
                  {item.notes ? (
                    <p className="text-xs text-[#57534E] italic bg-[#FAF8F5] p-2.5 rounded-xl break-words">
                      {item.notes}
                    </p>
                  ) : null}
                </div>

                <div className="pt-3 border-t border-[#E6DFD3] space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] text-[#57534E] font-medium">Estimasi</span>
                    <span className="text-sm font-bold font-mono tabular-nums text-[#1C1917]">
                      {formatRupiah(item.estimatedPrice)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleSeserahan(item)}
                      className={`flex-1 inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                        item.isPurchased
                          ? "bg-[#166534] text-white"
                          : "bg-[#FAF8F5] text-[#1C1917] border border-[#D5CBB8] hover:bg-[#F3EFE8]"
                      }`}
                    >
                      {item.isPurchased ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Selesai</span>
                        </>
                      ) : (
                        <span>Tandai Terbeli</span>
                      )}
                    </button>

                    {safeUrl(item.purchaseUrl) ? (
                      <a
                        href={safeUrl(item.purchaseUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FAF8F5] border border-[#E6DFD3] text-[#57534E] hover:text-[#8C3B2B] transition-colors"
                        title="Lihat Link Toko"
                        aria-label={`Buka tautan toko ${item.name}`}
                      >
                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      </a>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => handleOpenEdit(item)}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FAF8F5] border border-[#E6DFD3] text-[#57534E] hover:text-[#8C3B2B] transition-colors"
                      title="Edit Barang"
                      aria-label={`Edit barang ${item.name}`}
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteSeserahan(item)}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FAF8F5] border border-[#FECACA] text-[#991B1B] hover:bg-[#FEF2F2] transition-colors"
                      title="Hapus Barang"
                      aria-label={`Hapus barang ${item.name}`}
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
        title={editingItem ? "Edit Barang Seserahan" : "Tambah Barang Seserahan"}
        description="Masukkan detail barang, nomor kotak, estimasi harga, dan tautan toko."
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
              {editingItem ? "Simpan Perubahan" : "Tambah Barang"}
            </button>
          </>
        }
      >
        <form id={formId} onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor={itemNameId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Nama Barang / Rincian *
            </label>
            <input
              id={itemNameId}
              type="text"
              required
              placeholder="Contoh: Set Mukena Silk & Sajadah"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={boxId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Kotak Hantaran *
              </label>
              <select
                id={boxId}
                value={newBoxNumber}
                onChange={(e) => setNewBoxNumber(parseInt(e.target.value, 10))}
                className="w-full h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none truncate"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((num) => (
                  <option key={num} value={num}>
                    Kotak {num} ({BOX_NAMES[num]?.split(": ")[1] || `Kotak ${num}`})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={brandId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Merk / Brand
              </label>
              <input
                id={brandId}
                type="text"
                placeholder="Royale Silk / Wardah"
                value={newBrand}
                onChange={(e) => setNewBrand(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={catId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Kategori
              </label>
              <input
                id={catId}
                type="text"
                placeholder="Ibadah, Skincare, Pakaian"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor={priceId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Estimasi Harga (Rp) *
              </label>
              <input
                id={priceId}
                type="number"
                min="0"
                required
                placeholder="1250000"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm font-mono font-bold tabular-nums bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor={urlId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Tautan Toko Online (Opsional)
            </label>
            <input
              id={urlId}
              type="url"
              placeholder="https://tokopedia.com/..."
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor={notesId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Catatan (Warna, Ukuran, Varian)
            </label>
            <input
              id={notesId}
              type="text"
              placeholder="Warna Champagne, Ukuran 38"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
