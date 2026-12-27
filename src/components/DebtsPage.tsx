import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Plus, Receipt } from 'lucide-react';
import type { BusinessRecord, DebtItem } from '../types';
import {
  allDebts,
  byKind,
  createRecord,
  dayKey,
  debtPaid,
  debtRemaining,
  fmtDate,
  money,
  moneyInput,
  nowIso,
  parseMoney,
  sum,
} from '../utils/ledger';
import { Modal } from './Modal';
import { MoneyInput } from './MoneyInput';
import { TablePagination } from './TablePagination';

interface DebtsPageProps {
  rows: BusinessRecord[];
  busy: boolean;
  onCreate: (record: Omit<BusinessRecord, '__backendId'>) => Promise<boolean>;
  onToast: (msg: string) => void;
}

export function DebtsPage({ rows, busy, onCreate, onToast }: DebtsPageProps) {
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [dName, setDName] = useState('');
  const [dDetail, setDDetail] = useState('');
  const [dDate, setDDate] = useState(() => dayKey(nowIso()));
  const [dDue, setDDue] = useState('');
  const [dAmount, setDAmount] = useState('Rp 0');

  const [historyTarget, setHistoryTarget] = useState<DebtItem | null>(null);
  const [payTarget, setPayTarget] = useState<DebtItem | null>(null);
  const [payAmount, setPayAmount] = useState('Rp 0');
  const [payDetail, setPayDetail] = useState('Pembayaran hutang');

  const [debtsPage, setDebtsPage] = useState(1);
  const DEBTS_PAGE_SIZE = 6;

  const ds = useMemo(() => allDebts(rows), [rows]);
  const safeDebtsPage = Math.min(
    debtsPage,
    Math.max(1, Math.ceil(ds.length / DEBTS_PAGE_SIZE))
  );
  const pagedDs = ds.slice(
    (safeDebtsPage - 1) * DEBTS_PAGE_SIZE,
    safeDebtsPage * DEBTS_PAGE_SIZE
  );
  const totalBill = useMemo(() => sum(ds, (d) => +d.amount), [ds]);
  const totalPaid = useMemo(() => sum(ds, (d) => debtPaid(rows, d.ref_id)), [ds, rows]);
  const totalRemaining = useMemo(
    () => sum(ds, (d) => debtRemaining(rows, d)),
    [ds, rows]
  );
  const overdueCount = useMemo(
    () =>
      ds.filter(
        (d) =>
          debtRemaining(rows, d) > 0 &&
          d.due &&
          new Date(d.due + 'T23:59:59') < new Date()
      ).length,
    [ds, rows]
  );

  async function handleSaveDebt(e: React.FormEvent) {
    e.preventDefault();
    const amount = parseMoney(dAmount);
    if (
      !dName.trim() ||
      !dDetail.trim() ||
      !dDate ||
      !dDue ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      onToast('Lengkapi seluruh kolom hutang.');
      return;
    }
    const ok = await onCreate(
      createRecord('debt', {
        name: dName.trim(),
        detail: dDetail.trim(),
        date: new Date(dDate + 'T12:00:00').toISOString(),
        due: dDue,
        amount,
      })
    );
    if (ok) {
      setAddModalOpen(false);
      setDName('');
      setDDetail('');
      setDDue('');
      setDAmount('Rp 0');
      onToast('Hutang dicatat.');
    }
  }

  async function handleSavePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payTarget) return;
    const amount = parseMoney(payAmount);
    const rem = debtRemaining(rows, payTarget);
    if (!Number.isFinite(amount) || amount <= 0 || amount > rem) {
      onToast('Pembayaran harus lebih dari Rp 0 dan tidak melebihi sisa hutang.');
      return;
    }
    const ok = await onCreate(
      createRecord('payment', {
        ref_id: payTarget.ref_id,
        name: payTarget.name,
        amount,
        detail: payDetail.trim(),
      })
    );
    if (ok) {
      setPayTarget(null);
      onToast('Cicilan dicatat dan saldo kas diperbarui.');
    }
  }

  return (
    <section className="pt-5">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#0f172a]">
            Hutang belanja
          </h2>
          <p className="mt-1 text-[13px] text-[#64748b]">
            Catat tagihan supplier dan cicilan pembayaran.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setDDate(dayKey(nowIso()));
            setAddModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#ec4899] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95"
        >
          <Plus className="h-4 w-4" />
          Catat Hutang
        </button>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {/* Hero Card: Total Tagihan */}
        <div
          style={{
            background: 'linear-gradient(135deg, #2563EB 0%, #0284C7 100%)',
            borderColor: '#2563EB',
          }}
          className="rounded-2xl border p-4 text-white shadow-[0_12px_26px_-12px_rgba(37,99,235,0.55)]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-[13px] font-bold tracking-tight text-white/95">
                Total Tagihan
              </h3>
              <span className="mt-0.5 block text-[11px] font-medium text-white/75">
                Keseluruhan hutang supplier
              </span>
            </div>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/20 text-white">
              <Receipt className="h-4 w-4" />
            </span>
          </div>
          <strong className="mt-2.5 block font-mono-num text-xl font-extrabold tracking-tight text-white">
            {money(totalBill)}
          </strong>
        </div>

        {[
          {
            label: 'Sudah Dibayar',
            sub: 'Total cicilan masuk',
            val: money(totalPaid),
            Icon: CheckCircle2,
            iconBg: '#F0FDF4',
            iconColor: '#16A34A',
            valColor: '#15803D',
          },
          {
            label: 'Sisa Hutang',
            sub: 'Kewajiban belum lunas',
            val: money(totalRemaining),
            Icon: Clock,
            iconBg: '#FFFBEB',
            iconColor: '#D97706',
            valColor: '#0F172A',
          },
          {
            label: 'Lewat Jatuh Tempo',
            sub: 'Perlu segera dilunasi',
            val: `${overdueCount} tagihan`,
            Icon: AlertCircle,
            iconBg: '#FFF1F2',
            iconColor: '#E11D48',
            valColor: overdueCount > 0 ? '#BE123C' : '#0F172A',
          },
        ].map(({ label, sub, val, Icon, iconBg, iconColor, valColor }) => (
          <div
            key={label}
            style={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' }}
            className="rounded-2xl border p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 hover:border-[#BFDBFE] hover:shadow-[0_8px_20px_-12px_rgba(37,99,235,0.2)]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-[13px] font-bold tracking-tight text-[#334155]">
                  {label}
                </h3>
                <span className="mt-0.5 block text-[11px] font-medium text-[#94A3B8]">
                  {sub}
                </span>
              </div>
              <span
                style={{ backgroundColor: iconBg, color: iconColor }}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-xl"
              >
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <strong
              style={{ color: valColor }}
              className="mt-2.5 block font-mono-num text-xl font-extrabold tracking-tight"
            >
              {val}
            </strong>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <thead>
            <tr className="bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
              <th className="px-4 py-3.5">Supplier / barang</th>
              <th className="px-4 py-3.5">Tanggal</th>
              <th className="px-4 py-3.5">Jatuh tempo</th>
              <th className="px-4 py-3.5">Total hutang</th>
              <th className="px-4 py-3.5">Terbayar</th>
              <th className="px-4 py-3.5">Sisa</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
            {pagedDs.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-xs text-[#64748b]">
                  Belum ada hutang belanja.
                </td>
              </tr>
            ) : (
              pagedDs.map((d) => {
                const rem = debtRemaining(rows, d);
                const late =
                  rem > 0 && d.due && new Date(d.due + 'T23:59:59') < new Date();
                return (
                  <tr key={d.ref_id} className="hover:bg-[#f8fafc]">
                    <td className="px-4 py-3.5">
                      <strong className="block font-bold text-[#0f172a]">{d.name}</strong>
                      <span className="text-[11px] text-[#64748b]">{d.detail}</span>
                    </td>
                    <td className="px-4 py-3.5 text-[#334155]">{fmtDate(d.date)}</td>
                    <td className="px-4 py-3.5 text-[#334155]">
                      {d.due ? fmtDate(d.due + 'T00:00:00') : '—'}
                    </td>
                    <td className="px-4 py-3.5 font-mono-num">{money(d.amount)}</td>
                    <td className="px-4 py-3.5 font-mono-num">
                      {money(debtPaid(rows, d.ref_id))}
                    </td>
                    <td className="px-4 py-3.5 font-mono-num font-bold text-[#0f172a]">
                      {money(rem)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`text-xs font-bold ${
                          rem === 0
                            ? 'text-[#2563eb]'
                            : late
                            ? 'text-[#dc2626]'
                            : 'text-[#db2777]'
                        }`}
                      >
                        {rem === 0 ? 'Lunas' : late ? 'Jatuh tempo' : 'Belum lunas'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setHistoryTarget(d)}
                          className="text-xs font-semibold text-[#2563eb] hover:text-[#db2777] hover:underline"
                        >
                          Riwayat
                        </button>
                        {rem > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayTarget(d);
                              setPayAmount(moneyInput(rem));
                              setPayDetail('Pembayaran hutang');
                            }}
                            className="text-xs font-semibold text-[#db2777] hover:underline"
                          >
                            Bayar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        </div>
        <TablePagination
          page={safeDebtsPage}
          pageSize={DEBTS_PAGE_SIZE}
          totalItems={ds.length}
          onPageChange={setDebtsPage}
        />
      </div>

      {/* Add Debt Modal */}
      <Modal
        open={addModalOpen}
        title="Catat Hutang Belanja"
        onClose={() => setAddModalOpen(false)}
      >
        <form onSubmit={handleSaveDebt} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="d-name" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Nama supplier / toko
            </label>
            <input
              id="d-name"
              required
              value={dName}
              onChange={(e) => setDName(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm text-[#0f172a]"
            />
          </div>
          <div>
            <label htmlFor="d-detail" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Barang yang dibeli / keterangan
            </label>
            <input
              id="d-detail"
              required
              value={dDetail}
              onChange={(e) => setDDetail(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm text-[#0f172a]"
            />
          </div>
          <div>
            <label htmlFor="d-date" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Tanggal transaksi
            </label>
            <input
              id="d-date"
              type="date"
              required
              value={dDate}
              onChange={(e) => setDDate(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm text-[#0f172a]"
            />
          </div>
          <div>
            <label htmlFor="d-due" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Tanggal jatuh tempo
            </label>
            <input
              id="d-due"
              type="date"
              required
              value={dDue}
              onChange={(e) => setDDue(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm text-[#0f172a]"
            />
          </div>
          <div>
            <label htmlFor="d-amt" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Total hutang (Rp)
            </label>
            <MoneyInput id="d-amt" value={dAmount} onValueChange={setDAmount} required />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-sm font-semibold text-[#334155] hover:bg-[#f8fafc]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
            >
              {busy ? 'Menyimpan...' : 'Simpan Hutang'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Payment History Modal */}
      <Modal
        open={Boolean(historyTarget)}
        title={historyTarget ? `Riwayat Cicilan · ${historyTarget.name}` : ''}
        onClose={() => setHistoryTarget(null)}
      >
        {historyTarget && (
          <div>
            <p className="mb-3 text-sm text-[#0f172a] font-mono-num">
              Total {money(historyTarget.amount)} · Sisa{' '}
              {money(debtRemaining(rows, historyTarget))}
            </p>
            <div className="divide-y divide-[#f1f5f9]">
              {byKind(rows, 'payment').filter((x) => x.ref_id === historyTarget.ref_id)
                .length === 0 ? (
                <div className="py-6 text-center text-xs text-[#64748b]">
                  Belum ada pembayaran.
                </div>
              ) : (
                byKind(rows, 'payment')
                  .filter((x) => x.ref_id === historyTarget.ref_id)
                  .map((x) => (
                    <div
                      key={x.__backendId || x.ref_id}
                      className="flex items-center justify-between gap-3 py-3 text-xs"
                    >
                      <span className="text-[#334155]">
                        {fmtDate(x.date)} {x.detail}
                      </span>
                      <b className="font-mono-num text-[#0f172a]">{money(x.amount)}</b>
                    </div>
                  ))
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Pay Debt Modal */}
      <Modal
        open={Boolean(payTarget)}
        title={payTarget ? `Bayar Hutang · ${payTarget.name}` : ''}
        onClose={() => setPayTarget(null)}
      >
        {payTarget && (
          <form onSubmit={handleSavePayment} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="dp-amt" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                Jumlah pembayaran (Rp)
              </label>
              <MoneyInput id="dp-amt" value={payAmount} onValueChange={setPayAmount} required />
            </div>
            <div>
              <label htmlFor="dp-det" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                Keterangan cicilan
              </label>
              <input
                id="dp-det"
                required
                value={payDetail}
                onChange={(e) => setPayDetail(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm text-[#0f172a]"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-sm font-semibold text-[#334155] hover:bg-[#f8fafc]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
              >
                {busy ? 'Menyimpan...' : 'Catat Pembayaran'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
}
