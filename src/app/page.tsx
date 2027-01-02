"use client";

import React from "react";
import { CountdownCard } from "@/components/dashboard/countdown-card";
import { PartnerBanner } from "@/components/dashboard/partner-banner";
import { SavingDonutCard } from "@/components/dashboard/saving-donut-card";
import { FinancialGuardBanner } from "@/components/dashboard/financial-guard-banner";
import { QuickChecklist } from "@/components/dashboard/quick-checklist";
import { ActivityFeed } from "@/components/dashboard/activity-feed";
import { FullLandingPage } from "@/components/landing/full-landing-page";
import { Gift, Home, Users, ArrowRight, CheckCircle2, PlusCircle, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useWedding } from "@/context/wedding-context";
import { formatShortRupiah } from "@/lib/utils";

export default function DashboardPage() {
  const {
    seserahan,
    postWedding,
    guests,
    checklist,
    budgetCategories,
    wedding,
    lifeGoals,
    isLoggedIn,
    isHydratingWorkspace,
    guestEnteredWorkspace,
    setGuestEnteredWorkspace,
  } = useWedding();

  if (!isLoggedIn && !guestEnteredWorkspace) {
    return <FullLandingPage />;
  }

  const purchasedSeserahan = seserahan.filter((i) => i.isPurchased).length;
  const acquiredPostWedding = postWedding.filter((i) => i.isAcquired).length;
  const confirmedGuests = guests.filter((g) => g.rsvpStatus === "CONFIRMED_ATTENDING").length;
  const totalLifeSavings = lifeGoals.reduce((acc, g) => acc + g.currentAmount, 0);

  const isProfileEmpty = !wedding.groomName || !wedding.brideName;
  const onboardingSteps = [
    {
      label: "Lengkapi Profil & Tanggal",
      href: "/account",
      done: Boolean(wedding.groomName && wedding.brideName && wedding.weddingDate),
    },
    {
      label: "Hubungkan Ruang Pasangan",
      href: "/account",
      done: Boolean(wedding.isPartnerConnected),
    },
    {
      label: "Atur Budget & Pos Pertama",
      href: "/budget",
      done: (wedding.targetBudget || 0) > 0 || budgetCategories.length > 0,
    },
    {
      label: "Mulai Daftar Tamu / KUA",
      href: "/guests",
      done: guests.length > 0 || checklist.length > 0,
    },
  ];
  const completedOnboarding = onboardingSteps.filter((s) => s.done).length;
  const onboardingPct = Math.round((completedOnboarding / onboardingSteps.length) * 100);

  return (
    <div className="space-y-6 min-w-0">
      {!isHydratingWorkspace && completedOnboarding < onboardingSteps.length ? (
        <section
          aria-label="Langkah Awal Persiapan"
          className="p-4 sm:p-5 bg-white rounded-2xl border border-[#E6DFD3] shadow-editorial-sm space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-bold text-[#1C1917] text-sm sm:text-base">
                  Langkah Awal Persiapan
                </h2>
                <span className="text-[11px] font-semibold font-mono tabular-nums text-[#855F22] bg-[#FBF5E8] px-2.5 py-0.5 rounded-full">
                  {completedOnboarding}/{onboardingSteps.length} selesai
                </span>
              </div>
              <p className="text-xs text-[#57534E] leading-relaxed">
                Ikuti urutan singkat ini agar seluruh modul HajatKita siap dipakai berdua.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
              {!isLoggedIn && isProfileEmpty ? (
                <button
                  type="button"
                  onClick={() => setGuestEnteredWorkspace(false)}
                  className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F3EFE8] border border-[#D5CBB8] text-[#1C1917] font-semibold text-xs transition-colors"
                >
                  <span>Buka Landing</span>
                </button>
              ) : null}
              {isProfileEmpty ? (
                <Link
                  href="/account"
                  className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors"
                >
                  <PlusCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Atur Profil</span>
                </Link>
              ) : null}
            </div>
          </div>

          <div className="w-full h-1.5 bg-[#F3EFE8] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#8C3B2B] rounded-full transition-[width] duration-300"
              style={{ width: `${onboardingPct}%` }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
            {onboardingSteps.map((step, idx) => (
              <Link
                key={step.label}
                href={step.href}
                className={`flex items-center gap-2.5 p-3 rounded-xl text-xs transition-colors ${
                  step.done
                    ? "bg-[#ECFDF5] text-[#166534]"
                    : "bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#1C1917]"
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold font-mono ${
                    step.done
                      ? "bg-[#166534] text-white"
                      : "bg-[#F3EFE8] text-[#8C3B2B]"
                  }`}
                  aria-hidden="true"
                >
                  {step.done ? <CheckCircle2 className="w-3.5 h-3.5" /> : idx + 1}
                </span>
                <span className={`font-semibold leading-snug ${step.done ? "line-through opacity-80" : ""}`}>
                  {step.label}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <div id="tour-countdown">
        <CountdownCard />
      </div>

      <div id="tour-duo">
        <PartnerBanner />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div id="tour-savings" className="xl:col-span-7 min-w-0 flex flex-col">
          <div className="flex-1 flex flex-col [&>*]:flex-1">
            <SavingDonutCard />
          </div>
        </div>
        <div id="tour-guard" className="xl:col-span-5 min-w-0 flex flex-col">
          <div className="flex-1 flex flex-col [&>*]:flex-1">
            <FinancialGuardBanner />
          </div>
        </div>
      </div>

      <div id="tour-quickstats" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Link
          href="/savings"
          className="bg-white rounded-2xl p-5 border border-[#E6DFD3] hover:border-[#D5CBB8] shadow-editorial-sm transition-colors flex flex-col justify-between min-w-0"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] flex items-center justify-center text-[#166534] shrink-0">
              <TrendingUp className="w-5 h-5" aria-hidden="true" />
            </div>
            <span className="text-[11px] font-semibold text-[#166534] bg-[#ECFDF5] px-2.5 py-1 rounded-full tabular-nums truncate">
              {formatShortRupiah(totalLifeSavings)}
            </span>
          </div>
          <div>
            <h2 className="font-bold text-[#1C1917] text-sm">Tabungan Masa Depan</h2>
            <p className="text-xs text-[#57534E] mt-0.5">DP KPR, kendaraan, haji, dan anak</p>
          </div>
          <div className="mt-4 pt-3 border-t border-[#E6DFD3] flex items-center justify-between text-xs font-semibold text-[#166534] tabular-nums">
            <span>Buka Target Masa Depan ({lifeGoals.length})</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </div>
        </Link>

        <Link
          href="/seserahan"
          className="bg-white rounded-2xl p-5 border border-[#E6DFD3] hover:border-[#D5CBB8] shadow-editorial-sm transition-colors flex flex-col justify-between min-w-0"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="w-10 h-10 rounded-xl bg-[#F8ECE9] flex items-center justify-center text-[#8C3B2B] shrink-0">
              <Gift className="w-5 h-5" aria-hidden="true" />
            </div>
            <span className="text-[11px] font-semibold text-[#8C3B2B] bg-[#F8ECE9] px-2.5 py-1 rounded-full tabular-nums shrink-0">
              {purchasedSeserahan}/{seserahan.length} Terbeli
            </span>
          </div>
          <div>
            <h2 className="font-bold text-[#1C1917] text-sm">Seserahan &amp; Hantaran</h2>
            <p className="text-xs text-[#57534E] mt-0.5">Merk, estimasi harga, dan kotak</p>
          </div>
          <div className="mt-4 pt-3 border-t border-[#E6DFD3] flex items-center justify-between text-xs font-semibold text-[#8C3B2B]">
            <span>Buka Katalog Box</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </div>
        </Link>

        <Link
          href="/post-wedding"
          className="bg-white rounded-2xl p-5 border border-[#E6DFD3] hover:border-[#D5CBB8] shadow-editorial-sm transition-colors flex flex-col justify-between min-w-0"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="w-10 h-10 rounded-xl bg-[#FBF5E8] flex items-center justify-center text-[#855F22] shrink-0">
              <Home className="w-5 h-5" aria-hidden="true" />
            </div>
            <span className="text-[11px] font-semibold text-[#855F22] bg-[#FBF5E8] px-2.5 py-1 rounded-full tabular-nums shrink-0">
              {acquiredPostWedding}/{postWedding.length} Ada
            </span>
          </div>
          <div>
            <h2 className="font-bold text-[#1C1917] text-sm">Barang Pasca-Nikah</h2>
            <p className="text-xs text-[#57534E] mt-0.5">Perabotan dan registry kado</p>
          </div>
          <div className="mt-4 pt-3 border-t border-[#E6DFD3] flex items-center justify-between text-xs font-semibold text-[#855F22]">
            <span>Lihat Wishlist Rumah</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </div>
        </Link>

        <Link
          href="/guests"
          className="bg-white rounded-2xl p-5 border border-[#E6DFD3] hover:border-[#D5CBB8] shadow-editorial-sm transition-colors flex flex-col justify-between min-w-0"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="w-10 h-10 rounded-xl bg-[#EDF2F7] flex items-center justify-center text-[#1E3A5F] shrink-0">
              <Users className="w-5 h-5" aria-hidden="true" />
            </div>
            <span className="text-[11px] font-semibold text-[#1E3A5F] bg-[#EDF2F7] px-2.5 py-1 rounded-full tabular-nums shrink-0">
              {confirmedGuests}/{guests.length} Hadir
            </span>
          </div>
          <div>
            <h2 className="font-bold text-[#1C1917] text-sm">Tamu &amp; Buku Amplop</h2>
            <p className="text-xs text-[#57534E] mt-0.5">Kuota 4 pilar dan undangan WA</p>
          </div>
          <div className="mt-4 pt-3 border-t border-[#E6DFD3] flex items-center justify-between text-xs font-semibold text-[#1E3A5F]">
            <span>Kelola Tamu Undangan</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </div>
        </Link>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div id="tour-checklist" className="xl:col-span-7 min-w-0">
          <QuickChecklist />
        </div>
        <div className="xl:col-span-5 min-w-0">
          <ActivityFeed />
        </div>
      </div>
    </div>
  );
}
