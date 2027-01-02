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
  Camera,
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

export const NAV_GROUPS: NavGroup[] = [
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
      { label: "Tabungan Masa Depan", href: "/savings", icon: TrendingUp },
    ],
  },
  {
    title: "Persiapan & Hari H",
    items: [
      { label: "Tamu & Hadiah", href: "/guests", icon: Users },
      { label: "Momen Tamu", href: "/moments", icon: Camera },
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

export const ROUTE_LABELS: Record<string, string> = Object.fromEntries(
  NAV_GROUPS.flatMap((group) => group.items.map((item) => [item.href, item.label]))
);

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
    const prevFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus();
    };
  }, [isMobileOpen, onClose]);

  const handleLogout = async () => {
    const isConfirmed = await showConfirmDialog({
      title: "Keluar dari Akun?",
      text: "Apakah Anda yakin ingin keluar? Seluruh rencana Anda tetap tersimpan aman di akun Anda.",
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

  const renderGroupedLinks = (
    closeOnClick: boolean,
    compact = false,
    variant: "desktop" | "drawer" = "desktop"
  ) => {
    const isDrawer = variant === "drawer";
    return (
      <div className={compact ? "space-y-1" : isDrawer ? "space-y-3.5" : "space-y-1.5"}>
        {NAV_GROUPS.map((group, groupIdx) => (
          <div
            key={group.title}
            className={
              compact
                ? "flex flex-col items-center gap-1"
                : isDrawer
                ? "space-y-1"
                : "space-y-0.5"
            }
          >
            {compact ? (
              groupIdx > 0 ? (
                <div className="w-6 h-px bg-[#E6DFD3] my-1" aria-hidden="true" />
              ) : null
            ) : (
              <p
                className={`px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#78716C] ${
                  isDrawer ? "pb-1" : groupIdx > 0 ? "pt-1.5 pb-0.5" : "pb-0.5"
                }`}
              >
                {group.title}
              </p>
            )}
            {group.items.map((item) => {
              const isActive = pathname === item.href;
              const Icon = item.icon;
              const isAccountLink = item.href === "/account";
              const effectiveBadge = isAccountLink
                ? wedding.isPartnerConnected
                  ? "Aktif"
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
                    className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                      isActive
                        ? "bg-[#8C3B2B] text-white"
                        : "text-[#57534E] hover:bg-[#F3EFE8] hover:text-[#1C1917]"
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </Link>
                );
              }

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeOnClick ? onClose : undefined}
                  aria-current={isActive ? "page" : undefined}
                  className={`group flex items-center justify-between gap-2 px-2.5 rounded-lg font-medium transition-colors ${
                    isDrawer ? "min-h-[44px] py-2 text-xs" : "min-h-[31px] py-1 text-[13px]"
                  } ${
                    isActive
                      ? "bg-[#8C3B2B] text-white font-semibold"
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
                      className={`text-[11px] px-1.5 py-0.5 rounded-md font-semibold shrink-0 leading-none ${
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
  };

  const renderDesktopFooter = () => (
    <div className="flex items-center gap-2.5 min-w-0">
      <Link
        href="/account"
        className="flex items-center gap-2.5 min-w-0 flex-1 rounded-lg p-1 -m-1 hover:bg-[#F3EFE8] transition-colors"
        title="Buka Akun & Pasangan"
      >
        <div className="flex -space-x-1.5 shrink-0">
          <CuteAvatarBadge
            cardId={
              currentUser?.avatarCardId ||
              (currentUser?.role === "BRIDE" ? "champagne-melati" : "soga-kawung")
            }
            name={currentUser?.name}
            role={currentUser?.role}
            size="xs"
          />
          <CuteAvatarBadge
            cardId={
              effectivePartner?.avatarCardId ||
              (currentUser?.role === "BRIDE" ? "soga-kawung" : "champagne-melati")
            }
            name={effectivePartner?.name}
            role={effectivePartner?.role}
            size="xs"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 min-w-0">
            <p className="text-xs font-semibold text-[#1C1917] truncate">{coupleDisplay}</p>
            {wedding.isPartnerConnected ? (
              <Heart
                className="h-3 w-3 text-[#8C3B2B] fill-[#8C3B2B] shrink-0"
                aria-hidden="true"
              />
            ) : null}
          </div>
          <p className="text-[11px] font-mono text-[#57534E] whitespace-nowrap truncate tabular-nums">
            {wedding.inviteCode || "—"}
          </p>
        </div>
      </Link>

      {currentUser ? (
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Keluar Akun"
          title="Keluar Akun"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#57534E] hover:bg-[#FEF2F2] hover:text-[#991B1B] transition-colors"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setIsAuthModalOpen(true)}
          aria-label="Masuk Akun"
          title="Masuk Akun"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#8C3B2B] hover:bg-[#732F22] text-white transition-colors"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );

  const renderDrawerFooter = () => (
    <div className="p-3 bg-[#FAF8F5] rounded-xl space-y-2.5">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E] whitespace-nowrap">
          Ruang Bersama
        </span>
        <span className="text-[11px] bg-white text-[#57534E] px-2 py-0.5 rounded-md font-mono font-semibold whitespace-nowrap tabular-nums">
          {wedding.inviteCode || "—"}
        </span>
      </div>

      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex -space-x-1.5 shrink-0">
          <CuteAvatarBadge
            cardId={
              currentUser?.avatarCardId ||
              (currentUser?.role === "BRIDE" ? "champagne-melati" : "soga-kawung")
            }
            name={currentUser?.name}
            role={currentUser?.role}
            size="xs"
          />
          <CuteAvatarBadge
            cardId={
              effectivePartner?.avatarCardId ||
              (currentUser?.role === "BRIDE" ? "soga-kawung" : "champagne-melati")
            }
            name={effectivePartner?.name}
            role={effectivePartner?.role}
            size="xs"
          />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-[#1C1917] truncate">{coupleDisplay}</p>
          <p
            className={`text-[11px] font-medium truncate ${
              wedding.isPartnerConnected ? "text-[#166534]" : "text-[#57534E]"
            }`}
          >
            {wedding.isPartnerConnected ? "Saling Terhubung" : "Belum Tersinkron"}
          </p>
        </div>
      </div>

      {currentUser ? (
        <button
          type="button"
          onClick={handleLogout}
          className="w-full min-h-[44px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white hover:bg-[#FEF2F2] border border-[#E6DFD3] hover:border-[#FECACA] text-[#57534E] hover:text-[#991B1B] text-xs font-semibold transition-colors"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Keluar Akun</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setIsAuthModalOpen(true)}
          className="w-full min-h-[44px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white text-xs font-semibold transition-colors"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          <span>Masuk Akun</span>
        </button>
      )}
    </div>
  );

  return (
    <>
      {isMobileOpen ? (
        <div
          data-nav-chrome="drawer-backdrop"
          className="fixed inset-0 z-[55] bg-[#1C1917]/45 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      ) : null}

      {/* Mobile & Tablet Slide-Over Grouped Drawer (< lg) */}
      <aside
        data-nav-chrome="mobile-drawer"
        role={isMobileOpen ? "dialog" : undefined}
        aria-modal={isMobileOpen ? true : undefined}
        aria-label="Menu navigasi lengkap"
        aria-hidden={!isMobileOpen}
        className={`fixed inset-y-0 left-0 z-[60] w-72 max-w-[86vw] bg-white border-r border-[#E6DFD3] flex flex-col transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] lg:hidden ${
          isMobileOpen
            ? "translate-x-0 visible shadow-editorial-lg"
            : "-translate-x-full invisible pointer-events-none"
        }`}
      >
        <div className="h-14 px-4 border-b border-[#E6DFD3] flex items-center justify-between gap-2 shrink-0">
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

        <nav className="flex-1 overflow-y-auto px-3 py-3 sidebar-scroll">
          {renderGroupedLinks(true, false, "drawer")}
        </nav>

        <div className="p-3 border-t border-[#E6DFD3] pb-safe shrink-0">{renderDrawerFooter()}</div>
      </aside>

      {/* Tier 2 — Tablet Portrait Icon Rail (768px – 1023px) */}
      <aside
        data-nav-chrome="tablet-rail"
        aria-label="Navigasi tablet"
        className="hidden md:flex lg:hidden fixed inset-y-0 left-0 z-40 w-[72px] flex-col items-center bg-white border-r border-[#E6DFD3] py-2.5 gap-2"
      >
        <Link
          href="/"
          title="HajatKita — Beranda"
          aria-label="HajatKita Beranda"
          className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-[#F3EFE8] transition-colors shrink-0"
        >
          <BrandMark className="h-7 w-7" />
        </Link>

        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Perluas menu navigasi"
          aria-expanded={isMobileOpen}
          title="Perluas Menu"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6DFD3] bg-[#FAF8F5] text-[#57534E] hover:bg-[#F3EFE8] hover:text-[#1C1917] transition-colors shrink-0"
        >
          <PanelLeftOpen className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>

        <nav className="flex-1 overflow-y-auto w-full px-1 py-1 sidebar-scroll">
          {renderGroupedLinks(false, true, "desktop")}
        </nav>

        <div className="flex flex-col items-center gap-1 shrink-0">
          <Link
            href="/account"
            title="Akun & Pasangan"
            aria-label="Akun dan Pasangan"
            className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[#F3EFE8] transition-colors shrink-0"
          >
            <CuteAvatarBadge
              cardId={
                currentUser?.avatarCardId ||
                (currentUser?.role === "BRIDE" ? "champagne-melati" : "soga-kawung")
              }
              name={currentUser?.name}
              role={currentUser?.role}
              size="xs"
            />
          </Link>
          {currentUser ? (
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Keluar Akun"
              title="Keluar Akun"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[#57534E] hover:bg-[#FEF2F2] hover:text-[#991B1B] transition-colors shrink-0"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              aria-label="Masuk Akun"
              title="Masuk Akun"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white transition-colors shrink-0"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </aside>

      {/* Tier 3 — Laptop & Desktop Compact Collapsible Sidebar (>= 1024px) */}
      <aside
        data-nav-chrome="desktop-sidebar"
        aria-label="Navigasi utama"
        className={`hidden lg:flex fixed inset-y-0 left-0 z-40 flex-col bg-white border-r border-[#E6DFD3] transition-[width] duration-200 ${
          isDesktopCollapsed ? "w-[68px] items-center" : "w-[236px] xl:w-[248px]"
        }`}
      >
        <div
          className={`border-b border-[#E6DFD3] flex items-center shrink-0 ${
            isDesktopCollapsed
              ? "flex-col gap-1.5 py-2.5 px-2 w-full"
              : "h-14 px-3.5 justify-between gap-2"
          }`}
        >
          <Link
            href="/"
            className={`flex items-center gap-2 min-w-0 ${
              isDesktopCollapsed ? "justify-center h-10 w-10 rounded-xl hover:bg-[#F3EFE8]" : ""
            }`}
            title={isDesktopCollapsed ? "HajatKita — Beranda" : undefined}
          >
            <BrandMark className="h-6 w-6" />
            {!isDesktopCollapsed ? (
              <span className="font-serif font-bold text-[#1C1917] text-[15px] tracking-tight truncate">
                HajatKita
              </span>
            ) : null}
          </Link>

          <button
            type="button"
            onClick={onToggleDesktopCollapse}
            aria-label={isDesktopCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            aria-expanded={!isDesktopCollapsed}
            title={isDesktopCollapsed ? "Perluas sidebar (Ctrl+B)" : "Ciutkan sidebar (Ctrl+B)"}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#57534E] hover:bg-[#F3EFE8] hover:text-[#1C1917] transition-colors"
          >
            {isDesktopCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <nav
          className={`flex-1 overflow-y-auto sidebar-scroll ${
            isDesktopCollapsed ? "w-full px-1 py-2.5" : "px-2.5 py-2.5"
          }`}
        >
          {renderGroupedLinks(false, isDesktopCollapsed, "desktop")}
        </nav>

        <div
          className={`border-t border-[#E6DFD3] shrink-0 ${
            isDesktopCollapsed ? "py-2.5 px-2 flex flex-col items-center gap-1.5 w-full" : "px-3 py-2.5"
          }`}
        >
          {isDesktopCollapsed ? (
            <>
              <Link
                href="/account"
                title="Akun & Pasangan"
                aria-label="Akun dan Pasangan"
                className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[#F3EFE8] transition-colors"
              >
                <CuteAvatarBadge
                  cardId={
                    currentUser?.avatarCardId ||
                    (currentUser?.role === "BRIDE" ? "champagne-melati" : "soga-kawung")
                  }
                  name={currentUser?.name}
                  role={currentUser?.role}
                  size="xs"
                />
              </Link>
              {currentUser ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Keluar Akun"
                  title="Keluar Akun"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-[#57534E] hover:bg-[#FEF2F2] hover:text-[#991B1B] transition-colors"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAuthModalOpen(true)}
                  aria-label="Masuk Akun"
                  title="Masuk Akun"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#8C3B2B] hover:bg-[#732F22] text-white transition-colors"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </>
          ) : (
            renderDesktopFooter()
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
              className={`flex flex-col items-center justify-center min-h-[52px] min-w-0 flex-1 py-1 px-0.5 rounded-xl text-[11px] leading-tight transition-colors ${
                isActive
                  ? "text-[#8C3B2B] font-bold"
                  : "text-[#57534E] hover:text-[#1C1917] font-medium"
              }`}
            >
              <Icon className="h-5 w-5 mb-0.5 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">{tab.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka Menu Lengkap"
          aria-expanded={isMobileOpen}
          className="flex flex-col items-center justify-center min-h-[52px] min-w-0 flex-1 py-1 px-0.5 rounded-xl text-[10px] xs:text-[11px] leading-tight font-medium text-[#57534E] hover:text-[#1C1917] transition-colors"
        >
          <Menu className="h-5 w-5 mb-0.5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">Menu</span>
        </button>
      </nav>
    </>
  );
}
