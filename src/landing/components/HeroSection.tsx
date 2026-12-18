import { ArrowRight, PlayCircle } from 'lucide-react';
import { HeroDashboard } from './HeroDashboard';

interface HeroSectionProps {
  onStartTrial: () => void;
  onOpenDemo: () => void;
  highlightDemo: boolean;
}

export function HeroSection({
  onStartTrial,
  onOpenDemo,
  highlightDemo,
}: HeroSectionProps) {
  return (
    <section className="relative overflow-hidden">
      {/* Soft luminous glassmorphism orbs behind hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-[#93C5FD]/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-12 right-0 w-[520px] h-[520px] rounded-full bg-[#7DD3FC]/38 blur-3xl"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Kiri: Copywriting & CTA */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <span className="inline-block bg-[#DBEAFE]/80 backdrop-blur-md border border-white/90 text-[#1E3A8A] text-xs sm:text-[13px] font-semibold px-3.5 py-1.5 rounded-lg shadow-[0_6px_18px_-8px_rgba(37,99,235,0.28)]">
                Platform Manajemen Cashflow &amp; Laporan Keuangan Bisnis
              </span>
            </div>

            <h1 className="font-display text-[clamp(2.25rem,4vw,3.55rem)] font-bold leading-[1.09] tracking-tight text-[#0F172A] text-balance">
              Pantau Arus Kas Bisnis Secara{' '}
              <span className="relative inline-block">
                <span className="relative z-10 px-1 text-[#1D4ED8]">Real-Time,</span>
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-1 h-3.5 sm:h-4 bg-[#BAE6FD]/85 -z-0 rounded-sm"
                />
              </span>{' '}
              Tanpa Ribet Rekap Manual.
            </h1>

            <p className="text-base sm:text-lg text-[#0F172A]/72 leading-relaxed max-w-xl">
              Kura Flow-In membantu pemilik bisnis mencatat pemasukan, mengontrol
              pengeluaran, dan membaca proyeksi laba bersih dalam satu dashboard
              otomatis.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={onStartTrial}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm sm:text-base font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#0284C7] rounded-xl shadow-[0_12px_28px_-8px_rgba(37,99,235,0.52)] hover:from-[#1D4ED8] hover:to-[#0369A1] transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
              >
                Mulai Gratis 14 Hari
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onOpenDemo}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm sm:text-base font-semibold text-[#0F172A] bg-white/70 backdrop-blur-xl border border-white/90 shadow-[0_10px_24px_-12px_rgba(37,99,235,0.22)] rounded-xl hover:bg-white/95 hover:border-[#60A5FA]/60 transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <PlayCircle className="w-4 h-4 text-[#2563EB]" />
                Lihat Demo Interaktif
              </button>
            </div>

            {/* Micro-trust */}
            <p className="text-xs sm:text-sm font-medium text-[#0F172A]/62 pt-1">
              Tanpa kartu kredit <span aria-hidden="true" className="mx-1.5">•</span> Siap
              pakai dalam 5 menit
            </p>
          </div>

          {/* Kanan: Interactive Frosted Dashboard with Luminous Blue Aura */}
          <div className="lg:col-span-6 relative">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-6 sm:-inset-10 rounded-full bg-[radial-gradient(circle_at_center,_rgba(56,189,248,0.42)_0%,_rgba(59,130,246,0.22)_46%,_rgba(238,245,255,0)_76%)] blur-2xl"
            />
            <div className="relative z-10">
              <HeroDashboard highlightDemo={highlightDemo} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
