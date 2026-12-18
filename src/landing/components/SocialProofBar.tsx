import { PARTNER_BRANDS, SOCIAL_METRICS } from '../data/landingData';

export function SocialProofBar() {
  return (
    <section
      aria-label="Kepercayaan dan metrik pengguna"
      className="relative bg-gradient-to-r from-[#DBEAFE]/78 via-[#E0F2FE]/82 to-[#DBEAFE]/78 backdrop-blur-xl border-y border-white/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
          {/* Headline & Partner Wordmarks */}
          <div className="space-y-4 lg:max-w-xl">
            <p className="text-sm sm:text-base font-semibold text-[#0F172A]">
              Dipercaya oleh 1.200+ pemilik UMKM, agensi, dan bisnis ritel di Indonesia
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5">
              {PARTNER_BRANDS.map((brand) => (
                <span
                  key={brand}
                  className="font-display text-sm sm:text-[15px] font-bold tracking-tight text-[#1E3A8A]/75"
                >
                  {brand}
                </span>
              ))}
            </div>
          </div>

          {/* 3 Bold Metrics */}
          <div className="grid grid-cols-3 gap-6 sm:gap-10 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[#2563EB]/20 lg:pl-10">
            {SOCIAL_METRICS.map((metric) => (
              <div key={metric.label}>
                <p className="font-mono text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] tabular-nums">
                  {metric.value}
                </p>
                <p className="mt-1 text-xs sm:text-sm font-medium text-[#1E3A8A]/75">
                  {metric.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
