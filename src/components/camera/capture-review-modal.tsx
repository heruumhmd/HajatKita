"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { CloudUpload, RotateCcw } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { CAMERA_FILTERS, type CameraFilterId } from "@/lib/camera-filters";
import type { MediaType } from "@/lib/moments-constants";

export interface PendingCapture {
  mediaType: MediaType;
  blob: Blob;
  previewUrl: string;
  mimeType: string;
  filterPreset: CameraFilterId;
  allowRefilter: boolean;
}

interface CaptureReviewModalProps {
  capture: PendingCapture | null;
  isUploading: boolean;
  uploadProgress: number;
  uploadError: string | null;
  onDiscard: () => void;
  onSave: (capture: PendingCapture) => Promise<void>;
  onRefilterPhoto: (filterId: CameraFilterId) => Promise<void>;
}

export function CaptureReviewModal({
  capture,
  isUploading,
  uploadProgress,
  uploadError,
  onDiscard,
  onSave,
  onRefilterPhoto,
}: CaptureReviewModalProps) {
  const [selectedFilter, setSelectedFilter] = useState<CameraFilterId>("asli");
  const [isRefiltering, setIsRefiltering] = useState(false);

  useEffect(() => {
    if (capture) {
      setSelectedFilter(capture.filterPreset);
    }
  }, [capture]);

  const handleFilterClick = async (id: CameraFilterId) => {
    if (!capture || !capture.allowRefilter || isUploading) return;
    setSelectedFilter(id);
    setIsRefiltering(true);
    try {
      await onRefilterPhoto(id);
    } finally {
      setIsRefiltering(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(capture)}
      onClose={isUploading ? () => undefined : onDiscard}
      title={capture?.mediaType === "video" ? "Pratinjau Video" : "Pratinjau Foto"}
      description="Pastikan hasilnya sudah bagus sebelum disimpan ke Google Drive acara."
      maxWidthClass="max-w-lg"
    >
      {capture ? (
        <div className="space-y-4">
          <div className="rounded-xl overflow-hidden bg-[#141210] aspect-[4/3] relative flex items-center justify-center">
            {capture.mediaType === "video" ? (
              <video
                src={capture.previewUrl}
                controls
                playsInline
                className="w-full h-full object-contain"
              />
            ) : (
              <Image
                src={capture.previewUrl}
                alt="Pratinjau hasil jepretan"
                fill
                unoptimized
                sizes="(max-width: 640px) 100vw, 512px"
                className={`object-contain transition-opacity ${
                  isRefiltering ? "opacity-60" : "opacity-100"
                }`}
              />
            )}
          </div>

          {capture.allowRefilter && capture.mediaType === "photo" ? (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                Ganti Filter Sebelum Simpan
              </p>
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1">
                {CAMERA_FILTERS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={isUploading || isRefiltering}
                    onClick={() => void handleFilterClick(preset.id)}
                    className={`min-h-[36px] shrink-0 rounded-full px-3 text-[11px] font-semibold border transition-colors ${
                      selectedFilter === preset.id
                        ? "bg-[#1C1917] text-white border-[#1C1917]"
                        : "bg-[#FAF8F5] text-[#1C1917] border-[#D5CBB8] hover:border-[#8C3B2B]"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {uploadError ? (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-xs text-[#991B1B]"
            >
              {uploadError}
            </div>
          ) : null}

          {isUploading ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-[#57534E]">
                <span>Mengunggah ke Google Drive...</span>
                <span className="font-mono tabular-nums">{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#E6DFD3] overflow-hidden">
                <div
                  className="h-full bg-[#8C3B2B] transition-[width] duration-150"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={isUploading}
              onClick={onDiscard}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#D5CBB8] bg-white hover:bg-[#F3EFE8] px-4 text-xs sm:text-sm font-semibold text-[#1C1917] transition-colors disabled:opacity-50"
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Ulangi / Buang</span>
            </button>
            <button
              type="button"
              disabled={isUploading || isRefiltering}
              onClick={() => void onSave(capture)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] px-4 text-xs sm:text-sm font-semibold text-white transition-colors disabled:opacity-60"
            >
              <CloudUpload className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {uploadError ? "Coba Unggah Lagi" : "Simpan ke Google Drive"}
              </span>
            </button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
