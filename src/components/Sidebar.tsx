import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ChevronDown,
  Database,
  Globe,
  History,
  Home,
  LogOut,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ReceiptText,
  ShieldCheck,
  ShoppingCart,
  UserCircle,
  Wallet,
} from 'lucide-react';
import type { PageId, UserProfile } from '../types';
import { isSafeLogoSrc } from '../utils/ledger';
import { BrandIcon } from './BrandIcon';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activePage: PageId;
  profile: UserProfile | null;
  isSuperAdmin?: boolean;
  lowStockCount?: number;
  dueSoonCount?: number;
  onNavigate: (page: PageId) => void;
  onOpenProfileModal?: () => void;
  onGoToLanding?: () => void;
  onSignOut: () => void;
}

const SIDEBAR_COLLAPSE_STORAGE_KEY = 'ru_sidebar_collapsed';

const PRIMARY_NAV_ITEMS: {
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Ringkasan', icon: Home },
  { id: 'pos', label: 'Kasir / POS', icon: ShoppingCart },
  { id: 'products', label: 'Produk & Stok', icon: Package },
  { id: 'history', label: 'Riwayat Transaksi', icon: History },
  { id: 'finance', label: 'Keuangan', icon: Wallet },
  { id: 'reports', label: 'Laporan', icon: BarChart3 },
  { id: 'debts', label: 'Hutang Belanja', icon: ReceiptText },
];

const UTILITY_NAV_ITEMS: {
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'data', label: 'Data & Cadangan', icon: Database },
  { id: 'profile', label: 'Profil User', icon: UserCircle },
];

