import Link from "next/link";
import { Home } from "lucide-react";
import { BrandMark } from "@/components/ui/brand-mark";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] flex items-center justify-center p-4">
      <div className="max-w-md w-full rounded-2xl border border-[#E6DFD3] bg-white p-8 shadow-editorial-sm text-center space-y-5">
        <div className="flex justify-center">
          <BrandMark className="h-10 w-10" />
        </div>
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#855F22]">
            Halaman Tidak Ditemukan
          </p>
          <h1 className="font-serif text-3xl font-bold text-[#1C1917]">404</h1>
          <p className="text-sm text-[#57534E] leading-relaxed">
            Halaman yang Anda cari tidak tersedia atau tautan telah berubah.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] px-5 py-2.5 text-sm font-semibold text-white transition-colors"
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </Link>
      </div>
    </div>
  );
}
