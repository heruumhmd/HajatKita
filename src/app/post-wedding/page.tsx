"use client";

import React, { useId, useState } from "react";
import { Home, Plus, ExternalLink, Gift, Check, Trash2, Copy, Edit2 } from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { PostWeddingItem, ItemPriority } from "@/types";
import { formatRupiah, safeUrl, copyTextToClipboard } from "@/lib/utils";
import { showToastSuccess, showToastWarning, showToastInfo, showConfirmDialog, showPromptDialog } from "@/lib/swal";
import { PageHeader } from "@/components/ui/page-header";
import { Modal } from "@/components/ui/modal";

export default function PostWeddingPage() {
  const {
    postWedding,
    addPostWedding,
    editPostWedding,
    togglePostWedding,
    claimPostWedding,
    deletePostWedding,
    wedding,
    isHydratingWorkspace,
    requireAuth,
  } = useWedding();

  const [selectedRoom, setSelectedRoom] = useState<string>("ALL");
  const [selectedPriority, setSelectedPriority] = useState<string>("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PostWeddingItem | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [roomCategory, setRoomCategory] = useState("Kamar Tidur");
  const [price, setPrice] = useState("");
  const [purchaseUrl, setPurchaseUrl] = useState("");
  const [priority, setPriority] = useState<ItemPriority>("MUST_HAVE");
  const [isGiftClaimable, setIsGiftClaimable] = useState(true);

  const filterPriorityId = useId();
  const formId = useId();
  const nameId = useId();
  const roomId = useId();
  const brandId = useId();
  const priceId = useId();
  const priorityId = useId();
  const urlId = useId();
  const claimableId = useId();

  const handleClaim = async (item: PostWeddingItem) => {
    if (!requireAuth()) return;
    const friendName = await showPromptDialog({
      title: "Klaim Kado Pernikahan",
      text: `Masukkan nama rekan / keluarga yang menghadiahkan "${item.name}":`,
      inputPlaceholder: "Contoh: Bpk. Hendra & Rekan Kerja",
      confirmButtonText: "Konfirmasi Hadiahkan",
      inputValidator: (val) => (!val.trim() ? "Nama pemberi kado wajib diisi." : null),
    });
    const cleanFriend = friendName?.trim();
    if (!cleanFriend) return;
    claimPostWedding(item.id, cleanFriend);
    showToastSuccess(`Kado "${item.name}" berhasil diklaim atas nama ${cleanFriend}.`);
  };

  const handleOpenAdd = () => {
    if (!requireAuth()) return;
    setEditingItem(null);
    setName("");
    setBrand("");
    setRoomCategory("Kamar Tidur");
    setPrice("");
    setPurchaseUrl("");
    setPriority("MUST_HAVE");
    setIsGiftClaimable(true);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: PostWeddingItem) => {
    if (!requireAuth()) return;
    setEditingItem(item);
    setName(item.name);
    setBrand(item.brand === "Generic" ? "" : item.brand);
    setRoomCategory(item.roomCategory);
    setPrice(item.price.toString());
    setPurchaseUrl(item.purchaseUrl || "");
    setPriority(item.priority);
    setIsGiftClaimable(Boolean(item.isGiftClaimable));
    setIsModalOpen(true);
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth()) return;
    const cleanName = name.trim();
    if (!cleanName) {
      showToastWarning("Nama barang wajib diisi.");
      return;
    }

    const rawPrice = price.trim() === "" ? 0 : parseFloat(price);
    if (!Number.isFinite(rawPrice) || rawPrice < 0) {
      showToastWarning("Estimasi harga tidak boleh negatif.");
      return;
    }
    const trimmedUrl = purchaseUrl.trim();
    const cleanUrl = trimmedUrl ? safeUrl(trimmedUrl) : "";
    if (trimmedUrl && !cleanUrl) {
      showToastWarning("Tautan referensi harus menggunakan format http:// atau https://.");
      return;
    }

    if (editingItem) {
      editPostWedding({
        ...editingItem,
        name: cleanName,
        roomCategory,
        brand: brand.trim(),
        price: rawPrice,
        purchaseUrl: cleanUrl,
        priority,
        isGiftClaimable,
      });
      showToastSuccess(`Wishlist "${cleanName}" berhasil diperbarui.`);
    } else {
      addPostWedding({
        name: cleanName,
        roomCategory,
        brand: brand.trim(),
        price: rawPrice,
        purchaseUrl: cleanUrl,
        priority,
        isAcquired: false,
        isGiftClaimable,
      });
      showToastSuccess(`Wishlist "${cleanName}" berhasil ditambahkan.`);
    }

    setIsModalOpen(false);
    setEditingItem(null);
    setName("");
    setBrand("");
    setPrice("");
    setPurchaseUrl("");
  };

  const handleTogglePostWedding = (item: PostWeddingItem) => {
    if (!requireAuth()) return;
    togglePostWedding(item.id);
    if (!item.isAcquired) {
      showToastSuccess(`"${item.name}" ditandai sudah terpenuhi.`);
    } else {
      showToastInfo(`Status "${item.name}" diubah ke belum terpenuhi.`);
    }
  };

  const handleDeletePostWedding = async (item: PostWeddingItem) => {
    if (!requireAuth()) return;
    const isConfirmed = await showConfirmDialog({
      title: "Hapus Kebutuhan Rumah?",
      text: `Apakah Anda yakin ingin menghapus "${item.name}" dari daftar kebutuhan pasca-nikah?`,
      confirmButtonText: "Ya, Hapus",
      isDestructive: true,
    });
    if (!isConfirmed) return;
    deletePostWedding(item.id);
    showToastSuccess(`"${item.name}" berhasil dihapus dari daftar.`);
  };

  const filteredItems = postWedding.filter((item) => {
    const matchRoom = selectedRoom === "ALL" || item.roomCategory === selectedRoom;
    const matchPriority = selectedPriority === "ALL" || item.priority === selectedPriority;
    return matchRoom && matchPriority;
  });

  const totalCost = postWedding.reduce((acc, curr) => acc + curr.price, 0);
  const acquiredCost = postWedding
    .filter((i) => i.isAcquired)
    .reduce((acc, curr) => acc + curr.price, 0);
  const acquiredCount = postWedding.filter((i) => i.isAcquired).length;

  const copyShareLink = async () => {
    if (!wedding.slug) {
      showToastWarning("Atur slug tautan publik di menu Akun & Pasangan terlebih dahulu.");
      return;
    }
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/registry/${wedding.slug}`;
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedLink(true);
      showToastSuccess("Tautan wishlist kado berhasil disalin.");
      window.setTimeout(() => setCopiedLink(false), 2500);
    } else {
      showToastWarning("Gagal menyalin tautan ke clipboard.");
    }
  };

  const priorityBadge = (p: ItemPriority) =>
    p === "MUST_HAVE"
      ? "bg-[#FEF2F2] text-[#991B1B]"
      : p === "NICE_TO_HAVE"
      ? "bg-[#FBF5E8] text-[#855F22]"
      : "bg-[#EDF2F7] text-[#1E3A5F]";

  const priorityText = (p: ItemPriority) =>
    p === "MUST_HAVE" ? "Wajib Ada" : p === "NICE_TO_HAVE" ? "Pelengkap" : "Impian";

  return (
    <div className="space-y-6 min-w-0">
      <PageHeader
        accent="champagne"
        icon={<Home className="w-4 h-4" />}
        eyebrow="Rumah Baru & Registry"
        title="Kebutuhan Pasca-Nikah & Kado"
        description="Daftar perabotan primer rumah baru dan registry kado publik agar hadiah sahabat tidak ganda."
        actions={
          <>
            <button
              type="button"
              onClick={copyShareLink}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-[#F3EFE8] text-[#1C1917] font-semibold text-xs border border-[#D5CBB8] transition-colors whitespace-nowrap"
            >
              {copiedLink ? (
                <Check className="w-4 h-4 text-[#166534]" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4 text-[#8C3B2B]" aria-hidden="true" />
              )}
              <span>{copiedLink ? "Tautan Tersalin" : "Salin Tautan Wishlist"}</span>
            </button>
            <button
              id="tour-postwedding-add"
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Kebutuhan</span>
            </button>
          </>
        }
      />

      <div id="tour-postwedding-guard" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-[#E6DFD3] shadow-editorial-sm min-w-0">
          <span className="text-[11px] uppercase tracking-wider text-[#57534E] font-semibold block">
            Total Kebutuhan
          </span>
          <span className="text-2xl font-bold font-mono tabular-nums text-[#1C1917] mt-1 block break-words">
            {formatRupiah(totalCost)}
          </span>
          <span className="text-xs text-[#57534E]">Nilai seluruh perabotan</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E6DFD3] shadow-editorial-sm min-w-0">
          <span className="text-[11px] uppercase tracking-wider text-[#57534E] font-semibold block">
            Terpenuhi / Dihadiahi
          </span>
          <span className="text-2xl font-bold font-mono tabular-nums text-[#166534] mt-1 block break-words">
            {formatRupiah(acquiredCost)}
          </span>
          <span className="text-xs text-[#57534E] tabular-nums">
            {acquiredCount} dari {postWedding.length} item siap
          </span>
        </div>

        <div
          id="tour-postwedding-registry"
          className="bg-white p-5 rounded-2xl border border-[#E6DFD3] shadow-editorial-sm min-w-0"
        >
          <span className="text-[11px] uppercase tracking-wider text-[#57534E] font-semibold block">
            Registry Publik
          </span>
          {wedding.slug ? (
            <>
              <a
                href={`/registry/${wedding.slug}`}
                target="_blank"
                rel="noreferrer"
                title={`/registry/${wedding.slug}`}
                className="text-sm font-semibold text-[#8C3B2B] hover:underline inline-flex items-center gap-1.5 mt-2 max-w-full min-w-0"
              >
                <span className="truncate">/registry/{wedding.slug}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
              <span className="text-xs text-[#57534E] block mt-1">
                Dapat diklaim rekan &amp; kerabat
              </span>
            </>
          ) : isHydratingWorkspace ? (
            <>
              <span className="text-sm font-semibold text-[#57534E] inline-block mt-2">
                Memuat tautan publik...
              </span>
              <span className="text-xs text-[#57534E] block mt-1">
                Menyinkronkan data registry Anda
              </span>
            </>
          ) : (
            <>
              <a
                href="/account"
                className="text-sm font-semibold text-[#8C3B2B] hover:underline inline-flex items-center gap-1.5 mt-2"
              >
                <span>Atur Slug di Akun</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
              <span className="text-xs text-[#57534E] block mt-1">
                Simpan slug publik untuk mengaktifkan registry
              </span>
            </>
          )}
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-[#E6DFD3] shadow-editorial-sm flex flex-col lg:flex-row lg:flex-nowrap lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {["ALL", "Kamar Tidur", "Dapur", "Ruang Keluarga", "Elektronik", "Lainnya"].map((room) => (
            <button
              key={room}
              type="button"
              onClick={() => setSelectedRoom(room)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
                selectedRoom === room
                  ? "bg-[#8C3B2B] text-white"
                  : "bg-[#F3EFE8] text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              {room === "ALL" ? "Semua Ruangan" : room}
            </button>
          ))}
        </div>

        <div className="shrink-0">
          <label htmlFor={filterPriorityId} className="sr-only">
            Filter prioritas barang
          </label>
          <select
            id={filterPriorityId}
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className="w-full sm:w-52 min-h-[44px] text-base sm:text-sm font-medium bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
          >
            <option value="ALL">Semua Prioritas</option>
            <option value="MUST_HAVE">Wajib Ada (Primer)</option>
            <option value="NICE_TO_HAVE">Pelengkap (Sekunder)</option>
            <option value="DREAM_ITEM">Barang Impian</option>
          </select>
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-dashed border-[#D5CBB8] space-y-3">
          <Home className="w-9 h-9 text-[#78716C] mx-auto" aria-hidden="true" />
          {postWedding.length > 0 && (selectedRoom !== "ALL" || selectedPriority !== "ALL") ? (
            <>
              <h2 className="font-bold text-[#1C1917] text-sm">Tidak Ada Barang Sesuai Filter</h2>
              <p className="text-xs text-[#57534E] max-w-sm mx-auto">
                Coba ubah kategori ruangan atau skala prioritas untuk melihat daftar kebutuhan lainnya.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedRoom("ALL");
                  setSelectedPriority("ALL");
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#1C1917] font-semibold text-xs transition-colors"
              >
                <span>Reset Filter</span>
              </button>
            </>
          ) : (
            <>
              <h2 className="font-bold text-[#1C1917] text-sm">Belum Ada Barang Pasca-Nikah</h2>
              <p className="text-xs text-[#57534E] max-w-sm mx-auto">
                Tambahkan kebutuhan awal rumah seperti kasur, kulkas, mesin cuci, atau alat masak.
              </p>
              <button
                type="button"
                onClick={handleOpenAdd}
                className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Kebutuhan Pertama</span>
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              className={`rounded-2xl p-5 border shadow-editorial-sm flex flex-col justify-between gap-4 min-w-0 ${
                item.isAcquired
                  ? "bg-[#ECFDF5]/35 border-[#A7F3D0]"
                  : "bg-white border-[#E6DFD3]"
              }`}
            >
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[#57534E] bg-[#F3EFE8] px-2 py-0.5 rounded-md">
                      {item.roomCategory}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                        item.isGiftClaimable
                          ? "bg-[#FBF5E8] text-[#855F22]"
                          : "bg-[#F3EFE8] text-[#57534E]"
                      }`}
                    >
                      {item.isGiftClaimable ? "Registry Publik" : "Pribadi"}
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${priorityBadge(
                      item.priority
                    )}`}
                  >
                    {priorityText(item.priority)}
                  </span>
                </div>

                <h3 className="font-bold text-[#1C1917] text-sm sm:text-base leading-snug break-words">
                  {item.name}
                </h3>
                {item.brand && item.brand !== "Generic" ? (
                  <p className="text-xs text-[#57534E]">
                    Merk: <strong className="text-[#1C1917]">{item.brand}</strong>
                  </p>
                ) : null}
                <p className="text-sm font-mono font-bold tabular-nums text-[#1C1917]">
                  {formatRupiah(item.price)}
                </p>

                {safeUrl(item.purchaseUrl) ? (
                  <a
                    href={safeUrl(item.purchaseUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A5F] hover:underline"
                  >
                    <span>Referensi Produk</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                ) : null}

                {item.claimedBy ? (
                  <p className="text-xs text-[#166534] bg-[#ECFDF5] px-3 py-2 rounded-xl font-medium break-words">
                    Dihadiahi oleh: <strong>{item.claimedBy}</strong>
                  </p>
                ) : null}
              </div>

              <div className="pt-3 border-t border-[#E6DFD3] space-y-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleTogglePostWedding(item)}
                    className={`flex-1 inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                      item.isAcquired
                        ? "bg-[#166534] text-white"
                        : "bg-[#FAF8F5] text-[#1C1917] border border-[#D5CBB8] hover:bg-[#F3EFE8]"
                    }`}
                  >
                    {item.isAcquired ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Terpenuhi</span>
                      </>
                    ) : (
                      <span>Tandai Terpenuhi</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenEdit(item)}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FAF8F5] border border-[#E6DFD3] text-[#57534E] hover:text-[#8C3B2B] transition-colors"
                    aria-label={`Edit barang ${item.name}`}
                  >
                    <Edit2 className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeletePostWedding(item)}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FAF8F5] border border-[#FECACA] text-[#991B1B] hover:bg-[#FEF2F2] transition-colors"
                    aria-label={`Hapus barang ${item.name}`}
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {!item.isAcquired && item.isGiftClaimable ? (
                  <button
                    type="button"
                    onClick={() => handleClaim(item)}
                    className="w-full inline-flex min-h-[40px] items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FBF5E8] hover:bg-[#F5E7C8] text-[#855F22] text-xs font-semibold transition-colors"
                  >
                    <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Catat Pemberi Kado</span>
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? "Edit Kebutuhan Pasca-Nikah" : "Tambah Kebutuhan Rumah"}
        description="Masukkan detail barang yang dibutuhkan untuk mengisi rumah baru."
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
              {editingItem ? "Simpan Perubahan" : "Tambah Kebutuhan"}
            </button>
          </>
        }
      >
        <form id={formId} onSubmit={handleSaveItem} className="space-y-4">
          <div>
            <label htmlFor={nameId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Nama Barang *
            </label>
            <input
              id={nameId}
              type="text"
              required
              placeholder="Kulkas 2 Pintu Inverter, Kasur Springbed"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={roomId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Kategori Ruangan
              </label>
              <select
                id={roomId}
                value={roomCategory}
                onChange={(e) => setRoomCategory(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              >
                <option value="Kamar Tidur">Kamar Tidur</option>
                <option value="Dapur">Dapur</option>
                <option value="Ruang Keluarga">Ruang Keluarga</option>
                <option value="Elektronik">Elektronik</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>

            <div>
              <label htmlFor={brandId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Merk / Brand
              </label>
              <input
                id={brandId}
                type="text"
                placeholder="LG, Electrolux, Comforta"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={priceId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Estimasi Harga (Rp) *
              </label>
              <input
                id={priceId}
                type="number"
                min="0"
                required
                placeholder="3500000"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm font-mono font-bold tabular-nums bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor={priorityId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Skala Prioritas
              </label>
              <select
                id={priorityId}
                value={priority}
                onChange={(e) => setPriority(e.target.value as ItemPriority)}
                className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              >
                <option value="MUST_HAVE">Wajib Ada (Primer)</option>
                <option value="NICE_TO_HAVE">Pelengkap (Sekunder)</option>
                <option value="DREAM_ITEM">Barang Impian</option>
              </select>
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
              value={purchaseUrl}
              onChange={(e) => setPurchaseUrl(e.target.value)}
              className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>

          <label
            htmlFor={claimableId}
            className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FAF8F5] cursor-pointer"
          >
            <input
              id={claimableId}
              type="checkbox"
              checked={isGiftClaimable}
              onChange={(e) => setIsGiftClaimable(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#8C3B2B] rounded shrink-0"
            />
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-[#1C1917]">
                Tampilkan di Registry Kado Publik (bisa diklaim tamu)
              </span>
              <span className="block text-[11px] text-[#57534E] leading-relaxed mt-0.5">
                Nonaktifkan jika barang ini kebutuhan pribadi pasangan dan tidak ingin muncul di tautan registry tamu.
              </span>
            </span>
          </label>
        </form>
      </Modal>
    </div>
  );
}
