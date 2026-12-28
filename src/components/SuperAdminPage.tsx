import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bluetooth,
  Copy,
  FileBarChart2,
  FileText,
  ListFilter,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  Share2,
  Sheet,
  ShieldCheck,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  fetchAllUsersAndRecordsApi,
  grantSuperAdminApi,
  revokeSuperAdminApi,
  SUPER_ADMIN_EMAIL,
} from '../api/recordsApi';
import { CustomSelect } from './CustomSelect';
import { PageSkeleton } from './PageSkeleton';
import type {
  AdminRole,
  AdminUserOverview,
  BusinessRecord,
  HistoryPeriodMode,
  UserProfile,
} from '../types';
import {
  activeSales,
  byKind,
  calcMetrics,
  cashReceived,
  copyToClipboard,
  customerReceivable,
  customerStatus,
  dayKey,
  downloadBlob,
  financeEvents,
  fmtDateTime,
  historyRange,
  money,
  nowIso,
  parseBatchOutputs,
  parseLines,
  parseProductUom,
  printableDocumentHTML,
  receiptPrintHTML,
  saleCost,
  saleNumber,
  saleTotal,
  soldForProduct,
  spreadsheetXML,
  stockLeft,
  sum,
  units,
} from '../utils/ledger';
import { loadPaperScaleMode, printHtmlBluetooth } from '../utils/posPrinter';
import { PaperScaleSelect, PrintColorSelect } from './PaperScaleSelect';
import { ReceiptModal } from './ReceiptModal';

interface SuperAdminPageProps {
  currentUid: string;
  onPrintHtml: (html: string, mode?: 'receipt' | 'export') => void;
  onToast: (msg: string) => void;
}

type AdminTab = 'transactions' | 'recap' | 'admins';

interface CrossUserTransaction {
  key: string;
  user: UserProfile;
  userRows: BusinessRecord[];
  record: BusinessRecord;
  kindLabel: string;
  reference: string;
  detailText: string;
  amountValue: number;
  statusLabel: string;
  isCashIn: boolean;
  isCashOut: boolean;
}

const KIND_LABELS: Record<string, string> = {
  sale: 'Penjualan',
  restock: 'Restok Stok',
  batch: 'Produksi / Batch',
  expense: 'Pengeluaran',
  capital: 'Modal Masuk',
  customer_payment: 'Cicilan Customer',
  debt: 'Hutang Baru',
  payment: 'Bayar Hutang',
  product: 'Produk Baru',
  stock_adjustment: 'Penyesuaian Stok',
};

const PERIOD_LABELS: Record<HistoryPeriodMode, string> = {
  all: 'Semua Waktu',
  day: 'Hari Ini',
  week: 'Minggu Ini',
  month: 'Bulan Ini',
  year: 'Tahun Ini',
  custom: 'Rentang Tanggal',
};

function recordKindBadgeClass(kind: string, voided: boolean): string {
  if (voided) return 'border-[#fecaca] bg-[#fef2f2] text-[#dc2626]';
  switch (kind) {
    case 'sale':
      return 'border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]';
    case 'capital':
    case 'customer_payment':
      return 'border-[#bbf7d0] bg-[#f0fdf4] text-[#15803d]';
    case 'expense':
    case 'payment':
      return 'border-[#fbcfe8] bg-[#fdf2f8] text-[#be185d]';
    case 'restock':
    case 'batch':
    case 'debt':
      return 'border-[#fed7aa] bg-[#fff7ed] text-[#c2410c]';
    default:
      return 'border-[#e2e8f0] bg-[#f8fafc] text-[#475569]';
  }
}

function recordNominalValue(r: BusinessRecord): number {
  if (r.kind === 'sale') return saleTotal(r);
  if (r.kind === 'product') return Math.max(0, Number(r.stock) * Number(r.buy));
  return Number(r.amount) || 0;
}

function buildCrossRecordRow(
  user: UserProfile,
  userRows: BusinessRecord[],
  record: BusinessRecord
): CrossUserTransaction {
  const kindLabel = KIND_LABELS[record.kind] || record.kind;
  let reference = record.name || record.ref_id.slice(0, 8);
  let detailText = record.detail || '—';
  let statusLabel = record.voided ? 'VOID' : 'Aktif';

  if (record.kind === 'sale') {
    reference = saleNumber(userRows, record);
    const items = parseLines(record);
    const itemsDesc = items.map((l) => `${l.name} (${units(l.qty)})`).join(', ');
    detailText = [
      record.category === 'Hutang' && record.detail ? `Customer: ${record.detail}` : '',
      itemsDesc,
    ]
      .filter(Boolean)
      .join(' · ') || '—';
    statusLabel = customerStatus(userRows, record);
  } else if (record.kind === 'batch') {
    const outs = parseBatchOutputs(record);
    detailText =
      outs.length > 0
        ? `Output: ${outs.map((o) => `${o.name || o.id} (${units(o.qty)})`).join(', ')}`
        : record.detail || 'Batch produksi';
  } else if (record.kind === 'restock') {
    detailText = `${record.name} (+${units(record.stock)})${record.detail ? ' · ' + record.detail : ''}`;
  } else if (record.kind === 'product') {
    const uom = parseProductUom(record);
    detailText = `Stok awal ${units(record.stock)} ${uom.stockUnit} · Jual ${money(record.sell)}/${uom.sellUnit}`;
  }

  const amountValue = recordNominalValue(record);
  const isCashIn =
    !record.voided &&
    ((record.kind === 'sale' && record.category !== 'Hutang') ||
      record.kind === 'customer_payment' ||
      record.kind === 'capital');
  const isCashOut =
    !record.voided &&
    (record.kind === 'expense' ||
      record.kind === 'payment' ||
      ((record.kind === 'restock' || record.kind === 'batch') && record.category === 'tunai'));

  return {
    key: `${user.uid}_${record.__backendId || record.ref_id}`,
    user,
    userRows,
    record,
    kindLabel,
    reference,
    detailText,
    amountValue,
    statusLabel,
    isCashIn,
    isCashOut,
  };
}

