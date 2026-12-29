"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Film, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { CAMERA_FILTER_MAP, isValidCameraFilterId } from "@/lib/camera-filters";
import type { GuestMediaItemDto, GuestQuota } from "@/lib/moments-constants";
import { showConfirmDialog } from "@/lib/swal";

interface MyRollModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: GuestMediaItemDto[];
  quota: GuestQuota;
  onDeleteItem: (item: GuestMediaItemDto) => Promise<void>;
}

export function MyRollModal({
  isOpen,
  onClose,
  items,
  quota,
  onDeleteItem,
}: MyRollModalProps) {
  const [tab, setTab] = useState<"all" | "photo" | "video">("all");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = items.filter((item) =>
    tab === "all" ? true : item.mediaType === tab
  );

  const handleDelete = async (item: GuestMediaItemDto) => {
    const ok = await showConfirmDialog({
      title: "Hapus Hasil Jepretan?",
      text: "File ini akan dihapus permanen dari Google Drive dan jatah kuota Anda akan langsung kembali.",
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      isDestructive: true,
      icon: "warning",
    });
    if (!ok) return;

    setDeletingId(item.id);
    try {
      await onDeleteItem(item);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Rol Saya"
      description="Hanya Anda yang dapat melihat & menghapus foto/video ini. Menghapus item akan mengembalikan kuota Anda."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF8F5] px-3.5 py-2.5 text-xs">
          <span className="font-mono tabular-nums font-semibold text-[#1C1917]">
            Foto: {quota.photosUsed} / {quota.photosLimit}
          </span>
          <span className="font-mono tabular-nums font-semibold text-[#1C1917]">
            Video: {quota.videosUsed} / {quota.videosLimit}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {(
            [
              { id: "all", label: `Semua (${items.length})` },
              { id: "photo", label: `Foto (${quota.photosUsed})` },
              { id: "video", label: `Video (${quota.videosUsed})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[36px] rounded-full px-3.5 text-xs font-semibold transition-colors border ${
                tab === t.id
                  ? "bg-[#1C1917] text-white border-[#1C1917]"
                  : "bg-white text-[#57534E] border-[#E6DFD3] hover:border-[#8C3B2B]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl bg-[#FAF8F5] px-4 py-10 text-center text-xs text-[#57534E]">
            Belum ada hasil di kategori ini. Yuk abadikan momen terbaik!
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {filtered.map((item) => {
              const filterLabel = isValidCameraFilterId(item.filterPreset)
                ? CAMERA_FILTER_MAP[item.filterPreset].label
                : item.filterPreset;

              return (
                <div
                  key={item.id}
                  className="rounded-xl bg-[#FAF8F5] overflow-hidden flex flex-col min-w-0"
                >
                  <div className="aspect-square bg-[#E6DFD3] relative flex items-center justify-center overflow-hidden">
                    {item.mediaType === "video" ? (
                      <div className="flex flex-col items-center gap-1 text-[#57534E]">
                        <Film className="w-6 h-6" aria-hidden="true" />
                        <span className="text-[11px] font-semibold">Video</span>
                      </div>
                    ) : (
                      <Image
                        src={item.previewUrl}
                        alt={item.fileName}
                        fill
                        unoptimized
                        sizes="(max-width: 640px) 50vw, 220px"
                        className="object-cover"
                      />
                    )}
                    <span className="absolute top-1.5 left-1.5 rounded-full bg-[#1C1917]/75 text-white text-[10px] font-medium px-2 py-0.5">
                      {filterLabel}
                    </span>
                  </div>

                  <div className="p-2 flex items-center justify-between gap-1">
                    <span className="text-[11px] font-mono text-[#57534E] truncate">
                      {item.mediaType === "video" ? "VID" : "IMG"}
                    </span>
                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => void handleDelete(item)}
                      className="min-h-[36px] inline-flex items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-[#991B1B] hover:bg-[#FEF2F2] transition-colors disabled:opacity-50"
                      aria-label={`Hapus ${item.fileName}`}
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{deletingId === item.id ? "..." : "Hapus"}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
