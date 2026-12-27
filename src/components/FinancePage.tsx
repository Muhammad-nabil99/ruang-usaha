import React, { useState } from 'react';
import {
  Coins,
  PieChart,
  Plus,
  ReceiptText,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { BusinessRecord } from '../types';
import {
  calcMetrics,
  createRecord,
  financeEvents,
  fmtDate,
  money,
  parseMoney,
} from '../utils/ledger';
import { Modal } from './Modal';
import { MoneyInput } from './MoneyInput';
import { TablePagination } from './TablePagination';

interface FinancePageProps {
  rows: BusinessRecord[];
  busy: boolean;
  onCreate: (record: Omit<BusinessRecord, '__backendId'>) => Promise<boolean>;
  onToast: (msg: string) => void;
}

export function FinancePage({ rows, busy, onCreate, onToast }: FinancePageProps) {
  const [entryKind, setEntryKind] = useState<'capital' | 'expense' | null>(null);
  const [entryName, setEntryName] = useState('');
  const [entryAmount, setEntryAmount] = useState('Rp 0');
  const [eventsPage, setEventsPage] = useState(1);
  const EVENTS_PAGE_SIZE = 6;

  const c = calcMetrics(rows);
  const events = financeEvents(rows);
  const safeEventsPage = Math.min(
    eventsPage,
    Math.max(1, Math.ceil(events.length / EVENTS_PAGE_SIZE))
  );
  const pagedEvents = events.slice(
    (safeEventsPage - 1) * EVENTS_PAGE_SIZE,
    safeEventsPage * EVENTS_PAGE_SIZE
  );

  function openEntry(kind: 'capital' | 'expense') {
    setEntryKind(kind);
    setEntryName(kind === 'capital' ? 'Modal usaha' : '');
    setEntryAmount('Rp 0');
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!entryKind) return;
    const amount = parseMoney(entryAmount);
    const name = entryName.trim();
    if (!name || !Number.isFinite(amount) || amount <= 0) {
      onToast('Isi keterangan dan nominal yang valid.');
      return;
    }
    if (await onCreate(createRecord(entryKind, { name, amount }))) {
      setEntryKind(null);
      onToast('Catatan tersimpan.');
    }
  }

  const topRowCards = [
    {
      label: 'Pembelian Restok / Bahan Baku',
      sub: 'Belanja persediaan',
      value: c.restockTotal,
      Icon: ShoppingCart,
      iconBg: '#EFF6FF',
      iconColor: '#2563EB',
      valColor: '#0F172A',
    },
    {
      label: 'Nilai Persediaan',
      sub: 'Aset stok saat ini',
      value: c.asset,
      Icon: Wallet,
      iconBg: '#F0FDF4',
      iconColor: '#16A34A',
      valColor: '#0F172A',
    },
    {
      label: 'HPP Terjual',
      sub: 'Modal barang terjual',
      value: c.hpp,
      Icon: ShoppingBag,
      iconBg: '#F5F3FF',
      iconColor: '#7C3AED',
      valColor: '#0F172A',
    },
    {
      label: 'Pengeluaran Operasional',
      sub: 'Biaya usaha umum',
      value: c.expense,
      Icon: ReceiptText,
      iconBg: '#FFF7ED',
      iconColor: '#EA580C',
      valColor: '#0F172A',
    },
  ];

  const isProfitPos = c.profit >= 0;
  const bottomWhiteCards = [
    {
      label: 'Omzet',
      sub: 'Total pemasukan penjualan',
      value: c.revenue,
      Icon: TrendingUp,
      iconBg: '#EFF6FF',
      iconColor: '#0284C7',
      valColor: '#0369A1',
    },
    {
      label: 'Laba Bersih',
      sub: 'Omzet dikurangi HPP & biaya',
      value: c.profit,
      Icon: Coins,
      iconBg: isProfitPos ? '#F0FDF4' : '#FFF1F2',
      iconColor: isProfitPos ? '#16A34A' : '#E11D48',
      valColor: isProfitPos ? '#15803D' : '#BE123C',
    },
  ];

  return (
    <section className="pt-4">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#0f172a]">
            Pembukuan keuangan
          </h2>
          <p className="mt-1 text-[13px] text-[#64748b]">
            Arus kas dan laba rugi dihitung dari seluruh catatan usaha.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openEntry('capital')}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#bfdbfe] bg-white px-4 py-2 text-xs font-semibold text-[#1d4ed8] shadow-xs transition-colors hover:bg-[#eff6ff]"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Modal
          </button>
          <button
            type="button"
            onClick={() => openEntry('expense')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-[0_8px_20px_-6px_rgba(37,99,235,0.5)] transition-colors hover:bg-[#1D4ED8]"
          >
            <Plus className="h-3.5 w-3.5" />
            Biaya Operasional
          </button>
        </div>
      </div>

      {/* Row 1: 4 Clean White Icon KPI Cards */}
      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {topRowCards.map(({ label, sub, value, Icon, iconBg, iconColor, valColor }) => (
          <div
            key={label}
            style={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' }}
            className="flex items-center gap-3.5 rounded-2xl border p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 hover:border-[#BFDBFE] hover:shadow-[0_8px_20px_-12px_rgba(37,99,235,0.2)]"
          >
            <div
              style={{ backgroundColor: iconBg, color: iconColor }}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl"
            >
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-xs font-bold tracking-tight text-[#334155]">
                {label}
              </h3>
              <span className="block truncate text-[10.5px] font-medium text-[#94A3B8]">
                {sub}
              </span>
              <strong
                style={{ color: valColor }}
                className="mt-1 block truncate font-mono-num text-[18px] font-extrabold tracking-tight"
              >
                {money(value)}
              </strong>
            </div>
          </div>
        ))}
      </div>

      {/* Row 2: 2 Clean White KPI Cards + 1 Hero Card (Saldo Kas Akhir) */}
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {bottomWhiteCards.map(({ label, sub, value, Icon, iconBg, iconColor, valColor }) => (
          <div
            key={label}
            style={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' }}
            className="flex items-center gap-3.5 rounded-2xl border p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 hover:border-[#BFDBFE] hover:shadow-[0_8px_20px_-12px_rgba(37,99,235,0.2)]"
          >
            <div
              style={{ backgroundColor: iconBg, color: iconColor }}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl"
            >
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-xs font-bold tracking-tight text-[#334155]">
                {label}
              </h3>
              <span className="block truncate text-[10.5px] font-medium text-[#94A3B8]">
                {sub}
              </span>
              <strong
                style={{ color: valColor }}
                className="mt-1 block truncate font-mono-num text-[18px] font-extrabold tracking-tight"
              >
                {money(value)}
              </strong>
            </div>
          </div>
        ))}

        {/* Hero Card: Saldo Kas Akhir */}
        <div
          style={{
            background: 'linear-gradient(135deg, #2563EB 0%, #0284C7 100%)',
            borderColor: '#2563EB',
          }}
          className="flex items-center gap-3.5 rounded-2xl border p-4 text-white shadow-[0_12px_26px_-12px_rgba(37,99,235,0.55)]"
        >
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/20 text-white">
            <PieChart className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-xs font-bold tracking-tight text-white/95">
              Saldo Kas Akhir
            </h3>
            <span className="block truncate text-[10.5px] font-medium text-white/75">
              Posisi kas usaha saat ini
            </span>
            <strong className="mt-1 block truncate font-mono-num text-xl font-extrabold tracking-tight text-white">
              {money(c.cash)}
            </strong>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.7fr_1fr]">
        <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="p-5 pb-3">
            <h3 className="text-[15px] font-bold tracking-tight text-[#0f172a]">
              Arus kas terbaru
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left">
              <thead>
                <tr className="bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Keterangan</th>
                  <th className="px-4 py-3">Jenis</th>
                  <th className="px-4 py-3">Kas masuk / keluar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
                {pagedEvents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-[#64748b]">
                      Belum ada arus kas.
                    </td>
                  </tr>
                ) : (
                  pagedEvents.map((ev, idx) => (
                    <tr key={idx} className="hover:bg-[#f8fafc]">
                      <td className="px-4 py-3 text-[#334155]">{fmtDate(ev.date)}</td>
                      <td className="px-4 py-3 font-medium text-[#0f172a]">{ev.name}</td>
                      <td className="px-4 py-3 text-[#64748b]">{ev.type}</td>
                      <td
                        className={`px-4 py-3 font-mono-num font-bold ${
                          ev.amount < 0 ? 'text-[#db2777]' : 'text-[#2563eb]'
                        }`}
                      >
                        {ev.amount < 0 ? '−' : '+'}
                        {money(Math.abs(ev.amount))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={safeEventsPage}
            pageSize={EVENTS_PAGE_SIZE}
            totalItems={events.length}
            onPageChange={setEventsPage}
          />
        </div>

        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h3 className="mb-3 text-[15px] font-bold tracking-tight text-[#0f172a]">
            Ringkasan laba rugi
          </h3>
          <div className="divide-y divide-[#f1f5f9] text-xs">
            {[
              ['Pembelian restok / bahan baku (aset, bukan biaya)', c.restockTotal],
              ['Nilai persediaan termasuk bahan baku belum dialokasikan', c.asset],
              ['Omzet', c.revenue],
              ['HPP barang terjual', -c.hpp],
              ['Laba kotor', c.revenue - c.hpp],
              ['Pengeluaran operasional umum', -c.expense],
              ['Laba bersih', c.profit],
              ['Saldo kas akhir', c.cash],
            ].map(([label, val]) => (
              <div
                key={String(label)}
                className="flex items-center justify-between gap-4 py-3"
              >
                <span className="text-[#334155]">{label}</span>
                <b className="font-mono-num whitespace-nowrap text-[#0f172a]">
                  {money(Number(val))}
                </b>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal
        open={Boolean(entryKind)}
        title={entryKind === 'capital' ? 'Catat Modal' : 'Biaya Operasional'}
        onClose={() => setEntryKind(null)}
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="fin-name" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Keterangan
            </label>
            <input
              id="fin-name"
              required
              value={entryName}
              onChange={(e) => setEntryName(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm text-[#0f172a]"
            />
          </div>
          <div>
            <label htmlFor="fin-amt" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Nominal (Rp)
            </label>
            <MoneyInput
              id="fin-amt"
              value={entryAmount}
              onValueChange={setEntryAmount}
              required
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEntryKind(null)}
              className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-sm font-semibold text-[#334155] hover:bg-[#f8fafc]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
            >
              {busy ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
