import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Coins,
  Lock,
  Package,
  Printer,
  Receipt,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { BusinessRecord, HistoryFilters, HistoryPeriodMode, UserProfile } from '../types';
import {
  batchResidual,
  byKind,
  cashReceived,
  copyToClipboard,
  createRecord,
  customerGroupRows,
  customerPaid,
  customerRemaining,
  customerStatus,
  dayKey,
  downloadBlob,
  esc,
  filteredHistory,
  findProduct,
  fmtDate,
  fmtDateTime,
  historyRange,
  historySummary,
  isSameDayRecord,
  money,
  moneyInput,
  nowIso,
  parseBatchOutputs,
  parseDeletedProductMeta,
  parseLines,
  parseMoney,
  parseRestockPayload,
  printableDocumentHTML,
  receiptPrintHTML,
  saleCost,
  saleNumber,
  saleTotal,
  spreadsheetXML,
  sum,
  toTitleCase,
  units,
} from '../utils/ledger';
import { loadPaperScaleMode, printHtmlBluetooth } from '../utils/posPrinter';
import { CustomSelect } from './CustomSelect';
import { DeleteAuthSection } from './DeleteAuthSection';
import { Modal } from './Modal';
import { MoneyInput } from './MoneyInput';
import { PrintExportModal } from './PrintExportModal';
import { ReceiptModal } from './ReceiptModal';
import { TablePagination } from './TablePagination';

interface HistoryPageProps {
  rows: BusinessRecord[];
  profile?: UserProfile | null;
  busy: boolean;
  accountEmail: string;
  hasPasswordProvider: boolean;
  onVerifyAccountAuth: (password: string) => Promise<{ ok: boolean; error?: string }>;
  onClearDeleteAuth: () => void;
  onCreate: (record: Omit<BusinessRecord, '__backendId'>) => Promise<boolean>;
  onUpdate: (record: BusinessRecord) => Promise<boolean>;
  onDelete: (backendId: string) => Promise<boolean>;
  onPrintHtml: (html: string, mode?: 'receipt' | 'export') => void;
  onToast: (msg: string) => void;
}

