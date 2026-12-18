import React, { useMemo, useState } from 'react';
import type { BusinessRecord } from '../types';
import {
  activeSales,
  byKind,
  dayKey,
  money,
  parseBatchOutputs,
  saleCost,
  saleTotal,
  sum,
} from '../utils/ledger';

export type DashboardPeriod = 'all' | 'year' | 'quarter' | 'month';

export const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export const MONTH_LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export const MONTH_FULL = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export interface MonthlyLedgerBucket {
  monthIdx: number;
  label: string;
  shortLetter: string;
  fullLabel: string;
  income: number;
  expense: number;
  cashIn: number;
  cashOut: number;
  netCashFlow: number;
}

export function formatCompactRp(v: number): string {
  const abs = Math.abs(v);
  if (abs === 0) return 'Rp 0';
  if (abs >= 1_000_000_000) return `Rp ${(abs / 1_000_000_000).toFixed(1).replace('.0', '')}M`;
  if (abs >= 1_000_000) return `Rp ${(abs / 1_000_000).toFixed(1).replace('.0', '')}jt`;
  if (abs >= 1_000) return `Rp ${Math.round(abs / 1_000)}rb`;
  return `Rp ${Math.round(abs)}`;
}

export function useMonthlyLedgerSeries(
  rows: BusinessRecord[],
  period: DashboardPeriod
): MonthlyLedgerBucket[] {
  return useMemo(() => {
    const currentYear = new Date().getFullYear();
    const sales = activeSales(rows);
    const customerPayments = byKind(rows, 'customer_payment').filter((p) =>
      sales.some((s) => s.ref_id === p.ref_id)
    );
    const capitals = byKind(rows, 'capital').filter((c) => !c.voided);
    const expenses = byKind(rows, 'expense').filter((e) => !e.voided);
    const restocks = byKind(rows, 'restock').filter((r) => !r.voided && r.category === 'tunai');
    const batches = byKind(rows, 'batch').filter((b) => !b.voided && b.category === 'tunai');
    const supplierPayments = byKind(rows, 'payment').filter((p) => !p.voided);

    return Array.from({ length: 12 }, (_, mIdx) => {
      const monthStr = String(mIdx + 1).padStart(2, '0');
      const yearPrefix = `${currentYear}-${monthStr}`;
      const match = (iso: string) => {
        const dk = dayKey(iso);
        if (!dk) return false;
        return period === 'all' ? dk.slice(5, 7) === monthStr : dk.startsWith(yearPrefix);
      };

      const cashSales = sum(
        sales.filter((s) => match(s.date) && s.category !== 'Hutang'),
        (s) => saleTotal(s)
      );
      const debtPays = sum(
        customerPayments.filter((p) => match(p.date)),
        (p) => Number(p.amount) || 0
      );
      const capitalIn = sum(
        capitals.filter((c) => match(c.date)),
        (c) => Number(c.amount) || 0
      );
      const income = cashSales + debtPays;
      const cashIn = income + capitalIn;

      const hpp = sum(
        sales.filter((s) => match(s.date)),
        (s) => saleCost(s)
      );
      const ops = sum(
        expenses.filter((e) => match(e.date)),
        (e) => Number(e.amount) || 0
      );
      const restockSpend = sum(
        restocks.filter((r) => match(r.date)),
        (r) => Number(r.amount) || 0
      );
      const batchSpend = sum(
        batches.filter((b) => match(b.date)),
        (b) => Number(b.amount) || 0
      );
      const batchResidualSpend = sum(
        batches.filter((b) => match(b.date)),
        (b) => Math.max(0, Number(b.amount) - sum(parseBatchOutputs(b), (x) => Number(x.cost)))
      );
      const debtPaySpend = sum(
        supplierPayments.filter((p) => match(p.date)),
        (p) => Number(p.amount) || 0
      );

      const expense = hpp + ops + batchResidualSpend;
      const cashOut = ops + restockSpend + batchSpend + debtPaySpend;

      return {
        monthIdx: mIdx,
        label: MONTH_SHORT[mIdx],
        shortLetter: MONTH_LETTERS[mIdx],
        fullLabel: period === 'all' ? MONTH_FULL[mIdx] : `${MONTH_FULL[mIdx]} ${currentYear}`,
        income,
        expense,
        cashIn,
        cashOut,
        netCashFlow: cashIn - cashOut,
      };
    });
  }, [rows, period]);
}

