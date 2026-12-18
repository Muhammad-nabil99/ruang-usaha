import { useEffect, useState } from 'react';
import {
  Activity,
  BellRing,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  MessageCircle,
  Package,
  Play,
  Printer,
  QrCode,
  Receipt,
  Wifi,
} from 'lucide-react';

interface DemoState {
  /** Which target position the cursor is currently at: 0 = entry, 1 = target 1, 2 = target 2, 3 = target 3 */
  cursorTarget: 0 | 1 | 2 | 3;
  /** How many click actions have been applied in this card's demo (0..3) */
  appliedStep: 0 | 1 | 2 | 3;
  /** Whether the cursor is currently pressing down + showing click ripple */
  clicking: boolean;
  /** Monotonic key so the click ripple restarts cleanly on every click */
  rippleKey: number;
}

const INITIAL_DEMO_STATE: DemoState = {
  cursorTarget: 0,
  appliedStep: 0,
  clicking: false,
  rippleKey: 0,
};

interface CursorOverlayProps {
  visible: boolean;
  x: number;
  y: number;
  clicking: boolean;
  rippleKey: number;
  label?: string;
}

function AnimatedCursor({
  visible,
  x,
  y,
  clicking,
  rippleKey,
  label,
}: CursorOverlayProps) {
  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-30 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
      style={{ left: `${x}%`, top: `${y}%` }}
    >
      {/* Click ripple ring */}
      {clicking && (
        <span
          key={rippleKey}
          className="animate-kf-ripple absolute left-1 top-1 h-7 w-7 rounded-full border-2 border-[#2563EB] bg-[#60A5FA]/25"
        />
      )}

      {/* Pointer arrow SVG */}
      <svg
        viewBox="0 0 24 24"
        className={`h-6 w-6 drop-shadow-[0_4px_10px_rgba(15,23,42,0.32)] transition-transform duration-150 ${
          clicking ? 'scale-85' : 'scale-100'
        }`}
        fill="none"
      >
        <path
          d="M4.5 3.2L19.4 12.1L12.6 13.7L9.3 19.9L4.5 3.2Z"
          fill="#0F172A"
          stroke="#FFFFFF"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      </svg>

      {/* Action badge next to cursor */}
      {label && (
        <span className="ml-4 -mt-1 inline-flex items-center whitespace-nowrap rounded-full bg-[#0F172A]/90 px-2 py-0.5 text-[10px] font-semibold tracking-tight text-white shadow-md backdrop-blur-sm">
          {label}
        </span>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Card 1 Mini-Demo: Real-Time Cashflow Tracker                               */
/* -------------------------------------------------------------------------- */
function CashflowMiniDemo({
  active,
  demo,
}: {
  active: boolean;
  demo: DemoState;
}) {
  const isQuarterly = active && demo.appliedStep >= 1;
  const isDecFocused = active && demo.appliedStep >= 2;
  const isSynced = active && demo.appliedStep >= 3;

  const bars = isQuarterly
    ? [
        { label: 'Jul', pct: 54 },
        { label: 'Agu', pct: 66 },
        { label: 'Sep', pct: 60 },
        { label: 'Okt', pct: 76 },
        { label: 'Nov', pct: 82 },
        { label: 'Des', pct: 96 },
      ]
    : [
        { label: 'Jul', pct: 38 },
        { label: 'Agu', pct: 48 },
        { label: 'Sep', pct: 44 },
        { label: 'Okt', pct: 58 },
        { label: 'Nov', pct: 64 },
        { label: 'Des', pct: 72 },
      ];

  const cursorPos =
    demo.cursorTarget === 0
      ? { x: 18, y: 78, label: undefined }
      : demo.cursorTarget === 1
        ? { x: 82, y: 15, label: 'Klik Kuartal' }
        : demo.cursorTarget === 2
          ? { x: 86, y: 48, label: 'Klik Bar Des' }
          : { x: 24, y: 80, label: 'Saldo Bersih ✓' };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#2563EB]/14 bg-white/78 p-4 shadow-xs backdrop-blur-md">
      <AnimatedCursor
        visible={active}
        x={cursorPos.x}
        y={cursorPos.y}
        clicking={demo.clicking}
        rippleKey={demo.rippleKey}
        label={cursorPos.label}
      />

      {/* Top mini-bar */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#2563EB]/10">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#0F172A]/80">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>{isSynced ? 'Realtime · Tersinkron ✓' : 'Arus Kas Realtime'}</span>
        </div>
        <div className="inline-flex rounded-lg bg-[#EFF6FF] p-0.5 text-[10px] font-semibold">
          <span
            className={`rounded-md px-2 py-0.5 transition-all duration-300 ${
              !isQuarterly
                ? 'bg-[#2563EB] text-white shadow-xs'
                : 'text-[#0F172A]/60'
            }`}
          >
            Bulanan
          </span>
          <span
            className={`rounded-md px-2 py-0.5 transition-all duration-300 ${
              isQuarterly
                ? 'bg-[#2563EB] text-white shadow-xs'
                : 'text-[#0F172A]/60'
            }`}
          >
            Kuartal
          </span>
        </div>
      </div>

      {/* Mini Bar Chart */}
      <div className="mt-3 flex items-end gap-2 h-20 px-1">
        {bars.map((bar, idx) => {
          const isLast = idx === bars.length - 1;
          const highlighted = isLast && isDecFocused;
          return (
            <div
              key={bar.label}
              className="flex-1 flex flex-col items-center gap-1 h-full justify-end"
            >
              <div className="relative w-full flex items-end justify-center h-full">
                {highlighted && (
                  <span className="absolute -top-5 whitespace-nowrap rounded-md bg-[#0F172A] px-1.5 py-0.5 text-[9px] font-mono font-semibold text-white shadow-sm">
                    +18,4%
                  </span>
                )}
                <div
                  className={`w-full rounded-t-md transition-all duration-500 ${
                    highlighted
                      ? 'bg-gradient-to-t from-[#1D4ED8] to-[#38BDF8] shadow-[0_0_16px_rgba(37,99,235,0.45)]'
                      : isLast
                        ? 'bg-[#2563EB]/75'
                        : 'bg-[#93C5FD]/65'
                  }`}
                  style={{ height: `${bar.pct}%` }}
                />
              </div>
              <span
                className={`text-[10px] font-medium ${
                  highlighted ? 'text-[#2563EB] font-bold' : 'text-[#0F172A]/50'
                }`}
              >
                {bar.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* 3 Real Dashboard Metrics */}
      <div className="mt-3.5 grid grid-cols-3 gap-2.5 pt-3 border-t border-[#2563EB]/10">
        <div
          className={`rounded-xl p-2 transition-colors duration-300 ${
            isSynced ? 'bg-[#DBEAFE]/80 ring-1 ring-[#2563EB]/30' : isDecFocused ? 'bg-[#EFF6FF]' : 'bg-transparent'
          }`}
        >
          <p className="text-[10px] text-[#0F172A]/55">Saldo Kas Bersih</p>
          <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-[#0F172A] tabular-nums">
            {isQuarterly ? 'Rp 142,8 jt' : 'Rp 48,6 jt'}
          </p>
        </div>
        <div className="rounded-xl p-2">
          <p className="text-[10px] text-[#0F172A]/55">Tunai &amp; QRIS</p>
          <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-[#2563EB] tabular-nums">
            {isQuarterly ? 'Rp 98,4 jt' : 'Rp 32,4 jt'}
          </p>
        </div>
        <div className="rounded-xl p-2">
          <p className="text-[10px] text-[#0F172A]/55">Aset Stok &amp; Piutang</p>
          <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-[#0F172A] tabular-nums">
            {isQuarterly ? 'Rp 44,4 jt' : 'Rp 16,2 jt'}
          </p>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Card 2 Mini-Demo: Smart Alert: Stok, Hutang & Rasio Biaya                  */
/* -------------------------------------------------------------------------- */
function SmartAlertMiniDemo({
  active,
  demo,
}: {
  active: boolean;
  demo: DemoState;
}) {
  const restocked = active && demo.appliedStep >= 1;
  const debtPaid = active && demo.appliedStep >= 2;
  const ratioChecked = active && demo.appliedStep >= 3;
  const remainingAlerts = (restocked ? 0 : 1) + (debtPaid ? 0 : 1);

  const cursorPos =
    demo.cursorTarget === 0
      ? { x: 20, y: 18, label: undefined }
      : demo.cursorTarget === 1
        ? { x: 80, y: 38, label: 'Klik Restok +20' }
        : demo.cursorTarget === 2
          ? { x: 82, y: 66, label: 'Klik Bayar Tempo' }
          : { x: 70, y: 88, label: 'Rasio 62% Sehat ✓' };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#2563EB]/14 bg-white/78 p-4 shadow-xs backdrop-blur-md space-y-2.5">
      <AnimatedCursor
        visible={active}
        x={cursorPos.x}
        y={cursorPos.y}
        clicking={demo.clicking}
        rippleKey={demo.rippleKey}
        label={cursorPos.label}
      />

      {/* Alert Header */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#2563EB]/10">
        <span className="text-[11px] font-semibold text-[#0F172A]/80">
          Perlu Perhatian
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold transition-colors duration-300 ${
            remainingAlerts === 0
              ? 'bg-emerald-100 text-emerald-700'
              : 'bg-amber-100 text-amber-700'
          }`}
        >
          {remainingAlerts === 0 ? (
            <>
              <CheckCircle2 className="w-3 h-3" />
              Semua Aman ✓
            </>
          ) : (
            `${remainingAlerts} Peringatan`
          )}
        </span>
      </div>

      {/* Item 1: Low Stock */}
      <div
        className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 transition-all duration-300 ${
          restocked
            ? 'border-emerald-200 bg-emerald-50/80'
            : 'border-amber-200/80 bg-amber-50/70'
        }`}
      >
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#0F172A] truncate">
            Kopi Arabika 1Kg
          </p>
          <p
            className={`text-[10px] font-medium ${
              restocked ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {restocked ? 'Stok 23 unit · Terisi ✓' : 'Stok menipis · sisa 3 unit'}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-bold transition-all duration-300 ${
            restocked
              ? 'bg-emerald-600 text-white'
              : 'bg-[#2563EB] text-white shadow-xs'
          }`}
        >
          {restocked ? 'Terisi ✓' : 'Restok +20'}
        </span>
      </div>

      {/* Item 2: Supplier Debt */}
      <div
        className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 transition-all duration-300 ${
          debtPaid
            ? 'border-emerald-200 bg-emerald-50/80'
            : 'border-rose-200/80 bg-rose-50/70'
        }`}
      >
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#0F172A] truncate">
            PT Sumber Makmur
          </p>
          <p
            className={`text-[10px] font-medium ${
              debtPaid ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {debtPaid ? 'Hutang Supplier · Lunas ✓' : 'Jatuh tempo 2 hari · Rp 3,2 jt'}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-bold transition-all duration-300 ${
            debtPaid
              ? 'bg-emerald-600 text-white'
              : 'bg-[#0F172A] text-white shadow-xs'
          }`}
        >
          {debtPaid ? 'Lunas ✓' : 'Bayar'}
        </span>
      </div>

      {/* Rasio Biaya Bar */}
      <div
        className={`pt-1 rounded-lg px-1.5 pb-1 transition-colors duration-300 ${
          ratioChecked ? 'bg-emerald-50/70' : ''
        }`}
      >
        <div className="flex items-center justify-between text-[10px] font-medium text-[#0F172A]/65">
          <span>Rasio Biaya vs Omzet (HPP &amp; Ops)</span>
          <span className="font-mono font-semibold text-[#2563EB] tabular-nums">
            {debtPaid ? '62% Sehat' : '74% Pantau'}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#DBEAFE] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              debtPaid
                ? 'w-[62%] bg-gradient-to-r from-emerald-500 to-[#38BDF8]'
                : 'w-[74%] bg-gradient-to-r from-[#2563EB] to-[#38BDF8]'
            }`}
          />
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Card 3 Mini-Demo: Laporan Keuangan & Auto-WA 22.00                         */
/* -------------------------------------------------------------------------- */
function ReportsWaMiniDemo({
  active,
  demo,
}: {
  active: boolean;
  demo: DemoState;
}) {
  const excelDone = active && demo.appliedStep >= 1;
  const pdfDone = active && demo.appliedStep >= 2;
  const waSent = active && demo.appliedStep >= 3;

  const cursorPos =
    demo.cursorTarget === 0
      ? { x: 22, y: 52, label: undefined }
      : demo.cursorTarget === 1
        ? { x: 68, y: 20, label: 'Unduh Excel' }
        : demo.cursorTarget === 2
          ? { x: 86, y: 20, label: 'Cetak PDF' }
          : { x: 80, y: 78, label: 'Kirim Auto-WA' };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#2563EB]/14 bg-white/78 p-4 shadow-xs backdrop-blur-md space-y-3">
      <AnimatedCursor
        visible={active}
        x={cursorPos.x}
        y={cursorPos.y}
        clicking={demo.clicking}
        rippleKey={demo.rippleKey}
        label={cursorPos.label}
      />

      {/* Export Bar */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#2563EB]/10">
        <div>
          <p className="text-[11px] font-semibold text-[#0F172A]">
            Laba Rugi · Arus Kas · Stok
          </p>
          <p className="text-[10px] text-[#0F172A]/55">
            Rekap siap ekspor 1-klik
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition-all duration-300 ${
              excelDone
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-[#DBEAFE] text-[#1D4ED8]'
            }`}
          >
            {excelDone ? <Check className="w-3 h-3" /> : <Download className="w-3 h-3" />}
            {excelDone ? 'Excel ✓' : 'Excel'}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold transition-all duration-300 ${
              pdfDone
                ? 'bg-[#2563EB] text-white shadow-xs'
                : 'bg-[#F1F5F9] text-[#0F172A]/70'
            }`}
          >
            {pdfDone ? 'PDF ✓' : 'PDF'}
          </span>
        </div>
      </div>

      {/* Mini P&L Summary */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-[#EFF6FF]/90 p-2.5">
          <p className="text-[10px] text-[#0F172A]/55">Laba Bersih Bulan Ini</p>
          <p className="mt-0.5 font-mono text-xs font-bold text-[#1D4ED8] tabular-nums">
            Rp 18,45 jt
          </p>
        </div>
        <div className="rounded-xl bg-[#F8FAFC] p-2.5 border border-[#2563EB]/10">
          <p className="text-[10px] text-[#0F172A]/55">Mutasi Stok</p>
          <p className="mt-0.5 font-mono text-xs font-bold text-[#0F172A] tabular-nums">
            342 transaksi
          </p>
        </div>
      </div>

      {/* Auto-WA 22.00 Panel */}
      <div
        className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 transition-all duration-300 ${
          waSent
            ? 'border-emerald-300 bg-emerald-50/90'
            : 'border-[#2563EB]/15 bg-white/90'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`h-7 w-7 shrink-0 rounded-lg inline-flex items-center justify-center transition-colors ${
              waSent ? 'bg-emerald-600 text-white' : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#0F172A] truncate">
              Auto-Laporan WA 22.00
            </p>
            <p
              className={`text-[10px] truncate ${
                waSent ? 'text-emerald-700 font-semibold' : 'text-[#0F172A]/55'
              }`}
            >
              {waSent ? 'Terkirim ke WhatsApp Owner ✓' : 'Jadwal harian otomatis'}
            </p>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-bold transition-all duration-300 ${
            waSent
              ? 'bg-emerald-600 text-white'
              : 'bg-[#2563EB] text-white shadow-xs'
          }`}
        >
          {waSent ? 'Terkirim ✓' : 'Kirim WA'}
        </span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Card 4 Mini-Demo: Kasir (POS), Multi-Satuan & Produksi Batch               */
/* -------------------------------------------------------------------------- */
function PosBatchMiniDemo({
  active,
  demo,
}: {
  active: boolean;
  demo: DemoState;
}) {
  const qty = active && demo.appliedStep >= 1 ? 2 : 1;
  const qrisSelected = active && demo.appliedStep >= 2;
  const paid = active && demo.appliedStep >= 3;
  const batchGrams = qty === 2 ? 964 : 982;
  const totalLabel = qty === 2 ? 'Rp 44.000' : 'Rp 22.000';

  const cursorPos =
    demo.cursorTarget === 0
      ? { x: 20, y: 22, label: undefined }
      : demo.cursorTarget === 1
        ? { x: 88, y: 20, label: 'Tambah Qty ×2' }
        : demo.cursorTarget === 2
          ? { x: 50, y: 60, label: 'Pilih QRIS' }
          : { x: 76, y: 84, label: paid ? 'Struk 58mm ✓' : 'Bayar & Cetak' };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#2563EB]/14 bg-white/78 p-4 shadow-xs backdrop-blur-md space-y-3">
      <AnimatedCursor
        visible={active}
        x={cursorPos.x}
        y={cursorPos.y}
        clicking={demo.clicking}
        rippleKey={demo.rippleKey}
        label={cursorPos.label}
      />

      {/* Cart item row */}
      <div className="flex items-center justify-between gap-2 rounded-xl bg-[#EFF6FF]/80 px-3 py-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#0F172A] truncate">
            Es Kopi Susu Gula Aren
          </p>
          <p className="text-[10px] text-[#0F172A]/60 font-mono tabular-nums">
            Rp 22.000 / cup · Dual-UOM aktif
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono text-xs font-bold text-[#0F172A] tabular-nums">
            ×{qty}
          </span>
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-xs font-bold transition-colors ${
              qty === 2
                ? 'bg-[#2563EB] text-white'
                : 'bg-white text-[#2563EB] border border-[#2563EB]/25'
            }`}
          >
            +
          </span>
        </div>
      </div>

      {/* Dual-UOM & Batch Deduction Strip */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#2563EB]/12 bg-white/90 px-3 py-2 text-[10px]">
        <div className="flex items-center gap-1.5 text-[#0F172A]/75 font-medium">
          <Package className="w-3.5 h-3.5 text-[#2563EB]" />
          <span>Stok Batch Biji Kopi</span>
        </div>
        <span className="font-mono font-bold text-[#1D4ED8] tabular-nums">
          {batchGrams} gr{' '}
          <span className="text-[#0F172A]/45 font-normal">
            (-{qty * 18} gr)
          </span>
        </span>
      </div>

      {/* Payment method pills */}
      <div className="grid grid-cols-3 gap-1.5 text-[10px] font-semibold">
        <span
          className={`rounded-lg py-1.5 text-center border transition-all ${
            !qrisSelected
              ? 'border-[#2563EB] bg-[#DBEAFE]/70 text-[#1D4ED8]'
              : 'border-[#2563EB]/12 bg-white/80 text-[#0F172A]/60'
          }`}
        >
          Tunai
        </span>
        <span
          className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 border transition-all ${
            qrisSelected
              ? 'border-[#2563EB] bg-[#2563EB] text-white shadow-xs'
              : 'border-[#2563EB]/12 bg-white/80 text-[#0F172A]/60'
          }`}
        >
          <QrCode className="w-3 h-3" />
          QRIS
        </span>
        <span className="rounded-lg py-1.5 text-center border border-[#2563EB]/12 bg-white/80 text-[#0F172A]/60">
          Hutang
        </span>
      </div>

      {/* Checkout & Thermal Receipt Bar */}
      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#2563EB]/10">
        <div>
          <p className="text-[10px] text-[#0F172A]/55 inline-flex items-center gap-1">
            <Wifi className="w-3 h-3 text-emerald-600" />
            Siap Offline PWA
          </p>
          <p className="font-mono text-sm font-bold text-[#0F172A] tabular-nums">
            {totalLabel}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold transition-all duration-300 ${
            paid
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-gradient-to-r from-[#2563EB] to-[#0284C7] text-white shadow-xs'
          }`}
        >
          {paid ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              Struk 58mm · Lunas ✓
            </>
          ) : (
            <>
              <Printer className="w-3.5 h-3.5" />
              Bayar &amp; Cetak Struk
            </>
          )}
        </span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Section                                                               */
/* -------------------------------------------------------------------------- */
export function AboutFeaturesSection() {
  const [activeCard, setActiveCard] = useState(0);
  const [cycleKey, setCycleKey] = useState(0);
  const [demo, setDemo] = useState<DemoState>(INITIAL_DEMO_STATE);

  // Unified deterministic timeline: moves cursor -> clicks -> updates state -> advances to next card
  useEffect(() => {
    setDemo(INITIAL_DEMO_STATE);

    const timeouts: number[] = [];
    const schedule = (ms: number, fn: () => void) => {
      timeouts.push(window.setTimeout(fn, ms));
    };

    // Action 1: glide to target 1 -> click -> release
    schedule(350, () =>
      setDemo((prev) => ({ ...prev, cursorTarget: 1 }))
    );
    schedule(950, () =>
      setDemo((prev) => ({
        ...prev,
        appliedStep: 1,
        clicking: true,
        rippleKey: prev.rippleKey + 1,
      }))
    );
    schedule(1400, () =>
      setDemo((prev) => ({ ...prev, clicking: false }))
    );

    // Action 2: glide to target 2 -> click -> release
    schedule(1750, () =>
      setDemo((prev) => ({ ...prev, cursorTarget: 2 }))
    );
    schedule(2350, () =>
      setDemo((prev) => ({
        ...prev,
        appliedStep: 2,
        clicking: true,
        rippleKey: prev.rippleKey + 1,
      }))
    );
    schedule(2800, () =>
      setDemo((prev) => ({ ...prev, clicking: false }))
    );

    // Action 3: glide to target 3 -> click -> release
    schedule(3150, () =>
      setDemo((prev) => ({ ...prev, cursorTarget: 3 }))
    );
    schedule(3750, () =>
      setDemo((prev) => ({
        ...prev,
        appliedStep: 3,
        clicking: true,
        rippleKey: prev.rippleKey + 1,
      }))
    );
    schedule(4200, () =>
      setDemo((prev) => ({ ...prev, clicking: false }))
    );

    // Advance sequentially to the next card
    schedule(5200, () => {
      setActiveCard((prev) => (prev + 1) % 4);
      setCycleKey((k) => k + 1);
    });

    return () => {
      timeouts.forEach((id) => window.clearTimeout(id));
    };
  }, [activeCard, cycleKey]);

  const handleSelectCard = (index: number) => {
    setActiveCard(index);
    setCycleKey((k) => k + 1);
  };

  const getCardClasses = (index: number, colSpan: string) => {
    const isActive = activeCard === index;
    return `${colSpan} relative overflow-hidden rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-5 cursor-pointer transition-all duration-300 ${
      isActive
        ? 'bg-white/90 border border-[#60A5FA]/80 ring-2 ring-[#2563EB]/30 shadow-[0_24px_56px_-20px_rgba(37,99,235,0.34)] scale-[1.005]'
        : 'glass-surface hover:bg-white/82 hover:border-[#60A5FA]/60'
    }`;
  };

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

        {/* Fitur Utama — Bento Grid 4 Kartu Glassmorphism dengan Demo Kursor Bergantian */}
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
              Klik kartu mana saja untuk langsung memutar simulasi fitur, atau biarkan
              berjalan bergantian secara otomatis.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Card 1 — Real-Time Cashflow Tracker (Wide) */}
            <article
              onClick={() => handleSelectCard(0)}
              className={getCardClasses(0, 'md:col-span-7')}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#DBEAFE]/90 border border-white inline-flex items-center justify-center shadow-xs">
                    <Activity className="w-5 h-5 text-[#2563EB]" />
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      activeCard === 0
                        ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                        : 'bg-[#F1F5F9] text-[#0F172A]/55'
                    }`}
                  >
                    {activeCard === 0 ? (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB] animate-ping" />
                        Demo Aktif
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" />
                        Lihat Demo
                      </>
                    )}
                  </span>
                </div>

                <h4 className="mt-4 font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
                  Real-Time Cashflow Tracker
                </h4>
                <p className="mt-2 text-sm text-[#0F172A]/72 leading-relaxed max-w-xl">
                  Pantau Saldo Kas Bersih, pemasukan Tunai &amp; QRIS, hingga Nilai Aset
                  Stok &amp; Piutang secara real-time dengan sinkronisasi otomatis dan
                  siap offline.
                </p>
              </div>

              <CashflowMiniDemo active={activeCard === 0} demo={demo} />
            </article>

            {/* Card 2 — Smart Alert: Stok, Hutang & Rasio Biaya */}
            <article
              onClick={() => handleSelectCard(1)}
              className={getCardClasses(1, 'md:col-span-5')}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#DBEAFE]/90 border border-white inline-flex items-center justify-center shadow-xs">
                    <BellRing className="w-5 h-5 text-[#2563EB]" />
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      activeCard === 1
                        ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                        : 'bg-[#F1F5F9] text-[#0F172A]/55'
                    }`}
                  >
                    {activeCard === 1 ? (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB] animate-ping" />
                        Demo Aktif
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" />
                        Lihat Demo
                      </>
                    )}
                  </span>
                </div>

                <h4 className="mt-4 font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
                  Smart Alert: Stok, Hutang &amp; Rasio Biaya
                </h4>
                <p className="mt-2 text-sm text-[#0F172A]/72 leading-relaxed">
                  Peringatan otomatis saat stok menipis (&lt; 5 unit), hutang supplier
                  mendekati jatuh tempo, serta kontrol rasio biaya terhadap omzet.
                </p>
              </div>

              <SmartAlertMiniDemo active={activeCard === 1} demo={demo} />
            </article>

            {/* Card 3 — Laporan Keuangan & Auto-WA 22.00 */}
            <article
              onClick={() => handleSelectCard(2)}
              className={getCardClasses(2, 'md:col-span-5')}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#DBEAFE]/90 border border-white inline-flex items-center justify-center shadow-xs">
                    <FileSpreadsheet className="w-5 h-5 text-[#2563EB]" />
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      activeCard === 2
                        ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                        : 'bg-[#F1F5F9] text-[#0F172A]/55'
                    }`}
                  >
                    {activeCard === 2 ? (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB] animate-ping" />
                        Demo Aktif
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" />
                        Lihat Demo
                      </>
                    )}
                  </span>
                </div>

                <h4 className="mt-4 font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
                  Laporan Keuangan &amp; Auto-WA 22.00
                </h4>
                <p className="mt-2 text-sm text-[#0F172A]/72 leading-relaxed">
                  Laba Rugi, Arus Kas, dan Mutasi Stok siap ekspor 1-klik ke Excel, CSV,
                  atau PDF—lengkap dengan ringkasan otomatis ke WhatsApp pukul 22.00.
                </p>
              </div>

              <ReportsWaMiniDemo active={activeCard === 2} demo={demo} />
            </article>

            {/* Card 4 — Kasir (POS), Multi-Satuan & Produksi Batch (Wide) */}
            <article
              onClick={() => handleSelectCard(3)}
              className={getCardClasses(3, 'md:col-span-7')}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#DBEAFE]/90 border border-white inline-flex items-center justify-center shadow-xs">
                    <Receipt className="w-5 h-5 text-[#2563EB]" />
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      activeCard === 3
                        ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                        : 'bg-[#F1F5F9] text-[#0F172A]/55'
                    }`}
                  >
                    {activeCard === 3 ? (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB] animate-ping" />
                        Demo Aktif
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" />
                        Lihat Demo
                      </>
                    )}
                  </span>
                </div>

                <h4 className="mt-4 font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
                  Kasir (POS), Multi-Satuan &amp; Produksi Batch
                </h4>
                <p className="mt-2 text-sm text-[#0F172A]/72 leading-relaxed max-w-xl">
                  Transaksi cepat Tunai, Transfer, QRIS, hingga Hutang dengan cetak struk
                  thermal 58mm/80mm &amp; Bluetooth, konversi stok grosir–eceran Dual-UOM,
                  serta mode Offline PWA.
                </p>
              </div>

              <PosBatchMiniDemo active={activeCard === 3} demo={demo} />
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
