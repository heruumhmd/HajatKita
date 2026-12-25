"use client";

import React, { useEffect } from "react";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import { logger } from "@/lib/logger";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error("HajatKita global error boundary triggered", {
      digest: error.digest,
    });
  }, [error]);

  return (
    <html lang="id">
      <body className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-4 font-sans antialiased text-[#1C1917]">
        <div className="max-w-md w-full bg-white rounded-2xl p-6 sm:p-8 border border-[#E6DFD3] shadow-editorial-md text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-800">
            <AlertTriangle className="w-7 h-7" aria-hidden="true" />
          </div>

          <h1 className="font-serif text-xl font-bold text-[#1C1917] tracking-tight mb-2">
            Pemulihan Sistem HajatKita
          </h1>

          <p className="text-sm text-[#57534E] mb-6 leading-relaxed">
            Terjadi masalah pada modul utama aplikasi. Data tersimpan Anda tetap aman di server.
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#8C3B2B] text-white font-semibold text-sm hover:bg-[#732F22] transition-colors"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Muat Ulang
            </button>

            <button
              type="button"
              onClick={() => {
                window.location.href = "/";
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-[#D5CBB8] bg-white text-[#1C1917] font-semibold text-sm hover:bg-[#F3EFE8] transition-colors"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              Beranda
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