function getInitials(profile: UserProfile | null): string {
  const source = profile?.displayName || profile?.businessName || profile?.email || 'KF';
  const words = source.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function loadInitialCollapsed(): boolean {
  try {
    const saved = localStorage.getItem(SIDEBAR_COLLAPSE_STORAGE_KEY);
    if (saved === '1') return true;
    if (saved === '0') return false;
  } catch {
    // Ignore storage errors
  }
  if (typeof window !== 'undefined' && window.innerWidth < 768) {
    return true;
  }
  return false;
}

export function Sidebar({
  activePage,
  profile,
  isSuperAdmin = false,
  lowStockCount = 0,
  dueSoonCount = 0,
  onNavigate,
  onOpenProfileModal,
  onGoToLanding,
  onSignOut,
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState<boolean>(loadInitialCollapsed);
  const isPosWorkspace = activePage === 'pos';
  const businessLabel = profile?.businessName || 'Kura Flow-In';

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSE_STORAGE_KEY, collapsed ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }, [collapsed]);

  const toggleCollapsed = () => setCollapsed((prev) => !prev);

  const handleNavClick = (target: PageId) => {
    onNavigate(target);
    if (typeof window !== 'undefined' && window.innerWidth < 768 && !collapsed) {
      setCollapsed(true);
    }
  };

  return (
    <>
      {/* Mobile backdrop when expanded as left overlay drawer */}
      {!collapsed && (
        <div
          aria-hidden="true"
          onClick={() => setCollapsed(true)}
          className="no-print fixed inset-0 z-30 bg-[#0f172a]/35 backdrop-blur-[1px] md:hidden"
        />
      )}
      {/* Keep narrow left spacer on mobile while overlay drawer is open */}
      {!collapsed && <div className="no-print w-[68px] shrink-0 md:hidden" aria-hidden="true" />}

      <aside
        aria-label="Navigasi samping"
        className={`no-print sticky top-0 flex h-screen shrink-0 flex-col overflow-y-auto overflow-x-hidden border-r border-white/80 bg-white/65 text-[#0F172A] shadow-[8px_0_30px_-14px_rgba(37,99,235,0.14)] backdrop-blur-xl transition-[width] duration-200 ${
          collapsed
            ? 'z-20 w-[68px] md:w-[76px] items-center px-2 py-3.5 gap-3'
            : 'fixed inset-y-0 left-0 z-40 w-[248px] md:static md:z-auto md:w-[248px] px-3.5 py-4 gap-3.5'
        }`}
      >
        {/* Top Brand Lockup + Collapse Toggle */}
        <div
          className={`flex w-full ${
            collapsed ? 'flex-col items-center gap-2' : 'items-center justify-between gap-2'
          }`}
        >
          {collapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Perluas menu ke kanan"
              aria-label="Perluas menu"
              className="grid h-9 w-9 place-items-center rounded-xl border border-[#bfdbfe] bg-white text-[#2563eb] transition-colors hover:bg-[#eff6ff]"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (onOpenProfileModal) onOpenProfileModal();
              else handleNavClick('dashboard');
            }}
            title={businessLabel}
            className={`group flex items-center rounded-xl border border-[#bfdbfe]/70 bg-white/90 text-left transition-colors hover:bg-[#eff6ff] ${
              collapsed
                ? 'h-10 w-10 justify-center p-1'
                : 'min-w-0 flex-1 justify-between gap-2 px-2 py-1.5'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              {isSafeLogoSrc(profile?.logoUrl) ? (
                <img
                  src={profile!.logoUrl}
                  alt={businessLabel}
                  className="h-7 w-7 shrink-0 rounded-lg border border-[#2563EB]/15 bg-white object-contain p-0.5 shadow-xs"
                />
              ) : (
                <BrandIcon size="sm" />
              )}
              {!collapsed && (
                <span className="truncate text-[14px] font-bold tracking-tight text-[#0f172a]">
                  {businessLabel}
                </span>
              )}
            </span>
            {!collapsed && (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#94a3b8] group-hover:text-[#0f172a]" />
            )}
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Perkecil aside ke kiri"
              aria-label="Perkecil aside ke kiri"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[#bfdbfe] bg-white text-[#2563eb] transition-colors hover:bg-[#eff6ff]"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Workspace Mode Switcher (Kasir vs Pembukuan) */}
        <div
          role="tablist"
          aria-label="Mode ruang kerja"
          className={`w-full rounded-xl border border-[#e2e8f0]/80 bg-[#eef2f7] p-1 ${
            collapsed ? 'flex flex-col gap-1' : 'grid grid-cols-2 gap-1'
          }`}
        >
          <button
            type="button"
            role="tab"
            aria-selected={isPosWorkspace}
            onClick={() => handleNavClick('pos')}
            title="Mode Kasir"
            aria-label="Mode Kasir"
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              collapsed ? 'py-2 px-0' : 'px-2.5 py-1.5'
            } ${
              isPosWorkspace
                ? 'bg-white text-[#0f172a] shadow-xs ring-1 ring-[#e2e8f0]'
                : 'text-[#64748b] hover:text-[#0f172a]'
            }`}
          >
            <ShoppingCart
              className={`h-3.5 w-3.5 shrink-0 ${
                isPosWorkspace ? 'text-[#2563EB]' : 'text-[#94a3b8]'
              }`}
            />
            {!collapsed && <span>Kasir</span>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isPosWorkspace}
            onClick={() => handleNavClick('dashboard')}
            title="Mode Pembukuan"
            aria-label="Mode Pembukuan"
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              collapsed ? 'py-2 px-0' : 'px-2.5 py-1.5'
            } ${
              !isPosWorkspace
                ? 'bg-white text-[#0f172a] shadow-xs ring-1 ring-[#e2e8f0]'
                : 'text-[#64748b] hover:text-[#0f172a]'
            }`}
          >
            <BookOpen
              className={`h-3.5 w-3.5 shrink-0 ${
                !isPosWorkspace ? 'text-[#2563eb]' : 'text-[#94a3b8]'
              }`}
            />
            {!collapsed && <span>Pembukuan</span>}
          </button>
        </div>

        {/* Strictly Vertical Navigation Menu */}
        <nav aria-label="Menu utama" className="flex w-full flex-col items-stretch gap-1.5">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            const badgeCount =
              item.id === 'products'
                ? lowStockCount
                : item.id === 'debts'
                ? dueSoonCount
                : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={item.label}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`group relative flex w-full items-center rounded-xl text-[13px] font-semibold whitespace-nowrap transition-colors ${
                  collapsed
                    ? 'justify-center px-0 py-2.5'
                    : 'justify-between gap-2.5 px-3 py-2'
                } ${
                  active
                    ? 'bg-[#DBEAFE]/80 text-[#1D4ED8] font-bold border border-white/90'
                    : 'bg-white/75 text-[#334155] hover:bg-[#eff6ff] hover:text-[#0f172a]'
                }`}
              >
                <span className={`flex items-center min-w-0 ${collapsed ? '' : 'gap-2.5'}`}>
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active
                        ? 'text-[#2563eb]'
                        : 'text-[#475569] group-hover:text-[#2563eb]'
                    }`}
                  />
                  {!collapsed ? (
                    <span className="truncate">{item.label}</span>
                  ) : (
                    <span className="sr-only">{item.label}</span>
                  )}
                </span>

                {badgeCount > 0 && (
                  <span
                    className={`inline-flex items-center justify-center rounded-md font-mono-num font-bold text-white ${
                      collapsed
                        ? 'absolute -top-1 -right-1 h-4 min-w-[16px] px-1 text-[9px]'
                        : 'h-5 min-w-[20px] px-1.5 text-[11px]'
                    } ${item.id === 'products' ? 'bg-[#0284C7]' : 'bg-[#2563EB]'}`}
                  >
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}

          <div className="my-1.5 border-t border-[#bfdbfe]/60" />

          {collapsed ? (
            <button
              type="button"
              onClick={() => handleNavClick('pos')}
              title="Buat transaksi baru"
              aria-label="Buat transaksi baru"
              className="mx-auto grid h-8 w-full place-items-center rounded-xl border border-[#bfdbfe] bg-white text-[#2563eb] transition-colors hover:bg-[#eff6ff]"
            >
              <Plus className="h-4 w-4" />
            </button>
          ) : (
            <div className="flex items-center justify-between px-3 pb-0.5 pt-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#334155]">
                Pintasan
              </span>
              <button
                type="button"
                onClick={() => handleNavClick('pos')}
                title="Buat transaksi baru"
                aria-label="Buat transaksi baru"
                className="grid h-6 w-6 place-items-center rounded-lg border border-[#bfdbfe] bg-white text-[#2563eb] transition-colors hover:bg-[#eff6ff]"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {UTILITY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={item.label}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`group flex w-full items-center rounded-xl text-[13px] font-semibold whitespace-nowrap transition-colors ${
                  collapsed ? 'justify-center px-0 py-2.5' : 'gap-2.5 px-3 py-2'
                } ${
                  active
                    ? 'bg-[#DBEAFE]/80 text-[#1D4ED8] font-bold border border-white/90'
                    : 'bg-white/60 text-[#334155] hover:bg-[#DBEAFE]/55 hover:text-[#1D4ED8]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active
                      ? 'text-[#2563EB]'
                      : 'text-[#475569] group-hover:text-[#2563EB]'
                  }`}
                />
                {!collapsed ? (
                  <span className="truncate">{item.label}</span>
                ) : (
                  <span className="sr-only">{item.label}</span>
                )}
              </button>
            );
          })}

          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => handleNavClick('superadmin')}
              title="Super Admin"
              aria-label="Super Admin"
              aria-current={activePage === 'superadmin' ? 'page' : undefined}
              className={`group flex w-full items-center rounded-xl text-[13px] font-medium whitespace-nowrap transition-colors ${
                collapsed ? 'justify-center px-0 py-2.5' : 'justify-between gap-2 px-3 py-2'
              } ${
                activePage === 'superadmin'
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#0284C7] text-white font-semibold shadow-xs'
                  : 'border border-[#93C5FD]/60 bg-[#EFF6FF]/70 text-[#1D4ED8] hover:bg-[#DBEAFE]/70'
              }`}
            >
              <span className={`flex items-center min-w-0 ${collapsed ? '' : 'gap-2.5'}`}>
                <ShieldCheck
                  className={`h-4 w-4 shrink-0 ${
                    activePage === 'superadmin' ? 'text-white' : 'text-[#2563EB]'
                  }`}
                />
                {!collapsed ? (
                  <span className="truncate">Super Admin</span>
                ) : (
                  <span className="sr-only">Super Admin</span>
                )}
              </span>
              {!collapsed && (
                <span
                  className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${
                    activePage === 'superadmin'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#DBEAFE] text-[#1D4ED8]'
                  }`}
                >
                  ADMIN
                </span>
              )}
            </button>
          )}
        </nav>

        {/* Back to Landing Page + Install PWA App Shortcut */}
        {onGoToLanding && (
          <button
            type="button"
            onClick={onGoToLanding}
            title="Halaman Landing Page"
            aria-label="Halaman Landing Page"
            className={`flex items-center rounded-xl border border-[#bfdbfe]/75 bg-white/80 text-xs font-bold text-[#1e3a8a] transition-colors hover:bg-[#eff6ff] hover:text-[#2563eb] ${
              collapsed ? 'h-9 w-9 justify-center p-0' : 'w-full gap-2.5 px-3 py-2'
            }`}
          >
            <Globe className="h-4 w-4 shrink-0 text-[#2563eb]" />
            {!collapsed && <span className="truncate">Halaman Utama</span>}
          </button>
        )}
        <div
          className={`flex w-full ${
            collapsed ? 'justify-center' : 'justify-stretch [&>button]:w-full'
          }`}
        >
          <PWAInstallButton iconOnly={collapsed} />
        </div>

        {/* Bottom User Profile & Sign Out */}
        <div
          className={`mt-auto flex w-full border-t border-[#bfdbfe]/60 pt-3 ${
            collapsed ? 'flex-col items-center gap-2' : 'items-center justify-between gap-2'
          }`}
        >
          <button
            type="button"
            onClick={() => handleNavClick('profile')}
            title={`${profile?.displayName || 'Profil User'} · ${profile?.businessName || ''}`}
            aria-label="Profil User"
            className={`flex items-center rounded-xl border border-[#bfdbfe]/60 bg-white/85 text-left transition-colors hover:bg-[#eff6ff] ${
              collapsed ? 'h-9 w-9 justify-center p-0' : 'min-w-0 flex-1 gap-2.5 p-1.5'
            }`}
          >
            {isSafeLogoSrc(profile?.logoUrl) ? (
              <img
                src={profile!.logoUrl}
                alt={profile?.displayName || businessLabel}
                className="h-8 w-8 shrink-0 rounded-full border border-[#2563EB]/20 bg-white object-cover shadow-xs"
              />
            ) : (
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#DBEAFE] text-[11px] font-extrabold text-[#1E3A8A] ring-1 ring-white">
                {getInitials(profile)}
              </span>
            )}
            {!collapsed && (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold text-[#0f172a]">
                  {profile?.displayName || 'Pemilik Usaha'}
                </span>
                <span className="block truncate text-[11px] font-semibold text-[#334155]">
                  {profile?.email || 'Akun aktif'}
                </span>
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onSignOut}
            title="Keluar Akun"
            aria-label="Keluar Akun"
            className={`flex shrink-0 items-center justify-center rounded-lg border border-[#2563EB]/20 bg-white/80 text-[#0F172A]/70 transition-colors hover:border-[#2563EB]/45 hover:bg-[#EFF6FF] hover:text-[#2563EB] ${
              collapsed ? 'h-9 w-9' : 'h-8 w-8'
            }`}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>
    </>
  );
}