export function SuperAdminPage({ currentUid, onPrintHtml, onToast }: SuperAdminPageProps) {
  const [tab, setTab] = useState<AdminTab>('transactions');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [usersData, setUsersData] = useState<AdminUserOverview[]>([]);
  const [admins, setAdmins] = useState<AdminRole[]>([]);
  const [lastLoadedAt, setLastLoadedAt] = useState('');

  // Tab 1 filters (Semua Transaksi)
  const [txUserFilter, setTxUserFilter] = useState('');
  const [txKindFilter, setTxKindFilter] = useState('all');
  const [txPeriod, setTxPeriod] = useState<HistoryPeriodMode>('all');
  const [txFrom, setTxFrom] = useState('');
  const [txTo, setTxTo] = useState('');
  const [txMethod, setTxMethod] = useState('');
  const [txStatus, setTxStatus] = useState<'all' | 'active' | 'void'>('all');
  const [txSearch, setTxSearch] = useState('');

  // Tab 2 filters (Rekapan User Tertentu)
  const [userDirSearch, setUserDirSearch] = useState('');
  const [selectedUid, setSelectedUid] = useState('');
  const [recapPeriod, setRecapPeriod] = useState<HistoryPeriodMode>('month');
  const [recapFrom, setRecapFrom] = useState(() => dayKey(nowIso()));
  const [recapTo, setRecapTo] = useState(() => dayKey(nowIso()));
  const [recapTitleNote, setRecapTitleNote] = useState('');
  const [exportStatus, setExportStatus] = useState('');

  // Tab 3 admin actions
  const [adminBusyUid, setAdminBusyUid] = useState('');

  // Receipt viewer modal
  const [receiptTarget, setReceiptTarget] = useState<{
    rows: BusinessRecord[];
    sale: BusinessRecord;
    profile: UserProfile;
  } | null>(null);

  const loadAllPlatformData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchAllUsersAndRecordsApi();
      setUsersData(res.users);
      setAdmins(res.admins);
      setLastLoadedAt(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
      setSelectedUid((prev) => {
        if (prev && res.users.some((u) => u.profile.uid === prev)) return prev;
        return res.users[0]?.profile.uid || '';
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal memuat seluruh data user dari database.';
      setErrorMsg(msg);
      onToast('Gagal memuat data Super Admin.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void loadAllPlatformData();
  }, [loadAllPlatformData]);

  // Platform-wide KPI summary
  const platformSummary = useMemo(() => {
    let totalSalesCount = 0;
    let totalRevenue = 0;
    let totalProfit = 0;
    let totalReceivable = 0;
    let totalDebt = 0;
    let totalTxRecords = 0;

    usersData.forEach((u) => {
      const m = calcMetrics(u.records);
      totalSalesCount += activeSales(u.records).length;
      totalRevenue += m.revenue;
      totalProfit += m.profit;
      totalReceivable += customerReceivable(u.records);
      totalDebt += m.debt;
      totalTxRecords += u.records.filter((r) => r.kind !== 'sale_sequence').length;
    });

    return {
      totalUsers: usersData.length,
      totalSalesCount,
      totalRevenue,
      totalProfit,
      totalReceivable,
      totalDebt,
      totalTxRecords,
    };
  }, [usersData]);

  // Flatten all cross-user transactions (exclude internal sale_sequence)
  const allCrossTransactions = useMemo(() => {
    const items: CrossUserTransaction[] = [];
    usersData.forEach((u) => {
      u.records.forEach((rec) => {
        if (rec.kind === 'sale_sequence') return;
        items.push(buildCrossRecordRow(u.profile, u.records, rec));
      });
    });
    return items.sort((a, b) => (b.record.date || '').localeCompare(a.record.date || ''));
  }, [usersData]);

  const filteredTransactions = useMemo(() => {
    const [from, to] = historyRange(txPeriod, txFrom, txTo);
    const q = txSearch.trim().toLowerCase();

    return allCrossTransactions.filter((item) => {
      if (txUserFilter && item.user.uid !== txUserFilter) return false;
      if (txKindFilter === 'transactions_only') {
        if (item.record.kind === 'product') return false;
      } else if (txKindFilter !== 'all' && item.record.kind !== txKindFilter) {
        return false;
      }
      const d = dayKey(item.record.date);
      if (from && (!d || d < from)) return false;
      if (to && (!d || d > to)) return false;
      if (txMethod && item.record.category.toLowerCase() !== txMethod.toLowerCase()) return false;
      if (txStatus === 'active' && item.record.voided) return false;
      if (txStatus === 'void' && !item.record.voided) return false;
      if (q) {
        const haystack = [
          item.user.businessName,
          item.user.displayName,
          item.user.email,
          item.kindLabel,
          item.reference,
          item.detailText,
          item.record.category,
          item.statusLabel,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    allCrossTransactions,
    txUserFilter,
    txKindFilter,
    txPeriod,
    txFrom,
    txTo,
    txMethod,
    txStatus,
    txSearch,
  ]);

  const txFilteredStats = useMemo(() => {
    const activeItems = filteredTransactions.filter((x) => !x.record.voided);
    const salesOnly = activeItems.filter((x) => x.record.kind === 'sale');
    return {
      totalRows: filteredTransactions.length,
      salesCount: salesOnly.length,
      salesGross: sum(salesOnly, (x) => x.amountValue),
      cashIn: sum(
        activeItems.filter((x) => x.isCashIn),
        (x) => x.amountValue
      ),
      cashOut: sum(
        activeItems.filter((x) => x.isCashOut),
        (x) => x.amountValue
      ),
    };
  }, [filteredTransactions]);

  // Tab 2: Selected user & recap data
  const filteredUserDirectory = useMemo(() => {
    const q = userDirSearch.trim().toLowerCase();
    return usersData
      .map((u) => {
        const m = calcMetrics(u.records);
        return {
          ...u,
          metrics: m,
          salesCount: activeSales(u.records).length,
          receivable: customerReceivable(u.records),
        };
      })
      .filter((u) => {
        if (!q) return true;
        return [
          u.profile.businessName,
          u.profile.displayName,
          u.profile.email,
          u.profile.phoneNumber,
          u.profile.whatsappNumber,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
  }, [usersData, userDirSearch]);

  const selectedUserOverview = useMemo(
    () => usersData.find((u) => u.profile.uid === selectedUid) || null,
    [usersData, selectedUid]
  );

  const selectedRecap = useMemo(() => {
    if (!selectedUserOverview) return null;
    const rows = selectedUserOverview.records;
    const [from, to] = historyRange(recapPeriod, recapFrom, recapTo);
    const inRange = (iso: string) => {
      const d = dayKey(iso);
      if (!d) return !from && !to;
      return (!from || d >= from) && (!to || d <= to);
    };

    const salesInRange = byKind(rows, 'sale')
      .filter((s) => inRange(s.date))
      .sort((a, b) => b.date.localeCompare(a.date));
    const activeSalesRange = salesInRange.filter((s) => !s.voided);
    const activeAllSales = activeSales(rows);

    const directSalesCash = sum(activeSalesRange, (s) =>
      s.category === 'Hutang' ? 0 : saleTotal(s)
    );
    const receivableCollectedRange = sum(
      byKind(rows, 'customer_payment').filter(
        (p) => inRange(p.date) && activeAllSales.some((s) => s.ref_id === p.ref_id)
      ),
      (p) => Number(p.amount)
    );
    const periodRevenue = directSalesCash + receivableCollectedRange;
    const periodGrossBilled = sum(activeSalesRange, saleTotal);
    const periodHpp = sum(activeSalesRange, saleCost);
    const periodQty = sum(activeSalesRange, (s) =>
      sum(parseLines(s), (l) => Number(l.qty))
    );
    const periodExpense = sum(
      byKind(rows, 'expense').filter((x) => !x.voided && inRange(x.date)),
      (x) => Number(x.amount)
    );
    const periodRestock =
      sum(
        byKind(rows, 'restock').filter((x) => !x.voided && inRange(x.date)),
        (x) => Number(x.amount)
      ) +
      sum(
        byKind(rows, 'batch').filter((x) => !x.voided && inRange(x.date)),
        (x) => Number(x.amount)
      );
    const periodCapital = sum(
      byKind(rows, 'capital').filter((x) => !x.voided && inRange(x.date)),
      (x) => Number(x.amount)
    );
    const periodDebtPaid = sum(
      byKind(rows, 'payment').filter((x) => !x.voided && inRange(x.date)),
      (x) => Number(x.amount)
    );

    const grossProfit = periodRevenue - periodHpp;
    const netProfit = grossProfit - periodExpense;
    const overall = calcMetrics(rows);
    const overallReceivable = customerReceivable(rows);

    const productSalesMap: Record<
      string,
      { name: string; qty: number; revenue: number; cost: number }
    > = {};
    activeSalesRange.forEach((s) => {
      parseLines(s).forEach((l) => {
        if (!productSalesMap[l.id]) {
          productSalesMap[l.id] = { name: l.name, qty: 0, revenue: 0, cost: 0 };
        }
        productSalesMap[l.id].qty += Number(l.qty);
        productSalesMap[l.id].revenue += Number(l.qty) * Number(l.sell);
        productSalesMap[l.id].cost += Number(l.qty) * Number(l.buy);
      });
    });

    const topProducts = Object.values(productSalesMap).sort(
      (a, b) => b.revenue - a.revenue || b.qty - a.qty
    );

    const cashEvents = financeEvents(rows).filter((ev) => inRange(ev.date));
    const productStocks = byKind(rows, 'product')
      .map((p) => {
        const uom = parseProductUom(p);
        return {
          ref_id: p.ref_id,
          name: p.name,
          category: p.category || 'Umum',
          soldAllTime: soldForProduct(rows, p.ref_id),
          stockCurrent: stockLeft(rows, p),
          sellPrice: Number(p.sell) || 0,
          sellUnit: uom.sellUnit,
          stockUnit: uom.stockUnit,
        };
      })
      .sort((a, b) => b.soldAllTime - a.soldAllTime);

    const periodLabel =
      recapPeriod === 'all'
        ? 'Semua Waktu'
        : `${PERIOD_LABELS[recapPeriod]} (${from || 'awal'} s/d ${to || 'sekarang'})`;

    return {
      profile: selectedUserOverview.profile,
      rows,
      from,
      to,
      periodLabel,
      salesInRange,
      activeSalesCount: activeSalesRange.length,
      voidSalesCount: salesInRange.length - activeSalesRange.length,
      periodQty,
      periodRevenue,
      periodGrossBilled,
      periodHpp,
      grossProfit,
      periodExpense,
      netProfit,
      periodRestock,
      periodCapital,
      periodDebtPaid,
      overall,
      overallReceivable,
      topProducts,
      cashEvents,
      productStocks,
    };
  }, [selectedUserOverview, recapPeriod, recapFrom, recapTo]);

  const recapTextPreview = useMemo(() => {
    if (!selectedRecap) return '';
    const p = selectedRecap.profile;
    const lines = [
      `*REKAPAN TRANSAKSI USER — KURA FLOW-IN*`,
      ...(recapTitleNote.trim() ? [`Catatan Admin: ${recapTitleNote.trim()}`] : []),
      `Usaha: *${p.businessName}*`,
      `Pemilik: ${p.displayName} (${p.email})`,
      ...(p.phoneNumber ? [`No. HP: ${p.phoneNumber}`] : []),
      ...(p.whatsappNumber ? [`WhatsApp: ${p.whatsappNumber}`] : []),
      ...(p.address ? [`Alamat: ${p.address}`] : []),
      `Periode Rekapan: ${selectedRecap.periodLabel}`,
      ``,
      `*Ringkasan Keuangan Periode*`,
      `• Transaksi Penjualan Aktif: ${selectedRecap.activeSalesCount} (${selectedRecap.voidSalesCount} void)`,
      `• Total Unit Terjual: ${units(selectedRecap.periodQty)} unit`,
      `• Nilai Penjualan Bruto: ${money(selectedRecap.periodGrossBilled)}`,
      `• Pemasukan Penjualan & Piutang: ${money(selectedRecap.periodRevenue)}`,
      `• HPP Terjual: ${money(selectedRecap.periodHpp)}`,
      `• Laba Kotor: ${money(selectedRecap.grossProfit)}`,
      `• Biaya Operasional: ${money(selectedRecap.periodExpense)}`,
      `• *Laba Bersih Periode: ${money(selectedRecap.netProfit)}*`,
      `• Belanja Stok / Batch: ${money(selectedRecap.periodRestock)}`,
      `• Modal Masuk: ${money(selectedRecap.periodCapital)}`,
      `• Pembayaran Hutang Supplier: ${money(selectedRecap.periodDebtPaid)}`,
      ``,
      `*Posisi Saldo Akun Saat Ini*`,
      `• Saldo Kas: ${money(selectedRecap.overall.cash)}`,
      `• Nilai Persediaan: ${money(selectedRecap.overall.asset)}`,
      `• Piutang Customer: ${money(selectedRecap.overallReceivable)}`,
      `• Hutang Supplier: ${money(selectedRecap.overall.debt)}`,
    ];

    if (selectedRecap.topProducts.length > 0) {
      lines.push(``);
      lines.push(`*Produk Terlaris Periode Ini*`);
      selectedRecap.topProducts.slice(0, 5).forEach((tp, idx) => {
        lines.push(`${idx + 1}. ${tp.name} (${units(tp.qty)} unit · ${money(tp.revenue)})`);
      });
    }

    lines.push(``);
    lines.push(`_Dibuat oleh Super Admin · ${new Date().toLocaleString('id-ID')}_`);
    return lines.join('\n');
  }, [selectedRecap, recapTitleNote]);

  function buildAllTxExportDoc() {
    const [from, to] = historyRange(txPeriod, txFrom, txTo);
    const notes = [
      `User: ${
        txUserFilter
          ? usersData.find((u) => u.profile.uid === txUserFilter)?.profile.businessName || txUserFilter
          : 'Semua User'
      }`,
      `Periode: ${from || 'awal'} s/d ${to || 'sekarang'}`,
      `Jenis: ${txKindFilter === 'all' ? 'Semua Catatan' : KIND_LABELS[txKindFilter] || txKindFilter}`,
    ];
    if (txSearch) notes.push(`Cari: ${txSearch}`);

    return {
      title: 'Semua Transaksi Lintas User (Super Admin)',
      filters: notes.join(' · '),
      metrics: [
        ['Total User Terdaftar', platformSummary.totalUsers],
        ['Jumlah Transaksi Terfilter', txFilteredStats.totalRows],
        ['Total Penjualan Aktif Terfilter', txFilteredStats.salesCount],
        ['Nominal Penjualan Terfilter', txFilteredStats.salesGross],
        ['Arus Kas Masuk Terfilter', txFilteredStats.cashIn],
        ['Arus Kas Keluar Terfilter', txFilteredStats.cashOut],
      ] as [string, number][],
      headers: [
        'Usaha',
        'Pemilik',
        'Email',
        'Tanggal & Waktu',
        'Jenis',
        'Referensi',
        'Metode / Kategori',
        'Nominal (Rp)',
        'Status',
        'Rincian',
      ],
      data: filteredTransactions.map((item) => [
        item.user.businessName,
        item.user.displayName,
        item.user.email,
        fmtDateTime(item.record.date),
        item.kindLabel,
        item.reference,
        item.record.category || '—',
        item.amountValue,
        item.statusLabel,
        item.detailText,
      ]),
    };
  }

  function buildSelectedUserRecapDoc() {
    if (!selectedRecap) return null;
    const p = selectedRecap.profile;
    return {
      title: `Rekapan User · ${p.businessName} (${p.displayName})`,
      filters: [
        `Email: ${p.email}`,
        p.phoneNumber ? `HP: ${p.phoneNumber}` : '',
        `Periode: ${selectedRecap.periodLabel}`,
        recapTitleNote.trim() ? `Catatan: ${recapTitleNote.trim()}` : '',
      ]
        .filter(Boolean)
        .join(' · '),
      metrics: [
        ['Transaksi Penjualan Aktif', selectedRecap.activeSalesCount],
        ['Unit Terjual', selectedRecap.periodQty],
        ['Nilai Penjualan Bruto', selectedRecap.periodGrossBilled],
        ['Omzet / Pemasukan Periode', selectedRecap.periodRevenue],
        ['HPP Terjual Periode', selectedRecap.periodHpp],
        ['Laba Kotor Periode', selectedRecap.grossProfit],
        ['Biaya Operasional Periode', selectedRecap.periodExpense],
        ['Laba Bersih Periode', selectedRecap.netProfit],
        ['Belanja Stok / Batch Periode', selectedRecap.periodRestock],
        ['Modal Masuk Periode', selectedRecap.periodCapital],
        ['Bayar Hutang Periode', selectedRecap.periodDebtPaid],
        ['Saldo Kas Saat Ini', selectedRecap.overall.cash],
        ['Nilai Persediaan Saat Ini', selectedRecap.overall.asset],
        ['Piutang Customer Saat Ini', selectedRecap.overallReceivable],
        ['Hutang Supplier Saat Ini', selectedRecap.overall.debt],
      ] as [string, number][],
      headers: [
        'No. Transaksi',
        'Tanggal',
        'Metode',
        'Customer / Ket',
        'Total (Rp)',
        'Dibayar (Rp)',
        'HPP (Rp)',
        'Status',
        'Item',
      ],
      data: selectedRecap.salesInRange.map((s) => [
        saleNumber(selectedRecap.rows, s),
        fmtDateTime(s.date),
        s.category || 'Tunai',
        s.detail || '—',
        saleTotal(s),
        cashReceived(selectedRecap.rows, s),
        saleCost(s),
        customerStatus(selectedRecap.rows, s),
        parseLines(s)
          .map((l) => `${l.name} x${units(l.qty)}`)
          .join(', '),
      ]),
      stockHeaders: ['Produk', 'Kategori', 'Terjual (Total)', 'Stok Saat Ini', 'Harga Jual'],
      stocks: selectedRecap.productStocks.map((st) => [
        st.name,
        st.category,
        `${units(st.soldAllTime)} ${st.sellUnit}`,
        `${units(st.stockCurrent)} ${st.stockUnit}`,
        st.sellPrice,
      ]),
    };
  }

  async function handleCopyCsv(docData: ReturnType<typeof buildAllTxExportDoc>) {
    const csv = [docData.headers, ...docData.data]
      .map((row) => row.map((v) => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(','))
      .join('\n');
    const ok = await copyToClipboard(csv);
    setExportStatus(ok ? 'CSV berhasil disalin ke clipboard.' : 'Gagal menyalin CSV.');
    onToast(ok ? 'CSV berhasil disalin.' : 'Gagal menyalin CSV.');
  }

  async function handleCopyRecapText() {
    if (!recapTextPreview) return;
    const ok = await copyToClipboard(recapTextPreview);
    setExportStatus(
      ok ? 'Rekapan teks WhatsApp berhasil disalin.' : 'Gagal menyalin rekapan teks.'
    );
    onToast(ok ? 'Rekapan user siap dikirim.' : 'Gagal menyalin rekapan.');
  }

  async function handleGrantAdmin(user: UserProfile) {
    setAdminBusyUid(user.uid);
    try {
      await grantSuperAdminApi(user, currentUid);
      onToast(`${user.email} ditambahkan sebagai Super Admin.`);
      await loadAllPlatformData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memberikan akses Super Admin.');
    } finally {
      setAdminBusyUid('');
    }
  }

  async function handleRevokeAdmin(uid: string, email: string) {
    setAdminBusyUid(uid);
    try {
      await revokeSuperAdminApi(uid);
      onToast(`Akses Super Admin untuk ${email} dicabut.`);
      await loadAllPlatformData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mencabut akses Super Admin.');
    } finally {
      setAdminBusyUid('');
    }
  }

  const adminUidSet = useMemo(() => new Set(admins.map((a) => a.uid)), [admins]);

  if (loading && usersData.length === 0) {
    return <PageSkeleton page="superadmin" />;
  }

  return (
    <section className="space-y-6 pt-5 pb-12">
      {/* Top Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#fbcfe8] bg-[#fdf2f8] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#db2777]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Panel Super Admin</span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0f172a]">
            Monitoring Semua Transaksi &amp; Rekapan User
          </h1>
          <p className="mt-1 text-sm text-[#64748b]">
            Pantau seluruh transaksi dari semua pengguna terdaftar dan buat rekapan keuangan khusus
            untuk user tertentu.
            {lastLoadedAt ? ` · Pembaruan terakhir ${lastLoadedAt}` : ''}
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadAllPlatformData()}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#ec4899] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Memuat Data...' : 'Muat Ulang Semua Data'}</span>
        </button>
      </div>

      {/* Platform KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <div className="text-xs font-semibold text-[#64748b]">Total User / Usaha</div>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-[#0f172a]">
            {platformSummary.totalUsers}
          </div>
          <div className="mt-1 text-[11px] text-[#64748b]">
            {platformSummary.totalTxRecords} catatan aktivitas terekam
          </div>
        </div>
        <div className="rounded-2xl border border-[#dbeafe] bg-[#eff6ff]/40 p-4">
          <div className="text-xs font-semibold text-[#1d4ed8]">Penjualan Lintas User</div>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-[#0f172a]">
            {platformSummary.totalSalesCount}
          </div>
          <div className="mt-1 text-[11px] text-[#1d4ed8]">
            Transaksi penjualan aktif seluruh toko
          </div>
        </div>
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <div className="text-xs font-semibold text-[#64748b]">Total Omzet Platform</div>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-[#2563eb]">
            {money(platformSummary.totalRevenue)}
          </div>
          <div className="mt-1 text-[11px] text-[#64748b]">
            Piutang: {money(platformSummary.totalReceivable)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#fbcfe8] bg-[#fdf2f8]/40 p-4">
          <div className="text-xs font-semibold text-[#be185d]">Total Laba Bersih Platform</div>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-[#0f172a]">
            {money(platformSummary.totalProfit)}
          </div>
          <div className="mt-1 text-[11px] text-[#be185d]">
            Hutang supplier: {money(platformSummary.totalDebt)}
          </div>
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#e2e8f0] pb-3">
        <button
          type="button"
          onClick={() => setTab('transactions')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
            tab === 'transactions'
              ? 'bg-[#2563eb] text-white shadow-xs'
              : 'border border-[#e2e8f0] bg-white text-[#475569] hover:bg-[#f8fafc]'
          }`}
        >
          <ListFilter className="h-3.5 w-3.5" />
          <span>Semua Transaksi User ({allCrossTransactions.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('recap')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
            tab === 'recap'
              ? 'bg-gradient-to-r from-[#2563eb] to-[#ec4899] text-white shadow-xs'
              : 'border border-[#e2e8f0] bg-white text-[#475569] hover:bg-[#f8fafc]'
          }`}
        >
          <FileBarChart2 className="h-3.5 w-3.5" />
          <span>Buat Rekapan User Tertentu</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('admins')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
            tab === 'admins'
              ? 'bg-[#db2777] text-white shadow-xs'
              : 'border border-[#e2e8f0] bg-white text-[#475569] hover:bg-[#f8fafc]'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>Kelola Akses Super Admin ({admins.length + 1})</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-xs font-medium text-[#b91c1c]">
          Terjadi kendala saat mengambil data: {errorMsg}
        </div>
      )}

      {loading && usersData.length === 0 ? (
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-12 text-center text-sm text-[#64748b]">
          Mengambil seluruh data user dan transaksi dari Supabase...
        </div>
      ) : (
        <>
          {/* TAB 1: SEMUA TRANSAKSI LINTAS USER */}
          {tab === 'transactions' && (
            <div className="space-y-4">
              {/* Filter Grid */}
              <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div>
                    <label
                      htmlFor="sa-user-filter"
                      className="mb-1 block text-[11px] font-semibold text-[#475569]"
                    >
                      Filter User / Usaha
                    </label>
                    <CustomSelect
                      id="sa-user-filter"
                      value={txUserFilter}
                      onChange={(e) => setTxUserFilter(e.target.value)}
                      className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs text-[#0f172a]"
                    >
                      <option value="">Semua User ({usersData.length})</option>
                      {usersData.map((u) => (
                        <option key={u.profile.uid} value={u.profile.uid}>
                          {u.profile.businessName} · {u.profile.displayName}
                        </option>
                      ))}
                    </CustomSelect>
                  </div>

                  <div>
                    <label
                      htmlFor="sa-kind-filter"
                      className="mb-1 block text-[11px] font-semibold text-[#475569]"
                    >
                      Jenis Transaksi
                    </label>
                    <CustomSelect
                      id="sa-kind-filter"
                      value={txKindFilter}
                      onChange={(e) => setTxKindFilter(e.target.value)}
                      className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs text-[#0f172a]"
                    >
                      <option value="all">Semua Aktivitas</option>
                      <option value="transactions_only">Semua Transaksi Keuangan &amp; Stok</option>
                      <option value="sale">Penjualan Kasir</option>
                      <option value="customer_payment">Cicilan Piutang Customer</option>
                      <option value="restock">Restok Barang</option>
                      <option value="batch">Produksi / Batch</option>
                      <option value="expense">Pengeluaran Operasional</option>
                      <option value="capital">Modal Masuk</option>
                      <option value="debt">Hutang Supplier</option>
                      <option value="payment">Bayar Hutang Supplier</option>
                      <option value="product">Input Produk Baru</option>
                    </CustomSelect>
                  </div>

                  <div>
                    <label
                      htmlFor="sa-period-filter"
                      className="mb-1 block text-[11px] font-semibold text-[#475569]"
                    >
                      Periode Waktu
                    </label>
                    <CustomSelect
                      id="sa-period-filter"
                      value={txPeriod}
                      onChange={(e) => setTxPeriod(e.target.value as HistoryPeriodMode)}
                      className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs text-[#0f172a]"
                    >
                      <option value="all">Semua Waktu</option>
                      <option value="day">Hari Ini</option>
                      <option value="week">Minggu Ini</option>
                      <option value="month">Bulan Ini</option>
                      <option value="year">Tahun Ini</option>
                      <option value="custom">Rentang Tanggal</option>
                    </CustomSelect>
                  </div>

                  <div>
                    <label
                      htmlFor="sa-status-filter"
                      className="mb-1 block text-[11px] font-semibold text-[#475569]"
                    >
                      Status
                    </label>
                    <CustomSelect
                      id="sa-status-filter"
                      value={txStatus}
                      onChange={(e) => setTxStatus(e.target.value as 'all' | 'active' | 'void')}
                      className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs text-[#0f172a]"
                    >
                      <option value="all">Semua Status</option>
                      <option value="active">Aktif Saja</option>
                      <option value="void">Void / Dibatalkan</option>
                    </CustomSelect>
                  </div>

                  <div>
                    <label
                      htmlFor="sa-method-filter"
                      className="mb-1 block text-[11px] font-semibold text-[#475569]"
                    >
                      Metode / Kategori
                    </label>
                    <CustomSelect
                      id="sa-method-filter"
                      value={txMethod}
                      onChange={(e) => setTxMethod(e.target.value)}
                      className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs text-[#0f172a]"
                    >
                      <option value="">Semua Metode</option>
                      <option value="Tunai">Tunai</option>
                      <option value="Transfer">Transfer</option>
                      <option value="QRIS">QRIS</option>
                      <option value="Hutang">Hutang (Piutang Customer)</option>
                      <option value="tempo">Tempo (Hutang Supplier)</option>
                    </CustomSelect>
                  </div>
                </div>

                {txPeriod === 'custom' && (
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[#475569]">Dari:</span>
                      <input
                        type="date"
                        value={txFrom}
                        onChange={(e) => setTxFrom(e.target.value)}
                        className="h-8 rounded-lg border border-[#e2e8f0] bg-white px-2 text-xs text-[#0f172a]"
                      />
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[#475569]">Sampai:</span>
                      <input
                        type="date"
                        value={txTo}
                        onChange={(e) => setTxTo(e.target.value)}
                        className="h-8 rounded-lg border border-[#e2e8f0] bg-white px-2 text-xs text-[#0f172a]"
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="relative min-w-[220px] flex-1 max-w-md">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94a3b8]" />
                    <input
                      type="search"
                      value={txSearch}
                      onChange={(e) => setTxSearch(e.target.value)}
                      placeholder="Cari usaha, email, no. transaksi, produk, atau rincian..."
                      className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-white pr-3 pl-8 text-xs text-[#0f172a] placeholder:text-[#94a3b8] focus:border-[#93c5fd] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <PaperScaleSelect compact />
                    <PrintColorSelect compact />
                    <button
                      type="button"
                      onClick={() => void handleCopyCsv(buildAllTxExportDoc())}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-[#f1f5f9]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Salin CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const deviceName = await printHtmlBluetooth(
                            printableDocumentHTML(buildAllTxExportDoc()),
                            loadPaperScaleMode()
                          );
                          onToast(`Dokumen dikirim ke printer Bluetooth: ${deviceName}`);
                        } catch (err) {
                          const msg =
                            err instanceof Error && err.message
                              ? err.message
                              : 'Gagal mencetak via Bluetooth.';
                          if (!/User cancelled|canceled/i.test(msg)) onToast(msg);
                        }
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#93c5fd] bg-[#eff6ff] px-3 text-xs font-semibold text-[#1d4ed8] hover:bg-[#dbeafe]"
                    >
                      <Bluetooth className="h-3.5 w-3.5" />
                      <span>Bluetooth</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onPrintHtml(printableDocumentHTML(buildAllTxExportDoc()), 'export')
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#fbcfe8] bg-[#fdf2f8] px-3 text-xs font-semibold text-[#be185d] hover:bg-[#fce7f3]"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>Cetak / PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const docData = buildAllTxExportDoc();
                        downloadBlob(
                          spreadsheetXML(docData),
                          `superadmin-transaksi-${dayKey(nowIso())}.xls`,
                          'application/vnd.ms-excel'
                        );
                        onToast('File Excel semua transaksi berhasil diunduh.');
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2563eb] px-3 text-xs font-semibold text-white hover:bg-[#1d4ed8]"
                    >
                      <Sheet className="h-3.5 w-3.5" />
                      <span>Unduh Excel</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Filtered Strip Summary */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2.5">
                  <span className="text-[11px] font-medium text-[#64748b]">Data Terfilter</span>
                  <div className="mt-0.5 font-mono-num text-sm font-bold text-[#0f172a]">
                    {txFilteredStats.totalRows} catatan
                  </div>
                </div>
                <div className="rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2.5">
                  <span className="text-[11px] font-medium text-[#64748b]">Penjualan Aktif</span>
                  <div className="mt-0.5 font-mono-num text-sm font-bold text-[#2563eb]">
                    {txFilteredStats.salesCount} trx · {money(txFilteredStats.salesGross)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2.5">
                  <span className="text-[11px] font-medium text-[#64748b]">Kas Masuk</span>
                  <div className="mt-0.5 font-mono-num text-sm font-bold text-[#15803d]">
                    {money(txFilteredStats.cashIn)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2.5">
                  <span className="text-[11px] font-medium text-[#64748b]">Kas Keluar</span>
                  <div className="mt-0.5 font-mono-num text-sm font-bold text-[#db2777]">
                    {money(txFilteredStats.cashOut)}
                  </div>
                </div>
              </div>

              {/* Cross-User Transactions Table */}
              <div className="overflow-x-auto rounded-2xl border border-[#e2e8f0] bg-white">
                <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">
                      <th className="px-4 py-3">User &amp; Usaha</th>
                      <th className="px-4 py-3">Jenis &amp; Referensi</th>
                      <th className="px-4 py-3">Tanggal</th>
                      <th className="px-4 py-3">Rincian</th>
                      <th className="px-4 py-3">Metode / Kat</th>
                      <th className="px-4 py-3 text-right">Nominal</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f5f9]">
                    {filteredTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-sm text-[#64748b]">
                          Tidak ada transaksi yang cocok dengan filter saat ini.
                        </td>
                      </tr>
                    ) : (
                      filteredTransactions.slice(0, 250).map((item) => (
                        <tr
                          key={item.key}
                          className={`transition-colors hover:bg-[#f8fafc] ${
                            item.record.voided ? 'opacity-65' : ''
                          }`}
                        >
                          <td className="px-4 py-3 align-top">
                            <div className="font-semibold text-[#0f172a]">
                              {item.user.businessName}
                            </div>
                            <div className="text-[11px] text-[#64748b]">
                              {item.user.displayName} · {item.user.email}
                            </div>
                          </td>
                          <td className="px-4 py-3 align-top">
                            <span
                              className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-bold ${recordKindBadgeClass(
                                item.record.kind,
                                item.record.voided
                              )}`}
                            >
                              {item.kindLabel}
                            </span>
                            <div className="mt-1 font-medium text-[#0f172a]">{item.reference}</div>
                          </td>
                          <td className="px-4 py-3 align-top whitespace-nowrap text-[#475569]">
                            {fmtDateTime(item.record.date)}
                          </td>
                          <td className="px-4 py-3 align-top max-w-[260px]">
                            <p className="line-clamp-2 text-[#334155]">{item.detailText}</p>
                          </td>
                          <td className="px-4 py-3 align-top text-[#475569]">
                            {item.record.category || '—'}
                          </td>
                          <td className="px-4 py-3 align-top text-right font-mono-num font-bold text-[#0f172a] whitespace-nowrap">
                            {money(item.amountValue)}
                          </td>
                          <td className="px-4 py-3 align-top">
                            <span
                              className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                item.record.voided
                                  ? 'bg-[#fef2f2] text-[#dc2626]'
                                  : item.statusLabel === 'Belum Lunas' ||
                                    item.statusLabel === 'Sebagian'
                                  ? 'bg-[#fff7ed] text-[#c2410c]'
                                  : 'bg-[#eff6ff] text-[#1d4ed8]'
                              }`}
                            >
                              {item.statusLabel}
                            </span>
                          </td>
                          <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {item.record.kind === 'sale' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReceiptTarget({
                                      rows: item.userRows,
                                      sale: item.record,
                                      profile: item.user,
                                    })
                                  }
                                  className="rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0f172a] hover:border-[#bfdbfe] hover:text-[#2563eb]"
                                >
                                  Struk
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedUid(item.user.uid);
                                  setTab('recap');
                                }}
                                className="rounded-lg border border-[#fbcfe8] bg-[#fdf2f8] px-2.5 py-1 text-[11px] font-semibold text-[#be185d] hover:bg-[#fce7f3]"
                              >
                                Rekap
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
                {filteredTransactions.length > 250 && (
                  <div className="border-t border-[#e2e8f0] bg-[#f8fafc] px-4 py-2.5 text-xs text-[#64748b]">
                    Menampilkan 250 transaksi terbaru di layar. Gunakan filter atau ekspor CSV/Excel
                    untuk melihat keseluruhan {filteredTransactions.length} catatan.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: REKAPAN USER TERTENTU */}
          {tab === 'recap' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left Column: User Directory */}
              <div className="lg:col-span-4 space-y-3">
                <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-[#0f172a]">Pilih User / Usaha</h2>
                    <span className="rounded-md bg-[#eff6ff] px-2 py-0.5 text-[11px] font-bold text-[#2563eb]">
                      {usersData.length} User
                    </span>
                  </div>

                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94a3b8]" />
                    <input
                      type="search"
                      value={userDirSearch}
                      onChange={(e) => setUserDirSearch(e.target.value)}
                      placeholder="Cari nama user, toko, email, HP..."
                      className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] pr-3 pl-8 text-xs text-[#0f172a] focus:border-[#93c5fd] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
                    {filteredUserDirectory.length === 0 ? (
                      <div className="py-6 text-center text-xs text-[#64748b]">
                        Tidak ada user ditemukan.
                      </div>
                    ) : (
                      filteredUserDirectory.map((u) => {
                        const isSelected = u.profile.uid === selectedUid;
                        return (
                          <button
                            key={u.profile.uid}
                            type="button"
                            onClick={() => setSelectedUid(u.profile.uid)}
                            className={`w-full rounded-xl border p-3 text-left transition-all ${
                              isSelected
                                ? 'border-[#2563eb] bg-gradient-to-r from-[#eff6ff] to-[#fdf2f8] ring-1 ring-[#93c5fd]'
                                : 'border-[#e2e8f0] bg-white hover:bg-[#f8fafc]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="truncate text-xs font-bold text-[#0f172a]">
                                  {u.profile.businessName}
                                </div>
                                <div className="truncate text-[11px] text-[#475569]">
                                  {u.profile.displayName} · {u.profile.email}
                                </div>
                              </div>
                              <span className="shrink-0 rounded-md bg-white px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#2563eb] ring-1 ring-[#e2e8f0]">
                                {u.salesCount} trx
                              </span>
                            </div>
                            <div className="mt-2 flex items-center justify-between text-[11px]">
                              <span className="text-[#64748b]">Omzet total</span>
                              <span className="font-mono-num font-bold text-[#0f172a]">
                                {money(u.metrics.revenue)}
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Recap Generator & Output */}
              <div className="lg:col-span-8 space-y-4">
                {!selectedRecap ? (
                  <div className="rounded-2xl border border-[#e2e8f0] bg-white p-10 text-center text-sm text-[#64748b]">
                    Pilih salah satu user di sebelah kiri untuk membuat rekapan transaksi &amp;
                    keuangan.
                  </div>
                ) : (
                  <>
                    {/* User Identity Card + Period Controls */}
                    <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#f1f5f9] pb-4">
                        <div className="space-y-1">
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#2563eb]">
                            <UserCheck className="h-3.5 w-3.5" />
                            <span>Rekapan User Terpilih</span>
                          </div>
                          <h2 className="text-lg font-extrabold text-[#0f172a]">
                            {selectedRecap.profile.businessName}
                          </h2>
                          <p className="text-xs text-[#475569]">
                            Pemilik: <strong>{selectedRecap.profile.displayName}</strong> ·{' '}
                            {selectedRecap.profile.email}
                          </p>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[11px] text-[#64748b]">
                            {selectedRecap.profile.phoneNumber && (
                              <span className="inline-flex items-center gap-1">
                                <Phone className="h-3 w-3 text-[#2563eb]" />
                                {selectedRecap.profile.phoneNumber}
                              </span>
                            )}
                            {selectedRecap.profile.address && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3 text-[#ec4899]" />
                                {selectedRecap.profile.address}
                              </span>
                            )}
                            {selectedRecap.profile.socialMedia && (
                              <span className="inline-flex items-center gap-1">
                                <Share2 className="h-3 w-3 text-[#2563eb]" />
                                {selectedRecap.profile.socialMedia}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="text-right text-[11px] text-[#64748b]">
                          <div>
                            WA Harian:{' '}
                            <strong className="text-[#0f172a]">
                              {selectedRecap.profile.whatsappNumber || 'Belum diatur'}
                            </strong>
                          </div>
                          <div>
                            Jadwal Otomatis:{' '}
                            <strong
                              className={
                                selectedRecap.profile.waDailyReportEnabled
                                  ? 'text-[#15803d]'
                                  : 'text-[#64748b]'
                              }
                            >
                              {selectedRecap.profile.waDailyReportEnabled
                                ? `Aktif (${selectedRecap.profile.waReportTime || '22:00'})`
                                : 'Nonaktif'}
                            </strong>
                          </div>
                          <div>Log Terkirim: {selectedUserOverview?.waLogsCount || 0} kali</div>
                        </div>
                      </div>

                      {/* Recap Period & Note Settings */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <label
                            htmlFor="recap-period"
                            className="mb-1 block text-[11px] font-semibold text-[#475569]"
                          >
                            Periode Rekapan
                          </label>
                          <CustomSelect
                            id="recap-period"
                            value={recapPeriod}
                            onChange={(e) => setRecapPeriod(e.target.value as HistoryPeriodMode)}
                            className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs text-[#0f172a]"
                          >
                            <option value="all">Semua Waktu</option>
                            <option value="day">Harian (1 Hari)</option>
                            <option value="week">Mingguan</option>
                            <option value="month">Bulanan</option>
                            <option value="year">Tahunan</option>
                            <option value="custom">Rentang Kustom</option>
                          </CustomSelect>
                        </div>

                        {recapPeriod === 'custom' ? (
                          <>
                            <div>
                              <label
                                htmlFor="recap-from"
                                className="mb-1 block text-[11px] font-semibold text-[#475569]"
                              >
                                Tanggal Mulai
                              </label>
                              <input
                                id="recap-from"
                                type="date"
                                value={recapFrom}
                                onChange={(e) => setRecapFrom(e.target.value)}
                                className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs text-[#0f172a]"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor="recap-to"
                                className="mb-1 block text-[11px] font-semibold text-[#475569]"
                              >
                                Tanggal Akhir
                              </label>
                              <input
                                id="recap-to"
                                type="date"
                                value={recapTo}
                                onChange={(e) => setRecapTo(e.target.value)}
                                className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs text-[#0f172a]"
                              />
                            </div>
                          </>
                        ) : recapPeriod !== 'all' ? (
                          <div>
                            <label
                              htmlFor="recap-anchor"
                              className="mb-1 block text-[11px] font-semibold text-[#475569]"
                            >
                              Tanggal Acuan
                            </label>
                            <input
                              id="recap-anchor"
                              type="date"
                              value={recapFrom}
                              onChange={(e) => setRecapFrom(e.target.value)}
                              className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs text-[#0f172a]"
                            />
                          </div>
                        ) : null}

                        <div className={recapPeriod === 'all' ? 'sm:col-span-2' : 'sm:col-span-3'}>
                          <label
                            htmlFor="recap-note"
                            className="mb-1 block text-[11px] font-semibold text-[#475569]"
                          >
                            Catatan / Judul Rekapan (Opsional)
                          </label>
                          <input
                            id="recap-note"
                            type="text"
                            maxLength={140}
                            value={recapTitleNote}
                            onChange={(e) => setRecapTitleNote(e.target.value)}
                            placeholder="Contoh: Rekapan evaluasi cabang minggu ke-2 / konfirmasi omzet"
                            className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs text-[#0f172a] placeholder:text-[#94a3b8]"
                          />
                        </div>
                      </div>

                      {/* Export / Generate Recap Actions */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleCopyRecapText()}
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#ec4899] px-3.5 text-xs font-semibold text-white shadow-xs hover:opacity-95"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>Salin Rekapan Teks (WA)</span>
                        </button>
                        <PaperScaleSelect compact />
                        <PrintColorSelect compact />
                        <button
                          type="button"
                          onClick={() => {
                            const docData = buildSelectedUserRecapDoc();
                            if (docData) void handleCopyCsv(docData);
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-[#f8fafc]"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>Salin CSV</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const docData = buildSelectedUserRecapDoc();
                            if (!docData) return;
                            try {
                              const deviceName = await printHtmlBluetooth(
                                printableDocumentHTML(docData),
                                loadPaperScaleMode()
                              );
                              onToast(`Rekapan dikirim ke printer Bluetooth: ${deviceName}`);
                            } catch (err) {
                              const msg =
                                err instanceof Error && err.message
                                  ? err.message
                                  : 'Gagal mencetak via Bluetooth.';
                              if (!/User cancelled|canceled/i.test(msg)) onToast(msg);
                            }
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#93c5fd] bg-[#eff6ff] px-3 text-xs font-semibold text-[#1d4ed8] hover:bg-[#dbeafe]"
                        >
                          <Bluetooth className="h-3.5 w-3.5" />
                          <span>Bluetooth</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const docData = buildSelectedUserRecapDoc();
                            if (docData) onPrintHtml(printableDocumentHTML(docData), 'export');
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#fbcfe8] bg-[#fdf2f8] px-3 text-xs font-semibold text-[#be185d] hover:bg-[#fce7f3]"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>Cetak / Unduh PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const docData = buildSelectedUserRecapDoc();
                            if (!docData) return;
                            const safeName = selectedRecap.profile.businessName
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, '-')
                              .slice(0, 32);
                            downloadBlob(
                              spreadsheetXML(docData),
                              `rekapan-${safeName || 'user'}-${dayKey(nowIso())}.xls`,
                              'application/vnd.ms-excel'
                            );
                            onToast('File Excel rekapan user berhasil diunduh.');
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2563eb] px-3 text-xs font-semibold text-white hover:bg-[#1d4ed8]"
                        >
                          <Sheet className="h-3.5 w-3.5" />
                          <span>Unduh Excel (.xls)</span>
                        </button>
                        {exportStatus && (
                          <span className="text-[11px] font-medium text-[#15803d]">
                            {exportStatus}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Recap Metrics Grid */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl border border-[#e2e8f0] bg-white p-3.5">
                        <div className="text-[11px] font-semibold text-[#64748b]">
                          Transaksi &amp; Unit Periode
                        </div>
                        <div className="mt-1 font-mono-num text-lg font-extrabold text-[#0f172a]">
                          {selectedRecap.activeSalesCount} trx
                        </div>
                        <div className="text-[11px] text-[#64748b]">
                          {units(selectedRecap.periodQty)} unit terjual ·{' '}
                          {selectedRecap.voidSalesCount} void
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#dbeafe] bg-[#eff6ff]/40 p-3.5">
                        <div className="text-[11px] font-semibold text-[#1d4ed8]">
                          Omzet / Pemasukan Periode
                        </div>
                        <div className="mt-1 font-mono-num text-lg font-extrabold text-[#2563eb]">
                          {money(selectedRecap.periodRevenue)}
                        </div>
                        <div className="text-[11px] text-[#475569]">
                          Bruto tagihan: {money(selectedRecap.periodGrossBilled)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#fbcfe8] bg-[#fdf2f8]/40 p-3.5">
                        <div className="text-[11px] font-semibold text-[#be185d]">
                          Laba Bersih Periode
                        </div>
                        <div className="mt-1 font-mono-num text-lg font-extrabold text-[#0f172a]">
                          {money(selectedRecap.netProfit)}
                        </div>
                        <div className="text-[11px] text-[#475569]">
                          HPP {money(selectedRecap.periodHpp)} · Ops{' '}
                          {money(selectedRecap.periodExpense)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#e2e8f0] bg-white p-3.5">
                        <div className="text-[11px] font-semibold text-[#64748b]">
                          Belanja Stok &amp; Modal Periode
                        </div>
                        <div className="mt-1 font-mono-num text-base font-bold text-[#0f172a]">
                          {money(selectedRecap.periodRestock)}
                        </div>
                        <div className="text-[11px] text-[#64748b]">
                          Modal masuk: {money(selectedRecap.periodCapital)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#e2e8f0] bg-white p-3.5">
                        <div className="text-[11px] font-semibold text-[#64748b]">
                          Saldo Kas &amp; Aset Saat Ini
                        </div>
                        <div className="mt-1 font-mono-num text-base font-bold text-[#0f172a]">
                          {money(selectedRecap.overall.cash)}
                        </div>
                        <div className="text-[11px] text-[#64748b]">
                          Persediaan: {money(selectedRecap.overall.asset)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#e2e8f0] bg-white p-3.5">
                        <div className="text-[11px] font-semibold text-[#64748b]">
                          Piutang &amp; Hutang User
                        </div>
                        <div className="mt-1 font-mono-num text-base font-bold text-[#0f172a]">
                          {money(selectedRecap.overallReceivable)}
                        </div>
                        <div className="text-[11px] text-[#64748b]">
                          Hutang supplier: {money(selectedRecap.overall.debt)}
                        </div>
                      </div>
                    </div>

                    {/* Preview Rekapan Siap Kirim */}
                    <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold uppercase tracking-wide text-[#334155]">
                          Pratinjau Dokumen Rekapan Teks
                        </h3>
                        <button
                          type="button"
                          onClick={() => void handleCopyRecapText()}
                          className="text-xs font-semibold text-[#2563eb] hover:underline"
                        >
                          Salin Teks
                        </button>
                      </div>
                      <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 font-sans text-xs leading-relaxed text-[#0f172a]">
                        {recapTextPreview}
                      </pre>
                    </div>

                    {/* Selected User Sales Breakdown */}
                    <div className="overflow-x-auto rounded-2xl border border-[#e2e8f0] bg-white">
                      <div className="border-b border-[#e2e8f0] bg-[#f8fafc] px-4 py-3">
                        <h3 className="text-xs font-bold text-[#0f172a]">
                          Rincian Transaksi Penjualan ({selectedRecap.salesInRange.length})
                        </h3>
                      </div>
                      <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#e2e8f0] text-[11px] font-semibold text-[#64748b]">
                            <th className="px-4 py-2.5">Nomor &amp; Tanggal</th>
                            <th className="px-4 py-2.5">Item</th>
                            <th className="px-4 py-2.5">Metode</th>
                            <th className="px-4 py-2.5 text-right">Total</th>
                            <th className="px-4 py-2.5">Status</th>
                            <th className="px-4 py-2.5 text-right">Struk</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#f1f5f9]">
                          {selectedRecap.salesInRange.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="px-4 py-6 text-center text-[#64748b]">
                                Belum ada transaksi penjualan pada periode ini.
                              </td>
                            </tr>
                          ) : (
                            selectedRecap.salesInRange.map((s) => (
                              <tr key={s.__backendId || s.ref_id} className="hover:bg-[#f8fafc]">
                                <td className="px-4 py-2.5">
                                  <div className="font-semibold text-[#0f172a]">
                                    {saleNumber(selectedRecap.rows, s)}
                                  </div>
                                  <div className="text-[11px] text-[#64748b]">
                                    {fmtDateTime(s.date)}
                                  </div>
                                </td>
                                <td className="px-4 py-2.5 max-w-[240px] text-[#334155]">
                                  {parseLines(s)
                                    .map((l) => `${l.name} × ${units(l.qty)}`)
                                    .join(', ')}
                                </td>
                                <td className="px-4 py-2.5 text-[#475569]">
                                  {s.category || 'Tunai'}
                                </td>
                                <td className="px-4 py-2.5 text-right font-mono-num font-bold text-[#0f172a]">
                                  {money(saleTotal(s))}
                                </td>
                                <td className="px-4 py-2.5">
                                  <span
                                    className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                      s.voided
                                        ? 'bg-[#fef2f2] text-[#dc2626]'
                                        : 'bg-[#eff6ff] text-[#1d4ed8]'
                                    }`}
                                  >
                                    {customerStatus(selectedRecap.rows, s)}
                                  </span>
                                </td>
                                <td className="px-4 py-2.5 text-right">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReceiptTarget({
                                        rows: selectedRecap.rows,
                                        sale: s,
                                        profile: selectedRecap.profile,
                                      })
                                    }
                                    className="rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2563eb] hover:bg-[#eff6ff]"
                                  >
                                    Lihat
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Cashflow & Product Stocks Side-by-Side */}
                    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                      <div className="overflow-x-auto rounded-2xl border border-[#e2e8f0] bg-white">
                        <div className="border-b border-[#e2e8f0] bg-[#f8fafc] px-4 py-3">
                          <h3 className="text-xs font-bold text-[#0f172a]">
                            Produk Terlaris Periode Ini ({selectedRecap.topProducts.length})
                          </h3>
                        </div>
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-[#e2e8f0] text-[11px] font-semibold text-[#64748b]">
                              <th className="px-4 py-2">Produk</th>
                              <th className="px-4 py-2 text-right">Terjual</th>
                              <th className="px-4 py-2 text-right">Omzet</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#f1f5f9]">
                            {selectedRecap.topProducts.length === 0 ? (
                              <tr>
                                <td colSpan={3} className="px-4 py-5 text-center text-[#64748b]">
                                  Tidak ada penjualan produk pada periode ini.
                                </td>
                              </tr>
                            ) : (
                              selectedRecap.topProducts.slice(0, 10).map((tp, idx) => (
                                <tr key={idx}>
                                  <td className="px-4 py-2 font-medium text-[#0f172a]">{tp.name}</td>
                                  <td className="px-4 py-2 text-right font-mono-num">
                                    {units(tp.qty)}
                                  </td>
                                  <td className="px-4 py-2 text-right font-mono-num font-semibold text-[#2563eb]">
                                    {money(tp.revenue)}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>

                      <div className="overflow-x-auto rounded-2xl border border-[#e2e8f0] bg-white">
                        <div className="border-b border-[#e2e8f0] bg-[#f8fafc] px-4 py-3">
                          <h3 className="text-xs font-bold text-[#0f172a]">
                            Mutasi Arus Kas Periode ({selectedRecap.cashEvents.length})
                          </h3>
                        </div>
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-[#e2e8f0] text-[11px] font-semibold text-[#64748b]">
                              <th className="px-4 py-2">Keterangan</th>
                              <th className="px-4 py-2">Jenis</th>
                              <th className="px-4 py-2 text-right">Nominal</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#f1f5f9]">
                            {selectedRecap.cashEvents.length === 0 ? (
                              <tr>
                                <td colSpan={3} className="px-4 py-5 text-center text-[#64748b]">
                                  Belum ada mutasi kas pada periode ini.
                                </td>
                              </tr>
                            ) : (
                              selectedRecap.cashEvents.slice(0, 12).map((ev, idx) => (
                                <tr key={idx}>
                                  <td className="px-4 py-2">
                                    <div className="font-medium text-[#0f172a]">{ev.name}</div>
                                    <div className="text-[10px] text-[#64748b]">
                                      {fmtDateTime(ev.date)}
                                    </div>
                                  </td>
                                  <td className="px-4 py-2 text-[#475569]">{ev.type}</td>
                                  <td
                                    className={`px-4 py-2 text-right font-mono-num font-bold ${
                                      ev.amount >= 0 ? 'text-[#15803d]' : 'text-[#db2777]'
                                    }`}
                                  >
                                    {ev.amount >= 0 ? '+' : ''}
                                    {money(ev.amount)}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: KELOLA AKSES SUPER ADMIN */}
          {tab === 'admins' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5">
                <h2 className="text-base font-bold text-[#0f172a]">
                  Daftar Super Admin Aktif
                </h2>
                <p className="mt-1 text-xs text-[#64748b]">
                  Akun utama <strong>{SUPER_ADMIN_EMAIL}</strong> memiliki akses Super Admin bawaan
                  yang dilindungi di aturan keamanan server. Anda juga dapat memberikan akses Super
                  Admin kepada user terverifikasi lainnya.
                </p>

                <div className="mt-4 overflow-x-auto rounded-xl border border-[#e2e8f0]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-[11px] font-semibold text-[#64748b]">
                        <th className="px-4 py-2.5">User / Usaha</th>
                        <th className="px-4 py-2.5">Email Terverifikasi</th>
                        <th className="px-4 py-2.5">Peran</th>
                        <th className="px-4 py-2.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f5f9]">
                      {usersData.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-6 text-center text-[#64748b]">
                            Belum ada user terdaftar.
                          </td>
                        </tr>
                      ) : (
                        usersData.map(({ profile: u }) => {
                          const isBootstrapped = u.email.toLowerCase() === SUPER_ADMIN_EMAIL;
                          const isGrantedAdmin = adminUidSet.has(u.uid);
                          const isBusyRow = adminBusyUid === u.uid;
                          return (
                            <tr key={u.uid} className="hover:bg-[#f8fafc]">
                              <td className="px-4 py-3">
                                <div className="font-semibold text-[#0f172a]">{u.businessName}</div>
                                <div className="text-[11px] text-[#64748b]">{u.displayName}</div>
                              </td>
                              <td className="px-4 py-3 text-[#334155]">{u.email}</td>
                              <td className="px-4 py-3">
                                {isBootstrapped ? (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-[#fbcfe8] bg-[#fdf2f8] px-2 py-0.5 text-[10px] font-bold text-[#db2777]">
                                    <ShieldCheck className="h-3 w-3" />
                                    Super Admin Utama
                                  </span>
                                ) : isGrantedAdmin ? (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-[#bfdbfe] bg-[#eff6ff] px-2 py-0.5 text-[10px] font-bold text-[#2563eb]">
                                    <ShieldCheck className="h-3 w-3" />
                                    Super Admin
                                  </span>
                                ) : (
                                  <span className="inline-block rounded-md bg-[#f1f5f9] px-2 py-0.5 text-[10px] font-semibold text-[#64748b]">
                                    User Biasa
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right">
                                {isBootstrapped ? (
                                  <span className="text-[11px] text-[#94a3b8]">Terlindungi</span>
                                ) : isGrantedAdmin ? (
                                  <button
                                    type="button"
                                    disabled={isBusyRow}
                                    onClick={() => void handleRevokeAdmin(u.uid, u.email)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#fecaca] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#dc2626] hover:bg-[#fef2f2] disabled:opacity-50"
                                  >
                                    <UserMinus className="h-3 w-3" />
                                    <span>{isBusyRow ? 'Memproses...' : 'Cabut Admin'}</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusyRow}
                                    onClick={() => void handleGrantAdmin(u)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#bfdbfe] bg-[#eff6ff] px-2.5 py-1 text-[11px] font-semibold text-[#2563eb] hover:bg-[#dbeafe] disabled:opacity-50"
                                  >
                                    <UserPlus className="h-3 w-3" />
                                    <span>{isBusyRow ? 'Memproses...' : 'Jadikan Super Admin'}</span>
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <ReceiptModal
        rows={receiptTarget?.rows || []}
        sale={receiptTarget?.sale || null}
        store={receiptTarget?.profile}
        busy={false}
        allowVoid={false}
        onClose={() => setReceiptTarget(null)}
        onPrint={(sale) => {
          if (!receiptTarget) return;
          onPrintHtml(
            receiptPrintHTML(receiptTarget.rows, sale, receiptTarget.profile),
            'receipt'
          );
        }}
        onVoid={async () => {}}
      />
    </section>
  );
}