export function HistoryPage({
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
}: HistoryPageProps) {
  const [filters, setFilters] = useState<HistoryFilters>({
    search: '',
    period: 'all',
    from: '',
    to: '',
    method: '',
    status: '',
    debtStatus: '',
  });
  const [viewMode, setViewMode] = useState<
    'sales' | 'rekap_piutang' | 'batch' | 'restock' | 'deleted_product'
  >('sales');
  const [salesPage, setSalesPage] = useState(1);
  const [debtPage, setDebtPage] = useState(1);
  const [productHistPage, setProductHistPage] = useState(1);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const SALES_PAGE_SIZE = 5;
  const DEBT_PAGE_SIZE = 5;
  const PRODUCT_HIST_PAGE_SIZE = 5;
  const [selectedVoids, setSelectedVoids] = useState<string[]>([]);
  const [exportStatus, setExportStatus] = useState('');
  const [receiptSaleId, setReceiptSaleId] = useState<string | null>(null);

  // Customer debt payment modal
  const [payModalSale, setPayModalSale] = useState<BusinessRecord | null>(null);
  const [payAmt, setPayAmt] = useState('Rp 0');
  const [payDate, setPayDate] = useState(dayKey(nowIso()));
  const [payMethod, setPayMethod] = useState('Tunai');
  const [payNote, setPayNote] = useState('');

  // Void deletion confirmation modal
  const [voidDeleteTargets, setVoidDeleteTargets] = useState<BusinessRecord[]>([]);
  const [deletingVoids, setDeletingVoids] = useState(false);
  const [voidPassword, setVoidPassword] = useState('');
  const [voidGoogleVerified, setVoidGoogleVerified] = useState(false);
  const [voidAuthError, setVoidAuthError] = useState('');
  const [verifyingVoid, setVerifyingVoid] = useState(false);

  // Single transaction deletion confirmation modal
  const [saleDeleteTarget, setSaleDeleteTarget] = useState<BusinessRecord | null>(null);
  const [deletingSale, setDeletingSale] = useState(false);
  const [salePassword, setSalePassword] = useState('');
  const [saleGoogleVerified, setSaleGoogleVerified] = useState(false);
  const [saleAuthError, setSaleAuthError] = useState('');
  const [verifyingSale, setVerifyingSale] = useState(false);

  const tableRef = useRef<HTMLTableSectionElement>(null);

  const list = useMemo(() => filteredHistory(rows, filters), [rows, filters]);
  const summary = useMemo(() => historySummary(rows, list), [rows, list]);
  const debtGroups = useMemo(() => customerGroupRows(rows), [rows]);
  const batchHistory = useMemo(
    () => byKind(rows, 'batch').filter((b) => !b.voided).slice().reverse(),
    [rows]
  );
  const restockHistory = useMemo(
    () =>
      rows
        .filter((r) => (r.kind === 'restock' || r.kind === 'stock_adjustment') && !r.voided)
        .slice()
        .reverse(),
    [rows]
  );
  const deletedProductHistory = useMemo(
    () => byKind(rows, 'deleted_product').filter((d) => !d.voided).slice().reverse(),
    [rows]
  );
  const isSalesView = viewMode === 'sales';
  const safeSalesPage = Math.min(
    salesPage,
    Math.max(1, Math.ceil(list.length / SALES_PAGE_SIZE))
  );
  const pagedSales = useMemo(
    () =>
      list.slice(
        (safeSalesPage - 1) * SALES_PAGE_SIZE,
        safeSalesPage * SALES_PAGE_SIZE
      ),
    [list, safeSalesPage]
  );
  const safeDebtPage = Math.min(
    debtPage,
    Math.max(1, Math.ceil(debtGroups.length / DEBT_PAGE_SIZE))
  );
  const pagedDebtGroups = useMemo(
    () =>
      debtGroups.slice(
        (safeDebtPage - 1) * DEBT_PAGE_SIZE,
        safeDebtPage * DEBT_PAGE_SIZE
      ),
    [debtGroups, safeDebtPage]
  );

  // Clean out selected voids that no longer exist
  const validSelectedVoids = useMemo(
    () =>
      selectedVoids.filter((id) =>
        byKind(rows, 'sale').some((s) => s.ref_id === id && s.voided)
      ),
    [selectedVoids, rows]
  );

  function buildHistoryExport() {
    const [from, to] = historyRange(filters.period, filters.from, filters.to);
    const filterNotes = [`Periode: ${from || 'awal'} – ${to || 'sekarang'}`];
    if (filters.search) filterNotes.push('Pencarian: ' + filters.search);
    if (filters.method) filterNotes.push('Metode: ' + filters.method);
    if (filters.status) filterNotes.push('Status: ' + filters.status);
    if (filters.debtStatus) filterNotes.push('Status hutang: ' + filters.debtStatus);

    return {
      title: 'Riwayat Transaksi',
      filters: filterNotes.join(' · '),
      headers: [
        'Nomor transaksi',
        'Tanggal dan waktu',
        'Customer',
        'Status',
        'Metode pembayaran',
        'Total (Rp)',
        'Produk',
        'Keterangan',
      ],
      data: list.map((s) => [
        saleNumber(rows, s),
        new Date(s.date).toLocaleString('id-ID'),
        s.category === 'Hutang' ? s.detail : '—',
        customerStatus(rows, s),
        s.category || 'Tunai',
        saleTotal(s),
        parseLines(s)
          .map((l) => `${l.name} × ${l.qty}`)
          .join('; '),
        s.detail || '—',
      ]),
    };
  }

  async function handleCopyCsv() {
    const header = [
      'Nomor transaksi',
      'Tanggal dan waktu',
      'Daftar produk',
      'Total item',
      'Total omzet',
      'Total HPP',
      'Metode pembayaran',
      'Nama pihak berhutang',
      'Sudah dibayar',
      'Sisa hutang',
      'Jatuh tempo',
      'Masuk pemasukan',
      'Status',
    ];
    const data = list.map((s) => [
      saleNumber(rows, s),
      new Date(s.date).toLocaleString('id-ID'),
      parseLines(s)
        .map((l) => `${l.name} x ${l.qty}`)
        .join('; '),
      sum(parseLines(s), (l) => Number(l.qty)),
      money(saleTotal(s)),
      money(saleCost(s)),
      s.category,
      s.category === 'Hutang' ? s.detail : '',
      money(s.voided ? 0 : s.category === 'Hutang' ? customerPaid(rows, s) : saleTotal(s)),
      money(s.voided ? 0 : s.category === 'Hutang' ? customerRemaining(rows, s) : 0),
      s.category === 'Hutang' && s.due ? fmtDate(s.due + 'T12:00:00') : '—',
      money(cashReceived(rows, s)),
      s.voided ? 'VOID' : 'Selesai',
    ]);
    const sumRows = [
      ['Total transaksi aktif', summary.count],
      ['Total produk terjual', summary.qty],
      ['Total omzet', money(summary.revenue)],
      ['Total HPP', money(summary.cost)],
      ['Total laba bersih', money(summary.profit)],
    ];
    const csv =
      '\uFEFF' +
      [...sumRows, [], header, ...data]
        .map((r) => r.map((v) => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(','))
        .join('\r\n');
    const ok = await copyToClipboard(csv);
    onToast(
      ok
        ? 'Berhasil disalin. Tempel ke berkas Anda.'
        : 'Tidak dapat menyalin di browser ini.'
    );
  }

  function handleExportPdf() {
    setExportStatus('Menyiapkan pratinjau cetak...');
    const doc = buildHistoryExport();
    onPrintHtml(printableDocumentHTML(doc), 'export');
    const msg = `Pratinjau cetak dibuka. Pilih “Simpan sebagai PDF” untuk menyimpan berkas riwayat-transaksi-${dayKey(
      nowIso()
    )}.pdf.`;
    setExportStatus(msg);
    onToast(msg);
  }

  async function handlePrintBluetoothHistory() {
    setExportStatus('Menghubungkan ke printer Bluetooth...');
    try {
      const doc = buildHistoryExport();
      const deviceName = await printHtmlBluetooth(
        printableDocumentHTML(doc),
        loadPaperScaleMode()
      );
      const msg = `Dokumen riwayat dikirim ke printer Bluetooth: ${deviceName}`;
      setExportStatus(msg);
      onToast(msg);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal mencetak via Bluetooth. Gunakan "Cetak / PDF" untuk printer sistem.';
      if (!/User cancelled|canceled/i.test(msg)) {
        setExportStatus(msg);
        onToast(msg);
      }
    }
  }

  function handleExportExcel() {
    const doc = buildHistoryExport();
    const xml = spreadsheetXML(doc);
    const name = `riwayat-transaksi-${dayKey(nowIso())}.xls`;
    downloadBlob(xml, name, 'application/vnd.ms-excel;charset=utf-8');
    const msg = `Spreadsheet ${name} berhasil diunduh.`;
    setExportStatus(msg);
    onToast(msg);
  }

  function openCustomerPayModal(s: BusinessRecord) {
    setPayModalSale(s);
    setPayAmt(moneyInput(customerRemaining(rows, s)));
    setPayDate(dayKey(nowIso()));
    setPayMethod('Tunai');
    setPayNote('');
  }

  async function handleSaveCustomerPay(e: React.FormEvent) {
    e.preventDefault();
    if (!payModalSale) return;
    const amount = parseMoney(payAmt);
    const remaining = customerRemaining(rows, payModalSale);
    if (!Number.isFinite(amount) || amount <= 0 || amount > remaining + 0.001) {
      onToast('Nominal harus lebih dari Rp 0 dan tidak melebihi sisa hutang.');
      return;
    }
    if (!payDate) {
      onToast('Isi tanggal pembayaran.');
      return;
    }
    if (payModalSale.voided) {
      onToast('Transaksi void tidak dapat dibayar.');
      return;
    }
    if (rows.length >= 999) {
      onToast('Batas 999 catatan tercapai.');
      return;
    }

    const ok = await onCreate(
      createRecord('customer_payment', {
        ref_id: payModalSale.ref_id,
        name: payModalSale.detail,
        amount,
        date: new Date(payDate + 'T12:00:00').toISOString(),
        category: payMethod,
        detail: payNote.trim(),
      })
    );
    if (ok) {
      setPayModalSale(null);
      onToast('Cicilan tersimpan dan pemasukan kas diperbarui.');
    }
  }

  const voidRequiresPassword = useMemo(
    () => voidDeleteTargets.some((t) => !isSameDayRecord(t.date)),
    [voidDeleteTargets]
  );

  const saleRequiresPassword = useMemo(
    () => (saleDeleteTarget ? !isSameDayRecord(saleDeleteTarget.date) : false),
    [saleDeleteTarget]
  );

  function requestVoidDelete(ids: string[]) {
    const targets = [...new Set(ids)]
      .map((id) =>
        byKind(rows, 'sale').find(
          (s) => s.ref_id === id && s.voided && Boolean(s.__backendId)
        )
      )
      .filter((x): x is BusinessRecord => Boolean(x));

    if (!targets.length) {
      onToast('Tidak ada data Void yang dipilih.');
      return;
    }
    setVoidPassword('');
    setVoidGoogleVerified(false);
    setVoidAuthError('');
    setVoidDeleteTargets(targets);
  }

  function openSaleDeleteModal(s: BusinessRecord) {
    setSalePassword('');
    setSaleGoogleVerified(false);
    setSaleAuthError('');
    setSaleDeleteTarget(s);
  }

  async function handleVerifyVoidGoogle() {
    setVoidAuthError('');
    setVerifyingVoid(true);
    try {
      const res = await onVerifyAccountAuth('');
      if (res.ok) setVoidGoogleVerified(true);
      else setVoidAuthError(res.error || 'Verifikasi ulang akun Google gagal.');
    } finally {
      setVerifyingVoid(false);
    }
  }

  async function handleVerifySaleGoogle() {
    setSaleAuthError('');
    setVerifyingSale(true);
    try {
      const res = await onVerifyAccountAuth('');
      if (res.ok) setSaleGoogleVerified(true);
      else setSaleAuthError(res.error || 'Verifikasi ulang akun Google gagal.');
    } finally {
      setVerifyingSale(false);
    }
  }

  async function confirmVoidDelete() {
    setVoidAuthError('');
    if (voidRequiresPassword) {
      if (hasPasswordProvider) {
        if (!voidPassword) {
          setVoidAuthError('Masukkan password akun Anda untuk menghapus transaksi hari sebelumnya.');
          return;
        }
        setVerifyingVoid(true);
        try {
          const authRes = await onVerifyAccountAuth(voidPassword);
          if (!authRes.ok) {
            setVoidAuthError(authRes.error || 'Password akun salah. Penghapusan dibatalkan.');
            return;
          }
        } finally {
          setVerifyingVoid(false);
        }
      } else if (!voidGoogleVerified) {
        setVoidAuthError('Verifikasi ulang akun Google Anda terlebih dahulu.');
        return;
      }
    }

    setDeletingVoids(true);
    let count = 0;
    try {
      for (const target of voidDeleteTargets) {
        if (!target.__backendId) continue;
        const ok = await onDelete(target.__backendId);
        if (!ok) break;
        count++;
      }
      setSelectedVoids((prev) =>
        prev.filter((id) => !voidDeleteTargets.some((t) => t.ref_id === id))
      );
      setVoidDeleteTargets([]);
      setVoidPassword('');
      setVoidGoogleVerified(false);
      onToast(
        `${count} data Void berhasil dihapus` +
          (count < voidDeleteTargets.length ? ' · sebagian belum terhapus.' : '.')
      );
    } finally {
      onClearDeleteAuth();
      setDeletingVoids(false);
    }
  }

  async function confirmSaleDelete() {
    if (!saleDeleteTarget || !saleDeleteTarget.__backendId) return;
    setSaleAuthError('');
    if (saleRequiresPassword) {
      if (hasPasswordProvider) {
        if (!salePassword) {
          setSaleAuthError('Masukkan password akun Anda untuk menghapus transaksi hari sebelumnya.');
          return;
        }
        setVerifyingSale(true);
        try {
          const authRes = await onVerifyAccountAuth(salePassword);
          if (!authRes.ok) {
            setSaleAuthError(authRes.error || 'Password akun salah. Penghapusan dibatalkan.');
            return;
          }
        } finally {
          setVerifyingSale(false);
        }
      } else if (!saleGoogleVerified) {
        setSaleAuthError('Verifikasi ulang akun Google Anda terlebih dahulu.');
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
        setSelectedVoids((prev) => prev.filter((id) => id !== saleDeleteTarget.ref_id));
        if (receiptSaleId === saleDeleteTarget.ref_id) setReceiptSaleId(null);
        setSaleDeleteTarget(null);
        setSalePassword('');
        setSaleGoogleVerified(false);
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
    <section className="flex flex-col gap-2.5 pt-1.5 min-w-0 w-full lg:flex-1 lg:min-h-0 lg:overflow-hidden">
      {/* Compact Header + Single Print/Export Modal Button */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#0f172a] leading-tight">
            Riwayat transaksi
          </h2>
          <p className="text-xs text-[#64748b]">
            Transaksi dikelompokkan per kategori metode bayar, piutang, dan riwayat produk.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isSalesView && validSelectedVoids.length > 0 && (
            <button
              type="button"
              onClick={() => requestVoidDelete(validSelectedVoids)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#fecaca] bg-white px-3 py-2 text-xs font-bold text-[#dc2626] transition-colors hover:bg-[#fef2f2]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Hapus Void ({validSelectedVoids.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setPrintModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-4 py-2 text-xs font-bold text-white shadow-[0_10px_22px_-8px_rgba(37,99,235,0.5)] transition-all hover:from-[#1D4ED8] hover:to-[#0369A1]"
          >
            <Printer className="h-4 w-4" />
            <span>Cetak / Unduh PDF</span>
          </button>
        </div>
      </div>

      {/* Unified Compact Filter Bar (includes Kategori Riwayat) */}
      <div
        className={`shrink-0 grid gap-2 ${
          isSalesView
            ? 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-8'
            : 'grid-cols-1 sm:grid-cols-3 lg:grid-cols-4'
        }`}
      >
        <div className="min-w-0">
          <label htmlFor="h-view-mode" className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
            Kategori
          </label>
          <CustomSelect
            id="h-view-mode"
            value={viewMode}
            onChange={(e) => {
              setViewMode(
                e.target.value as
                  | 'sales'
                  | 'rekap_piutang'
                  | 'batch'
                  | 'restock'
                  | 'deleted_product'
              );
              setSalesPage(1);
              setDebtPage(1);
              setProductHistPage(1);
            }}
            className="kf-filter-field h-9 w-full rounded-xl bg-white px-2.5 text-xs text-[#0f172a] focus:outline-none"
          >
            <option value="sales">Transaksi ({list.length})</option>
            <option value="rekap_piutang">Rekap Piutang ({debtGroups.length})</option>
            <option value="batch">Produksi / Batch ({batchHistory.length})</option>
            <option value="restock">Restok &amp; Stok ({restockHistory.length})</option>
            <option value="deleted_product">Produk Dihapus ({deletedProductHistory.length})</option>
          </CustomSelect>
        </div>

        {isSalesView && (
          <>
            <div className="min-w-0">
              <label htmlFor="h-search" className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                Cari
              </label>
              <input
                id="h-search"
                value={filters.search}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, search: e.target.value }));
                  setSalesPage(1);
                }}
                placeholder="Nomor / produk..."
                className="kf-filter-field h-9 w-full rounded-xl bg-white px-2.5 text-xs text-[#0f172a] placeholder:text-[#94a3b8] focus:outline-none"
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="h-period" className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                Periode
              </label>
              <CustomSelect
                id="h-period"
                value={filters.period}
                onChange={(e) => {
                  const period = e.target.value as HistoryPeriodMode;
                  setFilters((f) => ({
                    ...f,
                    period,
                    from:
                      period === 'all'
                        ? ''
                        : period === 'custom'
                        ? f.from
                        : f.from || dayKey(nowIso()),
                    to: period === 'custom' ? f.to : '',
                  }));
                  setSalesPage(1);
                }}
                className="kf-filter-field h-9 w-full rounded-xl bg-white px-2.5 text-xs text-[#0f172a] focus:outline-none"
              >
                <option value="all">Semua waktu</option>
                <option value="day">Harian</option>
                <option value="week">Mingguan</option>
                <option value="month">Bulanan</option>
                <option value="year">Tahunan</option>
                <option value="custom">Rentang kustom</option>
              </CustomSelect>
            </div>
            <div className="min-w-0">
              <label htmlFor="h-from" className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                Dari
              </label>
              <input
                id="h-from"
                type="date"
                value={filters.from}
                onChange={(e) => {
                  const nextFrom = e.target.value;
                  setFilters((f) => ({
                    ...f,
                    from: nextFrom,
                    period:
                      nextFrom && f.period === 'all'
                        ? 'custom'
                        : !nextFrom && !f.to && f.period === 'custom'
                        ? 'all'
                        : f.period,
                  }));
                  setSalesPage(1);
                }}
                className="kf-filter-field h-9 w-full rounded-xl bg-white px-2 text-xs text-[#0f172a] focus:outline-none"
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="h-to" className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                Sampai
              </label>
              <input
                id="h-to"
                type="date"
                value={filters.to}
                onChange={(e) => {
                  const nextTo = e.target.value;
                  setFilters((f) => ({
                    ...f,
                    to: nextTo,
                    period:
                      nextTo && f.period !== 'custom'
                        ? 'custom'
                        : !nextTo && !f.from && f.period === 'custom'
                        ? 'all'
                        : f.period,
                  }));
                  setSalesPage(1);
                }}
                className="kf-filter-field h-9 w-full rounded-xl bg-white px-2 text-xs text-[#0f172a] focus:outline-none"
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="h-method" className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                Metode
              </label>
              <CustomSelect
                id="h-method"
                value={filters.method}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, method: e.target.value }));
                  setSalesPage(1);
                }}
                className="kf-filter-field h-9 w-full rounded-xl bg-white px-2.5 text-xs text-[#0f172a] focus:outline-none"
              >
                <option value="">Semua metode</option>
                <option value="Tunai">Tunai</option>
                <option value="Transfer">Transfer</option>
                <option value="QRIS">QRIS</option>
                <option value="Hutang">Hutang / Kasbon</option>
              </CustomSelect>
            </div>
            <div className="min-w-0">
              <label htmlFor="h-status" className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                Status
              </label>
              <CustomSelect
                id="h-status"
                value={filters.status}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, status: e.target.value as '' | 'active' | 'void' }));
                  setSalesPage(1);
                }}
                className="kf-filter-field h-9 w-full rounded-xl bg-white px-2.5 text-xs text-[#0f172a] focus:outline-none"
              >
                <option value="">Semua status</option>
                <option value="active">Selesai</option>
                <option value="void">Void</option>
              </CustomSelect>
            </div>
            <div className="min-w-0">
              <label htmlFor="h-debt-status" className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                Piutang
              </label>
              <CustomSelect
                id="h-debt-status"
                value={filters.debtStatus}
                onChange={(e) => {
                  setFilters((f) => ({
                    ...f,
                    debtStatus: e.target.value as '' | 'Belum Lunas' | 'Sebagian' | 'Lunas',
                  }));
                  setSalesPage(1);
                }}
                className="kf-filter-field h-9 w-full rounded-xl bg-white px-2.5 text-xs text-[#0f172a] focus:outline-none"
              >
                <option value="">Semua</option>
                <option>Belum Lunas</option>
                <option>Sebagian</option>
                <option>Lunas</option>
              </CustomSelect>
            </div>
          </>
        )}
      </div>

      {exportStatus && (
        <p role="status" aria-live="polite" className="shrink-0 text-[11px] font-medium text-[#2563EB]">
          {exportStatus}
        </p>
      )}

      {/* Clean White KPI Strip + 1 Hero Card (Laba Bersih) */}
      {isSalesView && (() => {
        const isProfitPos = summary.profit >= 0;
        const kpiCards = [
          { label: 'Transaksi Aktif', sub: 'Non-void', val: String(summary.count), Icon: Receipt, iconBg: '#EFF6FF', iconColor: '#2563EB', valColor: '#0F172A' },
          { label: 'Produk Terjual', sub: 'Total unit', val: String(summary.qty), Icon: Package, iconBg: '#EEF2FF', iconColor: '#4F46E5', valColor: '#0F172A' },
          { label: 'Pemasukan Diterima', sub: 'Kas masuk', val: money(summary.revenue), Icon: Wallet, iconBg: '#F0FDF4', iconColor: '#16A34A', valColor: '#15803D' },
          { label: 'Piutang Customer', sub: 'Belum lunas', val: money(summary.receivable), Icon: AlertTriangle, iconBg: '#FFF1F2', iconColor: '#E11D48', valColor: summary.receivable > 0 ? '#BE123C' : '#0F172A' },
          { label: 'HPP', sub: 'Modal terjual', val: money(summary.cost), Icon: Coins, iconBg: '#F5F3FF', iconColor: '#7C3AED', valColor: '#0F172A' },
        ];
        return (
          <div className="shrink-0 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {kpiCards.map(({ label, sub, val, Icon, iconBg, iconColor, valColor }) => (
              <div
                key={label}
                style={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' }}
                className="rounded-xl border px-3 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 hover:border-[#BFDBFE] hover:shadow-[0_6px_16px_-10px_rgba(37,99,235,0.22)]"
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="min-w-0">
                    <h4 className="block truncate text-xs font-bold tracking-tight text-[#334155]">
                      {label}
                    </h4>
                    <span className="block truncate text-[10px] font-medium text-[#94A3B8]">
                      {sub}
                    </span>
                  </div>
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
              <div className="flex items-start justify-between gap-1.5">
                <div className="min-w-0">
                  <h4 className="block truncate text-xs font-bold tracking-tight text-white/95">
                    Laba Bersih*
                  </h4>
                  <span className="block truncate text-[10px] font-medium text-white/75">
                    Estimasi margin
                  </span>
                </div>
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-white/20 text-white">
                  <TrendingUp className="h-3.5 w-3.5" />
                </span>
              </div>
              <strong className="mt-1.5 block truncate font-mono-num text-[15px] font-extrabold tracking-tight text-white">
                {money(summary.profit)}
              </strong>
            </div>
          </div>
        );
      })()}

      {isSalesView && (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="kf-scrollbar min-h-0 flex-1 overflow-auto">
        <table className="w-full min-w-[1320px] border-collapse text-left">
          <thead>
            <tr className="bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
              <th className="px-4 py-3.5">Nomor transaksi</th>
              <th className="px-4 py-3.5">Tanggal &amp; waktu</th>
              <th className="min-w-[260px] px-4 py-3.5">Daftar produk</th>
              <th className="px-4 py-3.5">Total item</th>
              <th className="px-4 py-3.5">Total transaksi</th>
              <th className="px-4 py-3.5">Customer / Metode</th>
              <th className="px-4 py-3.5">Sudah dibayar</th>
              <th className="px-4 py-3.5">Sisa hutang</th>
              <th className="px-4 py-3.5">Jatuh tempo</th>
              <th className="px-4 py-3.5">Masuk pemasukan</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">Aksi</th>
              <th className="px-4 py-3.5 text-center">Hapus</th>
            </tr>
          </thead>
          <tbody ref={tableRef} className="divide-y divide-[#f1f5f9] text-[13px]">
            {pagedSales.length === 0 ? (
              <tr>
                <td colSpan={13} className="py-10 text-center text-xs text-[#64748b]">
                  Tidak ada transaksi yang cocok pada kategori ini.
                </td>
              </tr>
            ) : (
              pagedSales.map((s) => {
                const st = customerStatus(rows, s);
                const rem = s.voided ? 0 : s.category === 'Hutang' ? customerRemaining(rows, s) : 0;
                const paid = s.voided
                  ? 0
                  : s.category === 'Hutang'
                  ? customerPaid(rows, s)
                  : saleTotal(s);
                return (
                  <tr key={s.__backendId || s.ref_id} className="hover:bg-[#f8fafc]/80">
                    <td className="px-4 py-3.5 font-semibold text-[#0f172a]">
                      {saleNumber(rows, s)}
                    </td>
                    <td className="px-4 py-3.5 text-[#334155]">{fmtDateTime(s.date)}</td>
                    <td className="px-4 py-3.5 text-[#334155]">
                      {parseLines(s)
                        .map((l) => `${toTitleCase(l.name)} × ${Number(l.qty)}`)
                        .join(', ')}
                    </td>
                    <td className="px-4 py-3.5 font-mono-num text-[#0f172a]">
                      {sum(parseLines(s), (l) => Number(l.qty))}
                    </td>
                    <td className="px-4 py-3.5 font-mono-num text-[#0f172a]">
                      {money(saleTotal(s))}
                    </td>
                    <td className="px-4 py-3.5 text-[#334155]">
                      {s.category === 'Hutang' ? (
                        <>
                          <strong className="block font-semibold text-[#0f172a]">
                            {s.detail}
                          </strong>
                          <span className="text-[11px] text-[#db2777]">Hutang</span>
                        </>
                      ) : (
                        s.category || 'Tunai'
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono-num font-semibold text-[#2563eb]">{money(paid)}</td>
                    <td className="px-4 py-3.5 font-mono-num text-[#0f172a]">{money(rem)}</td>
                    <td className="px-4 py-3.5 text-[#64748b]">
                      {s.category === 'Hutang' && s.due
                        ? fmtDate(s.due + 'T12:00:00')
                        : '—'}
                    </td>
                    <td className="px-4 py-3.5 font-mono-num text-[#0f172a]">
                      {money(cashReceived(rows, s))}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`text-xs font-bold ${
                          s.voided
                            ? 'text-[#dc2626]'
                            : st === 'Belum Lunas'
                            ? 'text-[#db2777]'
                            : st === 'Sebagian'
                            ? 'text-[#d97706]'
                            : 'text-[#2563eb]'
                        }`}
                      >
                        {st}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setReceiptSaleId(s.ref_id)}
                          className="text-xs font-semibold text-[#2563eb] hover:underline"
                        >
                          Lihat Detail
                        </button>
                        {s.category === 'Hutang' && !s.voided && rem > 0.005 && (
                          <button
                            type="button"
                            onClick={() => openCustomerPayModal(s)}
                            className="text-xs font-semibold text-[#db2777] hover:underline"
                          >
                            Bayar Hutang
                          </button>
                        )}
                        {s.voided && (
                          <label className="inline-flex items-center gap-1 text-xs text-[#334155]">
                            <input
                              type="checkbox"
                              checked={validSelectedVoids.includes(s.ref_id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedVoids((prev) => [...prev, s.ref_id]);
                                } else {
                                  setSelectedVoids((prev) =>
                                    prev.filter((id) => id !== s.ref_id)
                                  );
                                }
                              }}
                              aria-label={`Pilih transaksi void ${s.ref_id}`}
                            />
                            Pilih
                          </label>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      {(() => {
                        const sameDay = isSameDayRecord(s.date);
                        return (
                          <button
                            type="button"
                            disabled={busy || !s.__backendId}
                            onClick={() =>
                              s.voided ? requestVoidDelete([s.ref_id]) : openSaleDeleteModal(s)
                            }
                            title={
                              sameDay
                                ? `Hapus transaksi ${saleNumber(rows, s)}`
                                : `Hapus transaksi hari sebelumnya (wajib password akun)`
                            }
                            aria-label={`Hapus transaksi ${saleNumber(rows, s)}`}
                            className="inline-flex items-center gap-1 rounded-xl border border-[#fecaca] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#dc2626] transition-colors hover:bg-[#fef2f2] disabled:opacity-40 whitespace-nowrap"
                          >
                            {sameDay ? (
                              <Trash2 className="h-3.5 w-3.5" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                            <span>Hapus</span>
                          </button>
                        );
                      })()}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        </div>
        <TablePagination
          page={safeSalesPage}
          pageSize={SALES_PAGE_SIZE}
          totalItems={list.length}
          onPageChange={setSalesPage}
        />
      </div>
      )}

      {/* Rekap Hutang Customer */}
      {viewMode === 'rekap_piutang' && (
      <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-3">
          <h3 className="text-[15px] font-bold tracking-tight text-[#0f172a]">
            Rekap hutang customer
          </h3>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={async () => {
                const csv =
                  '\uFEFF' +
                  [
                    [
                      'Customer',
                      'Transaksi hutang',
                      'Total hutang',
                      'Total pembayaran',
                      'Sisa hutang',
                      'Riwayat cicilan',
                    ],
                    ...debtGroups.map((g) => [
                      g.name,
                      g.count,
                      money(g.total),
                      money(g.paid),
                      money(g.remaining),
                      g.history,
                    ]),
                  ]
                    .map((row) =>
                      row.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(',')
                    )
                    .join('\r\n');
                const ok = await copyToClipboard(csv);
                onToast(
                  ok ? 'Berhasil disalin. Tempel ke berkas Anda.' : 'Gagal menyalin.'
                );
              }}
              className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
            >
              Salin CSV
            </button>
            <button
              type="button"
              onClick={() =>
                onPrintHtml(
                  `<h2>Rekap Hutang Customer · Kura Flow-In</h2><table><thead><tr><th>Customer</th><th>Transaksi</th><th>Total</th><th>Terbayar</th><th>Sisa</th><th>Riwayat cicilan</th></tr></thead><tbody>${debtGroups
                    .map(
                      (g) =>
                        `<tr>${[
                          g.name,
                          g.count,
                          money(g.total),
                          money(g.paid),
                          money(g.remaining),
                          g.history,
                        ]
                          .map((v) => `<td>${esc(v)}</td>`)
                          .join('')}</tr>`
                    )
                    .join('')}</tbody></table>`,
                  'export'
                )
              }
              className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
            >
              Cetak / PDF
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] border-collapse text-left">
            <thead>
              <tr className="bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Transaksi hutang</th>
                <th className="px-4 py-3">Total hutang</th>
                <th className="px-4 py-3">Total pembayaran</th>
                <th className="px-4 py-3">Sisa hutang</th>
                <th className="px-4 py-3">Riwayat cicilan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
              {pagedDebtGroups.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#64748b]">
                    Belum ada transaksi hutang customer.
                  </td>
                </tr>
              ) : (
                pagedDebtGroups.map((g) => (
                  <tr key={g.name} className="hover:bg-[#f8fafc]/80">
                    <td className="px-4 py-3 font-semibold text-[#0f172a]">{g.name}</td>
                    <td className="px-4 py-3 font-mono-num text-[#334155]">{g.count}</td>
                    <td className="px-4 py-3 font-mono-num text-[#0f172a]">{money(g.total)}</td>
                    <td className="px-4 py-3 font-mono-num font-semibold text-[#2563eb]">{money(g.paid)}</td>
                    <td className="px-4 py-3 font-mono-num font-bold text-[#db2777]">
                      {money(g.remaining)}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748b]">
                      {g.history || 'Belum ada cicilan'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={safeDebtPage}
          pageSize={DEBT_PAGE_SIZE}
          totalItems={debtGroups.length}
          onPageChange={setDebtPage}
        />
      </div>
      )}

      {/* Riwayat Produksi / Batch */}
      {viewMode === 'batch' && (
        <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="p-5 pb-3">
            <h3 className="text-[15px] font-bold tracking-tight text-[#0f172a]">
              Riwayat produksi / batch
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left">
              <thead>
                <tr className="bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                  <th className="px-4 py-3">Batch / tanggal</th>
                  <th className="px-4 py-3">Biaya bahan baku</th>
                  <th className="px-4 py-3">Alokasi produk &amp; output</th>
                  <th className="px-4 py-3">Total dialokasikan</th>
                  <th className="px-4 py-3">Sisa biaya bahan baku</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
                {batchHistory.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-[#64748b]">
                      Belum ada riwayat produksi / batch.
                    </td>
                  </tr>
                ) : (
                  batchHistory
                    .slice(
                      (Math.min(productHistPage, Math.max(1, Math.ceil(batchHistory.length / PRODUCT_HIST_PAGE_SIZE))) - 1) * PRODUCT_HIST_PAGE_SIZE,
                      Math.min(productHistPage, Math.max(1, Math.ceil(batchHistory.length / PRODUCT_HIST_PAGE_SIZE))) * PRODUCT_HIST_PAGE_SIZE
                    )
                    .map((b) => {
                      const outputs = parseBatchOutputs(b);
                      const allocated = sum(outputs, (x) => Number(x.cost));
                      const residual = batchResidual(b);
                      return (
                        <tr key={b.__backendId || b.ref_id} className="hover:bg-[#f8fafc]/80">
                          <td className="px-4 py-3">
                            <strong className="block font-semibold text-[#0f172a]">{b.name}</strong>
                            <span className="text-[11px] text-[#64748b]">
                              {fmtDate(b.date)} · {b.category === 'tempo' ? 'Tempo' : 'Tunai'}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono-num text-[#0f172a]">{money(b.amount)}</td>
                          <td className="px-4 py-3 text-[#334155]">
                            {outputs.map((x, idx) => {
                              const activeProd = findProduct(rows, x.id);
                              return (
                                <div key={idx}>
                                  {activeProd?.name || x.name}
                                  {!activeProd && (
                                    <span className="ml-1 text-[11px] font-medium text-[#94a3b8]">
                                      (produk dihapus)
                                    </span>
                                  )}{' '}
                                  · {units(x.qty)} unit · {money(x.cost)}
                                </div>
                              );
                            })}
                          </td>
                          <td className="px-4 py-3 font-mono-num text-[#0f172a]">{money(allocated)}</td>
                          <td className="px-4 py-3 font-mono-num text-[#0f172a]">
                            <strong>{money(residual)}</strong>
                          </td>
                        </tr>
                      );
                    })
                )}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={Math.min(productHistPage, Math.max(1, Math.ceil(batchHistory.length / PRODUCT_HIST_PAGE_SIZE)))}
            pageSize={PRODUCT_HIST_PAGE_SIZE}
            totalItems={batchHistory.length}
            onPageChange={setProductHistPage}
          />
        </div>
      )}

      {/* Riwayat Penambahan & Penyesuaian Stok */}
      {viewMode === 'restock' && (
        <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="p-5 pb-3">
            <h3 className="text-[15px] font-bold tracking-tight text-[#0f172a]">
              Riwayat penambahan &amp; penyesuaian stok
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] border-collapse text-left">
              <thead>
                <tr className="bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                  <th className="px-4 py-3">Referensi / waktu</th>
                  <th className="px-4 py-3">Produk</th>
                  <th className="px-4 py-3">Sebelum</th>
                  <th className="px-4 py-3">Perubahan</th>
                  <th className="px-4 py-3">Sesudah</th>
                  <th className="px-4 py-3">Modal / unit</th>
                  <th className="px-4 py-3">Pemasok / catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
                {restockHistory.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-[#64748b]">
                      Belum ada penambahan atau penyesuaian stok.
                    </td>
                  </tr>
                ) : (
                  restockHistory
                    .slice(
                      (Math.min(productHistPage, Math.max(1, Math.ceil(restockHistory.length / PRODUCT_HIST_PAGE_SIZE))) - 1) * PRODUCT_HIST_PAGE_SIZE,
                      Math.min(productHistPage, Math.max(1, Math.ceil(restockHistory.length / PRODUCT_HIST_PAGE_SIZE))) * PRODUCT_HIST_PAGE_SIZE
                    )
                    .map((r) => {
                      const info = parseRestockPayload(r);
                      const qtyDelta = Number(r.stock) || 0;
                      const isReduction = qtyDelta < 0;
                      return (
                        <tr key={r.__backendId || r.ref_id} className="hover:bg-[#f8fafc]/80">
                          <td className="px-4 py-3">
                            <strong className="block font-mono text-xs text-[#0f172a]">
                              {info.reference || r.__backendId?.slice(0, 8) || '—'}
                            </strong>
                            <span className="text-[11px] text-[#64748b]">
                              {fmtDateTime(r.date)}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-medium text-[#0f172a]">
                            <span>{toTitleCase(r.name)}</span>
                            {!findProduct(rows, r.ref_id) && (
                              <span className="ml-1.5 inline-block rounded bg-[#f1f5f9] px-1.5 py-0.5 text-[10px] font-semibold text-[#64748b]">
                                Produk dihapus
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono-num text-[#334155]">
                            {info.before ?? '—'}
                          </td>
                          <td
                            className={`px-4 py-3 font-mono-num font-semibold ${
                              isReduction ? 'text-[#db2777]' : 'text-[#2563eb]'
                            }`}
                          >
                            {qtyDelta >= 0 ? `+${units(qtyDelta)}` : units(qtyDelta)}
                          </td>
                          <td className="px-4 py-3 font-mono-num text-[#0f172a]">
                            {info.after ?? '—'}
                          </td>
                          <td className="px-4 py-3 font-mono-num text-[#0f172a]">{money(r.buy)}</td>
                          <td className="px-4 py-3 text-[#334155]">
                            {r.detail || '—'}
                            {info.note && info.note !== r.detail && (
                              <span className="block text-[11px] text-[#64748b]">{info.note}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                )}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={Math.min(productHistPage, Math.max(1, Math.ceil(restockHistory.length / PRODUCT_HIST_PAGE_SIZE)))}
            pageSize={PRODUCT_HIST_PAGE_SIZE}
            totalItems={restockHistory.length}
            onPageChange={setProductHistPage}
          />
        </div>
      )}

      {/* Arsip Produk yang Pernah Dihapus */}
      {viewMode === 'deleted_product' && (
        <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="p-5 pb-3">
            <h3 className="text-[15px] font-bold tracking-tight text-[#0f172a]">
              Catatan produk yang pernah dihapus
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left">
              <thead>
                <tr className="bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                  <th className="px-4 py-3">Waktu dihapus</th>
                  <th className="px-4 py-3">Produk &amp; kategori</th>
                  <th className="px-4 py-3">Harga terakhir</th>
                  <th className="px-4 py-3">Total belanja restok</th>
                  <th className="px-4 py-3">Catatan / alasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
                {deletedProductHistory.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-[#64748b]">
                      Belum ada produk yang pernah dihapus.
                    </td>
                  </tr>
                ) : (
                  deletedProductHistory
                    .slice(
                      (Math.min(productHistPage, Math.max(1, Math.ceil(deletedProductHistory.length / PRODUCT_HIST_PAGE_SIZE))) - 1) * PRODUCT_HIST_PAGE_SIZE,
                      Math.min(productHistPage, Math.max(1, Math.ceil(deletedProductHistory.length / PRODUCT_HIST_PAGE_SIZE))) * PRODUCT_HIST_PAGE_SIZE
                    )
                    .map((d) => {
                      const meta = parseDeletedProductMeta(d);
                      return (
                        <tr key={d.__backendId || `${d.ref_id}-${d.date}`} className="hover:bg-[#f8fafc]/80">
                          <td className="px-4 py-3 text-xs font-semibold text-[#0f172a]">
                            {fmtDateTime(meta.deletedAt || d.date)}
                          </td>
                          <td className="px-4 py-3">
                            <strong className="block font-semibold text-[#0f172a]">{toTitleCase(d.name)}</strong>
                            <span className="text-[11px] text-[#64748b]">
                              {d.category || 'Tanpa kategori'} · {meta.sellUnit}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono-num text-xs text-[#334155]">
                            Beli {money(d.buy)} · Jual {money(d.sell)}
                          </td>
                          <td className="px-4 py-3 font-mono-num text-[#0f172a]">
                            {money(meta.restockAmount)}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#64748b]">
                            {meta.reason || d.detail || '—'}
                          </td>
                        </tr>
                      );
                    })
                )}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={Math.min(productHistPage, Math.max(1, Math.ceil(deletedProductHistory.length / PRODUCT_HIST_PAGE_SIZE)))}
            pageSize={PRODUCT_HIST_PAGE_SIZE}
            totalItems={deletedProductHistory.length}
            onPageChange={setProductHistPage}
          />
        </div>
      )}

      <PrintExportModal
        open={printModalOpen}
        title="Cetak & Ekspor Riwayat"
        subtitle="Atur ukuran kertas dan warna cetak, lalu pilih format cetak, ekspor, atau kelola data Void."
        onClose={() => setPrintModalOpen(false)}
        onExportPdf={handleExportPdf}
        onPrintBluetooth={() => void handlePrintBluetoothHistory()}
        onExportExcel={handleExportExcel}
        onCopyCsv={() => void handleCopyCsv()}
        extraContent={
          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
              Pengelolaan Data Void
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setViewMode('sales');
                  setFilters((f) => ({ ...f, status: 'void' }));
                  setSalesPage(1);
                  setPrintModalOpen(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#2563EB]/50 hover:text-[#2563EB]"
              >
                Kelola Data Void
              </button>
              <button
                type="button"
                onClick={() => {
                  setPrintModalOpen(false);
                  requestVoidDelete(validSelectedVoids);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#fecaca] bg-white px-3.5 py-2 text-xs font-semibold text-[#dc2626] transition-colors hover:bg-[#fef2f2]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Hapus Data Void Terpilih ({validSelectedVoids.length})
              </button>
            </div>
          </div>
        }
      />

      {/* Receipt Modal */}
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

      {/* Customer Payment Modal */}
      <Modal
        open={Boolean(payModalSale)}
        title={payModalSale ? `Bayar Hutang · ${payModalSale.detail}` : ''}
        onClose={() => setPayModalSale(null)}
      >
        {payModalSale && (
          <form onSubmit={handleSaveCustomerPay} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <span className="block text-[11px] font-medium text-[#64748b]">Nama customer</span>
              <strong className="text-sm text-[#0f172a]">{payModalSale.detail}</strong>
            </div>
            <div>
              <span className="block text-[11px] font-medium text-[#64748b]">Nomor transaksi</span>
              <strong className="text-sm text-[#0f172a]">{saleNumber(rows, payModalSale)}</strong>
            </div>
            <div>
              <span className="block text-[11px] font-medium text-[#64748b]">Total hutang</span>
              <strong className="font-mono-num text-sm text-[#0f172a]">
                {money(saleTotal(payModalSale))}
              </strong>
            </div>
            <div>
              <span className="block text-[11px] font-medium text-[#64748b]">Sudah dibayar</span>
              <strong className="font-mono-num text-sm text-[#2563eb]">
                {money(customerPaid(rows, payModalSale))}
              </strong>
            </div>
            <div className="sm:col-span-2">
              <span className="block text-[11px] font-medium text-[#64748b]">Sisa hutang</span>
              <strong className="font-mono-num text-base font-bold text-[#db2777]">
                {money(customerRemaining(rows, payModalSale))}
              </strong>
            </div>
            <div>
              <label htmlFor="hp-amt" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                Nominal pembayaran (Rp)
              </label>
              <MoneyInput id="hp-amt" value={payAmt} onValueChange={setPayAmt} required />
            </div>
            <div>
              <label htmlFor="hp-date" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                Tanggal pembayaran
              </label>
              <input
                id="hp-date"
                type="date"
                required
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="hp-method" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                Metode pembayaran
              </label>
              <CustomSelect
                id="hp-method"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
              >
                <option>Tunai</option>
                <option>Transfer</option>
                <option>QRIS</option>
              </CustomSelect>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="hp-note" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                Catatan opsional
              </label>
              <textarea
                id="hp-note"
                rows={2}
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayModalSale(null)}
                className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-[#2563eb] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
              >
                {busy ? 'Menyimpan...' : 'Simpan Pembayaran'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Void Delete Confirmation Modal */}
      <Modal
        open={voidDeleteTargets.length > 0}
        title="Hapus Data Void Permanen?"
        disableClose={deletingVoids || verifyingVoid}
        onClose={() => {
          setVoidPassword('');
          setVoidGoogleVerified(false);
          setVoidAuthError('');
          setVoidDeleteTargets([]);
        }}
      >
        <p className="mb-3 text-sm text-[#334155]">
          Data Void berikut akan dihapus secara permanen dari riwayat, detail, daftar Void, dan
          ekspor laporan. Tindakan ini tidak dapat dibatalkan.
        </p>
        <div className="max-h-[240px] overflow-auto rounded-xl border border-[#e2e8f0]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#f8fafc] font-bold text-[#64748b]">
                <th className="px-3 py-2">Nomor transaksi</th>
                <th className="px-3 py-2">Customer</th>
                <th className="px-3 py-2">Tanggal</th>
                <th className="px-3 py-2">Total nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9]">
              {voidDeleteTargets.map((s) => (
                <tr key={s.ref_id}>
                  <td className="px-3 py-2 text-[#0f172a]">{saleNumber(rows, s)}</td>
                  <td className="px-3 py-2 text-[#334155]">{s.detail || '—'}</td>
                  <td className="px-3 py-2 text-[#64748b]">{fmtDateTime(s.date)}</td>
                  <td className="px-3 py-2 font-mono-num text-[#0f172a]">
                    {money(saleTotal(s))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 mb-3 text-xs text-[#64748b]">
          Stok Void sudah dikembalikan saat transaksi dibatalkan; penghapusan tidak mengoreksi
          stok lagi. Catatan pembayaran hutang yang sah tidak dihapus.
        </p>

        <DeleteAuthSection
          requiresPassword={voidRequiresPassword}
          accountEmail={accountEmail}
          hasPasswordProvider={hasPasswordProvider}
          password={voidPassword}
          onPasswordChange={(val) => {
            setVoidPassword(val);
            setVoidAuthError('');
          }}
          googleVerified={voidGoogleVerified}
          onVerifyGoogleClick={handleVerifyVoidGoogle}
          verifying={verifyingVoid}
          disabled={deletingVoids}
          authError={voidAuthError}
          itemLabel="transaksi"
        />

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={deletingVoids || verifyingVoid}
            onClick={() => {
              setVoidPassword('');
              setVoidGoogleVerified(false);
              setVoidAuthError('');
              setVoidDeleteTargets([]);
            }}
            className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={
              deletingVoids ||
              verifyingVoid ||
              (voidRequiresPassword &&
                (hasPasswordProvider ? !voidPassword : !voidGoogleVerified))
            }
            onClick={confirmVoidDelete}
            className="rounded-xl bg-[#dc2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#b91c1c] disabled:opacity-50"
          >
            {verifyingVoid
              ? 'Memverifikasi...'
              : deletingVoids
              ? 'Menghapus...'
              : `Hapus ${voidDeleteTargets.length} Data Void`}
          </button>
        </div>
      </Modal>

      {/* Single Sale Delete Confirmation Modal */}
      <Modal
        open={Boolean(saleDeleteTarget)}
        title="Hapus Transaksi dari Riwayat?"
        disableClose={deletingSale || verifyingSale}
        onClose={() => {
          setSalePassword('');
          setSaleGoogleVerified(false);
          setSaleAuthError('');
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
                  Transaksi ini akan dihapus permanen dari riwayat, laporan omzet, dan laba rugi.
                  Stok produk yang terjual pada transaksi ini akan dikembalikan otomatis.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs space-y-1.5">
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
              requiresPassword={saleRequiresPassword}
              accountEmail={accountEmail}
              hasPasswordProvider={hasPasswordProvider}
              password={salePassword}
              onPasswordChange={(val) => {
                setSalePassword(val);
                setSaleAuthError('');
              }}
              googleVerified={saleGoogleVerified}
              onVerifyGoogleClick={handleVerifySaleGoogle}
              verifying={verifyingSale}
              disabled={deletingSale}
              authError={saleAuthError}
              itemLabel="transaksi"
            />

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingSale || verifyingSale}
                onClick={() => {
                  setSalePassword('');
                  setSaleGoogleVerified(false);
                  setSaleAuthError('');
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
                  verifyingSale ||
                  busy ||
                  (saleRequiresPassword &&
                    (hasPasswordProvider ? !salePassword : !saleGoogleVerified))
                }
                onClick={confirmSaleDelete}
                className="rounded-xl bg-[#dc2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#b91c1c] disabled:opacity-50"
              >
                {verifyingSale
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
