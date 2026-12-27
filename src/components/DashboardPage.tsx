import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Clock3,
  PackageMinus,
  Wallet,
} from 'lucide-react';
import type { BusinessRecord, PageId } from '../types';
import {
  activeSales,
  allDebts,
  byKind,
  calcMetrics,
  customerReceivable,
  dayKey,
  debtRemaining,
  financeEvents,
  fmtDate,
  money,
  parseLines,
  productSalesVelocity,
  saleCost,
  saleTotal,
  stockLeft,
  sum,
  toTitleCase,
  units,
} from '../utils/ledger';
import {
  CashFlowLineChart,
  CashInOutMiniBars,
  MONTH_FULL,
  MonthlyRevenuePillChart,
  useMonthlyLedgerSeries,
  type DashboardPeriod,
} from './SalesChart';

interface DashboardPageProps {
  rows: BusinessRecord[];
  businessName?: string;
  onNavigate: (page: PageId) => void;
}

const PERIOD_OPTIONS: { id: DashboardPeriod; label: string }[] = [
  { id: 'month', label: 'Bulan' },
  { id: 'quarter', label: 'Kuartal' },
  { id: 'year', label: 'Tahun' },
  { id: 'all', label: 'Semua' },
];

export function DashboardPage({
  rows,
  onNavigate,
}: DashboardPageProps) {
  const [period, setPeriod] = useState<DashboardPeriod>('all');
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(() => new Date().getMonth());
  const [velocityTab, setVelocityTab] = useState<'fast' | 'slow'>('fast');

  const c = useMemo(() => calcMetrics(rows), [rows]);
  const receivable = useMemo(() => customerReceivable(rows), [rows]);
  const monthlyBuckets = useMonthlyLedgerSeries(rows, period);

  const dateRangeLabel = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const fmt = (d: Date) =>
      d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    if (period === 'month') {
      const start = new Date(year, selectedMonthIdx, 1);
      const end = new Date(year, selectedMonthIdx + 1, 0);
      return `${start.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
      })} – ${fmt(end)}`;
    }
    if (period === 'quarter') {
      const qStart = Math.floor(selectedMonthIdx / 3) * 3;
      const start = new Date(year, qStart, 1);
      const end = new Date(year, qStart + 3, 0);
      return `${start.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
      })} – ${fmt(end)}`;
    }
    if (period === 'year') {
      return `1 Jan – 31 Des ${year}`;
    }
    return `Semua periode tercatat · Fokus ${MONTH_FULL[selectedMonthIdx]}`;
  }, [period, selectedMonthIdx]);

  const scopedMetrics = useMemo(() => {
    const sales = activeSales(rows);
    const payments = byKind(rows, 'customer_payment').filter((p) =>
      sales.some((s) => s.ref_id === p.ref_id)
    );

    if (period === 'all') {
      const cashSales = sum(
        sales.filter((s) => s.category !== 'Hutang'),
        (s) => saleTotal(s)
      );
      const debtPays = sum(payments, (p) => Number(p.amount) || 0);
      const expensesAndHpp = c.hpp + c.expense;
      const marginPct = c.revenue > 0 ? (c.profit / c.revenue) * 100 : 0;
      const expenseRatioPct = c.revenue > 0 ? (expensesAndHpp / c.revenue) * 100 : 0;
      return {
        revenue: c.revenue,
        cashSales,
        debtPays,
        salesCount: sales.length,
        expenses: expensesAndHpp,
        hpp: c.hpp,
        ops: c.expense,
        restockSpend: c.restockTotal,
        profit: c.profit,
        marginPct,
        expenseRatioPct,
        scopedSales: sales,
      };
    }

    const year = new Date().getFullYear();
    const qStart = Math.floor(selectedMonthIdx / 3) * 3;

    const inScope = (iso: string) => {
      const dk = dayKey(iso);
      if (!dk) return false;
      const y = Number(dk.slice(0, 4));
      const m = Number(dk.slice(5, 7)) - 1;
      if (period === 'year') return y === year;
      if (period === 'month') return y === year && m === selectedMonthIdx;
      return y === year && m >= qStart && m <= qStart + 2;
    };

    const scopedSales = sales.filter((s) => inScope(s.date));
    const cashSales = sum(
      scopedSales.filter((s) => s.category !== 'Hutang'),
      (s) => saleTotal(s)
    );
    const debtPays = sum(
      payments.filter((p) => inScope(p.date)),
      (p) => Number(p.amount) || 0
    );
    const revenue = cashSales + debtPays;
    const hpp = sum(scopedSales, saleCost);
    const ops = sum(
      byKind(rows, 'expense').filter((e) => !e.voided && inScope(e.date)),
      (e) => Number(e.amount) || 0
    );
    const restockSpend =
      sum(
        byKind(rows, 'restock').filter((r) => !r.voided && inScope(r.date)),
        (r) => Number(r.amount) || 0
      ) +
      sum(
        byKind(rows, 'batch').filter((b) => !b.voided && inScope(b.date)),
        (b) => Number(b.amount) || 0
      );

    const expenses = hpp + ops;
    const profit = revenue - hpp - ops;
    const marginPct = revenue > 0 ? (profit / revenue) * 100 : 0;
    const expenseRatioPct = revenue > 0 ? (expenses / revenue) * 100 : 0;

    return {
      revenue,
      cashSales,
      debtPays,
      salesCount: scopedSales.length,
      expenses,
      hpp,
      ops,
      restockSpend,
      profit,
      marginPct,
      expenseRatioPct,
      scopedSales,
    };
  }, [rows, period, selectedMonthIdx, c]);

  // Expense & Spend Breakdown (Col 2)
  const expenseCategories = useMemo(() => {
    const items = [
      { label: 'HPP Terjual', amount: scopedMetrics.hpp, color: '#2563eb' },
      { label: 'Biaya Operasional', amount: scopedMetrics.ops, color: '#0284c7' },
      { label: 'Belanja Restok & Bahan', amount: scopedMetrics.restockSpend, color: '#38bdf8' },
      { label: 'Hutang Supplier Aktif', amount: c.debt, color: '#0f172a' },
    ];
    const total = sum(items, (x) => Math.max(0, x.amount));
    return items.map((item) => ({
      ...item,
      pct: total > 0 ? Math.round((Math.max(0, item.amount) / total) * 100) : 0,
      barPct: total > 0 ? Math.max(item.amount > 0 ? 4 : 0, (item.amount / total) * 100) : 25,
    }));
  }, [scopedMetrics, c.debt]);

  // Top Selling Products (Col 3)
  const topProducts = useMemo(() => {
    const map: Record<string, { name: string; total: number; qty: number }> = {};
    scopedMetrics.scopedSales.forEach((s) => {
      parseLines(s).forEach((l) => {
        if (!map[l.id]) map[l.id] = { name: l.name, total: 0, qty: 0 };
        map[l.id].qty += Number(l.qty) || 0;
        map[l.id].total += (Number(l.qty) || 0) * (Number(l.sell) || 0);
      });
    });
    return Object.values(map)
      .sort((a, b) => b.total - a.total || b.qty - a.qty)
      .slice(0, 4);
  }, [scopedMetrics.scopedSales]);

  const lowStock = useMemo(
    () =>
      byKind(rows, 'product')
        .map((p) => ({ product: p, left: stockLeft(rows, p) }))
        .filter((x) => x.left < 5)
        .sort((a, b) => a.left - b.left),
    [rows]
  );

  const dueSoon = useMemo(
    () =>
      allDebts(rows).filter((d) => {
        const rem = debtRemaining(rows, d);
        if (rem <= 0 || !d.due) return false;
        const days = Math.ceil(
          (new Date(d.due + 'T23:59:59').getTime() - Date.now()) / 86400000
        );
        return days <= 7;
      }),
    [rows]
  );

  const attentionCount = lowStock.length + dueSoon.length;
  const recentEvents = useMemo(() => financeEvents(rows).slice(0, 3), [rows]);
  const velocity = useMemo(() => productSalesVelocity(rows), [rows]);
  const velocityItems =
    velocityTab === 'fast'
      ? velocity.fastMoving.slice(0, 3)
      : velocity.slowMoving.slice(0, 3);

  return (
    <section className="flex flex-col gap-2.5 pt-2.5 min-w-0 w-full lg:flex-1 lg:min-h-0 lg:overflow-hidden">
      {/* Header Title + Period Tabs */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#0F172A] leading-tight">
            Ringkasan
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Filter periode pembukuan"
          className="inline-flex items-center rounded-xl bg-[#DBEAFE]/55 backdrop-blur-md border border-white/80 p-0.5"
        >
          {PERIOD_OPTIONS.map((opt) => {
            const active = period === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPeriod(opt.id)}
                className={`rounded-lg px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all ${
                  active
                    ? 'bg-white/95 text-[#2563EB] shadow-xs'
                    : 'text-[#0F172A]/65 hover:text-[#0F172A]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Unified 3-Column Financial Panel: Kas | Pengeluaran | Pemasukan (Auto-fit responsive) */}
      <div className="overflow-hidden rounded-3xl glass-surface-strong flex flex-col lg:flex-[1.48] lg:min-h-0">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 divide-y divide-[#2563EB]/10 lg:divide-x lg:divide-y-0 lg:flex-1 lg:min-h-0">
          {/* Column 1: Kas — Clean White Surface with Luminous Blue Hero Balance Card */}
          <div
            style={{ backgroundColor: '#FFFFFF' }}
            className="flex flex-col justify-between min-w-0 min-h-0 p-3.5 xl:p-4 gap-2"
          >
            <div>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#2563EB]" />
                  <h3 className="font-display text-[15px] xl:text-base font-extrabold tracking-tight text-[#0F172A]">Kas</h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('finance')}
                  aria-label="Buka Pembukuan Keuangan"
                  title="Buka Pembukuan Keuangan"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-[#0F172A]/60 transition-colors hover:bg-[#DBEAFE]/70 hover:text-[#2563EB]"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="pt-2.5">
                {/* Signature Kura Flow-In Luminous Blue Balance Card */}
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1D4ED8] via-[#2563EB] to-[#0284C7] px-3.5 py-2.5 xl:p-3.5 text-white shadow-[0_14px_30px_-12px_rgba(37,99,235,0.55)]">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-10 -right-10 h-24 w-24 rounded-full bg-[#7DD3FC]/35 blur-2xl"
                  />
                  <span className="relative block text-[10px] xl:text-[11px] font-medium text-[#E0F2FE]">
                    Saldo kas bersih
                  </span>
                  <strong className="relative mt-0.5 block font-mono-num text-lg sm:text-xl xl:text-[22px] font-extrabold tracking-tight text-white truncate">
                    {money(c.cash)}
                  </strong>
                  <span className="relative mt-1 inline-block rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-[#E0F2FE] truncate max-w-full">
                    Modal usaha {money(c.capital)}
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="flex flex-col rounded-xl bg-white/60 border border-white/80 px-2.5 py-1.5 min-w-0">
                    <span className="text-[10px] text-[#0F172A]/60 truncate">Piutang customer</span>
                    <strong className="font-mono-num font-bold text-[#0F172A] truncate">
                      {money(receivable)}
                    </strong>
                  </div>
                  <div className="flex flex-col rounded-xl bg-white/60 border border-white/80 px-2.5 py-1.5 min-w-0">
                    <span className="text-[10px] text-[#0F172A]/60 truncate">Nilai aset stok</span>
                    <strong className="font-mono-num font-bold text-[#0F172A] truncate">
                      {money(c.asset)}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div>
                <div className="mb-0.5 text-[10px] xl:text-[11px] font-medium text-[#64748b]">
                  Arus kas per bulan
                </div>
                <CashFlowLineChart
                  buckets={monthlyBuckets}
                  selectedMonthIdx={selectedMonthIdx}
                  onSelectMonth={setSelectedMonthIdx}
                />
              </div>

              <div>
                <div className="mb-0.5 text-[10px] xl:text-[11px] font-medium text-[#64748b]">
                  Masuk vs keluar bulanan
                </div>
                <CashInOutMiniBars
                  buckets={monthlyBuckets}
                  selectedMonthIdx={selectedMonthIdx}
                  onSelectMonth={setSelectedMonthIdx}
                />
              </div>
            </div>
          </div>

          {/* Column 2: Pengeluaran — Clean White Surface */}
          <div
            style={{ backgroundColor: '#FFFFFF' }}
            className="flex flex-col justify-between min-w-0 min-h-0 p-3.5 xl:p-4 gap-2"
          >
            <div>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#E11D48]" />
                  <h3 className="font-display text-[15px] xl:text-base font-extrabold tracking-tight text-[#0F172A]">
                    Pengeluaran
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('reports')}
                  aria-label="Buka Laporan Keuangan"
                  title="Buka Laporan Keuangan"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-[#0F172A]/60 transition-colors hover:bg-[#DBEAFE]/70 hover:text-[#2563EB]"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="pt-2.5">
                <span className="block text-[11px] font-medium text-[#64748b]">
                  Total pengeluaran &amp; HPP
                </span>
                <strong className="mt-0.5 block font-mono-num text-xl xl:text-[23px] font-extrabold tracking-tight text-[#0f172a] truncate">
                  {money(scopedMetrics.expenses)}
                </strong>
                <span
                  className={`mt-0.5 block text-[11px] font-medium ${
                    scopedMetrics.profit >= 0 ? 'text-[#2563eb]' : 'text-[#dc2626]'
                  }`}
                >
                  Laba bersih {money(scopedMetrics.profit)}
                </span>

                <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="flex flex-col rounded-xl bg-white/60 border border-white/80 px-2.5 py-1.5 min-w-0">
                    <span className="text-[10px] text-[#0F172A]/60 truncate">Margin bersih</span>
                    <strong className="font-mono-num font-bold text-[#0F172A]">
                      {scopedMetrics.marginPct.toFixed(1)}%
                    </strong>
                  </div>
                  <div className="flex flex-col rounded-xl bg-white/60 border border-white/80 px-2.5 py-1.5 min-w-0">
                    <span className="text-[10px] text-[#0F172A]/60 truncate">Rasio biaya</span>
                    <strong className="font-mono-num font-bold text-[#0F172A]">
                      {scopedMetrics.expenseRatioPct.toFixed(1)}%
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-end min-h-0">
              <div className="mb-1.5 text-[10px] xl:text-[11px] font-medium text-[#64748b]">
                Berdasarkan pos biaya &amp; persediaan
              </div>

              {/* Segmented Horizontal Proportional Bar */}
              <div className="flex h-3.5 w-full gap-1 overflow-hidden rounded-md bg-[#DBEAFE]/60 p-0.5">
                {expenseCategories.map((cat) =>
                  cat.barPct > 0 ? (
                    <div
                      key={cat.label}
                      title={`${cat.label}: ${money(cat.amount)}`}
                      className="h-full rounded-[3px] transition-all"
                      style={{
                        width: `${cat.barPct}%`,
                        backgroundColor: cat.color,
                      }}
                    />
                  ) : null
                )}
              </div>

              <div className="mt-2 divide-y divide-[#2563EB]/8 text-[11px]">
                {expenseCategories.map((cat) => (
                  <div
                    key={cat.label}
                    className="flex items-center justify-between gap-2 py-1.5 first:pt-1 last:pb-0"
                  >
                    <span className="flex min-w-0 items-center gap-2 text-[#334155]">
                      <span
                        className="h-2 w-2 shrink-0 rounded-[2px]"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate">{cat.label}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 font-mono-num">
                      <strong className="font-bold text-[#0f172a]">{money(cat.amount)}</strong>
                      <span className="w-7 text-right text-[10px] text-[#64748b]">
                        {cat.pct}%
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Column 3: Pemasukan — Clean White Surface */}
          <div
            style={{ backgroundColor: '#FFFFFF' }}
            className="flex flex-col justify-between min-w-0 min-h-0 md:col-span-2 lg:col-span-1 p-3.5 xl:p-4 gap-2"
          >
            <div>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
                  <h3 className="font-display text-[15px] xl:text-base font-extrabold tracking-tight text-[#0F172A]">
                    Pemasukan
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('history')}
                  aria-label="Buka Riwayat Transaksi"
                  title="Buka Riwayat Transaksi"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-[#0F172A]/60 transition-colors hover:bg-[#DBEAFE]/70 hover:text-[#2563EB]"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="pt-2.5">
                <span className="block text-[11px] font-medium text-[#64748b]">Total pemasukan</span>
                <strong className="mt-0.5 block font-mono-num text-xl xl:text-[23px] font-extrabold tracking-tight text-[#0f172a] truncate">
                  {money(scopedMetrics.revenue)}
                </strong>
                <span className="mt-0.5 block text-[11px] font-medium text-[#0284C7]">
                  {scopedMetrics.salesCount} transaksi penjualan aktif
                </span>

                <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="flex flex-col rounded-xl bg-white/60 border border-white/80 px-2.5 py-1.5 min-w-0">
                    <span className="text-[10px] text-[#0F172A]/60 truncate">Tunai / QRIS</span>
                    <strong className="font-mono-num font-bold text-[#0F172A] truncate">
                      {money(scopedMetrics.cashSales)}
                    </strong>
                  </div>
                  <div className="flex flex-col rounded-xl bg-white/60 border border-white/80 px-2.5 py-1.5 min-w-0">
                    <span className="text-[10px] text-[#0F172A]/60 truncate">Cicilan piutang</span>
                    <strong className="font-mono-num font-bold text-[#0F172A] truncate">
                      {money(scopedMetrics.debtPays)}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div>
                <div className="mb-0.5 text-[10px] xl:text-[11px] font-medium text-[#64748b]">
                  Pemasukan per bulan
                </div>
                <MonthlyRevenuePillChart
                  buckets={monthlyBuckets}
                  selectedMonthIdx={selectedMonthIdx}
                  onSelectMonth={setSelectedMonthIdx}
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-[10px] xl:text-[11px] font-medium text-[#64748b]">
                  <span>Produk terlaris</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('products')}
                    className="text-[10px] xl:text-[11px] font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                  >
                    Semua →
                  </button>
                </div>
                {topProducts.length === 0 ? (
                  <p className="py-1 text-[11px] text-[#64748b]">Belum ada produk terjual.</p>
                ) : (
                  <div className="divide-y divide-[#2563EB]/8 text-[11px]">
                    {topProducts.slice(0, 3).map((tp) => (
                      <div
                        key={tp.name}
                        className="flex items-center justify-between gap-2 py-1 first:pt-0.5 last:pb-0"
                      >
                        <span className="truncate font-medium text-[#334155]">{tp.name}</span>
                        <strong className="shrink-0 font-mono-num font-bold text-[#0f172a]">
                          {money(tp.total)}
                        </strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Operational Strip: Perlu Perhatian | Sering/Jarang Terjual | Transaksi Terbaru */}
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3 lg:flex-[0.58] lg:min-h-0">
        {/* Perlu perhatian — Clean White Surface */}
        <div
          id="dashboard-attention-card"
          style={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' }}
          className="flex flex-col min-w-0 min-h-0 overflow-hidden rounded-2xl border p-3.5 xl:p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 hover:border-[#BFDBFE]"
        >
          <div className="mb-2 shrink-0 flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#D97706]" />
              <h3 className="font-display text-[15px] xl:text-base font-extrabold tracking-tight text-[#0F172A]">
                Perlu perhatian
              </h3>
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-[#DBEAFE] px-1.5 font-mono-num text-[11px] font-bold text-[#1D4ED8]">
                {attentionCount}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(lowStock.length > 0 ? 'products' : 'debts')}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
            >
              <span>Semua</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {attentionCount === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-2 text-center">
              <div className="mb-1.5 grid h-8 w-8 place-items-center rounded-xl bg-[#DBEAFE]/80 text-[#2563EB]">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <p className="text-xs font-semibold text-[#0f172a]">Semua kondisi usaha aman</p>
              <p className="mt-0.5 text-[11px] text-[#64748b]">
                Tidak ada stok menipis atau hutang jatuh tempo saat ini.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5 min-h-0 overflow-hidden">
              {lowStock.slice(0, 2).map(({ product: p, left }) => {
                const isEmpty = left <= 0;
                return (
                  <button
                    key={p.ref_id}
                    type="button"
                    onClick={() => onNavigate('products')}
                    className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-[#2563EB]/12 bg-white/75 px-3 py-1.5 text-left transition-colors hover:border-[#60A5FA]/60 hover:bg-white"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${
                          isEmpty
                            ? 'bg-[#fef2f2] text-[#dc2626]'
                            : 'bg-[#fffbeb] text-[#d97706]'
                        }`}
                      >
                        <PackageMinus className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <strong className="block truncate text-xs font-bold text-[#0f172a]">
                          {toTitleCase(p.name)} {isEmpty ? 'habis' : 'menipis'}
                        </strong>
                        <span className="block truncate text-[10px] text-[#64748b] font-mono-num">
                          Sisa {left} unit · segera restok
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#94a3b8]" />
                  </button>
                );
              })}
              {dueSoon.slice(0, Math.max(0, 2 - Math.min(2, lowStock.length)) + 1).map((d) => {
                const isOverdue = new Date(d.due + 'T23:59:59') < new Date();
                return (
                  <button
                    key={d.ref_id}
                    type="button"
                    onClick={() => onNavigate('debts')}
                    className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-[#2563EB]/12 bg-white/75 px-3 py-1.5 text-left transition-colors hover:border-[#60A5FA]/60 hover:bg-white"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${
                          isOverdue
                            ? 'bg-[#fef2f2] text-[#dc2626]'
                            : 'bg-[#eff6ff] text-[#2563eb]'
                        }`}
                      >
                        <Clock3 className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <strong className="block truncate text-xs font-bold text-[#0f172a]">
                          Hutang {toTitleCase(d.name)}
                        </strong>
                        <span className="block truncate text-[10px] text-[#64748b] font-mono-num">
                          {isOverdue
                            ? 'Lewat jatuh tempo'
                            : 'Jatuh tempo ' + fmtDate(d.due + 'T00:00:00')}{' '}
                          · {money(debtRemaining(rows, d))}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#94a3b8]" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Performa Produk: Sering Terjual & Jarang Terjual — Clean White Surface */}
        <div
          style={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' }}
          className="flex flex-col min-w-0 min-h-0 overflow-hidden rounded-2xl border p-3.5 xl:p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 hover:border-[#BFDBFE]"
        >
          <div className="mb-2 shrink-0 flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#2563EB]" />
              <h3 className="font-display text-[15px] xl:text-base font-extrabold tracking-tight text-[#0F172A] truncate">
                {velocityTab === 'fast' ? 'Sering Terjual' : 'Jarang Terjual'}
              </h3>
              <div className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-white/80 p-0.5">
                <button
                  type="button"
                  onClick={() => setVelocityTab('fast')}
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                    velocityTab === 'fast'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#0F172A]/65 hover:text-[#2563EB]'
                  }`}
                >
                  Sering
                </button>
                <button
                  type="button"
                  onClick={() => setVelocityTab('slow')}
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                    velocityTab === 'slow'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#0F172A]/65 hover:text-[#2563EB]'
                  }`}
                >
                  Jarang
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
            >
              <span>Stok</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {velocityItems.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-2 text-center">
              <p className="text-xs font-medium text-[#64748b]">
                {velocityTab === 'fast'
                  ? 'Belum ada produk terjual.'
                  : 'Belum ada data produk.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#2563EB]/8 min-h-0 overflow-hidden">
              {velocityItems.map((item, idx) => (
                <button
                  key={item.product.ref_id}
                  type="button"
                  onClick={() => onNavigate('products')}
                  className="flex w-full items-center justify-between gap-2 py-1.5 text-left first:pt-0.5 last:pb-0 hover:bg-[#EFF6FF]/50 rounded-lg px-1 -mx-1 transition-colors"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg font-mono-num text-[10px] font-extrabold ${
                        velocityTab === 'fast'
                          ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                          : 'bg-[#FEF3C7] text-[#B45309]'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <strong className="block truncate text-xs font-semibold text-[#0F172A]">
                        {toTitleCase(item.product.name)}
                      </strong>
                      <span className="block truncate text-[10px] text-[#0F172A]/60 font-mono-num">
                        Stok {units(item.currentStock)} {item.sellUnit}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <strong
                      className={`block font-mono-num text-xs font-bold ${
                        velocityTab === 'fast' ? 'text-[#2563EB]' : 'text-[#D97706]'
                      }`}
                    >
                      {units(item.soldQty)} terjual
                    </strong>
                    <span className="block font-mono-num text-[10px] text-[#64748b]">
                      {velocityTab === 'fast' ? money(item.revenue) : money(item.stockValue)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Transaksi terbaru — Clean White Surface */}
        <div
          style={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' }}
          className="flex flex-col min-w-0 min-h-0 overflow-hidden rounded-2xl border p-3.5 xl:p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 hover:border-[#BFDBFE]"
        >
          <div className="mb-2 shrink-0 flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#0284C7]" />
              <h3 className="font-display text-[15px] xl:text-base font-extrabold tracking-tight text-[#0F172A]">
                Transaksi terbaru
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
            >
              <span>Semua</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {recentEvents.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-2 text-center">
              <div className="mb-1.5 grid h-8 w-8 place-items-center rounded-xl bg-[#DBEAFE]/60 text-[#2563EB]">
                <Wallet className="h-4 w-4" />
              </div>
              <p className="text-xs font-medium text-[#64748b]">Belum ada aktivitas transaksi.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#2563EB]/8 min-h-0 overflow-hidden">
              {recentEvents.map((ev, idx) => {
                const isIn = ev.amount >= 0;
                return (
                  <div
                    key={`${ev.date}-${idx}`}
                    className="flex items-center justify-between gap-2.5 py-1.5 first:pt-0.5 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${
                          isIn
                            ? 'bg-[#DBEAFE] text-[#2563EB]'
                            : 'bg-[#E0F2FE] text-[#0F172A]'
                        }`}
                      >
                        {isIn ? (
                          <ArrowDownLeft className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <strong className="block truncate text-xs font-semibold text-[#0F172A]">
                          {toTitleCase(ev.name)}
                        </strong>
                        <span className="block truncate text-[10px] text-[#0F172A]/60">
                          {fmtDate(ev.date)} · {ev.type}
                        </span>
                      </div>
                    </div>
                    <strong
                      className={`shrink-0 font-mono-num text-xs font-bold ${
                        isIn ? 'text-[#2563EB]' : 'text-[#0F172A]'
                      }`}
                    >
                      {isIn ? '+' : '−'}
                      {money(Math.abs(ev.amount))}
                    </strong>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
