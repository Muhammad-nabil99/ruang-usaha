import { Check, X } from 'lucide-react';
import { OLD_WAY_POINTS, SCRIPTAFLOW_POINTS } from '../data/landingData';

export function ProblemSolutionSection() {
  return (
    <section className="py-20 sm:py-24 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12 sm:mb-14">
          <p className="text-xs font-bold tracking-[0.14em] uppercase text-[#2563EB]">
            Sebelum &amp; Sesudah
          </p>
          <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] text-balance">
            Tinggalkan Rekap Manual yang Rawan Selisih
          </h2>
          <p className="mt-3 text-base text-[#0F172A]/70 leading-relaxed">
            Bandingkan kendala pencatatan keuangan konvensional dengan alur kerja
            otomatis yang terstruktur bersama Kura Flow-In.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 items-stretch">
          {/* Kolom Kiri — Cara Lama */}
          <div className="rounded-3xl bg-white/50 backdrop-blur-xl border border-white/80 shadow-[0_14px_36px_-22px_rgba(15,23,42,0.16)] p-7 sm:p-9 flex flex-col">
            <div className="pb-6 border-b border-[#0F172A]/10">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0F172A]/50">
                Cara Lama
              </p>
              <h3 className="mt-1.5 font-display text-2xl font-bold text-[#0F172A]">
                Manual &amp; Spreadsheet Terpisah
              </h3>
            </div>

            <ul className="mt-6 space-y-5 flex-1">
              {OLD_WAY_POINTS.map((item) => (
                <li key={item.title} className="flex items-start gap-3.5">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 w-7 h-7 rounded-lg bg-[#0F172A]/8 text-[#0F172A]/65 inline-flex items-center justify-center shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </span>
                  <div>
                    <p className="font-semibold text-[#0F172A] text-sm sm:text-base">
                      {item.title}
                    </p>
                    <p className="mt-1 text-sm text-[#0F172A]/65 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Kolom Kanan — Bersama ScriptaFlow */}
          <div className="rounded-3xl glass-surface-strong border-2 border-[#2563EB]/65 p-7 sm:p-9 flex flex-col relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full bg-[#38BDF8]/22 blur-3xl"
            />
            <div className="relative z-10 pb-6 border-b border-[#2563EB]/15">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                Cara Baru
              </p>
              <h3 className="mt-1.5 font-display text-2xl font-bold text-[#0F172A]">
                Bersama Kura Flow-In
              </h3>
            </div>

            <ul className="relative z-10 mt-6 space-y-5 flex-1">
              {SCRIPTAFLOW_POINTS.map((item) => (
                <li key={item.title} className="flex items-start gap-3.5">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 w-7 h-7 rounded-lg bg-[#DBEAFE] text-[#2563EB] border border-white/80 inline-flex items-center justify-center shrink-0"
                  >
                    <Check className="w-4 h-4 stroke-[2.5]" />
                  </span>
                  <div>
                    <p className="font-semibold text-[#0F172A] text-sm sm:text-base">
                      {item.title}
                    </p>
                    <p className="mt-1 text-sm text-[#0F172A]/72 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