interface SubChartProps {
  buckets: MonthlyLedgerBucket[];
  selectedMonthIdx: number;
  onSelectMonth: (monthIdx: number) => void;
}

export function CashFlowLineChart({
  buckets,
  selectedMonthIdx,
  onSelectMonth,
}: SubChartProps) {
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  // Show 6-month window centered/ending on selectedMonthIdx
  const visible = useMemo(() => {
    const start = Math.max(0, Math.min(6, selectedMonthIdx - 5));
    return buckets.slice(start, start + 6);
  }, [buckets, selectedMonthIdx]);

  const activeIdx = hoveredMonth ?? selectedMonthIdx;
  const activeBucket = visible.find((b) => b.monthIdx === activeIdx) || visible[visible.length - 1];

  const width = 310;
  const height = 112;
  const padX = 18;
  const padTop = 34;
  const padBottom = 22;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const vals = visible.map((b) => b.netCashFlow);
  const minVal = Math.min(0, ...vals);
  const maxVal = Math.max(10000, ...vals);
  const span = Math.max(1000, maxVal - minVal);

  const points = visible.map((b, i) => {
    const x = padX + (i / Math.max(1, visible.length - 1)) * plotW;
    const y = padTop + plotH - ((b.netCashFlow - minVal) / span) * plotH;
    return { ...b, x, y };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
  const activePoint =
    points.find((p) => p.monthIdx === activeBucket?.monthIdx) || points[points.length - 1];

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[78px] xl:h-[94px] overflow-visible"
        role="img"
        aria-label="Grafik garis arus kas bulanan"
        onMouseLeave={() => setHoveredMonth(null)}
      >
        <defs>
          <linearGradient id="ru-cash-line-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
        </defs>

        {[0.25, 0.65, 1].map((t, idx) => (
          <line
            key={idx}
            x1={padX}
            y1={padTop + plotH * t}
            x2={width - padX}
            y2={padTop + plotH * t}
            stroke="#f1f5f9"
            strokeWidth="1"
          />
        ))}

        {activePoint && (
          <line
            x1={activePoint.x}
            y1={activePoint.y}
            x2={activePoint.x}
            y2={padTop + plotH}
            stroke="#38bdf8"
            strokeDasharray="2.5 2.5"
            strokeWidth="1"
          />
        )}

        <polyline
          fill="none"
          stroke="url(#ru-cash-line-grad)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polyline}
        />

        {points.map((pt) => {
          const isActive = activePoint?.monthIdx === pt.monthIdx;
          return (
            <g
              key={pt.monthIdx}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredMonth(pt.monthIdx)}
              onClick={() => onSelectMonth(pt.monthIdx)}
            >
              {isActive && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={7}
                  fill="#0284c7"
                  fillOpacity={0.16}
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isActive ? 4.2 : 3}
                fill={isActive ? '#2563eb' : '#ffffff'}
                stroke={isActive ? '#0284c7' : '#3b82f6'}
                strokeWidth="2"
              />
              <text
                x={pt.x}
                y={height - 4}
                textAnchor="middle"
                className={`text-[10px] ${
                  isActive ? 'fill-[#0f172a] font-bold' : 'fill-[#334155] font-semibold'
                }`}
              >
                {pt.label}
              </text>
              <rect
                x={pt.x - 20}
                y={0}
                width={40}
                height={height}
                fill="transparent"
              />
            </g>
          );
        })}

        {activePoint && (
          <g
            transform={`translate(${Math.min(
              width - 118,
              Math.max(4, activePoint.x - 54)
            )}, 4)`}
          >
            <rect
              x={0}
              y={0}
              width={114}
              height={22}
              rx={11}
              fill="#ffffff"
              stroke="#e2e8f0"
              strokeWidth="1"
            />
            <text
              x={57}
              y={14.5}
              textAnchor="middle"
              className="text-[10px] font-mono-num font-bold fill-[#0f172a]"
            >
              {activePoint.label}{' '}
              {activePoint.netCashFlow >= 0 ? '+' : '−'}
              {formatCompactRp(activePoint.netCashFlow)}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

export function CashInOutMiniBars({
  buckets,
  selectedMonthIdx,
  onSelectMonth,
}: SubChartProps) {
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  const visible = useMemo(() => {
    const start = Math.max(0, Math.min(5, selectedMonthIdx - 6));
    return buckets.slice(start, start + 7);
  }, [buckets, selectedMonthIdx]);

  const maxVal = Math.max(
    10000,
    ...visible.map((b) => Math.max(b.cashIn, b.cashOut))
  );
  const totalIn = sum(visible, (b) => b.cashIn);
  const totalOut = sum(visible, (b) => b.cashOut);

  const width = 310;
  const height = 74;
  const padX = 6;
  const plotH = 62;
  const slotW = (width - padX * 2) / Math.max(1, visible.length);
  const barW = Math.min(9, Math.max(6, Math.floor(slotW * 0.24)));
  const gap = 3;

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[46px] xl:h-[58px] overflow-visible"
        role="img"
        aria-label="Perbandingan kas masuk dan keluar"
        onMouseLeave={() => setHoveredMonth(null)}
      >
        <line x1={0} y1={plotH + 2} x2={width} y2={plotH + 2} stroke="#f1f5f9" strokeWidth="1" />
        {visible.map((b, i) => {
          const cx = padX + i * slotW + slotW / 2;
          const inH = Math.max(b.cashIn > 0 ? 5 : 3, (b.cashIn / maxVal) * (plotH - 6));
          const outH = Math.max(b.cashOut > 0 ? 5 : 3, (b.cashOut / maxVal) * (plotH - 6));
          const active = hoveredMonth === b.monthIdx || selectedMonthIdx === b.monthIdx;

          return (
            <g
              key={b.monthIdx}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredMonth(b.monthIdx)}
              onClick={() => onSelectMonth(b.monthIdx)}
            >
              <rect
                x={cx - barW - gap / 2}
                y={plotH - inH}
                width={barW}
                height={inH}
                rx={3}
                fill={active ? '#2563eb' : '#93c5fd'}
                className="transition-colors"
              />
              <rect
                x={cx + gap / 2}
                y={plotH - outH}
                width={barW}
                height={outH}
                rx={3}
                fill={active ? '#0f172a' : '#bae6fd'}
                className="transition-colors"
              />
              <rect
                x={padX + i * slotW}
                y={0}
                width={slotW}
                height={height}
                fill="transparent"
              />
            </g>
          );
        })}
      </svg>

      <div className="mt-1 flex items-center justify-between text-[11px] font-semibold text-[#334155]">
        <span>{visible[0]?.label || 'Jan'}</span>
        <span>{visible[visible.length - 1]?.label || 'Des'}</span>
      </div>

      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] xl:text-[11px] font-medium text-[#475569]">
        <span className="inline-flex items-center gap-1.5 font-mono-num">
          <span className="h-2 w-2 rounded-full bg-[#2563eb]" />
          Masuk <strong className="text-[#0f172a]">{money(totalIn)}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono-num">
          <span className="h-2 w-2 rounded-full bg-[#38bdf8]" />
          Keluar <strong className="text-[#0f172a]">{money(totalOut)}</strong>
        </span>
      </div>
    </div>
  );
}

export function MonthlyRevenuePillChart({
  buckets,
  selectedMonthIdx,
  onSelectMonth,
}: SubChartProps) {
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  // Show 9 months window ending cleanly around selectedMonthIdx (or full Jan-Okt / Mar-Des)
  const visible = useMemo(() => {
    const start = Math.max(0, Math.min(3, selectedMonthIdx - 8));
    return buckets.slice(start, start + 9);
  }, [buckets, selectedMonthIdx]);

  const nonZero = visible.filter((b) => b.income > 0);
  const avgIncome =
    nonZero.length > 0 ? sum(nonZero, (b) => b.income) / nonZero.length : 0;
  const maxIncome = Math.max(10000, avgIncome * 1.25, ...visible.map((b) => b.income));

  const width = 310;
  const height = 136;
  const padX = 6;
  const padTop = 24;
  const padBottom = 28;
  const plotH = height - padTop - padBottom;
  const slotW = (width - padX * 2) / Math.max(1, visible.length);
  const barW = Math.min(18, Math.max(12, Math.floor(slotW * 0.56)));

  const avgY =
    avgIncome > 0
      ? padTop + plotH - Math.min(1, avgIncome / maxIncome) * plotH
      : padTop + plotH * 0.55;

  const activeMonth = hoveredMonth ?? selectedMonthIdx;
  const activeBucket = visible.find((b) => b.monthIdx === activeMonth);

  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11px]">
        <span className="font-mono-num font-bold text-[#0f172a]">
          {formatCompactRp(avgIncome)}{' '}
          <span className="font-sans font-semibold text-[#334155]">RATA2</span>
        </span>
        {activeBucket && (
          <span className="font-mono-num font-semibold text-[#0284c7]">
            {activeBucket.label}: {formatCompactRp(activeBucket.income)}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[86px] xl:h-[104px] overflow-visible"
        role="img"
        aria-label="Grafik pemasukan per bulan"
        onMouseLeave={() => setHoveredMonth(null)}
      >
        <defs>
          <linearGradient id="ru-rev-active-grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
        </defs>

        <line
          x1={padX}
          y1={avgY}
          x2={width - padX}
          y2={avgY}
          stroke="#cbd5e1"
          strokeDasharray="3 3"
          strokeWidth="1"
        />

        {visible.map((b, i) => {
          const cx = padX + i * slotW + slotW / 2;
          const barH = Math.max(b.income > 0 ? 10 : 8, (b.income / maxIncome) * plotH);
          const isSelected = b.monthIdx === activeMonth;

          return (
            <g
              key={b.monthIdx}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredMonth(b.monthIdx)}
              onClick={() => onSelectMonth(b.monthIdx)}
            >
              <rect
                x={cx - barW / 2}
                y={padTop + plotH - barH}
                width={barW}
                height={barH}
                rx={5}
                fill={isSelected ? 'url(#ru-rev-active-grad)' : '#dbeafe'}
                stroke={isSelected ? 'none' : '#93c5fd'}
                strokeOpacity={0.5}
                className="transition-all duration-150"
              />

              {isSelected ? (
                <g transform={`translate(${cx}, ${height - 11})`}>
                  <circle cx={0} cy={0} r={9} fill="#0f172a" />
                  <text
                    x={0}
                    y={3.5}
                    textAnchor="middle"
                    className="fill-white text-[10px] font-bold"
                  >
                    {b.shortLetter}
                  </text>
                </g>
              ) : (
                <text
                  x={cx}
                  y={height - 7.5}
                  textAnchor="middle"
                  className="fill-[#334155] text-[10px] font-semibold"
                >
                  {b.shortLetter}
                </text>
              )}

              <rect
                x={padX + i * slotW}
                y={0}
                width={slotW}
                height={height}
                fill="transparent"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
