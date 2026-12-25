import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Bluetooth, Check, Lock, Trash2 } from 'lucide-react';
import type { BusinessRecord, UserProfile } from '../types';
import {
  activeSales,
  byKind,
  createRecord,
  currentUnitCost,
  customerPaid,
  customerPayments,
  customerRemaining,
  customerStatus,
  dayKey,
  findProduct,
  fmtDate,
  fmtDateTime,
  isSameDayRecord,
  money,
  moneyInput,
  nowIso,
  parseLines,
  parseMoney,
  parseProductImage,
  parseProductUom,
  paymentReceiptPrintHTML,
  receiptPrintHTML,
  saleCost,
  saleMonth,
  saleNumber,
  saleTotal,
  stockLeft,
  sum,
} from '../utils/ledger';
import { loadPaperScaleMode, printPaymentReceiptBluetooth } from '../utils/posPrinter';
import { DeleteAuthSection } from './DeleteAuthSection';
import { Modal } from './Modal';
import { MoneyInput } from './MoneyInput';
import { ReceiptModal } from './ReceiptModal';
import { TablePagination } from './TablePagination';

interface PosPageProps {
  rows: BusinessRecord[];
  profile?: UserProfile | null;
  busy: boolean;
  accountEmail: string;
  hasPasswordProvider: boolean;
  onVerifyAccountAuth: (password: string) => Promise<{ ok: boolean; error?: string }>;
  onClearDeleteAuth: () => void;
  onCreate: (record: Omit<BusinessRecord, '__backendId'>) => Promise<boolean>;
  onUpdate: (record: BusinessRecord) => Promise<boolean>;
  onDelete?: (backendId: string) => Promise<boolean>;
  onPrintHtml: (html: string, mode?: 'receipt' | 'export') => void;
  onToast: (msg: string) => void;
}

