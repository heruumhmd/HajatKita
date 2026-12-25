"use client";

import React, { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppSidebar } from "@/components/navigation/app-sidebar";
import { SpotlightTour } from "@/components/modal/spotlight-tour";
import { AuthModal } from "@/components/auth/auth-modal";
import { ProfileModal } from "@/components/profile/profile-modal";
import { CuteAvatarBadge } from "@/components/profile/cute-card-badge";
import { HelpCircle, LogIn, Menu, ShieldAlert } from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { getCoupleDisplayName } from "@/lib/partner-helper";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const {
    wedding,
    currentUser,
    isLoggedIn,
    guestEnteredWorkspace,
    setGuestEnteredWorkspace,
    setIsAuthModalOpen,
    setIsProfileModalOpen,
    setIsTourOpen,
  } = useWedding();

  const isPublicRoute =
    pathname.startsWith("/invitation/") || pathname.startsWith("/registry/");

  const isLandingMode = pathname === "/" && !isLoggedIn && !guestEnteredWorkspace;

  if (isPublicRoute || isLandingMode) {
    return (
      <>
        {children}
        <AuthModal />
        <ProfileModal />
      </>
    );
  }

  const { coupleTitle } = getCoupleDisplayName(wedding, currentUser);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] flex flex-col">
      <AppSidebar
        isMobileOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
        onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
      />

      <div className="flex-1 flex flex-col min-w-0 lg:pl-72 pb-20 lg:pb-10">
        <header className="sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur-sm border-b border-[#E6DFD3] px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="lg:hidden flex h-11 w-11 items-center justify-center rounded-xl text-[#1C1917] hover:bg-[#F3EFE8] transition-colors"
              aria-label="Buka Menu Navigasi"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <span className="font-serif font-bold text-[#1C1917] text-sm sm:text-base truncate">
                {coupleTitle}
              </span>
              {wedding.city ? (
                <span className="text-[#57534E] text-xs hidden sm:inline truncate">
                  · {wedding.city}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsTourOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FBF5E8] hover:bg-[#F5E7C8] text-[#855F22] border border-[#E8CF9A] text-xs font-semibold transition-colors"
              title="Panduan Fitur Halaman Ini"
            >
              <HelpCircle className="w-4 h-4" aria-hidden="true" />
              <span className="hidden xs:inline sm:inline">Panduan</span>
            </button>

            {isLoggedIn && currentUser ? (
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(true)}
                className="flex min-h-[40px] items-center gap-2 pl-1.5 pr-3 py-1 bg-white hover:bg-[#F3EFE8] rounded-full border border-[#D5CBB8] text-xs font-semibold transition-colors shrink-0"
                title="Buka Profil dan Emblem"
              >
                <CuteAvatarBadge cardId={currentUser.avatarCardId} size="xs" />
                <span className="text-[#1C1917] max-w-[90px] sm:max-w-[130px] truncate text-xs">
                  {currentUser.nickname || currentUser.name.split(" ")[0]}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#8C3B2B] hover:bg-[#732F22] text-white text-xs font-semibold transition-colors shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Masuk</span>
              </button>
            )}
          </div>
        </header>

        {!isLoggedIn ? (
          <div className="bg-[#FBF5E8] border-b border-[#E8CF9A] px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6B4B1B] no-print">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldAlert className="w-4 h-4 text-[#855F22] shrink-0" aria-hidden="true" />
              <span className="truncate">
                Mode Tamu: Masuk dengan Google agar seluruh rencana tersimpan permanen di server.
              </span>
            </div>
            <div className="flex items-center gap-4 shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => {
                  setGuestEnteredWorkspace(false);
                  router.push("/");
                }}
                className="text-[#57534E] hover:text-[#1C1917] font-semibold underline text-xs"
              >
                Halaman Utama
              </button>
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className="text-[#8C3B2B] hover:text-[#732F22] font-semibold underline text-xs"
              >
                Masuk Cloud
              </button>
            </div>
          </div>
        ) : null}

        <main className="max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
          {children}
        </main>
      </div>

      <SpotlightTour />
      <AuthModal />
      <ProfileModal />
    </div>
  );
}
