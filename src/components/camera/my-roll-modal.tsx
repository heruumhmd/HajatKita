"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { MediaThumbnail } from "@/components/moments/media-thumbnail";
import { Modal } from "@/components/ui/modal";
import {
  CAMERA_FILTER_MAP,
  getNextVisibleCount,
  isValidCameraFilterId,
} from "@/lib/camera-filters";
import type { GuestMediaItemDto, GuestQuota } from "@/lib/moments-constants";
import { showConfirmDialog } from "@/lib/swal";

const ROLL_BATCH_SIZE = 18;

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
  const [visibleCount, setVisibleCount] = useState(ROLL_BATCH_SIZE);

  useEffect(() => {
    setVisibleCount(ROLL_BATCH_SIZE);
  }, [tab, isOpen]);

  const filtered = useMemo(
    () => items.filter((item) => (tab === "all" ? true : item.mediaType === tab)),
    [items, tab]
  );

  if (!isOpen) return null;

  const visibleItems = filtered.slice(0, visibleCount);
  const remainingCount = filtered.length - visibleItems.length;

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

        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter kategori media">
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
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`min-h-[44px] rounded-full px-4 text-xs font-semibold tabular-nums transition-colors ${
                tab === t.id
                  ? "bg-[#1C1917] text-white"
                  : "bg-[#F3EFE8] text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl bg-[#FAF8F5] px-4 py-10 text-center text-xs text-[#57534E]">
            Belum ada foto atau video di kategori ini.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {visibleItems.map((item) => {
                const filterLabel = isValidCameraFilterId(item.filterPreset)
                  ? CAMERA_FILTER_MAP[item.filterPreset].label
                  : item.filterPreset;

                return (
                  <div
                    key={item.id}
                    data-roll-card="true"
                    style={{ contentVisibility: "auto", containIntrinsicSize: "auto 180px" }}
                    className="rounded-xl bg-[#FAF8F5] overflow-hidden flex flex-col min-w-0"
                  >
                    <div className="aspect-square bg-[#E6DFD3] relative flex items-center justify-center overflow-hidden">
                      <MediaThumbnail
                        src={item.previewUrl}
                        alt={item.fileName}
                        mediaType={item.mediaType}
                        sizes="(max-width: 640px) 50vw, 220px"
                      />
                      <span className="absolute top-1.5 left-1.5 rounded-full bg-[#1C1917]/80 text-white text-[11px] font-medium px-2 py-0.5">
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
                        className="min-h-[44px] inline-flex items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] transition-colors disabled:opacity-50"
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

            {remainingCount > 0 ? (
              <button
                type="button"
                onClick={() =>
                  setVisibleCount((prev) =>
                    getNextVisibleCount(prev, filtered.length, ROLL_BATCH_SIZE)
                  )
                }
                className="w-full min-h-[44px] rounded-xl border border-[#D5CBB8] bg-white hover:bg-[#F3EFE8] text-xs font-semibold text-[#1C1917] tabular-nums transition-colors"
              >
                Muat Lebih Banyak (sisa {remainingCount})
              </button>
            ) : null}
          </div>
        )}
      </div>
    </Modal>
  );
}
