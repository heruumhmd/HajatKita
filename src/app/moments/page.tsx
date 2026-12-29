"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Camera, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { DriveStatusPanel } from "@/components/moments/drive-status-panel";
import { HostMediaGrid } from "@/components/moments/host-media-grid";
import { QrStandeeCard } from "@/components/moments/qr-standee-card";
import { useWedding } from "@/context/wedding-context";
import type { HostMomentsSummaryResponse } from "@/lib/moments-constants";
import { getCoupleDisplayName } from "@/lib/partner-helper";
import { showToastError, showToastSuccess } from "@/lib/swal";

export default function MomentsHostPage() {
  const { wedding, currentUser } = useWedding();
  const { coupleTitle } = getCoupleDisplayName(wedding, currentUser);

  const [origin, setOrigin] = useState("http://localhost:3000");
  const [summary, setSummary] = useState<
    (HostMomentsSummaryResponse & { requiresAuth?: boolean }) | null
  >(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
      const params = new URLSearchParams(window.location.search);
      const driveParam = params.get("drive");
      if (driveParam === "connected") {
        showToastSuccess("Google Drive berhasil terhubung!");
        window.history.replaceState({}, "", "/moments");
      } else if (driveParam === "error") {
        const reason = params.get("reason") || "unknown";
        const reasonMessages: Record<string, string> = {
          folder_read_only:
            "Akun Google tersebut tidak memiliki izin tulis (Editor) pada folder Drive tujuan.",
          missing_refresh_token:
            "Google tidak mengembalikan izin akses permanen. Hapus izin lama lalu hubungkan ulang Drive.",
          access_denied: "Izin akses Google Drive dibatalkan.",
          state_mismatch: "Sesi otorisasi tidak cocok. Silakan coba hubungkan ulang Drive.",
          invalid_state: "Permintaan otorisasi tidak lengkap. Silakan coba lagi.",
          connect_failed:
            "Gagal memverifikasi folder Google Drive. Pastikan Google Drive API aktif di Google Cloud Console.",
        };
        showToastError(reasonMessages[reason] || `Gagal menghubungkan Google Drive (${reason}).`);
        window.history.replaceState({}, "", "/moments");
      }
    }
  }, []);

  const loadSummary = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/moments/host/summary", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as HostMomentsSummaryResponse & {
        success?: boolean;
        requiresAuth?: boolean;
      };
      if (data.drive && data.stats) {
        setSummary({
          drive: data.drive,
          stats: data.stats,
          items: Array.isArray(data.items) ? data.items : [],
          requiresAuth: Boolean(data.requiresAuth),
        });
      }
    } catch {
      // Non-fatal UI fallback
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const cameraUrl = `${origin}/camera`;
  const callbackUrl = `${origin}/api/moments/drive/callback`;

  return (
    <div className="space-y-6 min-w-0">
      <PageHeader
        icon={<Camera className="w-4 h-4" />}
        eyebrow="Dokumentasi Hari H"
        title="Momen Tamu & QR Kamera"
        description="Bagikan kode QR di meja resepsi agar tamu bebas memotret dan merekam video berfilter film langsung ke Google Drive acara (maks. 100 foto & 15 video per tamu)."
        accent="champagne"
        actions={
          <button
            type="button"
            onClick={() => void loadSummary()}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-[#F3EFE8] border border-[#D5CBB8] px-4 text-xs sm:text-sm font-semibold text-[#1C1917] transition-colors no-print"
          >
            <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Segarkan Data</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] gap-6 items-start">
        <QrStandeeCard
          coupleTitle={coupleTitle}
          cameraUrl={cameraUrl}
          weddingDate={wedding.weddingDate}
        />

        <div className="space-y-6 min-w-0">
          <DriveStatusPanel
            drive={summary?.drive ?? null}
            isLoading={isLoading}
            onRefresh={() => void loadSummary()}
            callbackUrl={callbackUrl}
          />

          <HostMediaGrid
            stats={summary?.stats ?? { totalPhotos: 0, totalVideos: 0, activeGuests: 0 }}
            items={summary?.items ?? []}
            isLoading={isLoading}
            requiresAuth={Boolean(summary?.requiresAuth)}
            onRefresh={() => void loadSummary()}
          />
        </div>
      </div>
    </div>
  );
}
