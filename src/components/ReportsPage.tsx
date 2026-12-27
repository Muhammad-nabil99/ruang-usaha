import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bluetooth,
  Boxes,
  Coins,
  Copy,
  FileText,
  PackageCheck,
  Printer,
  Receipt,
  Sheet,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { BusinessRecord, PeriodMode, UserProfile, WaReportLog } from '../types';
import {
  activeSales,
  byKind,
  calcMetrics,
  copyToClipboard,
  customerReceivable,
  dayKey,
  downloadBlob,
  fmtDate,
  inPeriod,
  inventoryValue,
  money,
  nowIso,
  parseBatchOutputs,
  parseLines,
  periodStats,
  printableDocumentHTML,
  productSalesVelocity,
  reportStockRange,
  saleNumber,
  spreadsheetXML,
  stockSnapshot,
  sum,
  toTitleCase,
  units,
} from '../utils/ledger';
import { loadPaperScaleMode, printHtmlBluetooth } from '../utils/posPrinter';
import { CustomSelect } from './CustomSelect';
import { PrintExportModal } from './PrintExportModal';
import { TablePagination } from './TablePagination';
import { WhatsappReportPanel } from './WhatsappReportPanel';

interface ReportsPageProps {
  rows: BusinessRecord[];
  profile: UserProfile | null;
  waLogs: WaReportLog[];
  busy: boolean;
  onSaveWhatsappSettings: (settings: {
    whatsappNumber: string;
    waDailyReportEnabled: boolean;
    waReportTime: string;
  }) => Promise<boolean>;
  onSendWhatsappReportNow: (reportDate: string) => Promise<void>;
  onPrintHtml: (html: string, mode?: 'receipt' | 'export') => void;
  onToast: (msg: string) => void;
}

