"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  MapPin,
  GitFork,
  Wallet,
  Users,
  Gem,
  Gift,
  User,
  X,
  FileCheck2,
  HeartHandshake,
  ShieldCheck,
  Home,
  Heart,
  Menu,
  Activity,
  LogOut,
  LogIn,
  TrendingUp,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { BrandMark } from "@/components/ui/brand-mark";
import { CuteAvatarBadge } from "@/components/profile/cute-card-badge";
import { useWedding } from "@/context/wedding-context";
import { showConfirmDialog, showToastSuccess } from "@/lib/swal";
import { getEffectivePartner, getCoupleDisplayName } from "@/lib/partner-helper";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  badge?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Utama",
    items: [
      { label: "Dashboard", href: "/", icon: LayoutDashboard },
      { label: "Peta Persiapan", href: "/timeline", icon: MapPin },
      { label: "Alur Pernikahan", href: "/rundown", icon: GitFork },
    ],
  },
  {
    title: "Keuangan",
    items: [
      { label: "Budget Pernikahan", href: "/budget", icon: Wallet },
      { label: "Tabungan Masa Depan", href: "/savings", icon: TrendingUp, badge: "Life Goals" },
    ],
  },
  {
    title: "Persiapan & Hari H",
    items: [
      { label: "Tamu & Hadiah", href: "/guests", icon: Users },
      { label: "Akad & Resepsi", href: "/ceremony", icon: Gem },
      { label: "Seserahan", href: "/seserahan", icon: Gift },
      { label: "Barang Pasca-Nikah", href: "/post-wedding", icon: Home },
      { label: "Administrasi KUA", href: "/administration", icon: FileCheck2 },
      { label: "Proteksi Vendor", href: "/vendors", icon: ShieldCheck },
    ],
  },
  {
    title: "Kolaborasi & Akun",
    items: [
      { label: "Pojok Bicara", href: "/alignment", icon: HeartHandshake, badge: "Penting" },
      { label: "Riwayat Aktivitas", href: "/activity", icon: Activity },
      { label: "Akun & Pasangan", href: "/account", icon: User },
    ],
  },
];

const MOBILE_BOTTOM_TABS = [
  { label: "Beranda", href: "/", icon: LayoutDashboard },
  { label: "Budget", href: "/budget", icon: Wallet },
  { label: "Tabungan", href: "/savings", icon: TrendingUp },
  { label: "Tamu", href: "/guests", icon: Users },
] as const;

interface AppSidebarProps {
  isMobileOpen: boolean;
  onClose: () => void;
  onOpenMobileMenu: () => void;
  isDesktopCollapsed: boolean;
  onToggleDesktopCollapse: () => void;
}

