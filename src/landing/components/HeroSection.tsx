import { useEffect, useState } from 'react';

interface HeroSectionProps {
  onStartTrial: () => void;
  onOpenDemo: () => void;
  highlightDemo?: boolean;
}

const TOP_PILLS = [
  'Kasir POS & Pembukuan Real-Time',
  'Sinkron Cloud & Siap Offline PWA',
  'Laporan Harian Auto-WhatsApp 22.00',
] as const;

const ROTATING_WORDS = ['Real-Time', 'Otomatis', 'Akurat', 'Terukur'] as const;

const LEFT_POPUPS = [
  {
    meta: 'Pemasukan Baru • Baru saja',
    amount: '+ Rp 4.850.000',
    note: 'Pelunasan Invoice #204',
  },
  {
    meta: 'Kasir QRIS • 1 menit lalu',
    amount: '+ Rp 640.000',
    note: '14 Transaksi Terverifikasi',
  },
  {
    meta: 'Order Grosir • 3 menit lalu',
    amount: '+ Rp 2.150.000',
    note: 'Stok Dual-UOM Otomatis',
  },
] as const;

const RIGHT_POPUPS = [
  {
    meta: 'Proyeksi Laba Bersih',
    value: '+24,5% Bulan Ini',
    note: 'Arus kas sangat sehat',
  },
  {
    meta: 'Smart Alert Persediaan',
    value: '98% Stok Terjaga',
    note: 'Notifikasi otomatis < 5 unit',
  },
  {
    meta: 'Auto-Laporan WA 22.00',
    value: 'Terkirim ke Owner',
    note: 'Rekap omzet & laba harian',
  },
] as const;

const MINI_STATUSES = [
  'Rekap otomatis selesai dalam 0,4 dtk',
  'Mode Offline PWA aktif · Siap sinkron',
  'Ekspor PDF & Excel siap dalam 1 klik',
] as const;

export function HeroSection({ onStartTrial, onOpenDemo }: HeroSectionProps) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setTick((prev) => prev + 1);
    }, 3200);
    return () => window.clearInterval(interval);
  }, []);

  const topPill = TOP_PILLS[tick % TOP_PILLS.length];
  const rotatingWord = ROTATING_WORDS[tick % ROTATING_WORDS.length];
  const leftPopup = LEFT_POPUPS[tick % LEFT_POPUPS.length];
  const rightPopup = RIGHT_POPUPS[tick % RIGHT_POPUPS.length];
  const miniStatus = MINI_STATUSES[tick % MINI_STATUSES.length];

  return (
    <section className="relative overflow-hidden">
      <div className="relative max-w-7xl mx-auto px-6 pt-16 pb-24">
        {/* Ambient Glow Blobs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 left-1/4 w-96 h-96 bg-blue-400/20 rounded-full blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-20 right-1/4 w-80 h-80 bg-cyan-300/20 rounded-full blur-3xl"
        />

        {/* Container Heading + Floating Pop-Ups */}
        <div className="relative flex flex-col items-center text-center">
          {/* Pop-up Badge Atas */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/80 border border-blue-200/80 shadow-sm text-xs font-semibold text-blue-700 mb-6">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span key={`pill-${tick}`} className="fade-swap">
              {topPill}
            </span>
          </div>

          {/* FLOATING POP-UP 1: Kiri Atas (Transaksi Masuk) */}
          <div className="hidden lg:flex items-center gap-3 glass-card rounded-2xl p-3.5 w-64 text-left absolute left-2 top-8 animate-float-1">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19 14l-7 7m0 0l-7-7m7 7V3"
                />
              </svg>
            </div>
            <div key={`left-${tick}`} className="fade-swap overflow-hidden">
              <p className="text-[11px] font-medium text-slate-500 truncate">
                {leftPopup.meta}
              </p>
              <p className="text-sm font-bold text-slate-900 truncate tabular-nums">
                {leftPopup.amount}
              </p>
              <p className="text-[11px] text-emerald-600 font-semibold truncate">
                {leftPopup.note}
              </p>
            </div>
          </div>

          {/* FLOATING POP-UP 2: Kanan Atas (Peringatan / Insight) */}
          <div className="hidden lg:flex items-center gap-3 glass-card rounded-2xl p-3.5 w-64 text-left absolute right-2 top-16 animate-float-2">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
                />
              </svg>
            </div>
            <div key={`right-${tick}`} className="fade-swap overflow-hidden">
              <p className="text-[11px] font-medium text-slate-500 truncate">
                {rightPopup.meta}
              </p>
              <p className="text-sm font-bold text-slate-900 truncate tabular-nums">
                {rightPopup.value}
              </p>
              <p className="text-[11px] text-blue-600 font-semibold truncate">
                {rightPopup.note}
              </p>
            </div>
          </div>

          {/* FLOATING POP-UP 3: Kiri Bawah (Status Otomatis) */}
          <div className="hidden lg:flex items-center gap-2.5 glass-card rounded-full px-4 py-2 text-left absolute left-12 bottom-4 animate-float-3">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0" />
            <p
              key={`mini-${tick}`}
              className="text-xs font-semibold text-slate-700 fade-swap"
            >
              {miniStatus}
            </p>
          </div>

          {/* Main Heading */}
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-slate-900 leading-[1.15] max-w-3xl text-balance">
            Pantau Arus Kas Bisnis Secara{' '}
            <span
              key={`word-${tick}`}
              className="inline-block text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-cyan-500 fade-swap"
            >
              {rotatingWord}
            </span>
            , Tanpa Ribet Rekap Manual.
          </h1>

          {/* Subheading */}
          <p className="mt-6 text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
            Kura Flow-In membantu pemilik bisnis mencatat pemasukan, mengontrol
            pengeluaran, dan membaca proyeksi laba bersih dalam satu dashboard otomatis.
          </p>

          {/* CTA Buttons */}
          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={onStartTrial}
              className="px-7 py-3.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm sm:text-base shadow-lg shadow-blue-600/30 flex items-center gap-2 transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Mulai Sekarang
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M5 12h14m-7-7l7 7-7 7"
                />
              </svg>
            </button>
            <button
              type="button"
              onClick={onOpenDemo}
              className="px-7 py-3.5 rounded-full bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm sm:text-base border border-slate-200 shadow-sm flex items-center gap-2 transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <svg
                className="w-5 h-5 text-blue-600"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              Lihat Demo Interaktif
            </button>
          </div>

          <p className="mt-4 text-xs text-slate-500 font-medium">
            Tanpa kartu kredit &bull; Siap pakai dalam 5 menit &bull; Ekspor PDF &amp; Excel
          </p>
        </div>
      </div>
    </section>
  );
}
