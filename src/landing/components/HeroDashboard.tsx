import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Plus, RotateCcw, TrendingUp } from 'lucide-react';
import {
  BranchDataset,
  DASHBOARD_DATASETS,
  formatRupiah,
} from '../data/landingData';

interface HeroDashboardProps {
  highlightDemo?: boolean;
}

export function HeroDashboard({ highlightDemo = false }: HeroDashboardProps) {
  const [branchId, setBranchId] = useState<BranchDataset['id']>('all');
  const [period, setPeriod] = useState<'6m' | '3m'>('6m');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [addedInflow, setAddedInflow] = useState(0);
  const [addedOutflow, setAddedOutflow] = useState(0);

  const dataset = DASHBOARD_DATASETS[branchId];

  const chartData = useMemo(() => {
    const raw = period === '6m' ? dataset.sixMonths : dataset.quarter;
    return raw.map((item, idx) => {
      if (idx === raw.length - 1) {
        return {
          ...item,
          inflow: item.inflow + addedInflow,
          outflow: item.outflow + addedOutflow,
        };
      }
      return item;
    });
  }, [dataset, period, addedInflow, addedOutflow]);

  const maxVal = useMemo(() => {
    const peak = Math.max(...chartData.flatMap((d) => [d.inflow, d.outflow]), 100);
    return Math.ceil(peak / 20) * 20;
  }, [chartData]);

  const activeIdx =
    selectedIndex !== null && selectedIndex < chartData.length
      ? selectedIndex
      : chartData.length - 1;
  const activeBar = chartData[activeIdx];

  const totalInflow = chartData.reduce((acc, item) => acc + item.inflow, 0);
  const totalOutflow = chartData.reduce((acc, item) => acc + item.outflow, 0);
  const netProfitRatio =
    totalInflow > 0 ? (((totalInflow - totalOutflow) / totalInflow) * 100).toFixed(1) : '0.0';

  const currentBalance = dataset.baseBalance + (addedInflow - addedOutflow) * 1_000_000;

  const handleBranchSwitch = (id: BranchDataset['id']) => {
    setBranchId(id);
    setSelectedIndex(null);
    setAddedInflow(0);
    setAddedOutflow(0);
  };

  return (
    <div
      className={`relative rounded-3xl glass-surface-strong transition-all duration-300 ${
        highlightDemo
          ? 'ring-4 ring-[#60A5FA]/50 shadow-[0_28px_70px_-20px_rgba(37,99,235,0.4)]'
          : ''
      }`}
    >
      {/* Top Bar of Dashboard Mockup */}
      <div className="px-5 py-4 border-b border-[#2563EB]/10 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#0F172A]/55">Dashboard Arus Kas</p>
          <p className="text-sm font-semibold text-[#0F172A]">{dataset.label}</p>
        </div>

        {/* Interactive Branch Switcher */}
        <div
          className="inline-flex items-center p-1 rounded-xl bg-[#DBEAFE]/55 backdrop-blur-md border border-white/80"
          role="tablist"
          aria-label="Pilih unit bisnis"
        >
          {(['all', 'retail', 'agency'] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={branchId === id}
              onClick={() => handleBranchSwitch(id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                branchId === id
                  ? 'bg-white/95 text-[#2563EB] shadow-xs font-semibold'
                  : 'text-[#0F172A]/65 hover:text-[#0F172A]'
              }`}
            >
              {id === 'all' ? 'Semua' : id === 'retail' ? 'Ritel' : 'Agensi'}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="p-5 space-y-5">
        {/* Top Metrics: Saldo Kas (Luminous Blue Glass) + Rasio Laba Bersih */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
          {/* Saldo Kas Card */}
          <div className="sm:col-span-7 rounded-2xl bg-gradient-to-br from-[#2563EB]/92 via-[#1D4ED8]/92 to-[#0284C7]/90 text-white p-4 flex flex-col justify-between border border-white/30 shadow-[0_14px_30px_-14px_rgba(37,99,235,0.55)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white/85">
                Saldo Kas Tersedia
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#BAE6FD] font-mono tabular-nums">
                <TrendingUp className="w-3.5 h-3.5 text-[#BAE6FD]" />
                {dataset.monthlyGrowth}
              </span>
            </div>
            <p className="mt-2 font-mono text-2xl sm:text-[26px] font-semibold tracking-tight text-white tabular-nums">
              {formatRupiah(currentBalance)}
            </p>
            <p className="mt-1 text-xs text-white/80">{dataset.projectionNote}</p>
          </div>

          {/* Rasio Laba Bersih Card */}
          <div className="sm:col-span-5 rounded-2xl glass-blue-tint p-4 flex flex-col justify-between">
            <span className="text-xs font-semibold text-[#0F172A]/75">
              Rasio Laba Bersih
            </span>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-mono text-2xl sm:text-[26px] font-semibold text-[#2563EB] tabular-nums">
                {netProfitRatio}%
              </span>
              <span className="text-xs text-[#0F172A]/60">margin</span>
            </div>
            <p className="mt-1 text-xs text-[#0F172A]/70 tabular-nums">
              Surplus Rp {(totalInflow - totalOutflow).toLocaleString('id-ID')} jt
            </p>
          </div>
        </div>

        {/* Bar Chart Section: Kas Masuk (#2563EB gradient) vs Kas Keluar */}
        <div className="rounded-2xl bg-white/55 backdrop-blur-md border border-white/85 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <p className="text-xs font-semibold text-[#0F172A]">
                Arus Kas Masuk vs Keluar
              </p>
              <p className="text-[11px] text-[#0F172A]/65 mt-0.5 tabular-nums">
                {activeBar.month}: Masuk Rp {activeBar.inflow} jt · Keluar Rp{' '}
                {activeBar.outflow} jt · Bersih +Rp {activeBar.inflow - activeBar.outflow} jt
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-3 text-[11px] text-[#0F172A]/75">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-gradient-to-t from-[#2563EB] to-[#38BDF8]" />
                  Masuk
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#0F172A]/20" />
                  Keluar
                </span>
              </div>
              <div className="inline-flex rounded-lg border border-[#2563EB]/15 bg-white/80 p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setPeriod('6m');
                    setSelectedIndex(null);
                  }}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors ${
                    period === '6m'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#0F172A]/65 hover:text-[#0F172A]'
                  }`}
                >
                  6 Bln
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPeriod('3m');
                    setSelectedIndex(null);
                  }}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors ${
                    period === '3m'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#0F172A]/65 hover:text-[#0F172A]'
                  }`}
                >
                  3 Bln
                </button>
              </div>
            </div>
          </div>

          {/* Chart Bars */}
          <div className="h-44 flex items-end justify-between gap-2 sm:gap-3 pt-4 border-b border-[#2563EB]/12 pb-2">
            {chartData.map((item, idx) => {
              const inHeight = Math.max(12, Math.round((item.inflow / maxVal) * 100));
              const outHeight = Math.max(10, Math.round((item.outflow / maxVal) * 100));
              const isSelected = idx === activeIdx;

              return (
                <button
                  key={item.month}
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`group flex-1 h-full flex flex-col justify-end items-center rounded-xl px-1 pt-2 pb-1 transition-colors ${
                    isSelected ? 'bg-[#DBEAFE]/65' : 'hover:bg-[#EFF6FF]/80'
                  }`}
                  aria-label={`${item.month}: Pemasukan Rp ${item.inflow} juta, Pengeluaran Rp ${item.outflow} juta`}
                >
                  <div className="w-full flex-1 flex items-end justify-center gap-1 sm:gap-1.5">
                    <div
                      className="w-3 sm:w-4 rounded-t-md bg-gradient-to-t from-[#2563EB] to-[#38BDF8] transition-all duration-200"
                      style={{ height: `${inHeight}%` }}
                    />
                    <div
                      className="w-3 sm:w-4 rounded-t-md bg-[#0F172A]/20 transition-all duration-200"
                      style={{ height: `${outHeight}%` }}
                    />
                  </div>
                  <span
                    className={`mt-2 text-[11px] font-medium ${
                      isSelected ? 'text-[#2563EB] font-semibold' : 'text-[#0F172A]/60'
                    }`}
                  >
                    {item.month}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Interactive Simulation Row */}
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#0F172A]/65">
              Coba simulasi catat kas bulan ini:
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAddedInflow((v) => v + 12)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#1E3A8A] bg-[#DBEAFE] hover:bg-[#BFDBFE] border border-[#93C5FD]/50 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                Masuk Rp12 jt
              </button>
              <button
                type="button"
                onClick={() => setAddedOutflow((v) => v + 5)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] bg-white/80 border border-[#2563EB]/18 hover:border-[#2563EB] rounded-lg transition-colors whitespace-nowrap"
              >
                Keluar Rp5 jt
              </button>
              {(addedInflow > 0 || addedOutflow > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setAddedInflow(0);
                    setAddedOutflow(0);
                  }}
                  title="Reset simulasi"
                  aria-label="Reset simulasi"
                  className="p-1 text-[#0F172A]/55 hover:text-[#2563EB] rounded-md"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Mini Ledger Rows */}
        <div className="space-y-2">
          {dataset.recentEntries.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-xl bg-white/65 backdrop-blur-md border border-white/85 text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0 ${
                    entry.type === 'in'
                      ? 'bg-[#DBEAFE] text-[#2563EB]'
                      : 'bg-[#0F172A]/8 text-[#0F172A]/70'
                  }`}
                >
                  {entry.type === 'in' ? (
                    <ArrowDownLeft className="w-3.5 h-3.5" />
                  ) : (
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-[#0F172A] truncate">{entry.title}</p>
                  <p className="text-[11px] text-[#0F172A]/55">
                    {entry.category} · {entry.date}
                  </p>
                </div>
              </div>
              <span
                className={`font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                  entry.type === 'in' ? 'text-[#2563EB]' : 'text-[#0F172A]/80'
                }`}
              >
                {entry.type === 'in' ? '+' : '-'}
                {formatRupiah(entry.amount)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