export function AppSidebar({
  isMobileOpen,
  onClose,
  onOpenMobileMenu,
  isDesktopCollapsed,
  onToggleDesktopCollapse,
}: AppSidebarProps) {
  const pathname = usePathname();
  const { wedding, currentUser, logout, setIsAuthModalOpen } = useWedding();

  useEffect(() => {
    if (!isMobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileOpen, onClose]);

  const handleLogout = async () => {
    const isConfirmed = await showConfirmDialog({
      title: "Keluar dari Akun?",
      text: "Apakah Anda yakin ingin keluar? Seluruh rencana Anda tetap tersimpan aman di database cloud.",
      confirmButtonText: "Ya, Keluar",
      cancelButtonText: "Batal",
      isDestructive: true,
      icon: "warning",
    });
    if (!isConfirmed) return;
    showToastSuccess("Sedang keluar dari akun...");
    await logout();
  };

  const effectivePartner = React.useMemo(() => {
    return getEffectivePartner(wedding, currentUser);
  }, [wedding, currentUser]);

  const { coupleTitle: coupleDisplay } = getCoupleDisplayName(wedding, currentUser);

  const renderGroupedLinks = (closeOnClick: boolean, compact = false) => (
    <div className={compact ? "space-y-2" : "space-y-4"}>
      {NAV_GROUPS.map((group, groupIdx) => (
        <div key={group.title} className={compact ? "flex flex-col items-center gap-1" : "space-y-1"}>
          {compact ? (
            groupIdx > 0 ? <div className="w-6 h-px bg-[#E6DFD3] my-1" aria-hidden="true" /> : null
          ) : (
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-widest text-[#78716C]">
              {group.title}
            </p>
          )}
          {group.items.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            const isAccountLink = item.href === "/account";
            const effectiveBadge = isAccountLink
              ? wedding.isPartnerConnected
                ? "Terhubung"
                : undefined
              : item.badge;

            if (compact) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeOnClick ? onClose : undefined}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                    isActive
                      ? "bg-[#8C3B2B] text-white"
                      : "text-[#57534E] hover:bg-[#F3EFE8] hover:text-[#1C1917]"
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={closeOnClick ? onClose : undefined}
                aria-current={isActive ? "page" : undefined}
                className={`group flex min-h-[40px] items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  isActive
                    ? "bg-[#8C3B2B] text-white"
                    : "text-[#57534E] hover:bg-[#F3EFE8] hover:text-[#1C1917]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-colors ${
                      isActive ? "text-white" : "text-[#78716C] group-hover:text-[#8C3B2B]"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </div>
                {effectiveBadge ? (
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full font-semibold shrink-0 leading-none ${
                      isActive
                        ? "bg-white/20 text-white"
                        : isAccountLink && wedding.isPartnerConnected
                        ? "bg-[#ECFDF5] text-[#166534]"
                        : "bg-[#FBF5E8] text-[#855F22]"
                    }`}
                  >
                    {effectiveBadge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );

  const renderDuoCard = () => (
    <div className="p-3 bg-[#FAF8F5] border border-[#E6DFD3] rounded-2xl space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
          Ruang Bersama
        </span>
        <span className="text-[11px] bg-white text-[#57534E] px-2 py-0.5 rounded-md border border-[#E6DFD3] font-mono font-semibold tabular-nums">
          {wedding.inviteCode}
        </span>
      </div>

      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex -space-x-1.5 shrink-0">
          <CuteAvatarBadge cardId={currentUser?.avatarCardId || "cat-prince"} size="xs" />
          <CuteAvatarBadge
            cardId={
              effectivePartner?.avatarCardId ||
              (currentUser?.role === "GROOM" ? "cat-princess" : "cat-prince")
            }
            size="xs"
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1 min-w-0">
            <p className="text-xs font-bold text-[#1C1917] truncate">{coupleDisplay}</p>
            {wedding.isPartnerConnected ? (
              <Heart className="h-3 w-3 text-[#8C3B2B] fill-[#8C3B2B] shrink-0" aria-hidden="true" />
            ) : null}
          </div>
          {wedding.isPartnerConnected ? (
            <p className="text-[11px] font-semibold text-[#166534] truncate">Saling Terhubung</p>
          ) : (
            <p className="text-[11px] text-[#57534E] truncate">Belum Tersinkron</p>
          )}
        </div>
      </div>

      {currentUser ? (
        <button
          type="button"
          onClick={handleLogout}
          className="w-full min-h-[40px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white hover:bg-[#FEF2F2] border border-[#E6DFD3] hover:border-[#FECACA] text-[#57534E] hover:text-[#991B1B] text-xs font-semibold transition-colors"
          title="Keluar dari sesi akun ini"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Keluar Akun</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setIsAuthModalOpen(true)}
          className="w-full min-h-[40px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white text-xs font-semibold transition-colors"
          title="Masuk ke Akun Anda"
        >
          <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Masuk Akun</span>
        </button>
      )}
    </div>
  );

  return (
    <>
      {/* Drawer Backdrop for Mobile & Tablet Expand Overlay */}
      {isMobileOpen ? (
        <div
          data-nav-chrome="drawer-backdrop"
          className="fixed inset-0 z-50 bg-[#1C1917]/45 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      ) : null}

      {/* Mobile & Tablet Slide-Over Grouped Drawer (< lg) */}
      <aside
        data-nav-chrome="mobile-drawer"
        aria-label="Menu navigasi lengkap"
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[86vw] bg-white border-r border-[#E6DFD3] flex flex-col transition-transform duration-200 ease-out lg:hidden ${
          isMobileOpen ? "translate-x-0 shadow-editorial-lg" : "-translate-x-full pointer-events-none"
        }`}
      >
        <div className="px-4 py-3.5 border-b border-[#E6DFD3] flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2.5 min-w-0" onClick={onClose}>
            <BrandMark className="h-7 w-7" />
            <div className="min-w-0">
              <span className="font-serif font-bold text-[#1C1917] text-base tracking-tight block leading-tight">
                HajatKita
              </span>
              <span className="text-[11px] text-[#57534E] block truncate">
                Biar Nikah Lebih Terarah
              </span>
            </div>
          </Link>

          <button
            type="button"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE8] transition-colors"
            onClick={onClose}
            aria-label="Tutup Menu"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">{renderGroupedLinks(true, false)}</nav>

        <div className="p-3.5 border-t border-[#E6DFD3] pb-safe">{renderDuoCard()}</div>
      </aside>

      {/* Tier 2 — Tablet Portrait Icon Rail (768px – 1023px) */}
      <aside
        data-nav-chrome="tablet-rail"
        aria-label="Navigasi tablet"
        className="hidden md:flex lg:hidden fixed inset-y-0 left-0 z-40 w-[72px] flex-col items-center bg-white border-r border-[#E6DFD3] py-3 gap-2"
      >
        <Link
          href="/"
          title="HajatKita — Beranda"
          aria-label="HajatKita Beranda"
          className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-[#F3EFE8] transition-colors shrink-0"
        >
          <BrandMark className="h-7 w-7" />
        </Link>

        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Perluas menu navigasi"
          aria-expanded={isMobileOpen}
          title="Perluas Menu"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E6DFD3] bg-[#FAF8F5] text-[#57534E] hover:bg-[#F3EFE8] hover:text-[#1C1917] transition-colors shrink-0"
        >
          <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
        </button>

        <nav className="flex-1 overflow-y-auto w-full px-1 py-2 scrollbar-none">
          {renderGroupedLinks(false, true)}
        </nav>

        <Link
          href="/account"
          title="Akun & Pasangan"
          aria-label="Akun dan Pasangan"
          className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[#F3EFE8] transition-colors shrink-0"
        >
          <CuteAvatarBadge cardId={currentUser?.avatarCardId || "cat-prince"} size="xs" />
        </Link>
      </aside>

      {/* Tier 3 — Laptop & Desktop Collapsible Sidebar (>= 1024px) */}
      <aside
        data-nav-chrome="desktop-sidebar"
        aria-label="Navigasi utama"
        className={`hidden lg:flex fixed inset-y-0 left-0 z-40 flex-col bg-white border-r border-[#E6DFD3] transition-[width] duration-200 ${
          isDesktopCollapsed ? "w-[72px] items-center" : "w-60 xl:w-64"
        }`}
      >
        <div
          className={`border-b border-[#E6DFD3] flex items-center shrink-0 ${
            isDesktopCollapsed
              ? "flex-col gap-2 py-3 px-2 w-full"
              : "px-4 py-3.5 justify-between gap-2"
          }`}
        >
          <Link
            href="/"
            className={`flex items-center gap-2.5 min-w-0 ${
              isDesktopCollapsed ? "justify-center h-11 w-11 rounded-xl hover:bg-[#F3EFE8]" : ""
            }`}
            title={isDesktopCollapsed ? "HajatKita — Beranda" : undefined}
          >
            <BrandMark className="h-7 w-7" />
            {!isDesktopCollapsed ? (
              <div className="min-w-0">
                <span className="font-serif font-bold text-[#1C1917] text-base tracking-tight block leading-tight">
                  HajatKita
                </span>
                <span className="text-[11px] text-[#57534E] block truncate">
                  Biar Nikah Lebih Terarah
                </span>
              </div>
            ) : null}
          </Link>

          <button
            type="button"
            onClick={onToggleDesktopCollapse}
            aria-label={isDesktopCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            aria-expanded={!isDesktopCollapsed}
            title={isDesktopCollapsed ? "Perluas sidebar (Ctrl+B)" : "Ciutkan sidebar (Ctrl+B)"}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F3EFE8] hover:text-[#1C1917] transition-colors"
          >
            {isDesktopCollapsed ? (
              <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        <nav
          className={`flex-1 overflow-y-auto scrollbar-none ${
            isDesktopCollapsed ? "w-full px-1 py-3" : "px-3 py-4"
          }`}
        >
          {renderGroupedLinks(false, isDesktopCollapsed)}
        </nav>

        <div
          className={`border-t border-[#E6DFD3] shrink-0 ${
            isDesktopCollapsed ? "py-3 px-2 flex flex-col items-center gap-2 w-full" : "p-3.5"
          }`}
        >
          {isDesktopCollapsed ? (
            <Link
              href="/account"
              title="Akun & Pasangan"
              aria-label="Akun dan Pasangan"
              className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[#F3EFE8] transition-colors"
            >
              <CuteAvatarBadge cardId={currentUser?.avatarCardId || "cat-prince"} size="xs" />
            </Link>
          ) : (
            renderDuoCard()
          )}
        </div>
      </aside>

      {/* Tier 1 — Mobile Bottom Quick-Access Bar (< md) */}
      <nav
        data-nav-chrome="bottom-bar"
        aria-label="Navigasi utama mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-sm border-t border-[#E6DFD3] flex items-center justify-around px-1 pt-1 pb-safe shadow-editorial-md"
      >
        {MOBILE_BOTTOM_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex flex-col items-center justify-center min-h-[52px] min-w-[48px] flex-1 py-1 px-1 rounded-xl text-[11px] transition-colors ${
                isActive
                  ? "text-[#8C3B2B] font-bold"
                  : "text-[#57534E] hover:text-[#1C1917] font-medium"
              }`}
            >
              <Icon className="h-5 w-5 mb-0.5" aria-hidden="true" />
              <span className="truncate max-w-full">{tab.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka Menu Lengkap"
          aria-expanded={isMobileOpen}
          className="flex flex-col items-center justify-center min-h-[52px] min-w-[48px] flex-1 py-1 px-1 rounded-xl text-[11px] font-medium text-[#57534E] hover:text-[#1C1917] transition-colors"
        >
          <Menu className="h-5 w-5 mb-0.5" aria-hidden="true" />
          <span>Menu</span>
        </button>
      </nav>
    </>
  );
}
