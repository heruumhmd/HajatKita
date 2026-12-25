"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, RefreshCw, Home, ChevronDown, ChevronUp, ShieldCheck } from "lucide-react";
import { logger } from "@/lib/logger";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [showDetails, setShowDetails] = useState(false);
  const isProd = process.env.NODE_ENV === "production";

  useEffect(() => {
    logger.error("HajatKita client error boundary triggered", {
      digest: error.digest,
      message: isProd ? undefined : error.message,
    });
  }, [error, isProd]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4 bg-[#FAF8F5]">
      <div className="max-w-md w-full bg-white rounded-2xl p-6 sm:p-8 border border-[#E6DFD3] shadow-editorial-md text-center">
        <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-red-700">
          <AlertCircle className="w-7 h-7" aria-hidden="true" />
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 mb-3">
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          Data Anda Tetap Aman
        </span>

        <h1 className="font-serif text-xl font-bold text-[#1C1917] tracking-tight mb-2">
          Terjadi Kendala Sementara
        </h1>

        <p className="text-sm text-[#57534E] mb-6 leading-relaxed">
          Tampilan mengalami gangguan sesaat. Seluruh rencana pernikahan Anda tetap tersimpan dengan aman.
        </p>

        <div className="flex flex-col sm:flex-row gap-2.5 justify-center mb-4">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-sm transition-colors"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Coba Lagi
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

        {error.digest || !isProd ? (
          <div className="pt-3 border-t border-[#E6DFD3] text-left">
            <button
              type="button"
              onClick={() => setShowDetails((prev) => !prev)}
              className="w-full flex items-center justify-between text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
            >
              <span>Detail Teknis</span>
              {showDetails ? (
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            {showDetails ? (
              <pre className="mt-2 p-3 rounded-lg bg-[#FAF8F5] border border-[#E6DFD3] text-[11px] font-mono text-[#57534E] overflow-x-auto whitespace-pre-wrap">
                {error.digest ? `Digest: ${error.digest}\n` : ""}
                {!isProd ? error.message : "Silakan hubungi pengelola dengan kode digest di atas."}
              </pre>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
