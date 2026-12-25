"use client";

import React, { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { EditorialScenarioPreview } from "@/components/landing/editorial-scenario-preview";

export function FullLandingPage() {
  const router = useRouter();
  const { setGuestEnteredWorkspace, setIsAuthModalOpen } = useWedding();
  const [joinCode, setJoinCode] = useState("");
  const joinInputId = useId();

  const handleEnterGuest = () => {
    setGuestEnteredWorkspace(true);
    router.push("/");
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) return;
    setGuestEnteredWorkspace(true);
    router.push(`/account?join=${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917]">
      <header className="border-b border-[#E6DFD3] bg-[#FAF8F5]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center gap-2.5">
            <svg
              viewBox="0 0 28 28"
              className="h-7 w-7 text-[#8C3B2B]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <rect x="4" y="4" width="20" height="20" rx="6" />
              <path d="M14 8.5 19.5 14 14 19.5 8.5 14 14 8.5Z" />
              <circle cx="14" cy="14" r="1.6" fill="currentColor" stroke="none" />
            </svg>
            <span className="font-serif text-lg font-bold tracking-tight text-[#1C1917]">
              HajatKita
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsAuthModalOpen(true)}
            className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#8C3B2B] px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#732F22]"
          >
            Masuk Google
          </button>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pt-14 pb-12 sm:pt-20 sm:pb-16">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#E8CF9A] bg-[#FBF5E8] px-3.5 py-1 text-xs font-semibold text-[#855F22]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Perencana Pernikahan Kolaboratif Indonesia
            </p>

            <h1 className="mt-5 font-serif text-3xl sm:text-5xl font-bold leading-[1.15] tracking-tight text-[#1C1917]">
              Biar rencana menikah lebih terarah, tenang, dan selaras berdua.
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#57534E]">
              Atur target tabungan, pos anggaran, checklist KUA, seserahan, vendor, tamu, dan undangan digital dalam satu ruang kerja yang selalu sinkron di setiap perangkat.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#8C3B2B] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#732F22]"
              >
                <span>Mulai dengan Google</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={handleEnterGuest}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#D5CBB8] bg-white px-6 py-3 text-sm font-semibold text-[#1C1917] transition-colors hover:bg-[#F3EFE8]"
              >
                Coba Mode Tamu
              </button>
            </div>
          </div>

          <form
            onSubmit={handleJoinSubmit}
            className="mt-10 max-w-md rounded-2xl border border-[#E6DFD3] bg-white p-4 shadow-editorial-sm"
          >
            <label
              htmlFor={joinInputId}
              className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]"
            >
              <KeyRound className="h-3.5 w-3.5 text-[#8C3B2B]" aria-hidden="true" />
              Punya kode undangan dari pasangan?
            </label>
            <div className="mt-2.5 flex gap-2">
              <input
                id={joinInputId}
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="Contoh: HAJAT-AB12CD"
                className="min-w-0 flex-1 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] px-3 py-2.5 font-mono text-base sm:text-sm uppercase text-[#1C1917] placeholder:text-[#78716C] focus:border-[#8C3B2B] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[#1E3A5F] px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#182F4D]"
              >
                Gabung
              </button>
            </div>
          </form>
        </section>

        <EditorialScenarioPreview />
      </main>

      <footer className="border-t border-[#E6DFD3] bg-[#F3EFE8]/60 py-8">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 text-xs text-[#57534E]">
          <p>HajatKita — Perencana Pernikahan Kolaboratif Indonesia.</p>
          <p>Seluruh data tersinkronisasi aman melalui autentikasi Google.</p>
        </div>
      </footer>
    </div>
  );
}
