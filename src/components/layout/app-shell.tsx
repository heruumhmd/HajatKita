"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { AppSidebar, ROUTE_LABELS } from "@/components/navigation/app-sidebar";
import { CuteAvatarBadge } from "@/components/profile/cute-card-badge";
import { ChevronRight, HelpCircle, LogIn, Menu, ShieldAlert } from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { getCoupleDisplayName } from "@/lib/partner-helper";

const SpotlightTour = dynamic(
  () => import("@/components/modal/spotlight-tour").then((m) => m.SpotlightTour),
  { ssr: false }
);
const AuthModal = dynamic(
  () => import("@/components/auth/auth-modal").then((m) => m.AuthModal),
  { ssr: false }
);
const ProfileModal = dynamic(
  () => import("@/components/profile/profile-modal").then((m) => m.ProfileModal),
  { ssr: false }
);

const SIDEBAR_STORAGE_KEY = "hajatkita_sidebar_collapsed";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(false);

  const {
    wedding,
    currentUser,
    isLoggedIn,
    isAuthLoading,
    guestEnteredWorkspace,
    setGuestEnteredWorkspace,
    isAuthModalOpen,
    setIsAuthModalOpen,
    isProfileModalOpen,
    setIsProfileModalOpen,
    isTourOpen,
    setIsTourOpen,
  } = useWedding();

  useEffect(() => {
    try {
      setIsDesktopCollapsed(window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true");
    } catch {
      setIsDesktopCollapsed(false);
    }
  }, []);

  const toggleDesktopCollapse = useCallback(() => {
    setIsDesktopCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors in restricted browsing modes
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "b") return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return;
      }
      event.preventDefault();
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        setIsMobileSidebarOpen((prev) => !prev);
      } else {
        toggleDesktopCollapse();
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [toggleDesktopCollapse]);

  const isPublicRoute =
    pathname === "/invitation" ||
    pathname.startsWith("/invitation/") ||
    pathname === "/registry" ||
    pathname.startsWith("/registry/") ||
    pathname === "/camera" ||
    pathname.startsWith("/camera/");

  const isLandingMode = pathname === "/" && !isLoggedIn && !guestEnteredWorkspace;

  if (isPublicRoute || isLandingMode) {
    return (
      <>
        {children}
        {isAuthModalOpen ? <AuthModal /> : null}
        {isProfileModalOpen ? <ProfileModal /> : null}
      </>
    );
  }

  const { coupleTitle } = getCoupleDisplayName(wedding, currentUser);
  const currentRouteLabel = ROUTE_LABELS[pathname];

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] flex flex-col">
      <AppSidebar
        isMobileOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
        onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
        isDesktopCollapsed={isDesktopCollapsed}
        onToggleDesktopCollapse={toggleDesktopCollapse}
      />

      <div
        className={`flex-1 flex flex-col min-w-0 pb-24 md:pb-10 md:pl-[72px] transition-[padding] duration-200 ${
          isDesktopCollapsed ? "lg:pl-[68px]" : "lg:pl-[236px] xl:pl-[248px]"
        }`}
      >
        <header className="sticky top-0 z-30 h-14 bg-[#FAF8F5]/95 backdrop-blur-sm border-b border-[#E6DFD3] px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-3 no-print">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="md:hidden flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#1C1917] hover:bg-[#F3EFE8] transition-colors"
              aria-label="Buka Menu Navigasi"
              aria-expanded={isMobileSidebarOpen}
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 min-w-0">
              <span className="font-bold text-[#1C1917] text-sm sm:text-[15px] truncate">
                {coupleTitle}
              </span>
              {currentRouteLabel && pathname !== "/" ? (
                <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-[#57534E] min-w-0">
                  <ChevronRight className="w-3.5 h-3.5 text-[#78716C] shrink-0" aria-hidden="true" />
                  <span className="font-medium text-[#57534E] truncate">{currentRouteLabel}</span>
                </span>
              ) : wedding.city ? (
                <span className="hidden md:inline-flex items-center gap-1.5 text-[#57534E] text-xs truncate">
                  <span className="text-[#78716C]" aria-hidden="true">·</span>
                  <span className="truncate">{wedding.city}</span>
                </span>
              ) : null}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsTourOpen(true)}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#FBF5E8] hover:bg-[#F5E7C8] text-[#855F22] border border-[#E8CF9A] text-xs font-semibold transition-colors"
              title="Panduan Fitur Halaman Ini"
              aria-label="Panduan Fitur Halaman Ini"
            >
              <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Panduan</span>
            </button>

            {isAuthLoading ? (
              <span
                aria-hidden="true"
                className="inline-block h-11 w-24 rounded-full bg-[#F3EFE8] border border-[#E6DFD3] shrink-0"
              />
            ) : isLoggedIn && currentUser ? (
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(true)}
                className="flex min-h-[44px] items-center gap-2 pl-1.5 pr-3 py-1 bg-white hover:bg-[#F3EFE8] rounded-full border border-[#D5CBB8] text-xs font-semibold transition-colors shrink-0"
                title="Buka Profil dan Emblem"
              >
                <CuteAvatarBadge
                  cardId={currentUser.avatarCardId}
                  name={currentUser.name}
                  role={currentUser.role}
                  size="xs"
                />
                <span className="text-[#1C1917] max-w-[80px] sm:max-w-[130px] truncate text-xs">
                  {currentUser.nickname || currentUser.name.split(" ")[0]}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#8C3B2B] hover:bg-[#732F22] text-white text-xs font-semibold transition-colors shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Masuk</span>
              </button>
            )}
          </div>
        </header>

        {!isLoggedIn && !isAuthLoading ? (
          <div className="bg-[#FBF5E8] border-b border-[#E8CF9A] px-3.5 sm:px-6 lg:px-8 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6B4B1B] no-print">
            <div className="flex items-start sm:items-center gap-2 min-w-0">
              <ShieldAlert className="w-4 h-4 text-[#855F22] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <span className="leading-relaxed min-w-0">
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
                className="min-h-[44px] inline-flex items-center text-[#57534E] hover:text-[#1C1917] font-semibold underline text-xs"
              >
                Halaman Utama
              </button>
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className="min-h-[44px] inline-flex items-center text-[#8C3B2B] hover:text-[#732F22] font-semibold underline text-xs"
              >
                Masuk Cloud
              </button>
            </div>
          </div>
        ) : null}

        <main className="max-w-[1400px] w-full mx-auto px-3.5 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-7 space-y-6 min-w-0">
          {children}
        </main>
      </div>

      {isTourOpen ? <SpotlightTour /> : null}
      {isAuthModalOpen ? <AuthModal /> : null}
      {isProfileModalOpen ? <ProfileModal /> : null}
    </div>
  );
}
