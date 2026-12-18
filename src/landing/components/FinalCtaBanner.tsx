import { ArrowRight } from 'lucide-react';

interface FinalCtaBannerProps {
  onCreateAccount: () => void;
}

export function FinalCtaBanner({ onCreateAccount }: FinalCtaBannerProps) {
  return (
    <section className="py-16 sm:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#1D4ED8]/95 via-[#2563EB]/92 to-[#0284C7]/90 backdrop-blur-2xl border border-white/30 shadow-[0_28px_64px_-24px_rgba(37,99,235,0.52)] px-6 py-14 sm:px-12 sm:py-16 lg:px-16 lg:py-20 text-center">
          {/* Luminous glass reflections */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#7DD3FC]/35 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -left-24 w-80 h-80 rounded-full bg-[#0F172A]/30 blur-3xl"
          />

          <div className="relative z-10 max-w-3xl mx-auto">
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.12] text-balance">
              Siap Merapikan Arus Kas Bisnis Anda Hari Ini?
            </h2>
            <p className="mt-4 text-base sm:text-lg text-[#E0F2FE]/90 max-w-xl mx-auto leading-relaxed">
              Bergabung dengan ribuan pelaku usaha yang mengelola keuangan lebih terukur.
            </p>
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={onCreateAccount}
                className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-xl bg-white/95 text-[#0F172A] border border-white shadow-[0_14px_30px_-10px_rgba(15,23,42,0.3)] text-sm sm:text-base font-bold hover:bg-[#E0F2FE] transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Buat Akun Kura Flow-In Gratis
                <ArrowRight className="w-4 h-4 stroke-[2.5] text-[#2563EB]" />
              </button>
            </div>
            <p className="mt-4 text-xs sm:text-sm text-white/80">
              Gratis 14 hari penuh · Tanpa kartu kredit · Bisa berhenti kapan saja
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
