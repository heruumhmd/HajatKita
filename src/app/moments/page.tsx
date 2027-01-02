"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Camera, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { DriveStatusPanel } from "@/components/moments/drive-status-panel";
import { HostMediaGrid } from "@/components/moments/host-media-grid";
import { QrStandeeCard } from "@/components/moments/qr-standee-card";
import { useWedding } from "@/context/wedding-context";
import type { HostMomentsSummaryResponse } from "@/lib/moments-constants";
import { getCoupleDisplayName } from "@/lib/partner-helper";
import { showToastError, showToastSuccess } from "@/lib/swal";

const DRIVE_REASON_MESSAGES: Record<string, string> = {
  folder_read_only:
    "Akun Google tersebut tidak memiliki izin tulis (Editor) pada folder Drive tujuan.",
  missing_refresh_token:
    "Google tidak mengembalikan izin akses permanen. Hapus izin lama lalu hubungkan ulang Drive.",
  access_denied: "Izin akses Google Drive dibatalkan.",
  state_mismatch: "Sesi otorisasi tidak cocok. Silakan coba hubungkan ulang Drive.",
  invalid_state: "Permintaan otorisasi tidak lengkap. Silakan coba lagi.",
  forbidden_host: "Akun Anda tidak terdaftar sebagai pengelola Google Drive untuk acara ini.",
  connect_failed:
    "Gagal memverifikasi folder Google Drive. Pastikan Google Drive API aktif di Google Cloud Console.",
};

export default function MomentsHostPage() {
  const { wedding, currentUser } = useWedding();
  const { coupleTitle } = getCoupleDisplayName(wedding, currentUser);

  const [origin, setOrigin] = useState("");
  const [summary, setSummary] = useState<
    (HostMomentsSummaryResponse & { requiresAuth?: boolean }) | null
  >(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
      const params = new URLSearchParams(window.location.search);
      const driveParam = params.get("drive");
      if (driveParam === "connected") {
        showToastSuccess("Google Drive berhasil terhubung.");
        window.history.replaceState({}, "", "/moments");
      } else if (driveParam === "error") {
        const reason = params.get("reason") || "connect_failed";
        showToastError(
          DRIVE_REASON_MESSAGES[reason] ||
            "Gagal menghubungkan Google Drive. Silakan coba kembali."
        );
        window.history.replaceState({}, "", "/moments");
      }
    }
  }, []);

  const loadSummary = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/moments/host/summary", { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as
        | (HostMomentsSummaryResponse & {
            success?: boolean;
            requiresAuth?: boolean;
            message?: string;
          })
        | null;
      if (!res.ok) {
        setLoadError(
          data?.message || "Gagal memuat data Momen Tamu. Periksa koneksi lalu coba muat ulang."
        );
        return;
      }
      if (data?.drive && data?.stats) {
        setSummary({
          drive: data.drive,
          stats: data.stats,
          items: Array.isArray(data.items) ? data.items : [],
          requiresAuth: Boolean(data.requiresAuth),
        });
      }
    } catch {
      setLoadError("Tidak dapat terhubung ke server untuk memuat status Momen Tamu.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const cameraUrl = origin ? `${origin}/camera` : "";
  const callbackUrl = origin ? `${origin}/api/moments/drive/callback` : "/api/moments/drive/callback";

  return (
    <div className="space-y-6 min-w-0">
      <div className="no-print">
        <PageHeader
          icon={<Camera className="w-4 h-4" />}
          eyebrow="Dokumentasi Hari H"
          title="Momen Tamu & QR Kamera"
          description="Bagikan kode QR di meja resepsi agar tamu dapat memotret dan merekam video berfilter film langsung ke Google Drive acara (maks. 100 foto & 15 video per tamu)."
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
      </div>

      {loadError ? (
        <div
          role="alert"
          className="no-print rounded-2xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#991B1B]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadSummary()}
            className="min-h-[44px] shrink-0 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#FECACA] px-4 text-xs font-semibold text-[#991B1B] transition-colors"
          >
            Coba Lagi
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] gap-6 items-start">
        <QrStandeeCard
          coupleTitle={coupleTitle}
          cameraUrl={cameraUrl}
          weddingDate={wedding.weddingDate}
        />

        <div className="space-y-6 min-w-0 no-print">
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
