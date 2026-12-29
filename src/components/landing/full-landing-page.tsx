"use client";

import React, { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { BrandMark } from "@/components/ui/brand-mark";
import { EditorialScenarioPreview } from "@/components/landing/editorial-scenario-preview";

const QUICK_STEPS = [
  { num: "01", title: "Buat profil & tanggal", desc: "Isi nama mempelai, lokasi, dan target anggaran bersama." },
  { num: "02", title: "Ajak pasangan masuk", desc: "Bagikan kode undangan agar data selalu sinkron dua arah." },
  { num: "03", title: "Kelola tamu & hari H", desc: "Kirim undangan digital, pantau RSVP, dan cetak rundown." },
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
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[#1C1917] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#292524]"
                  >
                    Gabung
                  </button>
                </div>
              </form>

              <div className="rounded-2xl bg-[#F3EFE8]/85 p-5">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[#855F22]">
                  Cara Mulai dalam 3 Langkah
                </p>
                <ol className="mt-3.5 space-y-3">
                  {QUICK_STEPS.map((step) => (
                    <li key={step.num} className="flex items-start gap-3">
                      <span className="font-mono text-xs font-bold text-[#8C3B2B] mt-0.5 shrink-0 tabular-nums">
                        {step.num}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-[#1C1917] leading-snug">
                          {step.title}
                        </p>
                        <p className="text-xs text-[#57534E] leading-relaxed mt-0.5">
                          {step.desc}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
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
