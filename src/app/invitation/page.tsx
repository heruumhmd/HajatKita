"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useWedding } from "@/context/wedding-context";

export default function InvitationIndexPage() {
  const router = useRouter();
  const { wedding, isInitialized } = useWedding();

  useEffect(() => {
    if (!isInitialized) return;
    if (wedding.slug) {
      router.replace(`/invitation/${wedding.slug}`);
    } else {
      router.replace("/account");
    }
  }, [isInitialized, wedding.slug, router]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm text-center text-xs text-slate-600">
        Membuka undangan digital pernikahan...
      </div>
    </div>
  );
}
