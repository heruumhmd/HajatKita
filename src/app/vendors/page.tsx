"use client";

import React, { useId, useState } from "react";
import { ShieldCheck, ShieldAlert, Plus, Trash2, Check, Edit2 } from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { formatRupiah } from "@/lib/utils";
import { VendorMilestone } from "@/types";
import { showToastSuccess, showToastWarning, showToastInfo, showConfirmDialog } from "@/lib/swal";
import { PageHeader } from "@/components/ui/page-header";
import { Modal } from "@/components/ui/modal";

export default function VendorsPage() {
  const { vendors, addVendor, editVendor, toggleVendorStage, deleteVendor, requireAuth } =
    useWedding();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<VendorMilestone | null>(null);

  const [vendorName, setVendorName] = useState("");
  const [serviceType, setServiceType] = useState("Gedung / Venue");
  const [totalContract, setTotalContract] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const formId = useId();
  const vendorNameId = useId();
  const serviceId = useId();
  const contractId = useId();
  const cpId = useId();
  const phoneId = useId();

  const handleOpenAddVendor = () => {
    if (!requireAuth()) return;
    setEditingVendor(null);
    setVendorName("");
    setServiceType("Gedung / Venue");
    setTotalContract("");
    setContactPerson("");
    setContactPhone("");
    setIsModalOpen(true);
  };

  const handleOpenEditVendor = (vendor: VendorMilestone) => {
    if (!requireAuth()) return;
    setEditingVendor(vendor);
    setVendorName(vendor.vendorName);
    setServiceType(vendor.serviceType);
    setTotalContract(vendor.totalContract.toString());
    setContactPerson(vendor.contactPerson || "");
    setContactPhone(vendor.contactPhone || "");
    setIsModalOpen(true);
  };

  const handleToggleStage = (vendor: VendorMilestone, stageIndex: number) => {
    if (!requireAuth()) return;
    if (!Array.isArray(vendor.stages) || !vendor.stages[stageIndex]) return;
    const stage = vendor.stages[stageIndex];
    toggleVendorStage(vendor.id, stageIndex);
    if (!stage.isPaid) {
      showToastSuccess(`Termin "${stage.name}" ditandai terbayar.`);
    } else {
      showToastInfo(`Status termin "${stage.name}" dikembalikan.`);
    }
  };

  const handleDeleteVendor = async (vendor: VendorMilestone) => {
    if (!requireAuth()) return;
    const isConfirmed = await showConfirmDialog({
      title: "Hapus Kontrak Vendor?",
      text: `Apakah Anda yakin ingin menghapus data kontrak vendor "${vendor.vendorName}"?`,
      confirmButtonText: "Ya, Hapus",
      isDestructive: true,
    });
    if (!isConfirmed) return;
    deleteVendor(vendor.id);
    showToastSuccess(`Kontrak vendor "${vendor.vendorName}" berhasil dihapus.`);
  };

  const handleSaveVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!requireAuth()) return;
    const cleanName = vendorName.trim();
    if (!cleanName) {
      showToastWarning("Nama vendor wajib diisi.");
      return;
    }

    const rawContract = parseFloat(totalContract);
    if (!Number.isFinite(rawContract) || rawContract < 0) {
      showToastWarning("Nilai kontrak tidak boleh negatif.");
      return;
    }

    setIsSubmitting(true);
    try {
      const contractNum = Math.round(rawContract);
      const dpAmount = Math.round(contractNum * 0.2);
      const term2Amount = Math.round(contractNum * 0.4);
      const finalAmount = Math.max(0, contractNum - dpAmount - term2Amount);
      const defaultStages = [
        {
          name: "DP Booking Tanggal (20%)",
          percentage: 20,
          amount: dpAmount,
          isPaid: false,
          condition: "Menerima kwitansi & surat lock tanggal resmi",
        },
        {
          name: "Termin 2 / Technical Meeting (40%)",
          percentage: 40,
          amount: term2Amount,
          isPaid: false,
          condition: "Layout panggung / food testing / fitting disetujui",
        },
        {
          name: "Pelunasan Pasca-Acara H+1 (40%)",
          percentage: 40,
          amount: finalAmount,
          isPaid: false,
          condition: "Setelah pekerjaan selesai memuaskan di hari H",
        },
      ];

      if (editingVendor) {
        const existingStages = Array.isArray(editingVendor.stages) ? editingVendor.stages : [];
        let updatedStages = defaultStages;
        if (existingStages.length > 0) {
          const paidSum = existingStages
            .filter((s) => s.isPaid)
            .reduce((sum, s) => sum + (Number.isFinite(s.amount) ? s.amount : 0), 0);
          if (paidSum > contractNum) {
            showToastWarning(
              `Nilai kontrak (${formatRupiah(contractNum)}) lebih kecil dari total termin yang sudah dibayar (${formatRupiah(paidSum)}). Batalkan tanda lunas termin terlebih dahulu jika ingin menurunkan kontrak.`
            );
            return;
          }
          const unpaidIndices = existingStages
            .map((s, idx) => (!s.isPaid ? idx : -1))
            .filter((idx) => idx >= 0);
          const remaining = Math.max(0, contractNum - paidSum);
          const unpaidPctSum = unpaidIndices.reduce((sum, idx) => {
            const pct = Number(existingStages[idx].percentage);
            return sum + (Number.isFinite(pct) && pct > 0 ? pct : 0);
          }, 0);

          let allocatedUnpaid = 0;
          updatedStages = existingStages.map((stage, idx) => {
            if (stage.isPaid) return stage;
            const isLastUnpaid = idx === unpaidIndices[unpaidIndices.length - 1];
            if (isLastUnpaid) {
              return { ...stage, amount: Math.max(0, remaining - allocatedUnpaid) };
            }
            const pct = Number(stage.percentage);
            const share =
              unpaidPctSum > 0 && Number.isFinite(pct) && pct > 0
                ? Math.round((remaining * pct) / unpaidPctSum)
                : Math.round(remaining / Math.max(1, unpaidIndices.length));
            allocatedUnpaid += share;
            return { ...stage, amount: share };
          });
        }

        editVendor({
          ...editingVendor,
          vendorName: cleanName,
          serviceType,
          totalContract: contractNum,
          contactPerson: contactPerson.trim(),
          contactPhone: contactPhone.trim(),
          stages: updatedStages,
        });
        showToastSuccess(`Kontrak vendor "${cleanName}" berhasil diperbarui.`);
      } else {
        addVendor({
          vendorName: cleanName,
          serviceType,
          totalContract: contractNum,
          contactPerson: contactPerson.trim(),
          contactPhone: contactPhone.trim(),
          stages: defaultStages,
        });
        showToastSuccess(`Vendor "${cleanName}" berhasil didaftarkan.`);
      }

      setIsModalOpen(false);
      setEditingVendor(null);
      setVendorName("");
      setTotalContract("");
      setContactPerson("");
      setContactPhone("");
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalContractAll = vendors.reduce((acc, curr) => acc + (curr?.totalContract || 0), 0);
  const totalPaidAll = vendors.reduce((acc, curr) => {
    const stages = Array.isArray(curr?.stages) ? curr.stages : [];
    return (
      acc +
      stages.filter((s) => s?.isPaid).reduce((sum, s) => sum + (s?.amount || 0), 0)
    );
  }, 0);

  return (
    <div className="space-y-6 min-w-0">
      <PageHeader
        accent="indigo"
        icon={<ShieldCheck className="w-4 h-4" />}
        eyebrow="Manajemen Risiko"
        title="Proteksi Kontrak & Termin Vendor"
        description="Atur pembayaran bertahap berbasis bukti serah terima agar aman hingga hari H selesai."
        actions={
          <button
            id="tour-vendors-add"
            type="button"
            onClick={handleOpenAddVendor}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Tambah Vendor</span>
          </button>
        }
      />

      <div
        id="tour-vendors-golden"
        className="p-4 sm:p-5 bg-[#FBF5E8] border border-[#E8CF9A] rounded-2xl flex items-start gap-3"
      >
        <ShieldAlert className="w-5 h-5 text-[#855F22] shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-xs sm:text-sm text-[#6B4B1B] leading-relaxed">
          <strong className="text-[#1C1917]">Prinsip Pembayaran Aman:</strong> Hindari melunasi 100% vendor jauh sebelum acara. Sisakan minimal <strong>20%–30%</strong> untuk dilunasi pada H+1 setelah pekerjaan selesai.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-[#E6DFD3] shadow-editorial-sm min-w-0">
          <span className="text-[11px] uppercase tracking-wider text-[#57534E] font-semibold block">
            Total Nilai Kontrak
          </span>
          <span className="text-2xl font-bold font-mono tabular-nums text-[#1C1917] mt-1 block break-words">
            {formatRupiah(totalContractAll)}
          </span>
          <span className="text-xs text-[#57534E] tabular-nums">{vendors.length} rekanan terdaftar</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E6DFD3] shadow-editorial-sm min-w-0">
          <span className="text-[11px] uppercase tracking-wider text-[#57534E] font-semibold block">
            Termin Terbayar
          </span>
          <span className="text-2xl font-bold font-mono tabular-nums text-[#166534] mt-1 block break-words">
            {formatRupiah(totalPaidAll)}
          </span>
          <span className="text-xs text-[#57534E] tabular-nums">
            Sisa: {formatRupiah(Math.max(0, totalContractAll - totalPaidAll))}
          </span>
        </div>
      </div>

      <div id="tour-vendors-list">
        {vendors.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center border border-dashed border-[#D5CBB8] space-y-3">
            <ShieldCheck className="w-9 h-9 text-[#78716C] mx-auto" aria-hidden="true" />
            <h2 className="font-bold text-[#1C1917] text-sm">Belum Ada Rekanan Vendor</h2>
            <p className="text-xs text-[#57534E] max-w-sm mx-auto">
              Catat vendor gedung, katering, WO, atau dokumentasi Anda dan pantau terminnya.
            </p>
            <button
              type="button"
              onClick={handleOpenAddVendor}
              className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Vendor Pertama</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {vendors.map((vm) => (
              <article
                key={vm.id}
                className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E6DFD3] shadow-editorial-sm space-y-4 min-w-0"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6DFD3]">
                  <div className="min-w-0">
                    <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-[#1E3A5F] bg-[#EDF2F7] px-2.5 py-0.5 rounded-md">
                      {vm.serviceType}
                    </span>
                    <h2 className="text-base sm:text-lg font-bold text-[#1C1917] mt-1 font-serif break-words">
                      {vm.vendorName}
                    </h2>
                    {vm.contactPerson ? (
                      <p className="text-xs text-[#57534E]">
                        Kontak: {vm.contactPerson}{" "}
                        {vm.contactPhone ? `(${vm.contactPhone})` : ""}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="text-left sm:text-right">
                      <span className="text-[11px] text-[#57534E] font-medium block">
                        Nilai Kontrak
                      </span>
                      <p className="text-base font-bold font-mono tabular-nums text-[#1C1917]">
                        {formatRupiah(vm.totalContract)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenEditVendor(vm)}
                        className="flex h-10 w-10 items-center justify-center text-[#57534E] hover:text-[#8C3B2B] hover:bg-[#F3EFE8] rounded-xl transition-colors"
                        aria-label={`Edit kontrak ${vm.vendorName}`}
                      >
                        <Edit2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteVendor(vm)}
                        className="flex h-10 w-10 items-center justify-center text-[#57534E] hover:text-[#991B1B] hover:bg-[#FEF2F2] rounded-xl transition-colors"
                        aria-label={`Hapus kontrak ${vm.vendorName}`}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {(Array.isArray(vm.stages) ? vm.stages : []).map((stage, sIdx) => (
                    <div
                      key={sIdx}
                      className={`p-4 rounded-xl flex flex-col justify-between gap-3 ${
                        stage.isPaid ? "bg-[#ECFDF5]/60" : "bg-[#FAF8F5]"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#1C1917]">{stage.name}</span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                              stage.isPaid
                                ? "bg-[#ECFDF5] text-[#166534]"
                                : "bg-[#FBF5E8] text-[#855F22]"
                            }`}
                          >
                            {stage.isPaid ? "Lunas" : "Belum"}
                          </span>
                        </div>
                        <p className="text-base font-bold font-mono tabular-nums text-[#1C1917]">
                          {formatRupiah(stage.amount)}
                        </p>
                        <p className="text-[11px] text-[#57534E] leading-snug">
                          Syarat: {stage.condition}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleStage(vm, sIdx)}
                        className={`w-full min-h-[44px] py-2 px-3 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                          stage.isPaid
                            ? "bg-white text-[#57534E] border border-[#D5CBB8] hover:bg-[#F3EFE8]"
                            : "bg-[#8C3B2B] hover:bg-[#732F22] text-white"
                        }`}
                      >
                        {stage.isPaid ? (
                          <span>Batalkan Lunas</span>
                        ) : (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Tandai Terbayar</span>
                          </>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingVendor ? "Edit Kontrak Vendor" : "Tambah Kontrak Vendor"}
        description="Sistem otomatis membagi termin aman: DP 20%, Termin 2 40%, dan Pelunasan 40% pasca-acara."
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
              disabled={isSubmitting}
              className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold bg-[#8C3B2B] hover:bg-[#732F22] disabled:opacity-50 text-white transition-colors"
            >
              {isSubmitting ? "Menyimpan..." : editingVendor ? "Simpan Perubahan" : "Simpan Vendor"}
            </button>
          </>
        }
      >
        <form id={formId} onSubmit={handleSaveVendor} className="space-y-4">
          <div>
            <label
              htmlFor={vendorNameId}
              className="block text-xs font-semibold text-[#1C1917] mb-1.5"
            >
              Nama Vendor *
            </label>
            <input
              id={vendorNameId}
              type="text"
              required
              placeholder="Grand Ballroom Bandung / MUA"
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={serviceId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Jenis Layanan
              </label>
              <select
                id={serviceId}
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                className="w-full h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none truncate"
              >
                <option value="Gedung / Venue">Gedung / Venue</option>
                <option value="Katering Utama">Katering Utama &amp; Stall</option>
                <option value="Busana & Rias MUA">Busana &amp; Rias MUA</option>
                <option value="Dekorasi & Panggung">Dekorasi &amp; Pelaminan</option>
                <option value="Foto & Video Dokumentasi">Foto &amp; Video</option>
                <option value="Wedding Organizer (WO)">Wedding Organizer (WO)</option>
                <option value="Hiburan Musik">Hiburan &amp; Sound</option>
                <option value="Undangan & Souvenir">Undangan &amp; Souvenir</option>
              </select>
            </div>

            <div>
              <label htmlFor={contractId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Nilai Kontrak (Rp) *
              </label>
              <input
                id={contractId}
                type="number"
                min="0"
                required
                placeholder="28000000"
                value={totalContract}
                onChange={(e) => setTotalContract(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm font-mono font-bold tabular-nums bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={cpId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Kontak PIC Vendor
              </label>
              <input
                id={cpId}
                type="text"
                placeholder="Mas Budi"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor={phoneId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                Nomor HP / WA PIC
              </label>
              <input
                id={phoneId}
                type="tel"
                placeholder="081234567890"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3.5 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
