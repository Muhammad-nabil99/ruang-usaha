import {
  Activity,
  BellRing,
  FileSpreadsheet,
  ShieldCheck,
} from 'lucide-react';

export function AboutFeaturesSection() {
  return (
    <section id="tentang" className="py-20 sm:py-24 relative overflow-hidden">
      {/* Ambient blue orbs for glass refraction */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 -left-24 w-96 h-96 rounded-full bg-[#60A5FA]/24 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-12 -right-24 w-96 h-96 rounded-full bg-[#38BDF8]/22 blur-3xl"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Bagian About (Singkat & Visi) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end pb-14 sm:pb-16 border-b border-[#2563EB]/12">
          <div className="lg:col-span-6">
            <p className="text-xs font-bold tracking-[0.16em] uppercase text-[#2563EB]">
              TENTANG KURA FLOW-IN
            </p>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] text-balance">
              Ketelitian Pencatatan Bertemu Kelancaran Aliran Dana Bisnis
            </h2>
          </div>
          <div className="lg:col-span-6">
            <p className="text-base sm:text-lg text-[#0F172A]/72 leading-relaxed">
              Kura Flow-In menggabungkan ketelitian pencatatan (
              <span className="font-semibold text-[#0F172A]">Kura</span>) dengan
              kelancaran aliran dana bisnis (
              <span className="font-semibold text-[#0F172A]">Flow-In</span>) agar setiap
              pengusaha dapat mengambil keputusan ekspansi, pengadaan stok, hingga
              rekrutmen berbasis data nyata—bukan sekadar feeling.
            </p>
          </div>
        </div>

        {/* Fitur Utama — Bento Grid 4 Kartu Glassmorphism */}
        <div id="fitur" className="pt-14 sm:pt-16 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-bold tracking-[0.14em] uppercase text-[#2563EB]">
                Fitur Unggulan
              </p>
              <h3 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
                Semua Alat Kontrol Cashflow dalam Satu Ruang Kerja
              </h3>
            </div>
            <p className="text-sm text-[#0F172A]/68 max-w-sm">
              Dirancang ringkas untuk pemilik usaha, namun cukup akurat untuk laporan
              keuangan formal.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Card 1 — Real-Time Cashflow Tracker (Wide) */}
            <article className="md:col-span-7 rounded-3xl glass-surface p-7 sm:p-8 flex flex-col justify-between gap-6 hover:bg-white/80 hover:border-[#60A5FA]/60 transition-all duration-200">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-[#DBEAFE]/90 border border-white inline-flex items-center justify-center shadow-xs">
                  <Activity className="w-6 h-6 text-[#2563EB]" />
                </div>
                <h4 className="mt-5 font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
                  Real-Time Cashflow Tracker
                </h4>
                <p className="mt-2.5 text-sm sm:text-base text-[#0F172A]/72 leading-relaxed max-w-xl">
                  Pantau aliran uang masuk dan keluar harian per rekening atau cabang.
                  Setiap mutasi langsung tercermin pada saldo bersih tanpa menunggu tutup
                  buku akhir bulan.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-5 border-t border-[#2563EB]/12">
                <div>
                  <p className="text-xs text-[#0F172A]/55">Kas Operasional</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                    Rp 94,2 jt
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#0F172A]/55">Rekening QRIS</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#2563EB] tabular-nums">
                    Rp 61,8 jt
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#0F172A]/55">Kas Cadangan</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                    Rp 92,6 jt
                  </p>
                </div>
              </div>
            </article>

            {/* Card 2 — Smart Budgeting & Alert */}
            <article className="md:col-span-5 rounded-3xl glass-surface p-7 sm:p-8 flex flex-col justify-between gap-6 hover:bg-white/80 hover:border-[#60A5FA]/60 transition-all duration-200">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-[#DBEAFE]/90 border border-white inline-flex items-center justify-center shadow-xs">
                  <BellRing className="w-6 h-6 text-[#2563EB]" />
                </div>
                <h4 className="mt-5 font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
                  Smart Budgeting &amp; Alert
                </h4>
                <p className="mt-2.5 text-sm sm:text-base text-[#0F172A]/72 leading-relaxed">
                  Batasi pos pengeluaran operasional dan dapatkan pengingat tagihan jatuh
                  tempo sebelum anggaran membengkak.
                </p>
              </div>

              <div className="space-y-2.5 pt-5 border-t border-[#2563EB]/12">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="text-[#0F172A]/75">Pos Pemasaran &amp; Iklan</span>
                  <span className="font-mono text-[#2563EB] font-semibold tabular-nums">
                    78% terpakai
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#DBEAFE]/80 overflow-hidden">
                  <div className="h-full w-[78%] rounded-full bg-gradient-to-r from-[#2563EB] to-[#38BDF8]" />
                </div>
                <p className="text-xs text-[#0F172A]/60">
                  Pengingat otomatis aktif saat mencapai 85% batas bulanan.
                </p>
              </div>
            </article>

            {/* Card 3 — Laporan Keuangan Otomatis */}
            <article className="md:col-span-5 rounded-3xl glass-surface p-7 sm:p-8 flex flex-col justify-between gap-6 hover:bg-white/80 hover:border-[#60A5FA]/60 transition-all duration-200">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-[#DBEAFE]/90 border border-white inline-flex items-center justify-center shadow-xs">
                  <FileSpreadsheet className="w-6 h-6 text-[#2563EB]" />
                </div>
                <h4 className="mt-5 font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
                  Laporan Keuangan Otomatis
                </h4>
                <p className="mt-2.5 text-sm sm:text-base text-[#0F172A]/72 leading-relaxed">
                  Ekspor laporan Laba Rugi, Arus Kas, dan Neraca ke PDF/Excel dalam satu
                  klik tanpa perlu merangkai rumus manual.
                </p>
              </div>

              <div className="pt-5 border-t border-[#2563EB]/12 flex items-center justify-between text-xs text-[#0F172A]/75">
                <span>Laba Rugi · Arus Kas · Neraca</span>
                <span className="font-mono font-semibold text-[#2563EB]">PDF / XLSX</span>
              </div>
            </article>

            {/* Card 4 — Multi-User & Hak Akses (Wide) */}
            <article className="md:col-span-7 rounded-3xl glass-surface p-7 sm:p-8 flex flex-col justify-between gap-6 hover:bg-white/80 hover:border-[#60A5FA]/60 transition-all duration-200">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-[#DBEAFE]/90 border border-white inline-flex items-center justify-center shadow-xs">
                  <ShieldCheck className="w-6 h-6 text-[#2563EB]" />
                </div>
                <h4 className="mt-5 font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
                  Multi-User &amp; Hak Akses
                </h4>
                <p className="mt-2.5 text-sm sm:text-base text-[#0F172A]/72 leading-relaxed max-w-xl">
                  Pisahkan akses antara staf kasir/admin input dan pemilik bisnis (hanya
                  lihat laporan). Setiap perubahan transaksi tercatat lengkap pada jejak
                  audit internal.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-5 border-t border-[#2563EB]/12 text-xs">
                <div className="py-2.5 px-3 rounded-xl bg-white/70 border border-white/90">
                  <p className="font-semibold text-[#0F172A]">Owner / Direktur</p>
                  <p className="mt-0.5 text-[#0F172A]/65">Akses penuh &amp; laporan laba</p>
                </div>
                <div className="py-2.5 px-3 rounded-xl bg-white/70 border border-white/90">
                  <p className="font-semibold text-[#0F172A]">Admin Keuangan</p>
                  <p className="mt-0.5 text-[#0F172A]/65">Impor mutasi &amp; rekonsiliasi</p>
                </div>
                <div className="py-2.5 px-3 rounded-xl bg-white/70 border border-white/90">
                  <p className="font-semibold text-[#0F172A]">Staf Kasir Cabang</p>
                  <p className="mt-0.5 text-[#0F172A]/65">Input harian tanpa lihat saldo</p>
                </div>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
