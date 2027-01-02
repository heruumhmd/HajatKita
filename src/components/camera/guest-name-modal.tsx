"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/ui/modal";

interface GuestNameModalProps {
  isOpen: boolean;
  initialName: string | null;
  onClose: () => void;
  onSave: (name: string | null) => Promise<boolean>;
}

export function GuestNameModal({
  isOpen,
  initialName,
  onClose,
  onSave,
}: GuestNameModalProps) {
  const [name, setName] = useState(initialName || "");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) setName(initialName || "");
  }, [isOpen, initialName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const ok = await onSave(name.trim() || null);
      if (ok) onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Nama Tamu (Opsional)"
      description="Nama Anda akan disematkan pada nama file di Google Drive agar pengantin mudah mengenali hasil jepretan."
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="guest-camera-name"
            className="block text-xs font-semibold text-[#1C1917]"
          >
            Nama Panggilan
          </label>
          <input
            id="guest-camera-name"
            type="text"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Budi / Keluarga Rina"
            className="w-full min-h-[44px] rounded-xl border border-[#D5CBB8] bg-white px-3.5 text-base sm:text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#8C3B2B] focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[#D5CBB8] bg-white hover:bg-[#F3EFE8] px-4 text-xs sm:text-sm font-semibold text-[#1C1917] transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="min-h-[44px] rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] px-4 text-xs sm:text-sm font-semibold text-white transition-colors disabled:opacity-60"
          >
            {isSaving ? "Menyimpan..." : "Simpan Nama"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
