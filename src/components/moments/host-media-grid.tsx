"use client";

import React, { useState } from "react";
import { ExternalLink, Film, Image as ImageIcon, Trash2, Users } from "lucide-react";
import { MediaThumbnail } from "@/components/moments/media-thumbnail";
import {
  CAMERA_FILTER_MAP,
  getNextVisibleCount,
  isValidCameraFilterId,
} from "@/lib/camera-filters";
import type { GuestMediaItemDto } from "@/lib/moments-constants";
import { showConfirmDialog, showToastError, showToastSuccess } from "@/lib/swal";
import { safeUrl } from "@/lib/utils";

const HOST_GRID_BATCH_SIZE = 18;

interface HostMediaGridProps {
  stats: {
    totalPhotos: number;
    totalVideos: number;
    activeGuests: number;
  };
  items: GuestMediaItemDto[];
  isLoading: boolean;
  requiresAuth?: boolean;
  onRefresh: () => void;
}

export function HostMediaGrid({
  stats,
  items,
  isLoading,
  requiresAuth = false,
  onRefresh,
}: HostMediaGridProps) {
  const [visibleCount, setVisibleCount] = useState(HOST_GRID_BATCH_SIZE);
  const visibleItems = items.slice(0, visibleCount);
  const remainingCount = items.length - visibleItems.length;
  const handleDelete = async (item: GuestMediaItemDto) => {
    const confirmed = await showConfirmDialog({
      title: "Hapus Media Ini?",
      text: `File "${item.fileName}" akan ikut dihapus dari Google Drive.`,
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      isDestructive: true,
      icon: "warning",
    });
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/moments/media/${item.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        showToastError(data.message || "Gagal menghapus media (pastikan Anda sudah login).");
        return;
      }
      showToastSuccess("Media berhasil dihapus dari Google Drive.");
      onRefresh();
    } catch {
      showToastError("Gangguan jaringan saat menghapus media.");
    }
  };

  return (
    <div className="space-y-4 min-w-0">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-[#E6DFD3] px-4 py-3.5 flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-[#F8ECE9] text-[#8C3B2B] flex items-center justify-center shrink-0">
            <ImageIcon className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
              Total Foto
            </p>
            <p className="text-xl font-bold font-mono tabular-nums text-[#1C1917]">
              {stats.totalPhotos}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E6DFD3] px-4 py-3.5 flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-[#EDF2F7] text-[#1E3A5F] flex items-center justify-center shrink-0">
            <Film className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
              Total Video
            </p>
            <p className="text-xl font-bold font-mono tabular-nums text-[#1C1917]">
              {stats.totalVideos}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E6DFD3] px-4 py-3.5 flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-[#FBF5E8] text-[#855F22] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
              Tamu Aktif
            </p>
            <p className="text-xl font-bold font-mono tabular-nums text-[#1C1917]">
              {stats.activeGuests}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#E6DFD3] p-5 sm:p-6 space-y-4 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-bold text-[#1C1917]">
            Kiriman Terbaru Tamu
          </h2>
          <span className="text-xs font-medium text-[#57534E] tabular-nums">
            {items.length > visibleItems.length
              ? `Menampilkan ${visibleItems.length} dari ${items.length} file`
              : `${items.length} file ditampilkan`}
          </span>
        </div>

        {isLoading ? (
          <div className="rounded-xl bg-[#FAF8F5] px-4 py-8 text-center text-xs text-[#57534E]">
            Memuat kiriman tamu...
          </div>
        ) : requiresAuth ? (
          <div className="rounded-xl bg-[#FAF8F5] px-4 py-10 text-center space-y-1.5">
            <p className="text-sm font-semibold text-[#1C1917]">
              Masuk untuk melihat &amp; mengelola kiriman tamu
            </p>
            <p className="text-xs text-[#57534E]">
              Demi privasi acara, pratinjau file dan tombol hapus hanya terbuka bagi host yang sudah login dengan Google.
            </p>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl bg-[#FAF8F5] px-4 py-10 text-center space-y-1.5">
            <p className="text-sm font-semibold text-[#1C1917]">
              Belum ada foto atau video masuk
            </p>
            <p className="text-xs text-[#57534E]">
              Bagikan QR Standee di meja resepsi agar tamu mulai mengabadikan momen terbaik.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {visibleItems.map((item) => {
                const filterLabel = isValidCameraFilterId(item.filterPreset)
                  ? CAMERA_FILTER_MAP[item.filterPreset].label
                  : item.filterPreset;

                return (
                  <article
                    key={item.id}
                    style={{ contentVisibility: "auto", containIntrinsicSize: "auto 240px" }}
                    className="rounded-xl bg-[#FAF8F5] overflow-hidden flex flex-col min-w-0"
                  >
                  <div className="aspect-[4/3] bg-[#E6DFD3] relative overflow-hidden flex items-center justify-center">
                    <MediaThumbnail
                      src={item.previewUrl}
                      alt={item.fileName}
                      mediaType={item.mediaType}
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                    <span className="absolute top-2 left-2 rounded-full bg-[#1C1917]/75 text-white text-[11px] font-medium px-2.5 py-0.5">
                      {filterLabel}
                    </span>
                  </div>

                  <div className="p-3 space-y-2 flex-1 flex flex-col justify-between min-w-0">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#1C1917] truncate">
                        {item.guestName || "Tamu Undangan"}
                      </p>
                      <p className="text-[11px] font-mono text-[#57534E] truncate mt-0.5">
                        {item.fileName}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      {safeUrl(item.driveWebViewLink) ? (
                        <a
                          href={safeUrl(item.driveWebViewLink)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A5F] hover:underline"
                        >
                          <span>Drive</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="text-[11px] text-[#57534E]">Tersimpan</span>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-[#57534E] hover:bg-[#FEF2F2] hover:text-[#991B1B] transition-colors"
                        aria-label={`Hapus ${item.fileName}`}
                        title="Hapus dari Google Drive"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
            </div>
            {remainingCount > 0 ? (
              <button
                type="button"
                onClick={() =>
                  setVisibleCount((prev) =>
                    getNextVisibleCount(prev, items.length, HOST_GRID_BATCH_SIZE)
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
    </div>
  );
}
