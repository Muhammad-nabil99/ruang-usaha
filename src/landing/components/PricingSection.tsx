import { Check } from 'lucide-react';
import { PRICING_TIERS, PricingTier, formatRupiah } from '../data/landingData';

interface PricingSectionProps {
  billingCycle: 'monthly' | 'yearly';
  onBillingCycleChange: (cycle: 'monthly' | 'yearly') => void;
  onSelectPlan: (tier: PricingTier) => void;
}

export function PricingSection({
  billingCycle,
  onBillingCycleChange,
  onSelectPlan,
}: PricingSectionProps) {
  return (
    <section id="harga" className="py-20 sm:py-24 relative overflow-hidden scroll-mt-20">
      {/* Soft ambient glass backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-24 left-1/2 -translate-x-1/2 w-[680px] h-[360px] rounded-full bg-[#60A5FA]/20 blur-3xl"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header + Billing Toggle */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
          <div className="max-w-xl">
            <p className="text-xs font-bold tracking-[0.14em] uppercase text-[#2563EB]">
              Paket Harga
            </p>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] text-balance">
              Pilih Paket Sesuai Skala Bisnis Anda
            </h2>
            <p className="mt-3 text-base text-[#0F172A]/70">
              Mulai uji coba gratis 14 hari tanpa biaya tersembunyi. Upgrade kapan saja
              seiring pertumbuhan cabang Anda.
            </p>
          </div>

          {/* Toggle Bulanan vs Tahunan + Lencana Hemat 20% */}
          <div className="inline-flex items-center p-1.5 rounded-2xl glass-surface self-start md:self-auto">
            <button
              type="button"
              onClick={() => onBillingCycleChange('monthly')}
              aria-pressed={billingCycle === 'monthly'}
              className={`px-4 py-2 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                billingCycle === 'monthly'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#0F172A]/70 hover:text-[#0F172A]'
              }`}
            >
              Bulanan
            </button>
            <button
              type="button"
              onClick={() => onBillingCycleChange('yearly')}
              aria-pressed={billingCycle === 'yearly'}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                billingCycle === 'yearly'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#0F172A]/70 hover:text-[#0F172A]'
              }`}
            >
              <span>Tahunan</span>
              <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-[#BAE6FD] text-[#0F172A]">
                Hemat 20%
              </span>
            </button>
          </div>
        </div>

        {/* 3 Pricing Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-7 items-stretch">
          {PRICING_TIERS.map((tier) => {
            const price =
              billingCycle === 'yearly' ? tier.yearlyPrice : tier.monthlyPrice;
            const isPopular = tier.variant === 'popular';
            const isEnterprise = tier.variant === 'enterprise';

            return (
              <div
                key={tier.id}
                className={`relative rounded-3xl p-7 sm:p-8 flex flex-col justify-between transition-all duration-200 ${
                  isPopular
                    ? 'glass-surface-strong border-2 border-[#2563EB]/75 shadow-[0_24px_60px_-22px_rgba(37,99,235,0.34)]'
                    : isEnterprise
                      ? 'bg-[#0F172A]/92 backdrop-blur-2xl border border-[#60A5FA]/25 text-white shadow-[0_24px_60px_-22px_rgba(15,23,42,0.45)]'
                      : 'glass-surface'
                }`}
              >
                <div>
                  {/* Top Row: Name + Optional Popular Badge */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p
                        className={`text-xs font-bold uppercase tracking-wider ${
                          isPopular
                            ? 'text-[#2563EB]'
                            : isEnterprise
                              ? 'text-[#7DD3FC]'
                              : 'text-[#0F172A]/55'
                        }`}
                      >
                        {tier.subtitle}
                      </p>
                      <h3
                        className={`mt-1 font-display text-2xl font-bold ${
                          isEnterprise ? 'text-white' : 'text-[#0F172A]'
                        }`}
                      >
                        {tier.name}
                      </h3>
                    </div>

                    {tier.badge && (
                      <span className="px-3 py-1 text-xs font-bold bg-[#DBEAFE] text-[#1E3A8A] border border-white rounded-lg whitespace-nowrap shrink-0">
                        {tier.badge}
                      </span>
                    )}
                  </div>

                  <p
                    className={`mt-2 text-sm ${
                      isEnterprise ? 'text-white/72' : 'text-[#0F172A]/68'
                    }`}
                  >
                    {tier.target}
                  </p>

                  {/* Price */}
                  <div
                    className={`mt-6 pb-6 border-b ${
                      isEnterprise ? 'border-white/12' : 'border-[#2563EB]/12'
                    }`}
                  >
                    <div className="flex items-baseline gap-1.5">
                      <span
                        className={`font-mono text-3xl sm:text-[34px] font-bold tracking-tight tabular-nums ${
                          isEnterprise ? 'text-white' : 'text-[#0F172A]'
                        }`}
                      >
                        {formatRupiah(price)}
                      </span>
                      <span
                        className={`text-sm ${
                          isEnterprise ? 'text-white/65' : 'text-[#0F172A]/60'
                        }`}
                      >
                        /bulan
                      </span>
                    </div>
                    <p
                      className={`mt-1.5 text-xs tabular-nums ${
                        isEnterprise ? 'text-white/55' : 'text-[#0F172A]/55'
                      }`}
                    >
                      {billingCycle === 'yearly'
                        ? `Ditagih tahunan (${formatRupiah(price * 12)}/tahun)`
                        : 'Ditagih bulanan · Bebas berhenti kapan saja'}
                    </p>
                  </div>

                  {/* Specs: Unit Bisnis & Pengguna */}
                  <div
                    className={`py-5 border-b space-y-2.5 text-sm ${
                      isEnterprise ? 'border-white/12' : 'border-[#2563EB]/12'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={isEnterprise ? 'text-white/65' : 'text-[#0F172A]/60'}
                      >
                        Unit Bisnis
                      </span>
                      <span
                        className={`font-semibold text-right ${
                          isEnterprise ? 'text-white' : 'text-[#0F172A]'
                        }`}
                      >
                        {tier.workspaces}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={isEnterprise ? 'text-white/65' : 'text-[#0F172A]/60'}
                      >
                        Pengguna (Tim)
                      </span>
                      <span
                        className={`font-semibold text-right ${
                          isEnterprise ? 'text-white' : 'text-[#0F172A]'
                        }`}
                      >
                        {tier.users}
                      </span>
                    </div>
                  </div>

                  {/* Features List */}
                  <ul
                    className={`mt-6 space-y-3 text-sm ${
                      isEnterprise ? 'text-white/85' : 'text-[#0F172A]/80'
                    }`}
                  >
                    {tier.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 w-5 h-5 rounded-md inline-flex items-center justify-center shrink-0 ${
                            isEnterprise
                              ? 'bg-[#38BDF8]/20 text-[#BAE6FD]'
                              : 'bg-[#DBEAFE] text-[#2563EB]'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* CTA Button */}
                <div className="mt-8 pt-2">
                  <button
                    type="button"
                    onClick={() => onSelectPlan(tier)}
                    className={`w-full py-3.5 px-5 rounded-xl text-sm font-semibold transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                      isPopular
                        ? 'bg-gradient-to-r from-[#2563EB] to-[#0284C7] text-white shadow-[0_10px_24px_-8px_rgba(37,99,235,0.55)] hover:from-[#1D4ED8] hover:to-[#0369A1]'
                        : isEnterprise
                          ? 'bg-[#BAE6FD] text-[#0F172A] hover:bg-[#E0F2FE]'
                          : 'bg-white/80 text-[#0F172A] border border-[#2563EB]/45 hover:bg-white hover:border-[#2563EB]'
                    }`}
                  >
                    {tier.ctaLabel}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