export function PosPage({
  rows,
  profile,
  busy,
  accountEmail,
  hasPasswordProvider,
  onVerifyAccountAuth,
  onClearDeleteAuth,
  onCreate,
  onUpdate,
  onDelete,
  onPrintHtml,
  onToast,
}: PosPageProps) {
  const [mode, setMode] = useState<'sale' | 'debt'>('sale');
  const [posSearch, setPosSearch] = useState('');
  const [posCategory, setPosCategory] = useState<string>('__all__');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [paymentMethod, setPaymentMethod] = useState<'Tunai' | 'Transfer' | 'QRIS' | 'Hutang'>('Tunai');
  const [cashPaid, setCashPaid] = useState('Rp 0');
  const [customerName, setCustomerName] = useState('');
  const [customerDue, setCustomerDue] = useState('');
  const [checkoutPending, setCheckoutPending] = useState(false);

  const [receiptSaleId, setReceiptSaleId] = useState<string | null>(null);
  const [saleDeleteTarget, setSaleDeleteTarget] = useState<BusinessRecord | null>(null);
  const [deletingSale, setDeletingSale] = useState(false);
  const [saleDeletePassword, setSaleDeletePassword] = useState('');
  const [saleDeleteGoogleVerified, setSaleDeleteGoogleVerified] = useState(false);
  const [saleDeleteAuthError, setSaleDeleteAuthError] = useState('');
  const [verifyingSaleDelete, setVerifyingSaleDelete] = useState(false);

  // Pay debt tab state
  const [debtSearch, setDebtSearch] = useState('');
  const [debtFilter, setDebtFilter] = useState('');
  const [selectedDebtId, setSelectedDebtId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState('Rp 0');
  const [payMethod, setPayMethod] = useState('Tunai');
  const [payDate, setPayDate] = useState(() => dayKey(nowIso()));
  const [payNote, setPayNote] = useState('');

  const debtDetailRef = useRef<HTMLDivElement>(null);

  const products = useMemo(() => byKind(rows, 'product'), [rows]);
  const isCategorizedMode = products.length > 10;

  const searchFilteredProducts = useMemo(() => {
    const q = posSearch.toLowerCase();
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, posSearch]);

  const posCategories = useMemo(() => {
    const counts = new Map<string, number>();
    searchFilteredProducts.forEach((p) => {
      const cat = p.category?.trim() || 'Lainnya';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0], 'id'));
  }, [searchFilteredProducts]);

  useEffect(() => {
    if (!isCategorizedMode || posCategory === '__all__') return;
    const stillExists = searchFilteredProducts.some(
      (p) => (p.category?.trim() || 'Lainnya') === posCategory
    );
    if (!stillExists) {
      setPosCategory('__all__');
    }
  }, [isCategorizedMode, posCategory, searchFilteredProducts]);

  const filteredProducts = useMemo(() => {
    if (!isCategorizedMode || posCategory === '__all__') {
      return searchFilteredProducts;
    }
    return searchFilteredProducts.filter(
      (p) => (p.category?.trim() || 'Lainnya') === posCategory
    );
  }, [searchFilteredProducts, isCategorizedMode, posCategory]);

  const groupedCategoryProducts = useMemo(() => {
    const groups = new Map<string, BusinessRecord[]>();
    filteredProducts.forEach((p) => {
      const cat = p.category?.trim() || 'Lainnya';
      const list = groups.get(cat) || [];
      list.push(p);
      groups.set(cat, list);
    });
    return [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0], 'id'));
  }, [filteredProducts]);

  // Clamp cart whenever inventory changes
  useEffect(() => {
    setCart((prev) => {
      let changed = false;
      const next: Record<string, number> = {};
      for (const [id, qty] of Object.entries(prev)) {
        const p = findProduct(rows, id);
        if (!p) {
          changed = true;
          continue;
        }
        const uom = parseProductUom(p);
        const maxSellable = Math.floor(stockLeft(rows, p) / uom.deductionPerSale);
        if (maxSellable < 1) {
          changed = true;
          continue;
        }
        const clamped = Math.min(qty, maxSellable);
        if (clamped !== qty) changed = true;
        next[id] = clamped;
      }
      return changed ? next : prev;
    });
  }, [rows]);

  const cartEntries = useMemo(
    () =>
      Object.entries(cart)
        .map(([id, qty]) => {
          const p = findProduct(rows, id);
          return p ? { p, qty } : null;
        })
        .filter((x): x is { p: BusinessRecord; qty: number } => Boolean(x)),
    [cart, rows]
  );

  const cartTotal = useMemo(
    () => sum(cartEntries, ({ p, qty }) => Number(p.sell) * qty),
    [cartEntries]
  );

  const cashPaidNum = parseMoney(cashPaid) || 0;
  const changeText =
    cashPaidNum >= cartTotal
      ? 'Kembalian: ' + money(cashPaidNum - cartTotal)
      : 'Kurang bayar: ' + money(cartTotal - cashPaidNum);

  const recentSales = useMemo(() => byKind(rows, 'sale').slice().reverse(), [rows]);

  function addToCart(p: BusinessRecord) {
    const uom = parseProductUom(p);
    const available = Math.floor(stockLeft(rows, p) / uom.deductionPerSale);
    if ((cart[p.ref_id] || 0) >= available) {
      onToast('Jumlah melebihi stok tersedia.');
      return;
    }
    setCart((prev) => ({ ...prev, [p.ref_id]: (prev[p.ref_id] || 0) + 1 }));
  }

  function updateQty(id: string, delta: number) {
    const p = findProduct(rows, id);
    if (!p) return;
    const uom = parseProductUom(p);
    const available = Math.floor(stockLeft(rows, p) / uom.deductionPerSale);
    const next = (cart[id] || 0) + delta;
    if (next > available) {
      onToast('Jumlah melebihi stok tersedia.');
      return;
    }
    setCart((prev) => {
      const copy = { ...prev };
      if (next <= 0) delete copy[id];
      else copy[id] = next;
      return copy;
    });
  }

  async function reserveSaleNumber(date: string): Promise<string | null> {
    const month = saleMonth({ date });
    const sequence = byKind(rows, 'sale_sequence').find((r) => r.name === month);
    const highest = Math.max(
      0,
      ...byKind(rows, 'sale')
        .filter((s) => saleMonth(s) === month)
        .map((s) => Number(saleNumber(rows, s).split(' - ')[1]) || 0)
    );
    const next = Math.max(Number(sequence?.amount) || 0, highest) + 1;
    if (rows.length + (sequence ? 0 : 1) + 1 > 999) {
      onToast('Batas 999 catatan tercapai.');
      return null;
    }
    const ok = sequence
      ? await onUpdate({ ...sequence, amount: next })
      : await onCreate(createRecord('sale_sequence', { name: month, amount: next }));
    if (!ok) return null;
    return `Transaksi - ${String(next).padStart(2, '0')} - ${month.slice(5)} - ${month.slice(
      0,
      4
    )}`;
  }

  async function handleCheckout() {
    const items = cartEntries.map(({ p, qty }) => {
      const uom = parseProductUom(p);
      return {
        id: p.ref_id,
        name: p.name,
        qty,
        buy: currentUnitCost(rows, p) * uom.deductionPerSale,
        sell: Number(p.sell),
        unit: uom.sellUnit,
        ...(uom.deductionPerSale !== 1 ? { deduction: qty * uom.deductionPerSale } : {}),
      };
    });
    if (!items.length) return;
    if (
      items.some((l) => {
        const p = findProduct(rows, l.id);
        if (!p) return true;
        const uom = parseProductUom(p);
        return l.qty * uom.deductionPerSale > stockLeft(rows, p) + 0.0001;
      })
    ) {
      onToast('Stok berubah. Periksa keranjang.');
      return;
    }
    const total = sum(items, (l) => l.qty * l.sell);
    const paid =
      paymentMethod === 'Tunai'
        ? parseMoney(cashPaid)
        : paymentMethod === 'Hutang'
        ? 0
        : total;

    if (paymentMethod === 'Tunai' && (!Number.isFinite(paid) || paid < total)) {
      onToast('Nominal tunai harus mencukupi total bayar.');
      return;
    }
    if (paymentMethod === 'Hutang' && !customerName.trim()) {
      onToast('Isi nama orang yang berhutang.');
      return;
    }
    if (checkoutPending) return;

    setCheckoutPending(true);
    try {
      const date = nowIso();
      const number = await reserveSaleNumber(date);
      if (!number) return;

      const created = await onCreate(
        createRecord('sale', {
          name: number,
          date,
          category: paymentMethod,
          detail: paymentMethod === 'Hutang' ? customerName.trim() : '',
          due: paymentMethod === 'Hutang' ? customerDue : '',
          paid,
          payload: JSON.stringify(items),
          amount: total,
        })
      );

      if (created) {
        setCart({});
        setCashPaid(moneyInput(0));
        setCustomerName('');
        setCustomerDue('');
        onToast('Transaksi berhasil dicatat.');
      }
    } finally {
      setCheckoutPending(false);
    }
  }

  const [debtPage, setDebtPage] = useState(1);
  const DEBT_PAGE_SIZE = 6;
  const debtList = useMemo(() => {
    const q = debtSearch.toLocaleLowerCase('id-ID').trim();
    return activeSales(rows)
      .filter(
        (s) =>
          s.category === 'Hutang' &&
          customerRemaining(rows, s) > 0.005 &&
          (!debtFilter || customerStatus(rows, s) === debtFilter) &&
          (!q ||
            (saleNumber(rows, s) + ' ' + s.detail)
              .toLocaleLowerCase('id-ID')
              .includes(q))
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [rows, debtSearch, debtFilter]);

  const selectedDebt = useMemo(
    () =>
      activeSales(rows).find(
        (x) => x.ref_id === selectedDebtId && x.category === 'Hutang'
      ) || null,
    [rows, selectedDebtId]
  );

  async function handleSaveDebtPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDebt) return;
    const amount = parseMoney(payAmount);
    const leftNow = customerRemaining(rows, selectedDebt);
    if (!Number.isFinite(amount) || amount <= 0 || amount > leftNow + 0.001) {
      onToast('Nominal harus lebih dari Rp 0 dan tidak melebihi sisa hutang.');
      return;
    }
    if (!payDate) {
      onToast('Isi tanggal pembayaran.');
      return;
    }
    if (rows.length >= 999) {
      onToast('Batas 999 catatan tercapai.');
      return;
    }

    const ok = await onCreate(
      createRecord('customer_payment', {
        ref_id: selectedDebt.ref_id,
        name: selectedDebt.detail,
        amount,
        date: new Date(payDate + 'T12:00:00').toISOString(),
        category: payMethod,
        detail: payNote.trim(),
      })
    );
    if (ok) {
      setPayAmount('Rp 0');
      setPayNote('');
      onToast('Pembayaran tersimpan. Piutang, omzet, kas, dan laporan diperbarui.');
    }
  }

  const saleDeleteRequiresPassword = useMemo(
    () => (saleDeleteTarget ? !isSameDayRecord(saleDeleteTarget.date) : false),
    [saleDeleteTarget]
  );

  function openSaleDeleteModal(s: BusinessRecord) {
    setSaleDeletePassword('');
    setSaleDeleteGoogleVerified(false);
    setSaleDeleteAuthError('');
    setSaleDeleteTarget(s);
  }

  async function handleVerifySaleDeleteGoogle() {
    setSaleDeleteAuthError('');
    setVerifyingSaleDelete(true);
    try {
      const res = await onVerifyAccountAuth('');
      if (res.ok) setSaleDeleteGoogleVerified(true);
      else setSaleDeleteAuthError(res.error || 'Verifikasi ulang akun Google gagal.');
    } finally {
      setVerifyingSaleDelete(false);
    }
  }

  async function confirmSaleDelete() {
    if (!onDelete || !saleDeleteTarget || !saleDeleteTarget.__backendId) return;
    setSaleDeleteAuthError('');
    if (saleDeleteRequiresPassword) {
      if (hasPasswordProvider) {
        if (!saleDeletePassword) {
          setSaleDeleteAuthError(
            'Masukkan password akun Anda untuk menghapus transaksi hari sebelumnya.'
          );
          return;
        }
        setVerifyingSaleDelete(true);
        try {
          const authRes = await onVerifyAccountAuth(saleDeletePassword);
          if (!authRes.ok) {
            setSaleDeleteAuthError(authRes.error || 'Password akun salah. Penghapusan dibatalkan.');
            return;
          }
        } finally {
          setVerifyingSaleDelete(false);
        }
      } else if (!saleDeleteGoogleVerified) {
        setSaleDeleteAuthError('Verifikasi ulang akun Google Anda terlebih dahulu.');
        return;
      }
    }

    setDeletingSale(true);
    try {
      const linkedPayments = !saleDeleteTarget.voided
        ? byKind(rows, 'customer_payment').filter(
            (p) => p.ref_id === saleDeleteTarget.ref_id && Boolean(p.__backendId)
          )
        : [];
      for (const pay of linkedPayments) {
        if (!pay.__backendId) continue;
        await onDelete(pay.__backendId);
      }
      const ok = await onDelete(saleDeleteTarget.__backendId);
      if (ok) {
        const deletedNo = saleNumber(rows, saleDeleteTarget);
        const wasActive = !saleDeleteTarget.voided;
        if (receiptSaleId === saleDeleteTarget.ref_id) setReceiptSaleId(null);
        setSaleDeleteTarget(null);
        setSaleDeletePassword('');
        setSaleDeleteGoogleVerified(false);
        onToast(
          wasActive
            ? `${deletedNo} berhasil dihapus dan stok barang dikembalikan.`
            : `${deletedNo} berhasil dihapus.`
        );
      }
    } finally {
      onClearDeleteAuth();
      setDeletingSale(false);
    }
  }

  const receiptSale = useMemo(
    () => byKind(rows, 'sale').find((x) => x.ref_id === receiptSaleId) || null,
    [rows, receiptSaleId]
  );

  return (
    <section className="pt-5">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#0f172a]">Kasir cepat</h2>
          <p className="mt-1 text-[13px] text-[#64748b]">
            Pilih produk, atur jumlah, lalu selesaikan transaksi.
          </p>
        </div>

        <div
          className="inline-flex rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-1"
          role="tablist"
          aria-label="Mode kasir"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'sale'}
            onClick={() => setMode('sale')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap transition-all ${
              mode === 'sale'
                ? 'bg-white text-[#2563eb] shadow-xs ring-1 ring-[#e2e8f0]'
                : 'text-[#64748b] hover:text-[#0f172a]'
            }`}
          >
            Transaksi Baru
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'debt'}
            onClick={() => setMode('debt')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap transition-all ${
              mode === 'debt'
                ? 'bg-white text-[#db2777] shadow-xs ring-1 ring-[#e2e8f0]'
                : 'text-[#64748b] hover:text-[#0f172a]'
            }`}
          >
            Bayar Hutang
          </button>
        </div>
      </div>

      {mode === 'sale' ? (
        <div>
          <div
            className={`grid grid-cols-1 gap-4 transition-all duration-300 ${
              cartEntries.length > 0
                ? 'lg:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)]'
                : ''
            }`}
          >
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <input
                  value={posSearch}
                  onChange={(e) => setPosSearch(e.target.value)}
                  aria-label="Cari produk di kasir"
                  placeholder="Cari produk..."
                  className="min-h-[38px] w-full max-w-[280px] rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-1.5 text-sm text-[#0f172a] placeholder:text-[#94a3b8] focus:border-[#2563eb] focus:outline-none"
                />
                {isCategorizedMode && (
                  <span className="text-xs font-semibold text-[#475569]">
                    {products.length} produk · Per kategori
                  </span>
                )}
              </div>

              {isCategorizedMode && posCategories.length > 0 && (
                <div
                  className="mb-3 flex flex-wrap items-center gap-1.5"
                  role="tablist"
                  aria-label="Filter kategori produk kasir"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={posCategory === '__all__'}
                    onClick={() => setPosCategory('__all__')}
                    className={`rounded-xl border px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                      posCategory === '__all__'
                        ? 'border-[#2563eb] bg-[#2563eb] text-white'
                        : 'border-[#e2e8f0] bg-white text-[#334155] hover:border-[#bfdbfe] hover:bg-[#eff6ff]'
                    }`}
                  >
                    Semua ({searchFilteredProducts.length})
                  </button>
                  {posCategories.map(([cat, count]) => (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={posCategory === cat}
                      onClick={() => setPosCategory(cat)}
                      className={`rounded-xl border px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                        posCategory === cat
                          ? 'border-[#ec4899] bg-gradient-to-r from-[#2563eb] to-[#ec4899] text-white'
                          : 'border-[#e2e8f0] bg-white text-[#334155] hover:border-[#fbcfe8] hover:bg-[#fdf2f8]'
                      }`}
                    >
                      {cat} ({count})
                    </button>
                  ))}
                </div>
              )}

              {filteredProducts.length === 0 ? (
                <div className="rounded-2xl border border-[#e2e8f0] bg-white py-10 text-center text-xs text-[#64748b] shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  Belum ada produk.
                </div>
              ) : isCategorizedMode ? (
                <div className="max-h-[640px] space-y-2.5 overflow-y-auto pr-1 pb-1">
                  {groupedCategoryProducts.map(([catName, catItems]) => (
                    <div
                      key={catName}
                      className="rounded-2xl border border-[#e2e8f0] bg-white/80 p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2 border-b border-[#e2e8f0]/80 pb-1.5">
                        <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#1e3a8a]">
                          {catName}
                        </h3>
                        <span className="rounded-lg bg-[#eff6ff] px-2 py-0.5 text-[10px] font-bold text-[#2563eb] font-mono-num">
                          {catItems.length} produk
                        </span>
                      </div>
                      <div
                        className={`grid grid-cols-1 gap-2 ${
                          cartEntries.length > 0
                            ? 'sm:grid-cols-2'
                            : 'sm:grid-cols-2 lg:grid-cols-3'
                        }`}
                      >
                        {catItems.map((p) => {
                          const uom = parseProductUom(p);
                          const imageUrl = parseProductImage(p);
                          const available = Math.floor(stockLeft(rows, p) / uom.deductionPerSale);
                          const inCartQty = cart[p.ref_id] || 0;
                          return (
                            <button
                              key={p.ref_id}
                              type="button"
                              disabled={available <= 0}
                              onClick={() => addToCart(p)}
                              className={`pos-item-card group flex min-h-[58px] w-full items-center justify-between gap-2.5 overflow-hidden rounded-2xl border px-3.5 py-2 text-left transition-all duration-200 ease-out hover:-translate-y-0.5 hover:scale-[1.01] hover:border-[#2563EB] hover:bg-[#2563EB] hover:text-white hover:shadow-[0_14px_28px_-10px_rgba(37,99,235,0.45)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:scale-100 disabled:hover:bg-white ${
                                inCartQty > 0
                                  ? 'border-[#2563EB]/65 bg-[#EFF6FF]/75 shadow-xs'
                                  : 'border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
                              }`}
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                {imageUrl && (
                                  <img
                                    src={imageUrl}
                                    alt={p.name}
                                    className="h-9 w-9 shrink-0 rounded-lg border border-[#bfdbfe]/80 bg-white object-cover shadow-2xs transition-transform duration-200 group-hover:scale-105 group-hover:border-white/60"
                                  />
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <strong className="block truncate text-[13px] font-bold leading-tight text-[#0f172a] transition-colors group-hover:text-white">
                                      {p.name}
                                    </strong>
                                    {inCartQty > 0 && (
                                      <span className="pos-item-pill shrink-0 rounded-md bg-[#2563EB] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums transition-colors group-hover:bg-white group-hover:text-[#2563EB]">
                                        ×{inCartQty}
                                      </span>
                                    )}
                                  </div>
                                  <span className="mt-0.5 block truncate text-[11px] font-medium text-[#64748b] transition-colors group-hover:text-white/85">
                                    {p.category} · Stok {available} {uom.sellUnit}
                                  </span>
                                </div>
                              </div>
                              <div className="shrink-0 text-right">
                                <b className="block font-mono-num text-[13px] font-bold leading-tight text-[#2563eb] transition-colors group-hover:text-white">
                                  {money(p.sell)}
                                </b>
                                <span className="mt-0.5 inline-flex items-center justify-end gap-1 text-[10px] font-semibold text-[#64748b] transition-colors group-hover:text-white">
                                  <span className="group-hover:hidden">/ {uom.sellUnit}</span>
                                  <span className="pos-item-pill hidden rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#2563EB] group-hover:inline-block">
                                    + Tambah
                                  </span>
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  className={`grid grid-cols-1 gap-2 max-h-[640px] overflow-y-auto pr-1 pb-1 ${
                    cartEntries.length > 0
                      ? 'sm:grid-cols-2'
                      : 'sm:grid-cols-2 lg:grid-cols-3'
                  }`}
                >
                  {filteredProducts.map((p) => {
                    const uom = parseProductUom(p);
                    const imageUrl = parseProductImage(p);
                    const available = Math.floor(stockLeft(rows, p) / uom.deductionPerSale);
                    const inCartQty = cart[p.ref_id] || 0;
                    return (
                      <button
                        key={p.ref_id}
                        type="button"
                        disabled={available <= 0}
                        onClick={() => addToCart(p)}
                        className={`pos-item-card group flex min-h-[58px] w-full items-center justify-between gap-2.5 overflow-hidden rounded-2xl border px-3.5 py-2 text-left transition-all duration-200 ease-out hover:-translate-y-0.5 hover:scale-[1.01] hover:border-[#2563EB] hover:bg-[#2563EB] hover:text-white hover:shadow-[0_14px_28px_-10px_rgba(37,99,235,0.45)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:scale-100 disabled:hover:bg-white ${
                          inCartQty > 0
                            ? 'border-[#2563EB]/65 bg-[#EFF6FF]/75 shadow-xs'
                            : 'border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          {imageUrl && (
                            <img
                              src={imageUrl}
                              alt={p.name}
                              className="h-9 w-9 shrink-0 rounded-lg border border-[#bfdbfe]/80 bg-white object-cover shadow-2xs transition-transform duration-200 group-hover:scale-105 group-hover:border-white/60"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <strong className="block truncate text-[13px] font-bold leading-tight text-[#0f172a] transition-colors group-hover:text-white">
                                {p.name}
                              </strong>
                              {inCartQty > 0 && (
                                <span className="pos-item-pill shrink-0 rounded-md bg-[#2563EB] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums transition-colors group-hover:bg-white group-hover:text-[#2563EB]">
                                  ×{inCartQty}
                                </span>
                              )}
                            </div>
                            <span className="mt-0.5 block truncate text-[11px] font-medium text-[#64748b] transition-colors group-hover:text-white/85">
                              {p.category} · Stok {available} {uom.sellUnit}
                            </span>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <b className="block font-mono-num text-[13px] font-bold leading-tight text-[#2563eb] transition-colors group-hover:text-white">
                            {money(p.sell)}
                          </b>
                          <span className="mt-0.5 inline-flex items-center justify-end gap-1 text-[10px] font-semibold text-[#64748b] transition-colors group-hover:text-white">
                            <span className="group-hover:hidden">/ {uom.sellUnit}</span>
                            <span className="pos-item-pill hidden rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#2563EB] group-hover:inline-block">
                              + Tambah
                            </span>
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {cartEntries.length > 0 && (
            <div className="fade-swap lg:sticky lg:top-20">
              <div className="flex h-[560px] max-h-[calc(100dvh-145px)] flex-col overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
                  <h3 className="text-[15px] font-bold tracking-tight text-[#0f172a]">
                    Keranjang belanja
                  </h3>
                  <span className="rounded-lg bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-bold text-[#2563EB] tabular-nums">
                    {cartEntries.reduce((acc, item) => acc + item.qty, 0)} item
                  </span>
                </div>
                <div className="no-scrollbar min-h-0 flex-1 divide-y divide-[#f1f5f9] overflow-y-auto pr-0.5">
                  {cartEntries.map(({ p, qty }) => {
                    const uom = parseProductUom(p);
                    const imageUrl = parseProductImage(p);
                    return (
                      <div key={p.ref_id} className="flex items-center gap-2.5 py-2.5">
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={p.name}
                            className="h-10 w-10 shrink-0 rounded-xl border border-[#bfdbfe] bg-white object-cover shadow-2xs"
                          />
                        ) : (
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#e2e8f0] bg-gradient-to-br from-[#eff6ff] to-[#dbeafe] text-xs font-extrabold text-[#2563eb]">
                            {p.name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <strong className="block truncate text-xs font-bold text-[#0f172a]">
                            {p.name}
                          </strong>
                          <small className="block text-[11px] text-[#64748b] font-mono-num">
                            {money(p.sell)} / {uom.sellUnit}
                          </small>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Kurangi ${p.name}`}
                            onClick={() => updateQty(p.ref_id, -1)}
                            className="h-7 w-7 rounded-lg border border-[#e2e8f0] bg-white font-bold text-[#0f172a] hover:border-[#fbcfe8] hover:bg-[#fdf2f8] hover:text-[#db2777]"
                          >
                            −
                          </button>
                          <b className="w-5 text-center font-mono-num text-xs text-[#0f172a]">
                            {qty}
                          </b>
                          <button
                            type="button"
                            aria-label={`Tambah ${p.name}`}
                            onClick={() => updateQty(p.ref_id, 1)}
                            className="h-7 w-7 rounded-lg border border-[#e2e8f0] bg-white font-bold text-[#0f172a] hover:border-[#bfdbfe] hover:bg-[#eff6ff] hover:text-[#2563eb]"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3 shrink-0 border-t border-[#f1f5f9] pt-3">
                <div className="mb-3 flex items-center justify-between font-bold">
                  <span className="text-sm text-[#334155]">Total bayar</span>
                  <strong className="font-mono-num text-[22px] font-bold text-[#0f172a]">
                    {money(cartTotal)}
                  </strong>
                </div>

                <div className="mb-3 space-y-2.5">
                  <div>
                    <label
                      htmlFor="payment-method"
                      className="mb-1.5 block text-xs font-semibold text-[#334155]"
                    >
                      Metode pembayaran
                    </label>
                    <select
                      id="payment-method"
                      value={paymentMethod}
                      onChange={(e) =>
                        setPaymentMethod(
                          e.target.value as 'Tunai' | 'Transfer' | 'QRIS' | 'Hutang'
                        )
                      }
                      className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                    >
                      <option value="Tunai">Tunai</option>
                      <option value="Transfer">Transfer</option>
                      <option value="QRIS">QRIS</option>
                      <option value="Hutang">Hutang</option>
                    </select>
                  </div>

                  {paymentMethod === 'Tunai' && (
                    <div>
                      <label
                        htmlFor="cash-paid"
                        className="mb-1.5 block text-xs font-semibold text-[#334155]"
                      >
                        Nominal dibayar (Rp)
                      </label>
                      <MoneyInput
                        id="cash-paid"
                        value={cashPaid}
                        onValueChange={setCashPaid}
                      />
                      <div
                        aria-live="polite"
                        className={`mt-2 rounded-xl border p-3 text-xs font-bold font-mono-num ${
                          cashPaidNum >= cartTotal
                            ? 'border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]'
                            : 'border-[#fbcfe8] bg-[#fdf2f8] text-[#be185d]'
                        }`}
                      >
                        {changeText}
                      </div>
                    </div>
                  )}

                  {paymentMethod === 'Hutang' && (
                    <div className="space-y-2.5">
                      <div>
                        <label
                          htmlFor="customer-name"
                          className="mb-1.5 block text-xs font-semibold text-[#334155]"
                        >
                          Nama orang yang berhutang
                        </label>
                        <input
                          id="customer-name"
                          autoComplete="name"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="customer-due"
                          className="mb-1.5 block text-xs font-semibold text-[#334155]"
                        >
                          Tanggal jatuh tempo
                        </label>
                        <input
                          id="customer-due"
                          type="date"
                          value={customerDue}
                          onChange={(e) => setCustomerDue(e.target.value)}
                          className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-[auto_1fr] gap-2">
                  <button
                    type="button"
                    disabled={checkoutPending || busy}
                    onClick={() => {
                      setCart({});
                      setCashPaid(moneyInput(0));
                      setCustomerName('');
                      setCustomerDue('');
                      onToast('Transaksi dibatalkan.');
                    }}
                    className="inline-flex items-center justify-center rounded-xl border border-[#fecaca] bg-white px-4 py-2.5 text-sm font-semibold text-[#dc2626] transition-colors hover:bg-[#fef2f2] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={!cartEntries.length || checkoutPending || busy}
                    onClick={handleCheckout}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" />
                    {checkoutPending ? 'Menyimpan...' : 'Selesaikan Transaksi'}
                  </button>
                </div>
                </div>
              </div>
            </div>
            )}
          </div>
        </div>
      ) : (
        <div>
          <div className="mb-4 flex flex-wrap gap-2.5">
            <input
              value={debtSearch}
              onChange={(e) => setDebtSearch(e.target.value)}
              aria-label="Cari nama customer atau nomor transaksi"
              placeholder="Cari customer atau nomor transaksi..."
              className="min-h-[40px] w-full max-w-[270px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] placeholder:text-[#94a3b8] focus:border-[#2563eb] focus:outline-none"
            />
            <select
              value={debtFilter}
              onChange={(e) => setDebtFilter(e.target.value)}
              aria-label="Filter status hutang"
              className="min-h-[40px] w-full max-w-[190px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
            >
              <option value="">Semua status</option>
              <option value="Belum Lunas">Belum Lunas</option>
              <option value="Sebagian">Sebagian</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                  <th className="px-4 py-3.5">Nomor transaksi</th>
                  <th className="px-4 py-3.5">Customer</th>
                  <th className="px-4 py-3.5">Tanggal transaksi</th>
                  <th className="px-4 py-3.5">Jatuh tempo</th>
                  <th className="px-4 py-3.5">Total hutang</th>
                  <th className="px-4 py-3.5">Sudah dibayar</th>
                  <th className="px-4 py-3.5">Sisa hutang</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
                {debtList.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-xs text-[#64748b]">
                      Tidak ada transaksi hutang yang cocok.
                    </td>
                  </tr>
                ) : (
                  debtList
                    .slice(
                      (Math.min(debtPage, Math.max(1, Math.ceil(debtList.length / DEBT_PAGE_SIZE))) - 1) * DEBT_PAGE_SIZE,
                      Math.min(debtPage, Math.max(1, Math.ceil(debtList.length / DEBT_PAGE_SIZE))) * DEBT_PAGE_SIZE
                    )
                    .map((s) => {
                    const st = customerStatus(rows, s);
                    return (
                      <tr key={s.ref_id} className="hover:bg-[#f8fafc]">
                        <td className="px-4 py-3.5 font-semibold text-[#0f172a]">
                          {saleNumber(rows, s)}
                        </td>
                        <td className="px-4 py-3.5 text-[#334155]">{s.detail}</td>
                        <td className="px-4 py-3.5 text-[#334155]">{fmtDate(s.date)}</td>
                        <td className="px-4 py-3.5 text-[#64748b]">
                          {s.due ? fmtDate(s.due + 'T12:00:00') : '—'}
                        </td>
                        <td className="px-4 py-3.5 font-mono-num text-[#0f172a]">
                          {money(saleTotal(s))}
                        </td>
                        <td className="px-4 py-3.5 font-mono-num text-[#2563eb]">
                          {money(customerPaid(rows, s))}
                        </td>
                        <td className="px-4 py-3.5 font-mono-num font-bold text-[#0f172a]">
                          {money(customerRemaining(rows, s))}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`text-xs font-bold ${
                              st === 'Belum Lunas' ? 'text-[#db2777]' : 'text-[#2563eb]'
                            }`}
                          >
                            {st}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDebtId(s.ref_id);
                              setPayAmount(moneyInput(customerRemaining(rows, s)));
                              setPayDate(dayKey(nowIso()));
                              setTimeout(
                                () =>
                                  debtDetailRef.current?.scrollIntoView({
                                    behavior: 'smooth',
                                    block: 'nearest',
                                  }),
                                50
                              );
                            }}
                            className="text-xs font-semibold text-[#2563eb] hover:text-[#db2777] hover:underline"
                          >
                            Pilih
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            </div>
            <TablePagination
              page={Math.min(debtPage, Math.max(1, Math.ceil(debtList.length / DEBT_PAGE_SIZE)))}
              pageSize={DEBT_PAGE_SIZE}
              totalItems={debtList.length}
              onPageChange={setDebtPage}
            />
          </div>

          <div
            ref={debtDetailRef}
            className="mt-5 rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            {!selectedDebt ? (
              <p className="text-xs text-[#64748b]">
                Pilih transaksi untuk mencatat pembayaran dan melihat riwayat cicilan.
              </p>
            ) : (
              <div>
                <h3 className="mb-4 text-[15px] font-bold text-[#0f172a]">
                  Bayar Hutang · {selectedDebt.detail}
                </h3>
                <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    ['Nomor transaksi', saleNumber(rows, selectedDebt)],
                    ['Total hutang', money(saleTotal(selectedDebt))],
                    ['Sudah dibayar', money(customerPaid(rows, selectedDebt))],
                    ['Sisa hutang', money(customerRemaining(rows, selectedDebt))],
                  ].map(([label, val]) => (
                    <div
                      key={label}
                      className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5"
                    >
                      <span className="mb-1 block text-[11px] font-medium text-[#64748b]">
                        {label}
                      </span>
                      <strong className="block text-sm font-bold text-[#0f172a] font-mono-num break-words">
                        {val}
                      </strong>
                    </div>
                  ))}
                </div>

                {customerRemaining(rows, selectedDebt) > 0.005 ? (
                  <form
                    onSubmit={handleSaveDebtPayment}
                    className="grid grid-cols-1 gap-4 sm:grid-cols-2"
                  >
                    <div>
                      <label
                        htmlFor="pos-pay-amt"
                        className="mb-1.5 block text-xs font-semibold text-[#334155]"
                      >
                        Nominal pembayaran (Rp)
                      </label>
                      <MoneyInput
                        id="pos-pay-amt"
                        value={payAmount}
                        onValueChange={setPayAmount}
                        required
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pos-pay-method"
                        className="mb-1.5 block text-xs font-semibold text-[#334155]"
                      >
                        Metode pembayaran
                      </label>
                      <select
                        id="pos-pay-method"
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value)}
                        className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                      >
                        <option>Tunai</option>
                        <option>Transfer</option>
                        <option>QRIS</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="pos-pay-date"
                        className="mb-1.5 block text-xs font-semibold text-[#334155]"
                      >
                        Tanggal pembayaran
                      </label>
                      <input
                        id="pos-pay-date"
                        type="date"
                        required
                        value={payDate}
                        onChange={(e) => setPayDate(e.target.value)}
                        className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="pos-pay-note"
                        className="mb-1.5 block text-xs font-semibold text-[#334155]"
                      >
                        Catatan
                      </label>
                      <textarea
                        id="pos-pay-note"
                        rows={2}
                        value={payNote}
                        onChange={(e) => setPayNote(e.target.value)}
                        className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2 flex justify-end">
                      <button
                        type="submit"
                        disabled={busy}
                        className="rounded-xl bg-[#2563eb] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                      >
                        {busy ? 'Menyimpan...' : 'Simpan Pembayaran'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="text-xs font-bold text-[#2563eb]">Lunas</p>
                )}

                <h4 className="mt-6 mb-3 text-sm font-bold text-[#0f172a]">
                  Riwayat pembayaran / cicilan
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[550px] border-collapse text-left">
                    <thead>
                      <tr className="bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                        <th className="px-4 py-3">Tanggal bayar</th>
                        <th className="px-4 py-3">Nominal</th>
                        <th className="px-4 py-3">Metode</th>
                        <th className="px-4 py-3">Catatan</th>
                        <th className="px-4 py-3">Bukti</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
                      {customerPayments(rows, selectedDebt).length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-xs text-[#64748b]">
                            Belum ada pembayaran.
                          </td>
                        </tr>
                      ) : (
                        customerPayments(rows, selectedDebt)
                          .sort((a, b) => b.date.localeCompare(a.date))
                          .map((p) => (
                            <tr key={p.__backendId || p.ref_id} className="hover:bg-[#f8fafc]">
                              <td className="px-4 py-3 text-[#334155]">{fmtDate(p.date)}</td>
                              <td className="px-4 py-3 font-mono-num font-semibold text-[#0f172a]">
                                {money(p.amount)}
                              </td>
                              <td className="px-4 py-3 text-[#64748b]">{p.category || 'Tunai'}</td>
                              <td className="px-4 py-3 text-[#334155]">{p.detail || '—'}</td>
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap gap-2.5">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        const name = await printPaymentReceiptBluetooth(
                                          rows,
                                          selectedDebt,
                                          p,
                                          profile,
                                          loadPaperScaleMode()
                                        );
                                        onToast(`Bukti pembayaran dicetak ke ${name}`);
                                      } catch (err) {
                                        const msg =
                                          err instanceof Error && err.message
                                            ? err.message
                                            : 'Gagal mencetak via Bluetooth.';
                                        if (!/User cancelled|canceled/i.test(msg)) {
                                          onToast(msg);
                                        }
                                      }
                                    }}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d4ed8] hover:underline"
                                  >
                                    <Bluetooth className="h-3.5 w-3.5" />
                                    Bluetooth
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onPrintHtml(
                                        paymentReceiptPrintHTML(rows, selectedDebt, p, profile),
                                        'receipt'
                                      )
                                    }
                                    className="text-xs font-semibold text-[#2563eb] hover:text-[#db2777] hover:underline"
                                  >
                                    Cetak Struk
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onPrintHtml(
                                        paymentReceiptPrintHTML(rows, selectedDebt, p, profile),
                                        'receipt'
                                      )
                                    }
                                    className="text-xs font-semibold text-[#2563eb] hover:text-[#db2777] hover:underline"
                                  >
                                    Unduh PDF
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ReceiptModal
        rows={rows}
        sale={receiptSale}
        store={profile}
        busy={busy}
        onClose={() => setReceiptSaleId(null)}
        onPrint={(s) => onPrintHtml(receiptPrintHTML(rows, s, profile), 'receipt')}
        onVoid={async (s) => {
          if (await onUpdate({ ...s, voided: true })) {
            setReceiptSaleId(null);
            onToast('Transaksi di-void. Stok dikembalikan.');
          }
        }}
      />

      <Modal
        open={Boolean(saleDeleteTarget)}
        title="Hapus Transaksi dari Riwayat?"
        disableClose={deletingSale || verifyingSaleDelete}
        onClose={() => {
          setSaleDeletePassword('');
          setSaleDeleteGoogleVerified(false);
          setSaleDeleteAuthError('');
          setSaleDeleteTarget(null);
        }}
      >
        {saleDeleteTarget && (
          <div className="space-y-3.5 text-sm text-[#0f172a]">
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3.5 text-[#991b1b]"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#dc2626]" />
              <div className="space-y-1 text-xs leading-relaxed">
                <p className="font-extrabold text-[#b91c1c]">
                  Yakin ingin menghapus transaksi {saleNumber(rows, saleDeleteTarget)}?
                </p>
                <p>
                  {saleDeleteTarget.voided
                    ? 'Transaksi Void ini akan dihapus permanen dari riwayat dan ekspor laporan. Stok sebelumnya sudah dikembalikan saat transaksi dibatalkan.'
                    : 'Transaksi ini akan dihapus permanen dari riwayat, laporan omzet, dan laba rugi. Stok produk yang terjual pada transaksi ini akan dikembalikan otomatis.'}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#64748b]">Waktu</span>
                <strong className="text-[#0f172a]">{fmtDateTime(saleDeleteTarget.date)}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748b]">Metode / Customer</span>
                <strong className="text-[#0f172a]">
                  {saleDeleteTarget.category === 'Hutang'
                    ? `Hutang · ${saleDeleteTarget.detail}`
                    : saleDeleteTarget.category || 'Tunai'}
                </strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748b]">Total Transaksi</span>
                <strong className="font-mono-num text-[#dc2626]">
                  {money(saleTotal(saleDeleteTarget))}
                </strong>
              </div>
              <div className="border-t border-[#e2e8f0] pt-1.5 text-[#334155]">
                <span className="text-[#64748b]">Produk: </span>
                {parseLines(saleDeleteTarget)
                  .map((l) => `${l.name} × ${Number(l.qty)}`)
                  .join(', ')}
              </div>
            </div>

            <DeleteAuthSection
              requiresPassword={saleDeleteRequiresPassword}
              accountEmail={accountEmail}
              hasPasswordProvider={hasPasswordProvider}
              password={saleDeletePassword}
              onPasswordChange={(val) => {
                setSaleDeletePassword(val);
                setSaleDeleteAuthError('');
              }}
              googleVerified={saleDeleteGoogleVerified}
              onVerifyGoogleClick={handleVerifySaleDeleteGoogle}
              verifying={verifyingSaleDelete}
              disabled={deletingSale}
              authError={saleDeleteAuthError}
              itemLabel="transaksi"
            />

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingSale || verifyingSaleDelete}
                onClick={() => {
                  setSaleDeletePassword('');
                  setSaleDeleteGoogleVerified(false);
                  setSaleDeleteAuthError('');
                  setSaleDeleteTarget(null);
                }}
                className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={
                  deletingSale ||
                  verifyingSaleDelete ||
                  busy ||
                  (saleDeleteRequiresPassword &&
                    (hasPasswordProvider ? !saleDeletePassword : !saleDeleteGoogleVerified))
                }
                onClick={confirmSaleDelete}
                className="rounded-xl bg-[#dc2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#b91c1c] disabled:opacity-50"
              >
                {verifyingSaleDelete
                  ? 'Memverifikasi...'
                  : deletingSale
                  ? 'Menghapus...'
                  : 'Ya, Hapus Transaksi'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
