import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { NAV_LINKS } from '../data/landingData';
import { Logo } from './Logo';

interface NavbarProps {
  isAuthenticated?: boolean;
  onOpenLogin: () => void;
  onOpenTrial: () => void;
}

export function Navbar({ isAuthenticated = false, onOpenLogin, onOpenTrial }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 bg-white/65 backdrop-blur-xl border-b border-white/75 shadow-[0_8px_30px_-14px_rgba(37,99,235,0.14)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-8">
        {/* Kiri: Logo & Wordmark */}
        <a
          href="#"
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
          aria-label="Kura Flow-In Beranda"
        >
          <Logo />
        </a>

        {/* Tengah: Menu Tautan */}
        <nav
          aria-label="Navigasi Utama"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#0F172A]/80"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap shrink-0 hover:text-[#2563EB] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded px-1 py-1"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Kanan: Aksi */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          {isAuthenticated ? (
            <button
              type="button"
              onClick={onOpenLogin}
              className="whitespace-nowrap shrink-0 px-5 py-2 text-sm font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#0284C7] rounded-xl shadow-[0_8px_20px_-6px_rgba(37,99,235,0.5)] hover:from-[#1D4ED8] hover:to-[#0369A1] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
            >
              Kembali ke Dashboard
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onOpenLogin}
                className="whitespace-nowrap shrink-0 px-4 py-2 text-sm font-semibold text-white bg-[#2563EB] rounded-xl shadow-[0_8px_20px_-6px_rgba(37,99,235,0.45)] hover:bg-[#1D4ED8] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={onOpenTrial}
                className="whitespace-nowrap shrink-0 px-5 py-2 text-sm font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#0284C7] rounded-xl shadow-[0_8px_20px_-6px_rgba(37,99,235,0.5)] hover:from-[#1D4ED8] hover:to-[#0369A1] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
              >
                Daftar
              </button>
            </>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
          className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white/65 backdrop-blur-md border border-white/80 text-[#0F172A] hover:border-[#2563EB]/40 hover:text-[#2563EB] transition-colors"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-white/85 backdrop-blur-2xl border-b border-white/80 px-4 sm:px-6 pt-3 pb-6">
          <nav className="flex flex-col gap-1 mb-4" aria-label="Navigasi Mobile">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2.5 text-sm font-medium text-[#0F172A] hover:text-[#2563EB] hover:bg-[#DBEAFE]/50 rounded-xl transition-colors"
              >
                {link.label}
              </a>
            ))}
          </nav>
          {isAuthenticated ? (
            <div className="pt-2 border-t border-[#2563EB]/12">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenLogin();
                }}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#0284C7] rounded-xl"
              >
                Kembali ke Dashboard
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#2563EB]/12">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenLogin();
                }}
                className="py-2.5 px-4 text-sm font-semibold text-white bg-[#2563EB] rounded-xl hover:bg-[#1D4ED8] transition-colors"
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenTrial();
                }}
                className="py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#0284C7] rounded-xl"
              >
                Daftar
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
