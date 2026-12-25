import React, { useState } from 'react';
import { Plus } from 'lucide-react';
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

  return (
    <section className="pt-5">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#0f172a]">
            Pembukuan keuangan
          </h2>
          <p className="mt-1 text-[13px] text-[#64748b]">
            Arus kas dan laba rugi dihitung dari seluruh catatan usaha.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openEntry('capital')}
            className="inline-flex items-center gap-2 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-4 py-2 text-xs font-semibold text-[#1d4ed8] hover:bg-[#dbeafe]"
          >
            <Plus className="h-4 w-4" />
            Tambah Modal
          </button>
          <button
            type="button"
            onClick={() => openEntry('expense')}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#db2777] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            Biaya Operasional
          </button>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Pembelian Restok / Bahan Baku', c.restockTotal],
          ['Nilai Persediaan', c.asset],
          ['HPP Terjual', c.hpp],
          ['Pengeluaran Operasional', c.expense],
          ['Omzet', c.revenue],
          ['Laba Bersih', c.profit],
          ['Saldo kas akhir', c.cash],
        ].map(([label, val]) => (
          <div
            key={String(label)}
            className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <span className="mb-1.5 block text-[11px] font-medium text-[#64748b]">
              {label}
            </span>
            <strong className="font-mono-num text-base font-bold text-[#0f172a]">
              {money(Number(val))}
            </strong>
          </div>
        ))}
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