export function ReportsPage({
  rows,
  profile,
  waLogs,
  busy,
  onSaveWhatsappSettings,
  onSendWhatsappReportNow,
  onPrintHtml,
  onToast,
}: ReportsPageProps) {
  const [mode, setMode] = useState<PeriodMode>('day');
  const [dateVal, setDateVal] = useState(() => dayKey(nowIso()));
  const [exportStatus, setExportStatus] = useState('');
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [linesPage, setLinesPage] = useState(1);
  const [stockPage, setStockPage] = useState(1);
  const [yearPage, setYearPage] = useState(1);
  const [reportTab, setReportTab] = useState<'overview' | 'stock' | 'yearly' | 'wa'>('overview');
  const [productRankTab, setProductRankTab] = useState<'fast' | 'slow'>('fast');
  const LINES_PAGE_SIZE = 5;
  const STOCK_PAGE_SIZE = 5;
  const YEAR_PAGE_SIZE = 6;

  const effectiveValue =
    dateVal ||
    (mode === 'month'
      ? dayKey(nowIso()).slice(0, 7)
      : mode === 'year'
      ? String(new Date().getFullYear())
      : dayKey(nowIso()));

  const stats = useMemo(
    () => periodStats(rows, mode, effectiveValue),
    [rows, mode, effectiveValue]
  );

  const c = useMemo(() => calcMetrics(rows), [rows]);
  const [stockFrom, stockTo] = useMemo(
    () => reportStockRange(mode, effectiveValue),
    [mode, effectiveValue]
  );

  const products = useMemo(() => byKind(rows, 'product'), [rows]);
  const restockAndBatchCost = useMemo(
    () =>
      sum(
        byKind(rows, 'restock').filter(
          (x) => !x.voided && inPeriod(x.date, mode, effectiveValue)
        ),
        (x) => Number(x.amount)
      ) +
      sum(
        byKind(rows, 'batch').filter(
          (x) => !x.voided && inPeriod(x.date, mode, effectiveValue)
        ),
        (x) => Number(x.amount)
      ),
    [rows, mode, effectiveValue]
  );

  const allLines = useMemo(
    () =>
      stats.ss.flatMap((s) =>
        parseLines(s).map((l) => ({ ...l, date: s.date, category: s.category }))
      ),
    [stats.ss]
  );

  const periodCustomerPayments = useMemo(() => {
    const active = activeSales(rows);
    return byKind(rows, 'customer_payment').filter(
      (p) =>
        inPeriod(p.date, mode, effectiveValue) &&
        active.some((s) => s.ref_id === p.ref_id)
    );
  }, [rows, mode, effectiveValue]);

  const topProducts = useMemo(() => {
    const tops: Record<string, { name: string; qty: number; total: number }> = {};
    allLines.forEach((l) => {
      if (!tops[l.id]) tops[l.id] = { name: l.name, qty: 0, total: 0 };
      tops[l.id].qty += Number(l.qty);
      tops[l.id].total += Number(l.qty) * Number(l.sell);
    });
    return Object.values(tops)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);
  }, [allLines]);

  const yearlyBreakdown = useMemo(() => {
    if (mode !== 'year') return [];
    const yr = effectiveValue.slice(0, 4);
    return Array.from({ length: 12 }, (_, i) => {
      const v = `${yr}-${String(i + 1).padStart(2, '0')}-01`;
      const x = periodStats(rows, 'month', v);
      const label = new Date(v + 'T12:00:00').toLocaleDateString('id-ID', {
        month: 'long',
      });
      return {
        label,
        count: x.ss.length,
        qty: x.qty,
        revenue: x.revenue,
        cost: x.cost,
        net: x.revenue - x.cost - x.ops,
      };
    });
  }, [rows, mode, effectiveValue]);

  function buildReportExport() {
    const modeLabel = {
      day: 'Harian',
      week: 'Mingguan',
      month: 'Bulanan',
      year: 'Tahunan',
    }[mode];
    const metrics: [string, number][] = [
      ['Omzet / pemasukan periode', stats.revenue],
      ['Pemasukan diterima', stats.revenue],
      ['Pengeluaran operasional', stats.ops],
      ['Pembelian restok / bahan baku', restockAndBatchCost],
      ['HPP', stats.cost],
      ['Laba bersih', stats.revenue - stats.cost - stats.ops],
      ['Saldo kas saat ini', c.cash],
      ['Sisa hutang supplier', c.debt],
      ['Piutang customer', customerReceivable(rows)],
    ];
    const details = stats.ss.flatMap((s) =>
      parseLines(s).map((l) => [
        saleNumber(rows, s),
        new Date(s.date).toLocaleString('id-ID'),
        l.name,
        l.qty,
        l.qty * l.sell,
        l.qty * l.buy,
      ])
    );
    const stocks = products.map((p) => {
      const s = stockSnapshot(rows, p, stockFrom, stockTo);
      return [
        p.name,
        p.category,
        s.initial,
        s.added,
        s.sales,
        s.current,
        inventoryValue(rows, p),
      ];
    });
    return {
      title: 'Laporan Usaha',
      filters: `${modeLabel} · ${stockFrom} – ${stockTo}`,
      metrics,
      headers: ['Nomor transaksi', 'Tanggal', 'Produk', 'Jumlah', 'Omzet (Rp)', 'HPP (Rp)'],
      data: details,
      stockHeaders: [
        'Produk',
        'Kategori',
        'Stok awal',
        'Stok masuk',
        'Terjual',
        'Stok akhir',
        'Nilai stok (Rp)',
      ],
      stocks,
    };
  }

  async function handleCopyCsv() {
    const header = [
      'Tanggal',
      'Produk',
      'Jumlah',
      'Harga Jual',
      'Harga Beli',
      'Omzet',
      'HPP',
      'Laba Kotor',
    ];
    const data = stats.ss.flatMap((s) =>
      parseLines(s).map((l) => [
        dayKey(s.date),
        l.name,
        l.qty,
        money(l.sell),
        money(l.buy),
        money(l.qty * l.sell),
        money(l.qty * l.buy),
        money(l.qty * (l.sell - l.buy)),
      ])
    );
    const csv = [header, ...data]
      .map((row) => row.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(','))
      .join('\r\n');

    const stockRows = [
      [
        'Laporan stok produk',
        'Stok Awal',
        'Stok Masuk',
        'Terjual',
        'Stok Saat Ini',
        'Biaya Produksi Dialokasikan',
        'HPP Terjual',
        'Nilai Stok Tersisa',
      ],
      ...products.map((p) => {
        const s = stockSnapshot(rows, p, stockFrom, stockTo);
        const allocated =
          sum(
            byKind(rows, 'batch').filter(
              (b) => !b.voided && inPeriod(b.date, mode, effectiveValue)
            ),
            (b) =>
              sum(
                parseBatchOutputs(b).filter((x) => x.id === p.ref_id),
                (x) => Number(x.cost)
              )
          ) +
          sum(
            byKind(rows, 'restock').filter(
              (b) =>
                !b.voided &&
                b.ref_id === p.ref_id &&
                inPeriod(b.date, mode, effectiveValue)
            ),
            (b) => Number(b.amount)
          );
        const cost = sum(stats.ss, (sale) =>
          sum(
            parseLines(sale).filter((l) => l.id === p.ref_id),
            (l) => l.qty * l.buy
          )
        );
        return [
          p.name,
          s.initial,
          s.added,
          s.sales,
          s.current,
          money(allocated),
          money(cost),
          money(inventoryValue(rows, p)),
        ];
      }),
    ]
      .map((row) => row.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(','))
      .join('\r\n');

    const ok = await copyToClipboard('\uFEFF' + csv + '\r\n\r\n' + stockRows);
    onToast(
      ok
        ? 'Berhasil disalin. Tempel ke berkas Anda.'
        : 'Tidak dapat menyalin di browser ini.'
    );
  }

  function handleExportPdf() {
    setExportStatus('Menyiapkan pratinjau cetak...');
    const doc = buildReportExport();
    onPrintHtml(printableDocumentHTML(doc), 'export');
    const msg = `Pratinjau cetak dibuka. Pilih “Simpan sebagai PDF” untuk menyimpan berkas laporan-${dayKey(
      nowIso()
    )}.pdf.`;
    setExportStatus(msg);
    onToast(msg);
  }

  async function handlePrintBluetoothReport() {
    setExportStatus('Menghubungkan ke printer Bluetooth...');
    try {
      const doc = buildReportExport();
      const deviceName = await printHtmlBluetooth(
        printableDocumentHTML(doc),
        loadPaperScaleMode()
      );
      const msg = `Laporan dikirim ke printer Bluetooth: ${deviceName}`;
      setExportStatus(msg);
      onToast(msg);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal mencetak via Bluetooth. Gunakan "Cetak Laporan" untuk printer sistem.';
      if (!/User cancelled|canceled/i.test(msg)) {
        setExportStatus(msg);
        onToast(msg);
      }
    }
  }

  function handleExportExcel() {
    const doc = buildReportExport();
    const xml = spreadsheetXML(doc);
    const name = `laporan-${dayKey(nowIso())}.xls`;
    downloadBlob(xml, name, 'application/vnd.ms-excel;charset=utf-8');
    const msg = `Spreadsheet ${name} berhasil diunduh.`;
    setExportStatus(msg);
    onToast(msg);
  }

  const modeLabel = {
    day: 'Harian',
    week: 'Mingguan',
    month: 'Bulanan',
    year: 'Tahunan',
  }[mode];

  return (
    <section className="flex flex-col gap-2 pt-1 min-w-0 w-full lg:flex-1 lg:min-h-0 lg:overflow-hidden">
      <div className="print-only-header">
        <h1 className="text-xl font-bold">Laporan Penjualan — Kura Flow-In</h1>
        <p className="text-sm text-[#64748b]">
          {modeLabel} · {effectiveValue}
        </p>
      </div>

      {/* Compact Single Header Row: Title + Period Filter + Print Modal Button */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#0f172a] leading-tight">
            Laporan penjualan
          </h2>
          <p className="text-xs text-[#64748b]">
            Rekap performa usaha berdasarkan periode pilihan.
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <CustomSelect
            id="r-mode"
            value={mode}
            aria-label="Periode laporan"
            onChange={(e) => {
              const nextMode = e.target.value as PeriodMode;
              setMode(nextMode);
              if (nextMode === 'month') setDateVal(dayKey(nowIso()).slice(0, 7));
              else if (nextMode === 'year') setDateVal(String(new Date().getFullYear()));
              else setDateVal(dayKey(nowIso()));
              setLinesPage(1);
            }}
            className="kf-filter-field h-9 min-w-[125px] rounded-xl bg-white px-2.5 text-xs font-semibold text-[#0f172a] focus:outline-none"
          >
            <option value="day">Harian</option>
            <option value="week">Mingguan</option>
            <option value="month">Bulanan</option>
            <option value="year">Tahunan</option>
          </CustomSelect>
          <input
            id="r-date"
            aria-label="Pilih tanggal atau periode"
            type={
              mode === 'month' ? 'month' : mode === 'year' ? 'number' : 'date'
            }
            min={mode === 'year' ? 2000 : undefined}
            max={mode === 'year' ? 2100 : undefined}
            value={effectiveValue}
            onChange={(e) => {
              setDateVal(e.target.value);
              setLinesPage(1);
            }}
            className="kf-filter-field h-9 min-w-[140px] rounded-xl bg-white px-2.5 text-xs text-[#0f172a] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setPrintModalOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-3.5 text-xs font-bold text-white shadow-[0_10px_22px_-8px_rgba(37,99,235,0.5)] transition-all hover:from-[#1D4ED8] hover:to-[#0369A1]"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Cetak / Unduh PDF</span>
          </button>
        </div>
      </div>

      {/* Report Section Tabs (Zero Vertical Stacking) */}
      <div
        role="tablist"
        aria-label="Bagian laporan"
        className="no-print shrink-0 flex flex-wrap items-center gap-1.5"
      >
        {(
          [
            { id: 'overview', label: 'Rincian & Ranking Produk' },
            { id: 'stock', label: `Laporan Stok (${products.length})` },
            { id: 'yearly', label: 'Performa 12 Bulan' },
            { id: 'wa', label: 'Auto-WA 22.00' },
          ] as const
        ).map((tab) => {
          const active = reportTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setReportTab(tab.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                active
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'border border-[#e2e8f0] bg-white/90 text-[#334155] hover:border-[#bfdbfe] hover:text-[#2563EB]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {exportStatus && (
        <p role="status" aria-live="polite" className="no-print shrink-0 text-[11px] font-medium text-[#2563EB]">
          {exportStatus}
        </p>
      )}

      {/* Clean White KPI Strip + 1 Hero Card (Laba Bersih) */}
      {(() => {
        const netProfit = stats.revenue - stats.cost - stats.ops;
        const isProfitPos = netProfit >= 0;
        const kpiCards = [
          { label: 'Transaksi', val: String(stats.ss.length), Icon: Receipt, iconBg: '#EFF6FF', iconColor: '#2563EB', valColor: '#0F172A' },
          { label: 'Terjual', val: `${stats.qty} unit`, Icon: PackageCheck, iconBg: '#EEF2FF', iconColor: '#4F46E5', valColor: '#0F172A' },
          { label: 'Belanja Stok', val: money(restockAndBatchCost), Icon: ShoppingBag, iconBg: '#FFF7ED', iconColor: '#EA580C', valColor: '#0F172A' },
          { label: 'Nilai Aset', val: money(c.asset), Icon: Boxes, iconBg: '#F0FDF4', iconColor: '#16A34A', valColor: '#0F172A' },
          { label: 'Omzet', val: money(stats.revenue), Icon: TrendingUp, iconBg: '#EFF6FF', iconColor: '#0284C7', valColor: '#0369A1' },
          { label: 'HPP', val: money(stats.cost), Icon: Coins, iconBg: '#F5F3FF', iconColor: '#7C3AED', valColor: '#0F172A' },
          { label: 'Operasional', val: money(stats.ops), Icon: Wallet, iconBg: '#FFF1F2', iconColor: '#E11D48', valColor: '#BE123C' },
        ];
        return (
          <div className="shrink-0 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
            {kpiCards.map(({ label, val, Icon, iconBg, iconColor, valColor }) => (
              <div
                key={label}
                style={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' }}
                className="group rounded-xl border px-3 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 hover:border-[#BFDBFE] hover:shadow-[0_6px_16px_-10px_rgba(37,99,235,0.22)]"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <h4 className="truncate text-[11.5px] font-semibold tracking-tight text-[#475569]">
                    {label}
                  </h4>
                  <span
                    style={{ backgroundColor: iconBg, color: iconColor }}
                    className="grid h-6 w-6 shrink-0 place-items-center rounded-lg"
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                </div>
                <strong
                  style={{ color: valColor }}
                  className="mt-1.5 block truncate font-mono-num text-[15px] font-extrabold tracking-tight"
                >
                  {val}
                </strong>
              </div>
            ))}

            {/* Hero Card: Laba Bersih */}
            <div
              style={{
                background: isProfitPos
                  ? 'linear-gradient(135deg, #2563EB 0%, #0284C7 100%)'
                  : 'linear-gradient(135deg, #E11D48 0%, #BE123C 100%)',
                borderColor: isProfitPos ? '#2563EB' : '#E11D48',
              }}
              className="rounded-xl border px-3 py-2.5 text-white shadow-[0_10px_24px_-12px_rgba(37,99,235,0.55)]"
            >
              <div className="flex items-center justify-between gap-1.5">
                <h4 className="truncate text-[11.5px] font-bold tracking-tight text-white/90">
                  Laba Bersih
                </h4>
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-white/20 text-white">
                  <BarChart3 className="h-3.5 w-3.5" />
                </span>
              </div>
              <strong className="mt-1.5 block truncate font-mono-num text-[15px] font-extrabold tracking-tight text-white">
                {money(netProfit)}
              </strong>
            </div>
          </div>
        );
      })()}

      {/* Tab 1: Rincian Transaksi + Sering/Jarang Terjual */}
      {reportTab === 'overview' && (
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[1.7fr_1fr]">
        <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="shrink-0 px-4 pt-3.5 pb-2">
            <h3 className="text-sm font-bold tracking-tight text-[#0f172a]">
              Rincian transaksi
            </h3>
          </div>
          {(() => {
            const combinedEntries = [
              ...allLines.map((l, idx) => ({ kind: 'line' as const, key: `l-${idx}`, l })),
              ...periodCustomerPayments.map((p) => ({
                kind: 'cpay' as const,
                key: p.__backendId || p.ref_id,
                p,
              })),
            ];
            const safeLinesPage = Math.min(
              linesPage,
              Math.max(1, Math.ceil(combinedEntries.length / LINES_PAGE_SIZE))
            );
            const pagedEntries = combinedEntries.slice(
              (safeLinesPage - 1) * LINES_PAGE_SIZE,
              safeLinesPage * LINES_PAGE_SIZE
            );
            return (
              <>
                <div className="kf-scrollbar min-h-0 flex-1 overflow-auto">
                  <table className="w-full min-w-[540px] border-collapse text-left">
                    <thead>
                      <tr className="bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                        <th className="px-4 py-3">Tanggal</th>
                        <th className="px-4 py-3">Produk</th>
                        <th className="px-4 py-3">Jumlah</th>
                        <th className="px-4 py-3">Omzet</th>
                        <th className="px-4 py-3">HPP</th>
                        <th className="px-4 py-3">Laba</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
                      {pagedEntries.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-xs text-[#64748b]">
                            Tidak ada pemasukan pada periode ini.
                          </td>
                        </tr>
                      ) : (
                        pagedEntries.map((entry) =>
                          entry.kind === 'line' ? (
                            <tr key={entry.key} className="hover:bg-[#f8fafc]/80">
                              <td className="px-4 py-3 text-[#334155]">{fmtDate(entry.l.date)}</td>
                              <td className="px-4 py-3 font-medium text-[#0f172a]">{toTitleCase(entry.l.name)}</td>
                              <td className="px-4 py-3 font-mono-num text-[#334155]">{entry.l.qty}</td>
                              <td className="px-4 py-3 font-mono-num text-[#0f172a]">
                                {money(entry.l.category === 'Hutang' ? 0 : entry.l.qty * entry.l.sell)}
                              </td>
                              <td className="px-4 py-3 font-mono-num text-[#64748b]">
                                {money(entry.l.qty * entry.l.buy)}
                              </td>
                              <td className="px-4 py-3 font-mono-num font-semibold text-[#2563eb]">
                                {money(entry.l.qty * (entry.l.sell - entry.l.buy))}
                              </td>
                            </tr>
                          ) : (
                            <tr key={entry.key} className="hover:bg-[#f8fafc]/80">
                              <td className="px-4 py-3 text-[#334155]">{fmtDate(entry.p.date)}</td>
                              <td className="px-4 py-3 font-medium text-[#0f172a]">
                                Cicilan customer · {entry.p.name} · {entry.p.ref_id.slice(0, 8)}
                              </td>
                              <td className="px-4 py-3 text-[#64748b]">—</td>
                              <td className="px-4 py-3 font-mono-num text-[#0f172a]">
                                {money(entry.p.amount)}
                              </td>
                              <td className="px-4 py-3 text-[#64748b]">—</td>
                              <td className="px-4 py-3 font-mono-num font-semibold text-[#2563eb]">
                                {money(entry.p.amount)}
                              </td>
                            </tr>
                          )
                        )
                      )}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  page={safeLinesPage}
                  pageSize={LINES_PAGE_SIZE}
                  totalItems={combinedEntries.length}
                  onPageChange={setLinesPage}
                />
              </>
            );
          })()}
        </div>

        <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[15px] font-bold tracking-tight text-[#0f172a]">
              {productRankTab === 'fast' ? 'Produk sering terjual' : 'Produk jarang terjual'}
            </h3>
            <div className="inline-flex items-center gap-1 rounded-xl bg-[#EFF6FF] p-0.5">
              <button
                type="button"
                onClick={() => setProductRankTab('fast')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  productRankTab === 'fast'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#334155] hover:text-[#2563EB]'
                }`}
              >
                Sering
              </button>
              <button
                type="button"
                onClick={() => setProductRankTab('slow')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  productRankTab === 'slow'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#334155] hover:text-[#2563EB]'
                }`}
              >
                Jarang
              </button>
            </div>
          </div>

          {productRankTab === 'fast' ? (
            topProducts.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#64748b]">
                Belum ada produk terjual pada periode ini.
              </div>
            ) : (
              <div className="divide-y divide-[#f1f5f9]">
                {topProducts.map((tp, i) => (
                  <div key={tp.name} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <span
                      className={`font-mono-num text-xs font-bold ${
                        i === 0 ? 'text-[#2563eb]' : i <= 2 ? 'text-[#0284c7]' : 'text-[#64748b]'
                      }`}
                    >
                      #{i + 1}
                    </span>
                    <div>
                      <strong className="block text-xs font-semibold text-[#0f172a]">
                        {toTitleCase(tp.name)}
                      </strong>
                      <span className="text-[11px] text-[#64748b] font-mono-num">
                        {tp.qty} unit terjual · {money(tp.total)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (() => {
            const periodVelocity = productSalesVelocity(rows, stats.ss);
            const slowItems = periodVelocity.slowMoving.slice(0, 5);
            return slowItems.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#64748b]">
                Belum ada data produk.
              </div>
            ) : (
              <div className="divide-y divide-[#f1f5f9]">
                {slowItems.map((item, i) => (
                  <div
                    key={item.product.ref_id}
                    className="flex items-start justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="font-mono-num text-xs font-bold text-[#D97706]">
                        #{i + 1}
                      </span>
                      <div className="min-w-0">
                        <strong className="block truncate text-xs font-semibold text-[#0f172a]">
                          {toTitleCase(item.product.name)}
                        </strong>
                        <span className="text-[11px] text-[#64748b] font-mono-num">
                          {units(item.soldQty)} terjual · sisa {units(item.currentStock)} {item.sellUnit}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono-num text-[11px] font-semibold text-[#64748b]">
                      {money(item.stockValue)}
                    </span>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      </div>
      )}

      {/* Tab 2: Laporan Stok Produk */}
      {reportTab === 'stock' && (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="shrink-0 px-4 pt-3.5 pb-2">
          <h3 className="text-sm font-bold tracking-tight text-[#0f172a]">
            Laporan stok produk
          </h3>
        </div>
        <div className="kf-scrollbar min-h-0 flex-1 overflow-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr className="bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3">Stok Awal</th>
                <th className="px-4 py-3">Tambahan Stok</th>
                <th className="px-4 py-3">Terjual</th>
                <th className="px-4 py-3">Stok Saat Ini</th>
                <th className="px-4 py-3">Biaya produksi dialokasikan</th>
                <th className="px-4 py-3">HPP terjual</th>
                <th className="px-4 py-3">Nilai stok tersisa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
              {products.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-[#64748b]">
                    Belum ada produk.
                  </td>
                </tr>
              ) : (
                products
                  .slice(
                    (Math.min(stockPage, Math.max(1, Math.ceil(products.length / STOCK_PAGE_SIZE))) - 1) * STOCK_PAGE_SIZE,
                    Math.min(stockPage, Math.max(1, Math.ceil(products.length / STOCK_PAGE_SIZE))) * STOCK_PAGE_SIZE
                  )
                  .map((p) => {
                  const s = stockSnapshot(rows, p, stockFrom, stockTo);
                  const allocated =
                    sum(
                      byKind(rows, 'batch').filter(
                        (b) => !b.voided && inPeriod(b.date, mode, effectiveValue)
                      ),
                      (b) =>
                        sum(
                          parseBatchOutputs(b).filter((x) => x.id === p.ref_id),
                          (x) => Number(x.cost)
                        )
                    ) +
                    sum(
                      byKind(rows, 'restock').filter(
                        (b) =>
                          !b.voided &&
                          b.ref_id === p.ref_id &&
                          inPeriod(b.date, mode, effectiveValue)
                      ),
                      (b) => Number(b.amount)
                    );
                  const cost = sum(stats.ss, (sale) =>
                    sum(
                      parseLines(sale).filter((l) => l.id === p.ref_id),
                      (l) => l.qty * l.buy
                    )
                  );
                  return (
                    <tr key={p.ref_id} className="hover:bg-[#f8fafc]/80">
                      <td className="px-4 py-3 font-medium text-[#0f172a]">{toTitleCase(p.name)}</td>
                      <td className="px-4 py-3 font-mono-num text-[#334155]">{units(s.initial)}</td>
                      <td className="px-4 py-3 font-mono-num text-[#334155]">{units(s.added)}</td>
                      <td className="px-4 py-3 font-mono-num text-[#334155]">{units(s.sales)}</td>
                      <td className="px-4 py-3 font-mono-num font-bold text-[#0f172a]">
                        {units(s.current)}
                      </td>
                      <td className="px-4 py-3 font-mono-num text-[#334155]">{money(allocated)}</td>
                      <td className="px-4 py-3 font-mono-num text-[#64748b]">{money(cost)}</td>
                      <td className="px-4 py-3 font-mono-num font-semibold text-[#0f172a]">
                        {money(inventoryValue(rows, p))}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={Math.min(stockPage, Math.max(1, Math.ceil(products.length / STOCK_PAGE_SIZE)))}
          pageSize={STOCK_PAGE_SIZE}
          totalItems={products.length}
          onPageChange={setStockPage}
        />
      </div>
      )}

      {/* Tab 3: Performa 12 Bulan */}
      {reportTab === 'yearly' && (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="shrink-0 px-4 pt-3.5 pb-2">
            <h3 className="text-sm font-bold tracking-tight text-[#0f172a]">
              Performa 12 bulan
            </h3>
          </div>
          <div className="kf-scrollbar min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-[600px] border-collapse text-left">
              <thead>
                <tr className="bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                  <th className="px-4 py-3">Bulan</th>
                  <th className="px-4 py-3">Transaksi</th>
                  <th className="px-4 py-3">Produk terjual</th>
                  <th className="px-4 py-3">Omzet</th>
                  <th className="px-4 py-3">HPP</th>
                  <th className="px-4 py-3">Laba bersih*</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
                {yearlyBreakdown
                  .slice(
                    (Math.min(yearPage, Math.max(1, Math.ceil(yearlyBreakdown.length / YEAR_PAGE_SIZE))) - 1) * YEAR_PAGE_SIZE,
                    Math.min(yearPage, Math.max(1, Math.ceil(yearlyBreakdown.length / YEAR_PAGE_SIZE))) * YEAR_PAGE_SIZE
                  )
                  .map((m) => (
                  <tr key={m.label} className="hover:bg-[#f8fafc]/80">
                    <td className="px-4 py-3 font-medium text-[#0f172a]">{m.label}</td>
                    <td className="px-4 py-3 font-mono-num text-[#334155]">{m.count}</td>
                    <td className="px-4 py-3 font-mono-num text-[#334155]">{m.qty}</td>
                    <td className="px-4 py-3 font-mono-num text-[#0f172a]">{money(m.revenue)}</td>
                    <td className="px-4 py-3 font-mono-num text-[#64748b]">{money(m.cost)}</td>
                    <td className="px-4 py-3 font-mono-num font-bold text-[#2563eb]">
                      {money(m.net)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={Math.min(yearPage, Math.max(1, Math.ceil(yearlyBreakdown.length / YEAR_PAGE_SIZE)))}
            pageSize={YEAR_PAGE_SIZE}
            totalItems={yearlyBreakdown.length}
            onPageChange={setYearPage}
          />
        </div>
      )}

      {/* Tab 4: Auto-WhatsApp 22.00 */}
      {reportTab === 'wa' && (
        <div className="kf-scrollbar min-h-0 flex-1 overflow-y-auto pr-1">
          <WhatsappReportPanel
            rows={rows}
            profile={profile}
            waLogs={waLogs}
            busy={busy}
            selectedDate={mode === 'day' ? effectiveValue : dayKey(nowIso())}
            onSaveWhatsappSettings={onSaveWhatsappSettings}
            onSendReportNow={onSendWhatsappReportNow}
            onToast={onToast}
          />
        </div>
      )}

      <PrintExportModal
        open={printModalOpen}
        title="Cetak & Ekspor Laporan"
        subtitle="Pilih ukuran kertas, mode warna cetak, dan format dokumen laporan yang ingin dicetak atau diunduh."
        onClose={() => setPrintModalOpen(false)}
        onExportPdf={handleExportPdf}
        onPrintBluetooth={() => void handlePrintBluetoothReport()}
        onExportExcel={handleExportExcel}
        onCopyCsv={() => void handleCopyCsv()}
      />
    </section>
  );
}
