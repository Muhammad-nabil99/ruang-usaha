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
  saleCost,
  saleTotal,
  stockLeft,
  sum,
} from '../utils/ledger';
import {
  CashFlowLineChart,
  CashInOutMiniBars,
  MONTH_FULL,
  MONTH_SHORT,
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
  businessName = 'Ruang Usaha',
  onNavigate,
}: DashboardPageProps) {
  const [period, setPeriod] = useState<DashboardPeriod>('all');
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(() => new Date().getMonth());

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
      { label: 'Biaya Operasional', amount: scopedMetrics.ops, color: '#ec4899' },
      { label: 'Belanja Restok & Bahan', amount: scopedMetrics.restockSpend, color: '#60a5fa' },
      { label: 'Hutang Supplier Aktif', amount: c.debt, color: '#f472b6' },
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
  const recentEvents = useMemo(() => financeEvents(rows).slice(0, 5), [rows]);

  return (
    <section className="pt-5">
      {/* Header Title + Period Tabs */}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[26px] font-bold tracking-tight text-[#0f172a] leading-none">
              {businessName}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="rounded-md border border-[#dbeafe] bg-[#eff6ff] px-2 py-0.5 text-[11px] font-semibold text-[#2563eb] transition-colors hover:border-[#fbcfe8] hover:bg-[#fdf2f8] hover:text-[#db2777]"
            >
              Pembukuan
            </button>
          </div>
          <p className="mt-1.5 text-xs font-medium text-[#64748b]">{dateRangeLabel}</p>
        </div>

        <div
          role="tablist"
          aria-label="Filter periode pembukuan"
          className="inline-flex items-center rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-0.5"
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
                className={`rounded-[9px] px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${
                  active
                    ? 'bg-white text-[#0f172a] shadow-xs ring-1 ring-[#e2e8f0]'
                    : 'text-[#64748b] hover:text-[#0f172a]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 12-Month Timeline Ruler Strip */}
      <div className="mb-5 overflow-x-auto pb-1.5">
        <div className="grid min-w-[640px] grid-cols-12 items-end gap-1">
          {MONTH_SHORT.map((label, mIdx) => {
            const active = selectedMonthIdx === mIdx;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setSelectedMonthIdx(mIdx)}
                className={`group flex flex-col items-stretch rounded-xl px-1.5 py-1 text-center focus-visible:outline-none ${
                  active
                    ? 'bg-gradient-to-b from-[#eff6ff] to-[#fdf2f8] ring-1 ring-[#f472b6]'
                    : 'bg-white/75 hover:bg-white'
                }`}
              >
                <span
                  className={`pb-1.5 text-[11px] transition-colors ${
                    active
                      ? 'font-extrabold text-[#db2777]'
                      : 'font-semibold text-[#334155] group-hover:text-[#2563eb]'
                  }`}
                >
                  {label}
                </span>
                <div
                  className={`h-5 border-t transition-colors ${
                    active
                      ? 'rounded-sm border border-[#ec4899] bg-gradient-to-r from-[#dbeafe] to-[#fce7f3]'
                      : 'border-[#cbd5e1] flex justify-between px-1.5 pt-1.5'
                  }`}
                >
                  {!active && (
                    <>
                      <span className="h-1.5 w-px bg-[#94a3b8]" />
                      <span className="h-2.5 w-px bg-[#64748b]" />
                      <span className="h-1.5 w-px bg-[#94a3b8]" />
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Unified 3-Column Financial Panel: Kas | Pengeluaran | Pemasukan */}
      <div className="overflow-hidden rounded-2xl border border-[#bfdbfe] bg-white">
        <div className="grid grid-cols-1 divide-y divide-[#bfdbfe]/60 lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          {/* Column 1: Kas */}
          <div className="flex flex-col bg-gradient-to-b from-[#eff6ff]/80 via-white/75 to-[#dbeafe]/45 p-5 md:p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#f1f5f9]">
              <h3 className="text-[15px] font-bold tracking-tight text-[#0f172a]">Kas</h3>
              <button
                type="button"
                onClick={() => onNavigate('finance')}
                aria-label="Buka Pembukuan Keuangan"
                title="Buka Pembukuan Keuangan"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#64748b] transition-colors hover:bg-[#eff6ff] hover:text-[#2563eb]"
              >
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>

            <div className="pt-4">
              <span className="block text-xs font-medium text-[#64748b]">Saldo kas bersih</span>
              <strong className="mt-1.5 block font-mono-num text-[26px] font-extrabold tracking-tight text-[#0f172a] truncate">
                {money(c.cash)}
              </strong>
              <span className="mt-1 block text-xs font-medium text-[#2563eb]">
                Modal usaha {money(c.capital)}
              </span>

              <div className="mt-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="border-b border-dashed border-[#cbd5e1] pb-0.5 text-[#475569]">
                    Piutang customer
                  </span>
                  <strong className="font-mono-num font-bold text-[#0f172a]">
                    {money(receivable)}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="border-b border-dashed border-[#cbd5e1] pb-0.5 text-[#475569]">
                    Nilai aset stok
                  </span>
                  <strong className="font-mono-num font-bold text-[#0f172a]">
                    {money(c.asset)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="mt-6">
              <div className="mb-1.5 text-xs font-medium text-[#64748b]">
                Arus kas per bulan
              </div>
              <CashFlowLineChart
                buckets={monthlyBuckets}
                selectedMonthIdx={selectedMonthIdx}
                onSelectMonth={setSelectedMonthIdx}
              />
            </div>

            <div className="mt-5">
              <div className="mb-1.5 text-xs font-medium text-[#64748b]">
                Masuk vs keluar bulanan
              </div>
              <CashInOutMiniBars
                buckets={monthlyBuckets}
                selectedMonthIdx={selectedMonthIdx}
                onSelectMonth={setSelectedMonthIdx}
              />
            </div>
          </div>

          {/* Column 2: Pengeluaran */}
          <div className="flex flex-col bg-gradient-to-b from-[#fdf2f8]/80 via-white/75 to-[#fce7f3]/45 p-5 md:p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#f1f5f9]">
              <h3 className="text-[15px] font-bold tracking-tight text-[#0f172a]">
                Pengeluaran
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                aria-label="Buka Laporan Keuangan"
                title="Buka Laporan Keuangan"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#64748b] transition-colors hover:bg-[#fdf2f8] hover:text-[#db2777]"
              >
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>

            <div className="pt-4">
              <span className="block text-xs font-medium text-[#64748b]">
                Total pengeluaran &amp; HPP
              </span>
              <strong className="mt-1.5 block font-mono-num text-[26px] font-extrabold tracking-tight text-[#0f172a] truncate">
                {money(scopedMetrics.expenses)}
              </strong>
              <span
                className={`mt-1 block text-xs font-medium ${
                  scopedMetrics.profit >= 0 ? 'text-[#2563eb]' : 'text-[#dc2626]'
                }`}
              >
                Laba bersih {money(scopedMetrics.profit)}
              </span>

              <div className="mt-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="border-b border-dashed border-[#cbd5e1] pb-0.5 text-[#475569]">
                    Margin bersih
                  </span>
                  <strong className="font-mono-num font-bold text-[#0f172a]">
                    {scopedMetrics.marginPct.toFixed(1)}%
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="border-b border-dashed border-[#cbd5e1] pb-0.5 text-[#475569]">
                    Rasio biaya
                  </span>
                  <strong className="font-mono-num font-bold text-[#0f172a]">
                    {scopedMetrics.expenseRatioPct.toFixed(1)}%
                  </strong>
                </div>
              </div>
            </div>

            <div className="mt-6 flex-1">
              <div className="mb-2.5 text-xs font-medium text-[#64748b]">
                Berdasarkan pos biaya &amp; persediaan
              </div>

              {/* Segmented Horizontal Proportional Bar */}
              <div className="flex h-5 w-full gap-1 overflow-hidden rounded-md bg-[#f1f5f9] p-0.5">
                {expenseCategories.map((cat) =>
                  cat.barPct > 0 ? (
                    <div
                      key={cat.label}
                      title={`${cat.label}: ${money(cat.amount)}`}
                      className="h-full rounded-[4px] transition-all"
                      style={{
                        width: `${cat.barPct}%`,
                        backgroundColor: cat.color,
                      }}
                    />
                  ) : null
                )}
              </div>

              <div className="mt-4 divide-y divide-[#f1f5f9] text-xs">
                {expenseCategories.map((cat) => (
                  <div
                    key={cat.label}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0"
                  >
                    <span className="flex min-w-0 items-center gap-2.5 text-[#334155]">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate">{cat.label}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2.5 font-mono-num">
                      <strong className="font-bold text-[#0f172a]">{money(cat.amount)}</strong>
                      <span className="w-8 text-right text-[11px] text-[#94a3b8]">
                        {cat.pct}%
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Column 3: Pemasukan */}
          <div className="flex flex-col bg-gradient-to-b from-[#eef2ff]/80 via-white/75 to-[#fdf4ff]/50 p-5 md:p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#f1f5f9]">
              <h3 className="text-[15px] font-bold tracking-tight text-[#0f172a]">
                Pemasukan
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                aria-label="Buka Riwayat Transaksi"
                title="Buka Riwayat Transaksi"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#64748b] transition-colors hover:bg-[#eff6ff] hover:text-[#2563eb]"
              >
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>

            <div className="pt-4">
              <span className="block text-xs font-medium text-[#64748b]">Total pemasukan</span>
              <strong className="mt-1.5 block font-mono-num text-[26px] font-extrabold tracking-tight text-[#0f172a] truncate">
                {money(scopedMetrics.revenue)}
              </strong>
              <span className="mt-1 block text-xs font-medium text-[#db2777]">
                {scopedMetrics.salesCount} transaksi penjualan aktif
              </span>

              <div className="mt-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="border-b border-dashed border-[#cbd5e1] pb-0.5 text-[#475569]">
                    Tunai / Transfer / QRIS
                  </span>
                  <strong className="font-mono-num font-bold text-[#0f172a]">
                    {money(scopedMetrics.cashSales)}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="border-b border-dashed border-[#cbd5e1] pb-0.5 text-[#475569]">
                    Cicilan piutang masuk
                  </span>
                  <strong className="font-mono-num font-bold text-[#0f172a]">
                    {money(scopedMetrics.debtPays)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="mt-6">
              <div className="mb-1.5 text-xs font-medium text-[#64748b]">
                Pemasukan per bulan
              </div>
              <MonthlyRevenuePillChart
                buckets={monthlyBuckets}
                selectedMonthIdx={selectedMonthIdx}
                onSelectMonth={setSelectedMonthIdx}
              />
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between text-xs font-medium text-[#64748b]">
                <span>Produk terlaris</span>
                <button
                  type="button"
                  onClick={() => onNavigate('products')}
                  className="text-[11px] font-semibold text-[#2563eb] hover:text-[#db2777]"
                >
                  Semua →
                </button>
              </div>
              {topProducts.length === 0 ? (
                <p className="py-3 text-xs text-[#94a3b8]">Belum ada produk terjual.</p>
              ) : (
                <div className="divide-y divide-[#f1f5f9] text-xs">
                  {topProducts.map((tp) => (
                    <div
                      key={tp.name}
                      className="flex items-center justify-between gap-3 py-2 first:pt-1 last:pb-0"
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

      {/* Bottom Operational Strip: Perlu Perhatian & Transaksi Terbaru */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.45fr]">
        {/* Perlu perhatian */}
        <div
          id="dashboard-attention-card"
          className="flex flex-col rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        >
          <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#f1f5f9] pb-3">
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-bold tracking-tight text-[#0f172a]">
                Perlu perhatian
              </h3>
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-[#fdf2f8] px-1.5 font-mono-num text-[11px] font-bold text-[#db2777]">
                {attentionCount}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(lowStock.length > 0 ? 'products' : 'debts')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563eb] hover:text-[#db2777]"
            >
              <span>Semua</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {attentionCount === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
              <div className="mb-2 grid h-9 w-9 place-items-center rounded-xl bg-[#eff6ff] text-[#2563eb]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <p className="text-xs font-semibold text-[#0f172a]">Semua kondisi usaha aman</p>
              <p className="mt-1 text-[11px] text-[#64748b]">
                Tidak ada stok menipis atau hutang jatuh tempo saat ini.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {lowStock.slice(0, 3).map(({ product: p, left }) => {
                const isEmpty = left <= 0;
                return (
                  <button
                    key={p.ref_id}
                    type="button"
                    onClick={() => onNavigate('products')}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2.5 text-left transition-colors hover:border-[#fbcfe8] hover:bg-[#fdf2f8]/40"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                          isEmpty
                            ? 'bg-[#fef2f2] text-[#dc2626]'
                            : 'bg-[#fffbeb] text-[#d97706]'
                        }`}
                      >
                        <PackageMinus className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <strong className="block truncate text-xs font-bold text-[#0f172a]">
                          {p.name} {isEmpty ? 'habis' : 'menipis'}
                        </strong>
                        <span className="block truncate text-[11px] text-[#64748b] font-mono-num">
                          Sisa {left} unit · segera restok
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#94a3b8]" />
                  </button>
                );
              })}
              {dueSoon.slice(0, 3).map((d) => {
                const isOverdue = new Date(d.due + 'T23:59:59') < new Date();
                return (
                  <button
                    key={d.ref_id}
                    type="button"
                    onClick={() => onNavigate('debts')}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2.5 text-left transition-colors hover:border-[#bfdbfe] hover:bg-[#eff6ff]/40"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                          isOverdue
                            ? 'bg-[#fef2f2] text-[#dc2626]'
                            : 'bg-[#eff6ff] text-[#2563eb]'
                        }`}
                      >
                        <Clock3 className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <strong className="block truncate text-xs font-bold text-[#0f172a]">
                          Hutang {d.name}
                        </strong>
                        <span className="block truncate text-[11px] text-[#64748b] font-mono-num">
                          {isOverdue
                            ? 'Lewat jatuh tempo'
                            : 'Jatuh tempo ' + fmtDate(d.due + 'T00:00:00')}{' '}
                          · {money(debtRemaining(rows, d))}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#94a3b8]" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Transaksi terbaru */}
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#f1f5f9] pb-3">
            <h3 className="text-[15px] font-bold tracking-tight text-[#0f172a]">
              Transaksi terbaru
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563eb] hover:text-[#db2777]"
            >
              <span>Semua</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentEvents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <div className="mb-2 grid h-9 w-9 place-items-center rounded-xl bg-[#f1f5f9] text-[#64748b]">
                <Wallet className="h-4 w-4" />
              </div>
              <p className="text-xs font-medium text-[#64748b]">Belum ada aktivitas transaksi.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#f1f5f9]">
              {recentEvents.map((ev, idx) => {
                const isIn = ev.amount >= 0;
                return (
                  <div
                    key={`${ev.date}-${idx}`}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                          isIn
                            ? 'bg-[#eff6ff] text-[#2563eb]'
                            : 'bg-[#fdf2f8] text-[#db2777]'
                        }`}
                      >
                        {isIn ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <strong className="block truncate text-xs font-semibold text-[#0f172a]">
                          {ev.name}
                        </strong>
                        <span className="block truncate text-[11px] text-[#64748b]">
                          {fmtDate(ev.date)} · {ev.type}
                        </span>
                      </div>
                    </div>
                    <strong
                      className={`shrink-0 font-mono-num text-xs font-bold ${
                        isIn ? 'text-[#2563eb]' : 'text-[#db2777]'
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
