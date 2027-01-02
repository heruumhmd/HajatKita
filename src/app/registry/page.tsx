"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useWedding } from "@/context/wedding-context";

export default function RegistryIndexPage() {
  const router = useRouter();
  const { wedding, isInitialized } = useWedding();

  useEffect(() => {
    if (!isInitialized) return;
    if (wedding.slug) {
      router.replace(`/registry/${wedding.slug}`);
    } else {
      router.replace("/account");
    }
  }, [isInitialized, wedding.slug, router]);

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-4">
      <div className="p-6 bg-white rounded-2xl border border-[#E6DFD3] shadow-editorial-sm text-center text-xs text-[#57534E]">
        Membuka daftar kado pernikahan...
      </div>
    </div>
  );
}
