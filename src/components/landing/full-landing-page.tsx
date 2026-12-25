"use client";

import React, { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { BrandMark } from "@/components/ui/brand-mark";
import { EditorialScenarioPreview } from "@/components/landing/editorial-scenario-preview";

const WORKSPACE_MODULES = [
  "Tabungan bersama, anggaran & kalkulator masa depan",
  "Checklist KUA resmi, timeline & rundown hari H",
  "Daftar tamu, kuota 4 pilar, RSVP & registry kado",
  "Sinkronisasi pasangan berbasis versi lintas perangkat",
] as const;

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
      <header className="sticky top-0 z-30 border-b border-[#E6DFD3] bg-[#FAF8F5]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark className="h-7 w-7" />
            <span className="font-serif text-lg font-bold tracking-tight text-[#1C1917] truncate">
              HajatKita
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsAuthModalOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#8C3B2B] px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#732F22] shrink-0"
          >
            Masuk Google
          </button>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-10 pb-12 sm:pt-14 sm:pb-16 lg:pt-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start lg:items-center">
            <div className="lg:col-span-7 min-w-0">
              <p className="inline-flex items-center gap-2 rounded-full border border-[#E8CF9A] bg-[#FBF5E8] px-3.5 py-1 text-xs font-semibold text-[#855F22]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Perencana Pernikahan Kolaboratif Indonesia</span>
              </p>

              <h1 className="mt-5 font-serif text-3xl sm:text-4xl lg:text-5xl font-bold leading-[1.15] tracking-tight text-[#1C1917] min-w-0 break-words">
                Biar rencana menikah lebih terarah, tenang, dan selaras berdua.
              </h1>

              <p className="mt-5 max-w-2xl text-sm sm:text-base leading-relaxed text-[#57534E]">
                Atur target tabungan, pos anggaran, checklist KUA, seserahan, vendor, tamu, dan undangan digital dalam satu ruang kerja yang selalu sinkron di setiap perangkat.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => setIsAuthModalOpen(true)}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#8C3B2B] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#732F22]"
                >
                  <span>Mulai dengan Google</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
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

            <div className="lg:col-span-5 w-full min-w-0 space-y-4">
              <form
                onSubmit={handleJoinSubmit}
                className="rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-editorial-sm"
              >
                <label
                  htmlFor={joinInputId}
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]"
                >
                  <KeyRound className="h-4 w-4 text-[#8C3B2B] shrink-0" aria-hidden="true" />
                  <span>Punya kode undangan dari pasangan?</span>
                </label>
                <div className="mt-3 flex flex-col xs:flex-row gap-2">
                  <input
                    id={joinInputId}
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    placeholder="Contoh: HAJAT-AB12CD"
                    className="min-w-0 min-h-[44px] flex-1 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] px-3 py-2.5 font-mono text-base sm:text-sm uppercase text-[#1C1917] placeholder:text-[#78716C] focus:border-[#8C3B2B] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[#1E3A5F] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#182F4D]"
                  >
                    Gabung
                  </button>
                </div>
              </form>

              <div className="rounded-2xl border border-[#E6DFD3] bg-[#F3EFE8]/70 p-5">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[#855F22]">
                  Tersedia di Dalam Ruang Kerja
                </p>
                <ul className="mt-3 space-y-2.5">
                  {WORKSPACE_MODULES.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1C1917]">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]"
                        aria-hidden="true"
                      />
                      <span className="leading-snug">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <EditorialScenarioPreview />
      </main>

      <footer className="border-t border-[#E6DFD3] bg-[#F3EFE8]/60 py-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 text-xs text-[#57534E]">
          <p>HajatKita — Perencana Pernikahan Kolaboratif Indonesia.</p>
          <p>Seluruh data tersinkronisasi aman melalui autentikasi Google.</p>
        </div>
      </footer>
    </div>
  );
}
