"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { encode } from "uqr";
import { Copy, Download, ExternalLink, Printer } from "lucide-react";
import { showToastError, showToastSuccess } from "@/lib/swal";
import { copyTextToClipboard, formatDateIndo } from "@/lib/utils";

interface QrStandeeCardProps {
  coupleTitle: string;
  cameraUrl: string;
  weddingDate?: string;
}

export function QrStandeeCard({ coupleTitle, cameraUrl, weddingDate }: QrStandeeCardProps) {
  const qrData = useMemo(() => {
    if (!cameraUrl) return null;
    return encode(cameraUrl, { ecc: "H", border: 2 });
  }, [cameraUrl]);

  const qrPath = useMemo(() => {
    if (!qrData) return "";
    const parts: string[] = [];
    const matrix = qrData.data;
    for (let r = 0; r < matrix.length; r++) {
      const row = matrix[r];
      for (let c = 0; c < row.length; c++) {
        if (row[c]) {
          parts.push(`M${c},${r}h1v1h-1z`);
        }
      }
    }
    return parts.join("");
  }, [qrData]);

  const formattedDate = weddingDate ? formatDateIndo(weddingDate) : "";

  const handleCopy = async () => {
    if (!cameraUrl) return;
    const ok = await copyTextToClipboard(cameraUrl);
    if (ok) {
      showToastSuccess("Tautan kamera tamu berhasil disalin.");
    } else {
      showToastError("Tidak dapat menyalin tautan secara otomatis.");
    }
  };

  const handleDownloadPng = () => {
    if (!qrData || !cameraUrl) return;
    try {
      const width = 1200;
      const height = 1600;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.fillStyle = "#FAF8F5";
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = "#C29B52";
      ctx.lineWidth = 6;
      ctx.strokeRect(56, 56, width - 112, height - 112);
      ctx.strokeStyle = "#E6DFD3";
      ctx.lineWidth = 2;
      ctx.strokeRect(76, 76, width - 152, height - 152);

      ctx.fillStyle = "#8C3B2B";
      ctx.font = "700 28px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("MOMEN TAMU • KAMERA TAMU", width / 2, 190);

      // Dynamically fit couple title so long names never clip mid-word
      const displayTitle = coupleTitle.trim() || "Pernikahan Kita";
      let titleSize = 66;
      ctx.fillStyle = "#1C1917";
      ctx.font = `700 ${titleSize}px Georgia, serif`;
      while (titleSize > 34 && ctx.measureText(displayTitle).width > width - 220) {
        titleSize -= 4;
        ctx.font = `700 ${titleSize}px Georgia, serif`;
      }
      ctx.fillText(displayTitle, width / 2, 290);

      if (formattedDate && formattedDate !== "-") {
        ctx.fillStyle = "#57534E";
        ctx.font = "500 30px sans-serif";
        ctx.fillText(formattedDate, width / 2, 348);
      }

      const qrBoxSize = 680;
      const qrBoxX = (width - qrBoxSize) / 2;
      const qrBoxY = 430;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);
      ctx.strokeStyle = "#E6DFD3";
      ctx.lineWidth = 3;
      ctx.strokeRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);

      const matrix = qrData.data;
      const cells = matrix.length;
      const qrDrawSize = 590;
      const cellSize = qrDrawSize / cells;
      const startX = qrBoxX + (qrBoxSize - qrDrawSize) / 2;
      const startY = qrBoxY + (qrBoxSize - qrDrawSize) / 2;

      ctx.fillStyle = "#1C1917";
      for (let r = 0; r < cells; r++) {
        for (let c = 0; c < cells; c++) {
          if (matrix[r][c]) {
            ctx.fillRect(
              Math.floor(startX + c * cellSize),
              Math.floor(startY + r * cellSize),
              Math.ceil(cellSize),
              Math.ceil(cellSize)
            );
          }
        }
      }

      ctx.fillStyle = "#1C1917";
      ctx.font = "700 38px Georgia, serif";
      ctx.fillText("Abadikan Momen dari Sudut Pandang Anda", width / 2, 1210);

      ctx.fillStyle = "#57534E";
      ctx.font = "400 28px sans-serif";
      ctx.fillText("Pindai QR untuk membuka kamera langsung tanpa instal aplikasi.", width / 2, 1272);
      ctx.fillText("Pilih filter film favorit dan simpan langsung ke album acara.", width / 2, 1318);

      ctx.fillStyle = "#855F22";
      ctx.font = "700 26px monospace";
      ctx.fillText("Maks. 100 Foto  •  15 Video per Tamu", width / 2, 1405);

      ctx.fillStyle = "#78716C";
      ctx.font = "400 22px monospace";
      ctx.fillText(cameraUrl, width / 2, 1480);

      canvas.toBlob((blob) => {
        if (!blob) {
          showToastError("Gagal membuat file PNG QR Standee.");
          return;
        }
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.download = "QR-Standee-Momen-Tamu-HajatKita.png";
        link.href = blobUrl;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
        showToastSuccess("QR Standee PNG berhasil diunduh.");
      }, "image/png");
    } catch {
      showToastError("Gagal membuat file PNG QR Standee.");
    }
  };

  const cells = qrData?.data.length ?? 0;

  return (
    <div className="bg-white rounded-2xl border border-[#C29B52] p-5 sm:p-7 flex flex-col items-center text-center space-y-5 min-w-0">
      <div className="space-y-1.5 max-w-md min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8C3B2B]">
          Standee Meja Resepsi
        </p>
        <h2 className="font-serif text-2xl font-bold text-[#1C1917] break-words">
          {coupleTitle}
        </h2>
        {formattedDate && formattedDate !== "-" ? (
          <p className="text-xs font-medium text-[#57534E]">{formattedDate}</p>
        ) : null}
        <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
          Pindai kode QR ini untuk memotret atau merekam video berfilter film langsung ke album acara tanpa perlu login.
        </p>
      </div>

      <div className="w-full max-w-[260px] aspect-square bg-[#FAF8F5] rounded-2xl p-4 flex items-center justify-center">
        {qrData && cells > 0 ? (
          <svg
            viewBox={`0 0 ${cells} ${cells}`}
            className="w-full h-full"
            role="img"
            aria-label={`Kode QR menuju halaman kamera tamu ${cameraUrl}`}
          >
            <rect width={cells} height={cells} fill="#FAF8F5" />
            <path d={qrPath} fill="#1C1917" />
          </svg>
        ) : (
          <div className="text-xs text-[#57534E]" aria-busy="true">
            Menyiapkan kode QR...
          </div>
        )}
      </div>

      <div className="space-y-1 w-full max-w-sm min-w-0">
        <p className="text-xs font-semibold text-[#855F22] bg-[#FBF5E8] rounded-full px-3.5 py-1 inline-flex items-center justify-center tabular-nums">
          Kuota per tamu: 100 Foto &amp; 15 Video
        </p>
        {cameraUrl ? (
          <p className="text-[11px] font-mono text-[#57534E] break-all pt-1">{cameraUrl}</p>
        ) : null}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-md no-print">
        <button
          type="button"
          disabled={!qrData}
          onClick={handleDownloadPng}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white text-xs sm:text-sm font-semibold px-4 transition-colors disabled:opacity-60"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Unduh PNG Standee</span>
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE8] border border-[#D5CBB8] text-[#1C1917] text-xs sm:text-sm font-semibold px-4 transition-colors"
        >
          <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Cetak Standee</span>
        </button>

        <button
          type="button"
          disabled={!cameraUrl}
          onClick={() => void handleCopy()}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-[#F3EFE8] border border-[#E6DFD3] text-[#1C1917] text-xs sm:text-sm font-semibold px-4 transition-colors disabled:opacity-60"
        >
          <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Salin Link</span>
        </button>

        <Link
          href="/camera"
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#EDF2F7] hover:bg-[#DCE6F1] text-[#1E3A5F] text-xs sm:text-sm font-semibold px-4 transition-colors"
        >
          <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Buka Kamera Tamu</span>
        </Link>
      </div>
    </div>
  );
}
