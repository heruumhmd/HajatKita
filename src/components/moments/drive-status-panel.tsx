"use client";

import React, { useState } from "react";
import { CheckCircle2, CloudOff, ExternalLink, HardDrive, HelpCircle, Unplug } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useWedding } from "@/context/wedding-context";
import type { DriveConnectionStatusDto } from "@/lib/moments-constants";
import { showConfirmDialog, showToastError, showToastSuccess } from "@/lib/swal";

interface DriveStatusPanelProps {
  drive: DriveConnectionStatusDto | null;
  isLoading: boolean;
  onRefresh: () => void;
  callbackUrl: string;
}

export function DriveStatusPanel({
  drive,
  isLoading,
  onRefresh,
  callbackUrl,
}: DriveStatusPanelProps) {
  const { isLoggedIn, setIsAuthModalOpen } = useWedding();
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  const handleDisconnect = async () => {
    const ok = await showConfirmDialog({
      title: "Putuskan Google Drive?",
      text: "File yang sudah tersimpan di Google Drive tidak akan terhapus, tetapi tamu tidak bisa mengunggah foto baru sampai dihubungkan kembali.",
      confirmButtonText: "Ya, Putuskan",
      cancelButtonText: "Batal",
      isDestructive: true,
      icon: "warning",
    });
    if (!ok) return;
    setIsDisconnecting(true);
    try {
      const res = await fetch("/api/moments/drive/disconnect", { method: "POST" });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        showToastError(data.message || "Gagal memutuskan Google Drive.");
        return;
      }
      showToastSuccess("Koneksi Google Drive berhasil diputuskan.");
      onRefresh();
    } catch {
      showToastError("Terjadi gangguan jaringan saat memutuskan Drive.");
    } finally {
      setIsDisconnecting(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E6DFD3] p-5 sm:p-6 space-y-4 min-w-0">
      <div className="flex items-start justify-between gap-3 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EDF2F7] text-[#1E3A5F]">
            <HardDrive className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="font-serif text-lg font-bold text-[#1C1917] leading-tight">
              Penyimpanan Google Drive
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              Seluruh foto &amp; video tamu otomatis masuk ke folder ini.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsGuideOpen(true)}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F3EFE8] hover:text-[#1C1917] transition-colors shrink-0"
          aria-label="Panduan koneksi Google Drive"
          title="Panduan koneksi Google Drive"
        >
          <HelpCircle className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {isLoading ? (
        <div className="rounded-xl bg-[#FAF8F5] px-4 py-3 text-xs text-[#57534E]">
          Memeriksa status koneksi Google Drive...
        </div>
      ) : drive?.connected ? (
        <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#166534]">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {drive.source === "test"
                ? "Mode Uji Lokal Aktif"
                : "Google Drive Terhubung & Siap Menerima Unggahan"}
            </span>
          </div>
          {drive.connectedEmail ? (
            <p className="text-xs text-[#166534]/90 break-all">Akun: {drive.connectedEmail}</p>
          ) : null}
          {drive.folderName ? (
            <p className="text-xs text-[#166534]/90 break-words">Folder: {drive.folderName}</p>
          ) : null}
        </div>
      ) : (
        <div className="rounded-xl bg-[#FEF3C7] border border-[#FCD34D] px-4 py-3 flex items-start gap-2.5">
          <CloudOff className="w-4 h-4 text-[#92400E] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs text-[#92400E] leading-relaxed">
            {drive?.needsReconnect
              ? "Google Drive sebelumnya terhubung di domain/environment lain. Klik Hubungkan Google Drive satu kali di domain ini agar unggahan & pratinjau aktif."
              : "Google Drive belum terhubung. Klik tombol di bawah satu kali agar seluruh hasil jepretan tamu langsung masuk ke folder Anda."}
          </p>
        </div>
      )}

      {drive?.folderId ? (
        <div className="rounded-xl bg-[#FAF8F5] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
              Folder Tujuan
            </p>
            <p className="text-xs font-mono text-[#1C1917] break-all mt-0.5">{drive.folderId}</p>
          </div>
          <a
            href={drive.folderUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-white hover:bg-[#F3EFE8] border border-[#D5CBB8] px-3.5 text-xs font-semibold text-[#1E3A5F] transition-colors shrink-0"
          >
            <span>Buka Folder</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </a>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2.5 no-print">
        {isLoggedIn ? (
          <a
            href="/api/moments/drive/connect"
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A5F] hover:bg-[#162C49] text-white text-xs sm:text-sm font-semibold px-4 transition-colors"
          >
            <HardDrive className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{drive?.connected ? "Hubungkan Ulang Drive" : "Hubungkan Google Drive"}</span>
          </a>
        ) : (
          <button
            type="button"
            onClick={() => {
              showToastSuccess("Masuk dengan Google terlebih dahulu untuk menghubungkan Google Drive.");
              setIsAuthModalOpen(true);
            }}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A5F] hover:bg-[#162C49] text-white text-xs sm:text-sm font-semibold px-4 transition-colors"
          >
            <HardDrive className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{drive?.connected ? "Hubungkan Ulang Drive" : "Hubungkan Google Drive"}</span>
          </button>
        )}

        {drive?.connected && drive.source === "db" ? (
          <button
            type="button"
            disabled={isDisconnecting}
            onClick={handleDisconnect}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-[#FEF2F2] border border-[#E6DFD3] hover:border-[#FECACA] text-[#57534E] hover:text-[#991B1B] text-xs sm:text-sm font-semibold px-4 transition-colors disabled:opacity-60"
          >
            <Unplug className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isDisconnecting ? "Memutuskan..." : "Putuskan"}</span>
          </button>
        ) : null}
      </div>

      <Modal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        title="Panduan Koneksi Google Drive"
        description="Hanya perlu dilakukan sekali oleh pemilik folder Google Drive."
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-3 text-xs sm:text-sm text-[#57534E] leading-relaxed">
          <ol className="list-decimal pl-5 space-y-2">
            <li>
              Pastikan <strong className="text-[#1C1917]">Google Drive API</strong> sudah diaktifkan di Google Cloud Console project Anda.
            </li>
            <li>
              Tambahkan URL redirect berikut ke daftar <strong className="text-[#1C1917]">Authorized redirect URIs</strong> pada kredensial OAuth:
              <code className="block mt-1.5 rounded-lg bg-[#FAF8F5] border border-[#E6DFD3] px-3 py-2 text-[11px] font-mono text-[#1C1917] break-all">
                {callbackUrl}
              </code>
            </li>
            <li>
              Login ke HajatKita, lalu klik tombol <strong className="text-[#1C1917]">Hubungkan Google Drive</strong> dengan akun pemilik folder tujuan.
            </li>
            <li>
              Token akses disimpan terenkripsi AES-256-GCM di server dan tidak pernah dibagikan ke perangkat tamu.
            </li>
          </ol>
        </div>
      </Modal>
    </div>
  );
}
