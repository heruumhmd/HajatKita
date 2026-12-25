"use client";

import React, { useId, useState } from "react";
import Link from "next/link";
import { Wallet, Plus, ArrowUpRight, Trash2, Edit2, TrendingUp } from "lucide-react";
import { SavingDonutCard } from "@/components/dashboard/saving-donut-card";
import { FinancialGuardBanner } from "@/components/dashboard/financial-guard-banner";
import { PageHeader } from "@/components/ui/page-header";
import { Modal } from "@/components/ui/modal";
import { formatRupiah } from "@/lib/utils";
import { useWedding } from "@/context/wedding-context";
import { BudgetCategory } from "@/types";
import { showToastSuccess, showToastWarning, showConfirmDialog } from "@/lib/swal";

export default function BudgetPage() {
  const {
    budgetCategories,
    addBudgetCategory,
    updateBudgetCategory,
    deleteBudgetCategory,
    requireAuth,
  } = useWedding();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BudgetCategory | null>(null);

  const [name, setName] = useState("");
  const [vendor, setVendor] = useState("");
  const [allocated, setAllocated] = useState("");
  const [spent, setSpent] = useState("");
  const [status, setStatus] = useState<"LUNAS" | "DP_TERBAYAR" | "BELUM_BAYAR">("BELUM_BAYAR");

  const nameId = useId();
  const vendorId = useId();
  const allocatedId = useId();
  const spentId = useId();
  const statusId = useId();
  const formId = useId();

  const totalAllocated = budgetCategories.reduce((acc, curr) => acc + curr.allocated, 0);
  const totalSpent = budgetCategories.reduce((acc, curr) => acc + curr.spent, 0);
  const netRemainingBudget = totalAllocated - totalSpent;

  const handleOpenAdd = () => {
    if (!requireAuth()) return;
    setEditingItem(null);
    setName("");
    setVendor("");
    setAllocated("");
    setSpent("");
    setStatus("BELUM_BAYAR");
    setIsModalOpen(true);
  };

  const handleOpenEdit = (cat: BudgetCategory) => {
    if (!requireAuth()) return;
    setEditingItem(cat);
    setName(cat.name);
    setVendor(cat.vendor || "");
    setAllocated(String(cat.allocated));
    setSpent(String(cat.spent));
    setStatus(cat.status);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth()) return;
    const cleanName = name.trim();
    if (!cleanName) {
      showToastWarning("Nama pos anggaran wajib diisi.");
      return;
    }

    const rawAllocated = parseFloat(allocated);
    const rawSpent = spent.trim() === "" ? 0 : parseFloat(spent);
    if (!Number.isFinite(rawAllocated) || rawAllocated < 0) {
      showToastWarning("Alokasi anggaran harus berupa angka 0 atau lebih.");
      return;
    }
    if (!Number.isFinite(rawSpent) || rawSpent < 0) {
      showToastWarning("Nominal yang telah dibayar tidak boleh negatif.");
      return;
    }

    const allocatedNum = rawAllocated;
    const spentNum = rawSpent;

    let finalStatus = status;
    if (status === "BELUM_BAYAR" && spentNum > 0) {
      finalStatus = allocatedNum > 0 && spentNum >= allocatedNum ? "LUNAS" : "DP_TERBAYAR";
    }

    if (editingItem) {
      updateBudgetCategory({
        ...editingItem,
        name: cleanName,
        vendor: vendor.trim() || undefined,
        allocated: allocatedNum,
        spent: spentNum,
        status: finalStatus,
      });
      showToastSuccess(`Pos anggaran "${cleanName}" berhasil diperbarui.`);
    } else {
      addBudgetCategory({
        name: cleanName,
        vendor: vendor.trim() || undefined,
        allocated: allocatedNum,
        spent: spentNum,
        status: finalStatus,
      });
      showToastSuccess(`Pos anggaran "${cleanName}" berhasil ditambahkan.`);
    }

    setIsModalOpen(false);
  };

  const handleDeleteCategory = async (cat: BudgetCategory) => {
    if (!requireAuth()) return;
    const isConfirmed = await showConfirmDialog({
      title: "Hapus Pos Anggaran?",
      text: `Apakah Anda yakin ingin menghapus pos anggaran "${cat.name}"? Data pengeluaran pos ini akan dihapus.`,
      confirmButtonText: "Ya, Hapus",
      isDestructive: true,
    });
    if (!isConfirmed) return;
    deleteBudgetCategory(cat.id);
    showToastSuccess(`Pos anggaran "${cat.name}" berhasil dihapus.`);
  };

  const statusBadgeClass = (s: BudgetCategory["status"]) =>
    s === "LUNAS"
      ? "bg-[#ECFDF5] text-[#166534]"
      : s === "DP_TERBAYAR"
      ? "bg-[#FEF3C7] text-[#92400E]"
      : "bg-[#F3EFE8] text-[#57534E]";

  const statusLabel = (s: BudgetCategory["status"]) =>
    s === "LUNAS" ? "Lunas" : s === "DP_TERBAYAR" ? "DP Terbayar" : "Belum Bayar";

  return (
    <div className="space-y-6 min-w-0">
      <PageHeader
        icon={<Wallet className="w-5 h-5" />}
        eyebrow="Keuangan Pernikahan"
        title="Budget & Tabungan Bersama"
        description="Rencana alokasi anggaran, status pembayaran vendor, dan proteksi dana pasca-nikah."
        accent="soga"
        actions={
          <>
            <Link
              href="/savings"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE8] border border-[#D5CBB8] text-[#1C1917] font-semibold text-xs transition-colors"
            >
              <TrendingUp className="w-4 h-4 text-[#166534]" aria-hidden="true" />
              <span>Tabungan Masa Depan</span>
            </Link>
            <button
              id="tour-budget-add"
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Pos Anggaran</span>
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div id="tour-budget-summary" className="xl:col-span-7 min-w-0 flex flex-col">
          <div className="flex-1 flex flex-col [&>*]:flex-1">
            <SavingDonutCard />
          </div>
        </div>
        <div className="xl:col-span-5 min-w-0 flex flex-col">
          <div className="flex-1 flex flex-col [&>*]:flex-1">
            <FinancialGuardBanner />
          </div>
        </div>
      </div>

      <div className="bg-[#F3EFE8] p-4 sm:p-5 rounded-2xl border border-[#E6DFD3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-white border border-[#E6DFD3] flex items-center justify-center text-[#166534] shrink-0">
            <TrendingUp className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-[#1C1917] font-serif text-sm sm:text-base">
              Tabungan Masa Depan: KPR, Anak &amp; Haji
            </h2>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Kawal rencana finansial keluarga berdua dengan kalkulator simulasi jangka panjang.
            </p>
          </div>
        </div>
        <Link
          href="/savings"
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-xs transition-colors shrink-0 w-full sm:w-auto"
        >
          <span>Buka Life Goals</span>
          <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>

      <section
        id="tour-budget-categories"
        className="bg-white rounded-2xl p-4 sm:p-6 border border-[#E6DFD3] shadow-editorial-sm space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E6DFD3]">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-[#1C1917] font-serif">
              Rincian Pos Anggaran &amp; Realisasi
            </h2>
            <p className="text-xs text-[#57534E]">
              Pantau status DP dan sisa pelunasan vendor agar tidak ada tagihan terlewat.
            </p>
          </div>

          <div className="text-left sm:text-right shrink-0">
            <span className="text-xs text-[#57534E]">Realisasi: </span>
            <span className="text-xs font-bold font-mono tabular-nums text-[#8C3B2B]">
              {formatRupiah(totalSpent)} / {formatRupiah(totalAllocated)}
            </span>
          </div>
        </div>

        {budgetCategories.length === 0 ? (
          <div className="p-8 text-center bg-[#FAF8F5] rounded-xl border border-dashed border-[#D5CBB8] space-y-3">
            <Wallet className="w-9 h-9 text-[#78716C] mx-auto" aria-hidden="true" />
            <h3 className="font-bold text-[#1C1917] text-sm">Belum Ada Pos Anggaran</h3>
            <p className="text-xs text-[#57534E] max-w-sm mx-auto">
              Mulai rencanakan anggaran gedung, katering, busana, atau dokumentasi Anda.
            </p>
            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Pos Pertama</span>
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table (>= lg) */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[680px]">
                <thead>
                  <tr className="border-b border-[#E6DFD3] text-[#57534E] font-semibold uppercase tracking-wider text-[11px]">
                    <th className="pb-3 px-3">Pos Kebutuhan</th>
                    <th className="pb-3 px-3">Vendor Rekanan</th>
                    <th className="pb-3 px-3">Alokasi</th>
                    <th className="pb-3 px-3">Dibayar</th>
                    <th className="pb-3 px-3">Sisa Tagihan</th>
                    <th className="pb-3 px-3 text-center">Status</th>
                    <th className="pb-3 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6DFD3]">
                  {budgetCategories.map((cat) => {
                    const diff = cat.allocated - cat.spent;
                    return (
                      <tr key={cat.id} className="hover:bg-[#FAF8F5] transition-colors">
                        <td className="py-3.5 px-3 font-semibold text-[#1C1917]">{cat.name}</td>
                        <td className="py-3.5 px-3 text-[#57534E]">
                          {cat.vendor || "Dana Cadangan Mandiri"}
                        </td>
                        <td className="py-3.5 px-3 font-semibold font-mono tabular-nums text-[#1C1917]">
                          {formatRupiah(cat.allocated)}
                        </td>
                        <td className="py-3.5 px-3 font-mono tabular-nums text-[#166534] font-semibold">
                          {formatRupiah(cat.spent)}
                        </td>
                        <td
                          className={`py-3.5 px-3 font-mono tabular-nums font-semibold ${
                            diff < 0 ? "text-[#991B1B]" : "text-[#92400E]"
                          }`}
                        >
                          {diff < 0
                            ? `Overbudget +${formatRupiah(Math.abs(diff))}`
                            : formatRupiah(diff)}
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold ${statusBadgeClass(
                              cat.status
                            )}`}
                          >
                            {statusLabel(cat.status)}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(cat)}
                              className="flex h-10 w-10 items-center justify-center text-[#57534E] hover:text-[#8C3B2B] hover:bg-[#F3EFE8] rounded-xl transition-colors"
                              title="Edit Pos Anggaran"
                              aria-label={`Edit pos ${cat.name}`}
                            >
                              <Edit2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCategory(cat)}
                              className="flex h-10 w-10 items-center justify-center text-[#57534E] hover:text-[#991B1B] hover:bg-[#FEF2F2] rounded-xl transition-colors"
                              title="Hapus Pos Anggaran"
                              aria-label={`Hapus pos ${cat.name}`}
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[#E6DFD3] font-bold text-[#1C1917] bg-[#FAF8F5]">
                    <td className="py-3 px-3">Total Anggaran</td>
                    <td className="py-3 px-3 text-[#57534E] font-normal">
                      {budgetCategories.length} Pos
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums">{formatRupiah(totalAllocated)}</td>
                    <td className="py-3 px-3 font-mono tabular-nums text-[#166534]">
                      {formatRupiah(totalSpent)}
                    </td>
                    <td
                      className={`py-3 px-3 font-mono tabular-nums ${
                        netRemainingBudget < 0 ? "text-[#991B1B]" : "text-[#92400E]"
                      }`}
                    >
                      {netRemainingBudget < 0
                        ? `Overbudget +${formatRupiah(Math.abs(netRemainingBudget))}`
                        : formatRupiah(netRemainingBudget)}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* HP (1-col) & Tablet Portrait (2-col) Cards (< lg) */}
            <div className="lg:hidden space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {budgetCategories.map((cat) => {
                  const diff = cat.allocated - cat.spent;
                  const percentSpent =
                    cat.allocated > 0
                      ? Math.min(100, Math.round((cat.spent / cat.allocated) * 100))
                      : 0;
                  return (
                    <div
                      key={cat.id}
                      className="p-4 bg-[#FAF8F5] rounded-2xl border border-[#E6DFD3] flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-bold text-[#1C1917] text-sm break-words">
                            {cat.name}
                          </h3>
                          <p className="text-xs text-[#57534E] truncate">
                            {cat.vendor || "Dana Cadangan Mandiri"}
                          </p>
                        </div>

                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${statusBadgeClass(
                            cat.status
                          )}`}
                        >
                          {statusLabel(cat.status)}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="w-full h-1.5 bg-[#E6DFD3] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              cat.status === "LUNAS" ? "bg-[#166534]" : "bg-[#8C3B2B]"
                            }`}
                            style={{ width: `${percentSpent}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[11px] text-[#57534E] tabular-nums">
                          <span>Realisasi {percentSpent}%</span>
                          <span
                            className={`font-mono ${
                              diff < 0 ? "text-[#991B1B] font-semibold" : ""
                            }`}
                          >
                            {diff < 0
                              ? `Overbudget +${formatRupiah(Math.abs(diff))}`
                              : `Sisa ${formatRupiah(diff)}`}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E6DFD3] text-xs">
                        <div>
                          <span className="text-[11px] text-[#57534E] block">Alokasi</span>
                          <span className="font-bold font-mono tabular-nums text-[#1C1917]">
                            {formatRupiah(cat.allocated)}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-[11px] text-[#57534E] block">Dibayar</span>
                          <span className="font-bold font-mono tabular-nums text-[#166534]">
                            {formatRupiah(cat.spent)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E6DFD3]">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(cat)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#D5CBB8] text-[#1C1917] hover:bg-[#F3EFE8] font-semibold text-xs transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#FECACA] text-[#991B1B] hover:bg-[#FEF2F2] font-semibold text-xs transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-4 bg-[#F3EFE8] rounded-2xl border border-[#E6DFD3] text-xs space-y-2">
                <div className="flex justify-between gap-2 text-[#1C1917] font-semibold">
                  <span>Total Anggaran ({budgetCategories.length} Pos)</span>
                  <span className="font-mono tabular-nums">{formatRupiah(totalAllocated)}</span>
                </div>
                <div className="flex justify-between gap-2 text-[#166534] font-semibold">
                  <span>Total Dibayar</span>
                  <span className="font-mono tabular-nums">{formatRupiah(totalSpent)}</span>
                </div>
                <div
                  className={`flex justify-between gap-2 font-bold border-t border-[#D5CBB8] pt-2 ${
                    netRemainingBudget < 0 ? "text-[#991B1B]" : "text-[#92400E]"
                  }`}
                >
                  <span>{netRemainingBudget < 0 ? "Overbudget" : "Total Sisa Tagihan"}</span>
                  <span className="font-mono tabular-nums">
                    {netRemainingBudget < 0
                      ? `+${formatRupiah(Math.abs(netRemainingBudget))}`
                      : formatRupiah(netRemainingBudget)}
                  </span>
                </div>
              </div>
            </div>
          </>
        )}
      </section>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? "Edit Pos Anggaran" : "Tambah Pos Anggaran Baru"}
        description="Catat alokasi dan pembayaran DP atau pelunasan untuk setiap pos kebutuhan."
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-[#57534E] hover:bg-[#F3EFE8] transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              form={formId}
              className="min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-[#8C3B2B] hover:bg-[#732F22] text-white transition-colors"
            >
              {editingItem ? "Simpan Perubahan" : "Tambah Pos"}
            </button>
          </>
        }
      >
        <form id={formId} onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor={nameId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Nama Pos Kebutuhan *
            </label>
            <input
              id={nameId}
              type="text"
              required
              placeholder="Contoh: Venue Ballroom, Katering Utama"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor={vendorId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Vendor Rekanan (Opsional)
            </label>
            <input
              id={vendorId}
              type="text"
              placeholder="Contoh: Grand Ballroom Bandung"
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={allocatedId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Alokasi (Rp) *
              </label>
              <input
                id={allocatedId}
                type="number"
                min="0"
                required
                placeholder="25000000"
                value={allocated}
                onChange={(e) => setAllocated(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm font-mono font-bold tabular-nums bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor={spentId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Telah Dibayar (Rp)
              </label>
              <input
                id={spentId}
                type="number"
                min="0"
                placeholder="5000000"
                value={spent}
                onChange={(e) => setSpent(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm font-mono font-bold tabular-nums bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor={statusId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Status Pembayaran
            </label>
            <select
              id={statusId}
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as "LUNAS" | "DP_TERBAYAR" | "BELUM_BAYAR")
              }
              className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            >
              <option value="BELUM_BAYAR">Belum Bayar</option>
              <option value="DP_TERBAYAR">DP Terbayar Sebagian</option>
              <option value="LUNAS">Lunas 100%</option>
            </select>
          </div>
        </form>
      </Modal>
    </div>
  );
}
