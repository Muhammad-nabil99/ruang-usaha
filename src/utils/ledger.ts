import type {
  BatchOutput,
  BusinessRecord,
  CustomerGroupRow,
  DebtItem,
  DeletedProductMeta,
  FinanceEvent,
  HistoryFilters,
  HistoryPeriodMode,
  PeriodMode,
  ProductUom,
  RestockPayload,
  SaleLine,
  StockSnapshot,
  UserProfile,
} from '../types';

export const rupiahFormat = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function money(n: number | string | undefined | null): string {
  return 'Rp ' + rupiahFormat.format(Number(n) || 0);
}

export function units(n: number | string | undefined | null): string {
  return rupiahFormat.format(Number(n) || 0);
}

export function fmtDate(d: string): string {
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function fmtDateTime(d: string): string {
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c)
  );
}

export function uid(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function dayKey(d: string | Date): string {
  const date = typeof d === 'string' ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-CA');
}

export function isSameDayRecord(d: string | undefined | null): boolean {
  if (!d) return false;
  const recordDay = dayKey(d);
  const today = dayKey(new Date());
  return Boolean(recordDay && today && recordDay === today);
}

export function parseMoney(value: string | number): number {
  const s = String(value ?? '')
    .replace(/[^\d,.-]/g, '')
    .replace(/\./g, '')
    .replace(',', '.');
  const n = Number(s);
  return s && Number.isFinite(n) ? n : NaN;
}

export function moneyInput(value: number | string): string {
  return 'Rp ' + rupiahFormat.format(Number(value) || 0);
}

export function formatMoneyString(value: string): string {
  const raw = value.replace(/[^\d,]/g, '');
  const comma = raw.indexOf(',');
  const whole = (comma < 0 ? raw : raw.slice(0, comma)).replace(/^0+(?=\d)/, '');
  const decimals = comma < 0 ? '' : raw.slice(comma + 1).replace(/,/g, '').slice(0, 2);
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return 'Rp ' + (grouped || '0') + (comma >= 0 ? ',' + decimals : '');
}

export function createRecord(
  kind: string,
  data: Partial<BusinessRecord> = {}
): Omit<BusinessRecord, '__backendId'> {
  return {
    kind,
    ref_id: uid(),
    name: '',
    category: '',
    buy: 0,
    sell: 0,
    stock: 0,
    amount: 0,
    paid: 0,
    date: nowIso(),
    due: '',
    detail: '',
    payload: '',
    voided: false,
    ...data,
  };
}

export function sum<T>(arr: T[], fn: (item: T) => number): number {
  return arr.reduce((acc, item) => acc + fn(item), 0);
}

export function byKind(rows: BusinessRecord[], kind: string): BusinessRecord[] {
  return rows.filter((r) => r.kind === kind);
}

export function findProduct(rows: BusinessRecord[], id: string): BusinessRecord | undefined {
  return byKind(rows, 'product').find((p) => p.ref_id === id);
}

export function parseLines(sale: BusinessRecord): SaleLine[] {
  try {
    const parsed = JSON.parse(sale.payload || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function parseBatchOutputs(batch: BusinessRecord): BatchOutput[] {
  try {
    const parsed = JSON.parse(batch.payload || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function parseRestockPayload(restock: BusinessRecord): RestockPayload {
  try {
    return JSON.parse(restock.payload || '{}') || {};
  } catch {
    return {};
  }
}

export function parseDeletedProductMeta(
  d: Pick<BusinessRecord, 'payload' | 'amount' | 'buy' | 'stock' | 'date' | 'detail'>
): DeletedProductMeta {
  let parsed: Record<string, unknown> | null = null;
  try {
    const raw = JSON.parse(d.payload || '{}');
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      parsed = raw as Record<string, unknown>;
    }
  } catch {
    parsed = null;
  }
  const n = (v: unknown, fallback = 0) => {
    const num = Number(v);
    return Number.isFinite(num) ? num : fallback;
  };
  const s = (v: unknown, fallback = '') => (typeof v === 'string' ? v : fallback);
  const initialStock = n(parsed?.initialStock, 0);
  const openingValue = n(parsed?.openingValue, initialStock * n(d.buy, 0));
  const imageUrlRaw = s(parsed?.imageUrl, '');
  return {
    createdAt: s(parsed?.createdAt, ''),
    deletedAt: s(parsed?.deletedAt, d.date || ''),
    initialStock,
    openingValue,
    restockCount: n(parsed?.restockCount, 0),
    restockQty: n(parsed?.restockQty, 0),
    restockAmount: n(parsed?.restockAmount, n(d.amount, 0)),
    adjustCount: n(parsed?.adjustCount, 0),
    adjustDelta: n(parsed?.adjustDelta, 0),
    batchQty: n(parsed?.batchQty, 0),
    soldQty: n(parsed?.soldQty, 0),
    remainingStock: n(parsed?.remainingStock, n(d.stock, 0)),
    remainingValue: n(parsed?.remainingValue, 0),
    sellUnit: s(parsed?.sellUnit, '') || 'Unit',
    stockUnit: s(parsed?.stockUnit, '') || s(parsed?.sellUnit, '') || 'Unit',
    reason: s(parsed?.reason, d.detail || ''),
    imageUrl: isSafeLogoSrc(imageUrlRaw) ? imageUrlRaw : '',
  };
}

export function activeSales(rows: BusinessRecord[]): BusinessRecord[] {
  return byKind(rows, 'sale').filter((s) => !s.voided);
}

export function batchUnitsForProduct(rows: BusinessRecord[], productId: string): number {
  return sum(byKind(rows, 'batch'), (b) =>
    b.voided
      ? 0
      : sum(
          parseBatchOutputs(b).filter((x) => x.id === productId),
          (x) => Number(x.qty)
        )
  );
}

export function restocksForProduct(rows: BusinessRecord[], productId: string): number {
  return (
    sum(
      byKind(rows, 'restock').filter((r) => !r.voided && r.ref_id === productId),
      (r) => Number(r.stock)
    ) + batchUnitsForProduct(rows, productId)
  );
}

export function parseProductUom(p: Pick<BusinessRecord, 'payload'>): ProductUom {
  try {
    const parsed = JSON.parse(p.payload || '{}') as Partial<ProductUom> | null;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const sellUnit = String(parsed.sellUnit || '').trim() || 'Unit';
      const stockUnit = String(parsed.stockUnit || '').trim() || sellUnit;
      const rawRatio = Number(parsed.conversionRatio);
      const rawDeduct = Number(parsed.deductionPerSale);
      return {
        sellUnit,
        stockUnit,
        conversionRatio: Number.isFinite(rawRatio) && rawRatio > 0 ? rawRatio : 1,
        deductionPerSale: Number.isFinite(rawDeduct) && rawDeduct > 0 ? rawDeduct : 1,
      };
    }
  } catch {
    // Fallback to defaults
  }
  return {
    sellUnit: 'Unit',
    stockUnit: 'Unit',
    conversionRatio: 1,
    deductionPerSale: 1,
  };
}

export function parseProductImage(p: Pick<BusinessRecord, 'payload'>): string {
  try {
    const parsed = JSON.parse(p.payload || '{}') as { imageUrl?: unknown } | null;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const candidate = typeof parsed.imageUrl === 'string' ? parsed.imageUrl.trim() : '';
      return isSafeLogoSrc(candidate) ? candidate : '';
    }
  } catch {
    // Ignore invalid payload
  }
  return '';
}

export function stockDeductedForLine(l: SaleLine): number {
  const d = Number(l.deduction);
  return Number.isFinite(d) && d >= 0 ? d : Number(l.qty) || 0;
}

export function soldForProduct(rows: BusinessRecord[], productId: string): number {
  return sum(activeSales(rows), (s) =>
    sum(
      parseLines(s).filter((l) => l.id === productId),
      (l) => Number(l.qty)
    )
  );
}

export function stockDeductedForProduct(rows: BusinessRecord[], productId: string): number {
  return sum(activeSales(rows), (s) =>
    sum(
      parseLines(s).filter((l) => l.id === productId),
      (l) => stockDeductedForLine(l)
    )
  );
}

export function stockAdjustmentsForProduct(
  rows: BusinessRecord[],
  productId: string
): number {
  return sum(
    byKind(rows, 'stock_adjustment').filter((r) => !r.voided && r.ref_id === productId),
    (r) => Number(r.stock) || 0
  );
}

export function stockLeft(rows: BusinessRecord[], p: BusinessRecord): number {
  return (
    Number(p.stock) +
    restocksForProduct(rows, p.ref_id) +
    stockAdjustmentsForProduct(rows, p.ref_id) -
    stockDeductedForProduct(rows, p.ref_id)
  );
}

export function inventoryCost(rows: BusinessRecord[], p: BusinessRecord): number {
  return (
    Number(p.stock) * Number(p.buy) +
    sum(
      byKind(rows, 'restock').filter((r) => !r.voided && r.ref_id === p.ref_id),
      (r) => Number(r.amount)
    ) +
    sum(
      byKind(rows, 'stock_adjustment').filter((r) => !r.voided && r.ref_id === p.ref_id),
      (r) => (Number(r.amount) ? Number(r.amount) : (Number(r.stock) || 0) * (Number(r.buy) || 0))
    ) +
    sum(
      byKind(rows, 'batch').filter((b) => !b.voided),
      (b) =>
        sum(
          parseBatchOutputs(b).filter((x) => x.id === p.ref_id),
          (x) => Number(x.cost)
        )
    )
  );
}

export function inventoryValue(rows: BusinessRecord[], p: BusinessRecord): number {
  return Math.max(
    0,
    inventoryCost(rows, p) -
      sum(activeSales(rows), (s) =>
        sum(
          parseLines(s).filter((l) => l.id === p.ref_id),
          (l) => Number(l.qty) * Number(l.buy)
        )
      )
  );
}

export function currentUnitCost(rows: BusinessRecord[], p: BusinessRecord): number {
  const remaining = stockLeft(rows, p);
  return remaining > 0 ? inventoryValue(rows, p) / remaining : Number(p.buy) || 0;
}

export function batchResidual(b: BusinessRecord): number {
  return Math.max(
    0,
    Number(b.amount) -
      sum(parseBatchOutputs(b), (x) => Number(x.cost))
  );
}

export function saleTotal(s: BusinessRecord): number {
  return sum(parseLines(s), (l) => Number(l.qty) * Number(l.sell));
}

export function saleCost(s: BusinessRecord): number {
  return sum(parseLines(s), (l) => Number(l.qty) * Number(l.buy));
}

export function saleMonth(s: Pick<BusinessRecord, 'date'>): string {
  const d = new Date(s.date);
  return Number.isNaN(d.getTime())
    ? '0000-00'
    : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function saleNumber(rows: BusinessRecord[], s: BusinessRecord): string {
  if (/^Transaksi - \d{2,} - (0[1-9]|1[0-2]) - \d{4}$/.test(s.name || '')) {
    return s.name;
  }
  const month = saleMonth(s);
  const older = byKind(rows, 'sale')
    .filter(
      (x) =>
        saleMonth(x) === month &&
        !/^Transaksi - \d{2,} - (0[1-9]|1[0-2]) - \d{4}$/.test(x.name || '')
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.ref_id.localeCompare(b.ref_id));
  const idx = older.findIndex((x) => x.ref_id === s.ref_id);
  return `Transaksi - ${String((idx >= 0 ? idx : 0) + 1).padStart(2, '0')} - ${month.slice(
    5
  )} - ${month.slice(0, 4)}`;
}

export function customerPayments(rows: BusinessRecord[], s: BusinessRecord): BusinessRecord[] {
  return byKind(rows, 'customer_payment').filter((p) => p.ref_id === s.ref_id);
}

export function customerPaid(rows: BusinessRecord[], s: BusinessRecord): number {
  return Math.min(
    saleTotal(s),
    sum(customerPayments(rows, s), (p) => Number(p.amount))
  );
}

export function customerRemaining(rows: BusinessRecord[], s: BusinessRecord): number {
  return Math.max(0, saleTotal(s) - customerPaid(rows, s));
}

export function customerStatus(
  rows: BusinessRecord[],
  s: BusinessRecord
): 'VOID' | 'Lunas' | 'Sebagian' | 'Belum Lunas' {
  if (s.voided) return 'VOID';
  if (s.category !== 'Hutang') return 'Lunas';
  const rem = customerRemaining(rows, s);
  if (rem < 0.005) return 'Lunas';
  return customerPaid(rows, s) > 0 ? 'Sebagian' : 'Belum Lunas';
}

export function cashReceived(rows: BusinessRecord[], s: BusinessRecord): number {
  if (s.voided) return 0;
  return s.category === 'Hutang' ? customerPaid(rows, s) : saleTotal(s);
}

export function customerReceivable(rows: BusinessRecord[]): number {
  return sum(
    activeSales(rows).filter((s) => s.category === 'Hutang'),
    (s) => customerRemaining(rows, s)
  );
}

export function allDebts(rows: BusinessRecord[]): DebtItem[] {
  const manual = byKind(rows, 'debt').filter((r) => !r.voided);
  const tempo = [...byKind(rows, 'restock'), ...byKind(rows, 'batch')]
    .filter((r) => !r.voided && r.category === 'tempo')
    .map((r) => ({
      ...r,
      ref_id: r.__backendId || r.ref_id,
      name: r.detail || 'Supplier',
      detail: r.kind === 'batch' ? `Batch ${r.name}` : `${r.name} · ${r.stock} unit`,
      date: r.date,
    }));
  return [...manual, ...tempo];
}

export function debtPaid(rows: BusinessRecord[], debtRefId: string): number {
  return sum(
    byKind(rows, 'payment').filter((r) => !r.voided && r.ref_id === debtRefId),
    (r) => Number(r.amount)
  );
}

export function debtRemaining(rows: BusinessRecord[], d: DebtItem): number {
  return Math.max(0, Number(d.amount) - debtPaid(rows, d.ref_id));
}

export function stockSnapshot(
  rows: BusinessRecord[],
  p: BusinessRecord,
  from = '',
  to = ''
): StockSnapshot {
  const dated = (date: string) => {
    const d = dayKey(date);
    return (!from || d >= from) && (!to || d <= to);
  };
  const prior = (date: string) => Boolean(from && dayKey(date) < from);
  const opening = Number(p.stock) || 0;
  const receipts = (pred: (date: string) => boolean) =>
    sum(
      byKind(rows, 'restock').filter((r) => !r.voided && r.ref_id === p.ref_id && pred(r.date)),
      (r) => Number(r.stock) || 0
    ) +
    sum(
      byKind(rows, 'stock_adjustment').filter(
        (r) => !r.voided && r.ref_id === p.ref_id && pred(r.date)
      ),
      (r) => Number(r.stock) || 0
    ) +
    sum(
      byKind(rows, 'batch').filter((b) => !b.voided && pred(b.date)),
      (b) =>
        sum(
          parseBatchOutputs(b).filter((x) => x.id === p.ref_id),
          (x) => Number(x.qty)
        )
    );
  const salesList = activeSales(rows);
  let initial =
    opening +
    (from
      ? receipts(prior) -
        sum(
          salesList.filter((s) => prior(s.date)),
          (s) =>
            sum(
              parseLines(s).filter((l) => l.id === p.ref_id),
              (l) => stockDeductedForLine(l)
            )
        )
      : 0);
  if (from && p.date && dayKey(p.date) >= from) initial = 0;
  const added = receipts(dated) + (from && p.date && dated(p.date) ? opening : 0);
  const sales = sum(
    salesList.filter((s) => dated(s.date)),
    (s) =>
      sum(
        parseLines(s).filter((l) => l.id === p.ref_id),
        (l) => Number(l.qty) || 0
      )
  );
  const deducted = sum(
    salesList.filter((s) => dated(s.date)),
    (s) =>
      sum(
        parseLines(s).filter((l) => l.id === p.ref_id),
        (l) => stockDeductedForLine(l)
      )
  );
  return { initial, added, sales, current: initial + added - deducted };
}

export function calcMetrics(rows: BusinessRecord[]) {
  const sales = activeSales(rows);
  const revenue = sum(sales, (s) => cashReceived(rows, s));
  const hpp = sum(sales, saleCost);
  const expense = sum(
    byKind(rows, 'expense').filter((r) => !r.voided),
    (r) => Number(r.amount)
  );
  const capital = sum(
    byKind(rows, 'capital').filter((r) => !r.voided),
    (r) => Number(r.amount)
  );
  const cashStock =
    sum(
      byKind(rows, 'restock').filter((r) => !r.voided && r.category === 'tunai'),
      (r) => Number(r.amount)
    ) +
    sum(
      byKind(rows, 'batch').filter((r) => !r.voided && r.category === 'tunai'),
      (r) => Number(r.amount)
    );
  const payments = sum(
    byKind(rows, 'payment').filter((r) => !r.voided),
    (r) => Number(r.amount)
  );
  const activeProducts = byKind(rows, 'product');
  const activeProductIds = new Set(activeProducts.map((p) => p.ref_id));
  const deletedOpeningStock = sum(
    byKind(rows, 'deleted_product').filter((d) => !d.voided && !activeProductIds.has(d.ref_id)),
    (d) => parseDeletedProductMeta(d).openingValue
  );
  const openingStock =
    sum(activeProducts, (p) => Number(p.stock) * Number(p.buy)) + deletedOpeningStock;
  const debt = sum(allDebts(rows), (d) => debtRemaining(rows, d));
  const restockTotal =
    openingStock +
    sum(
      byKind(rows, 'restock').filter((r) => !r.voided),
      (r) => Number(r.amount)
    ) +
    sum(
      byKind(rows, 'batch').filter((r) => !r.voided),
      (r) => Number(r.amount)
    );
  const asset =
    sum(byKind(rows, 'product'), (p) => inventoryValue(rows, p)) +
    sum(
      byKind(rows, 'batch').filter((r) => !r.voided),
      batchResidual
    );

  return {
    revenue,
    hpp,
    expense,
    capital,
    cashStock,
    payments,
    openingStock,
    debt,
    asset,
    restockTotal,
    profit: revenue - hpp - expense,
    cash: capital + revenue - expense - cashStock - payments - openingStock,
  };
}

export function financeEvents(rows: BusinessRecord[]): FinanceEvent[] {
  const sales = activeSales(rows);
  const allSales = byKind(rows, 'sale');
  return [
    ...byKind(rows, 'capital').map((r) => ({
      date: r.date,
      name: r.name,
      type: 'Modal masuk',
      amount: +r.amount,
    })),
    ...sales
      .filter((r) => r.category !== 'Hutang')
      .map((r) => ({
        date: r.date,
        name: 'Penjualan · ' + saleNumber(rows, r),
        type: 'Penjualan',
        amount: saleTotal(r),
      })),
    ...byKind(rows, 'customer_payment')
      .filter((p) => sales.some((s) => s.ref_id === p.ref_id))
      .map((p) => {
        const matched = allSales.find((s) => s.ref_id === p.ref_id);
        return {
          date: p.date,
          name: `Cicilan customer · ${p.name} · ${
            matched ? saleNumber(rows, matched) : p.ref_id.slice(0, 8)
          }`,
          type: 'Pemasukan piutang',
          amount: +p.amount,
        };
      }),
    ...byKind(rows, 'expense').map((r) => ({
      date: r.date,
      name: r.name,
      type: 'Operasional',
      amount: -r.amount,
    })),
    ...byKind(rows, 'product')
      .filter((r) => r.stock * r.buy > 0)
      .map((r) => ({
        date: r.date,
        name: 'Stok awal · ' + r.name,
        type: 'Belanja stok',
        amount: -r.stock * r.buy,
      })),
    ...(() => {
      const activeIds = new Set(byKind(rows, 'product').map((p) => p.ref_id));
      return byKind(rows, 'deleted_product')
        .filter((d) => !d.voided && !activeIds.has(d.ref_id))
        .map((d) => ({ d, meta: parseDeletedProductMeta(d) }))
        .filter(({ meta }) => meta.openingValue > 0)
        .map(({ d, meta }) => ({
          date: meta.createdAt || d.date,
          name: 'Stok awal · ' + d.name + ' (produk dihapus)',
          type: 'Belanja stok',
          amount: -meta.openingValue,
        }));
    })(),
    ...byKind(rows, 'restock')
      .filter((r) => !r.voided && r.category === 'tunai')
      .map((r) => ({
        date: r.date,
        name: 'Restok · ' + r.name,
        type: 'Belanja stok',
        amount: -r.amount,
      })),
    ...byKind(rows, 'batch')
      .filter((r) => !r.voided && r.category === 'tunai')
      .map((r) => ({
        date: r.date,
        name: 'Bahan baku · ' + r.name,
        type: 'Belanja bahan baku',
        amount: -r.amount,
      })),
    ...byKind(rows, 'payment').map((r) => ({
      date: r.date,
      name: 'Cicilan · ' + r.name,
      type: 'Bayar hutang',
      amount: -r.amount,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
}

export function inPeriod(iso: string, mode: PeriodMode, value: string): boolean {
  const d = dayKey(iso);
  if (!d) return false;
  if (mode === 'day') return d === value;
  if (mode === 'month') return d.slice(0, 7) === value.slice(0, 7);
  if (mode === 'year') return d.slice(0, 4) === value.slice(0, 4);
  const start = new Date(value + 'T12:00:00');
  const weekday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - weekday);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const x = new Date(d + 'T12:00:00');
  return x >= start && x < end;
}

export function periodStats(rows: BusinessRecord[], mode: PeriodMode, value: string) {
  const sales = activeSales(rows);
  const ss = sales.filter((s) => inPeriod(s.date, mode, value));
  const ops = sum(
    byKind(rows, 'expense').filter((x) => !x.voided && inPeriod(x.date, mode, value)),
    (x) => +x.amount
  );
  const revenue =
    sum(ss, (s) => (s.category === 'Hutang' ? 0 : saleTotal(s))) +
    sum(
      byKind(rows, 'customer_payment').filter(
        (p) => inPeriod(p.date, mode, value) && sales.some((s) => s.ref_id === p.ref_id)
      ),
      (p) => Number(p.amount)
    );
  return {
    ss,
    qty: sum(ss, (s) => sum(parseLines(s), (l) => Number(l.qty))),
    revenue,
    cost: sum(ss, saleCost),
    ops,
  };
}

export function reportStockRange(mode: PeriodMode, value: string): [string, string] {
  if (mode === 'day') return [value, value];
  if (mode === 'month') return [value.slice(0, 7) + '-01', value.slice(0, 7) + '-31'];
  if (mode === 'year') return [value.slice(0, 4) + '-01-01', value.slice(0, 4) + '-12-31'];
  const start = new Date(value + 'T12:00:00');
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return [dayKey(start), dayKey(end)];
}

export function historyRange(period: HistoryPeriodMode, from: string, to: string): [string, string] {
  const anchor = dayKey(new Date());
  if (period === 'all') return ['', ''];
  if (period === 'custom') return [from, to];
  const start = new Date((from || anchor) + 'T12:00:00');
  let end = new Date(start);
  if (period === 'week') {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    end = new Date(start);
    end.setDate(end.getDate() + 6);
  } else if (period === 'month') {
    start.setDate(1);
    end = new Date(start.getFullYear(), start.getMonth() + 1, 0, 12);
  } else if (period === 'year') {
    start.setMonth(0, 1);
    end = new Date(start.getFullYear(), 11, 31, 12);
  }
  return [dayKey(start), dayKey(end)];
}

export function filteredHistory(rows: BusinessRecord[], filters: HistoryFilters): BusinessRecord[] {
  const [from, to] = historyRange(filters.period, filters.from, filters.to);
  const q = filters.search.toLowerCase().trim();
  return byKind(rows, 'sale')
    .filter((s) => {
      const d = dayKey(s.date);
      return (
        (!from || d >= from) &&
        (!to || d <= to) &&
        (!filters.method || s.category === filters.method) &&
        (!filters.status || (filters.status === 'void' ? s.voided : !s.voided)) &&
        (!filters.debtStatus ||
          (s.category === 'Hutang' &&
            !s.voided &&
            customerStatus(rows, s) === filters.debtStatus)) &&
        (!q ||
          [saleNumber(rows, s), s.detail, ...parseLines(s).map((l) => l.name)]
            .join(' ')
            .toLowerCase()
            .includes(q))
      );
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function historySummary(rows: BusinessRecord[], ss: BusinessRecord[]) {
  const active = ss.filter((s) => !s.voided);
  const dates = new Set(active.map((s) => dayKey(s.date)));
  const ops = sum(
    byKind(rows, 'expense').filter((x) => !x.voided && dates.has(dayKey(x.date))),
    (x) => Number(x.amount)
  );
  return {
    count: active.length,
    qty: sum(active, (s) => sum(parseLines(s), (l) => Number(l.qty))),
    revenue: sum(active, (s) => cashReceived(rows, s)),
    receivable: sum(
      active.filter((s) => s.category === 'Hutang'),
      (s) => customerRemaining(rows, s)
    ),
    cost: sum(active, saleCost),
    profit: sum(active, (s) => saleTotal(s) - saleCost(s)) - ops,
  };
}

export function customerGroupRows(rows: BusinessRecord[]): CustomerGroupRow[] {
  const groups = new Map<string, { name: string; sales: BusinessRecord[] }>();
  activeSales(rows)
    .filter((s) => s.category === 'Hutang')
    .forEach((s) => {
      const key = s.detail.trim().toLocaleLowerCase('id-ID');
      if (!groups.has(key)) {
        groups.set(key, { name: s.detail, sales: [] });
      }
      groups.get(key)!.sales.push(s);
    });
  return [...groups.values()]
    .sort((a, b) => a.name.localeCompare(b.name, 'id'))
    .map((g) => {
      const pays = g.sales
        .flatMap((s) =>
          customerPayments(rows, s).map((p) => ({ ...p, sale: saleNumber(rows, s) }))
        )
        .sort((a, b) => a.date.localeCompare(b.date));
      return {
        name: g.name,
        count: g.sales.length,
        total: sum(g.sales, saleTotal),
        paid: sum(g.sales, (s) => customerPaid(rows, s)),
        remaining: sum(g.sales, (s) => customerRemaining(rows, s)),
        history: pays
          .map(
            (p) =>
              `${fmtDate(p.date)} · ${p.sale} · ${money(p.amount)}${
                p.detail ? ' · ' + p.detail : ''
              }`
          )
          .join('; '),
      };
    });
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  textarea.remove();
  return ok;
}

export function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export interface ExportDocumentData {
  title: string;
  filters: string;
  metrics?: [string, number][];
  headers: string[];
  data: (string | number)[][];
  stockHeaders?: string[];
  stocks?: (string | number)[][];
}

export function spreadsheetXML(doc: ExportDocumentData): string {
  const xml = (s: unknown) => esc(s).replace(/&#39;/g, '&apos;');
  const sheet = (name: string, headers: string[], data: (string | number)[][]) =>
    `<Worksheet ss:Name="${xml(name)}"><Table>${[headers, ...data]
      .map(
        (row, i) =>
          `<Row>${row
            .map(
              (v) =>
                `<Cell${i === 0 ? ' ss:StyleID="header"' : ''}><Data ss:Type="${
                  typeof v === 'number' ? 'Number' : 'String'
                }">${xml(v ?? '')}</Data></Cell>`
            )
            .join('')}</Row>`
      )
      .join('')}</Table></Worksheet>`;

  let sheets = doc.metrics ? sheet('Ringkasan', ['Keterangan', 'Nilai (Rp)'], doc.metrics) : '';
  sheets += sheet('Transaksi', doc.headers, doc.data);
  if (doc.stocks && doc.stockHeaders) {
    sheets += sheet('Stok Produk', doc.stockHeaders, doc.stocks);
  }
  sheets += sheet(
    'Informasi',
    ['Keterangan', 'Nilai'],
    [
      ['Judul', doc.title],
      ['Periode dan filter', doc.filters],
      ['Dibuat', new Date().toLocaleString('id-ID')],
    ]
  );

  return `<?xml version="1.0" encoding="UTF-8"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="header"><Font ss:Bold="1"/><Interior ss:Color="#DCE7F4" ss:Pattern="Solid"/></Style></Styles>${sheets}</Workbook>`;
}

export function printableDocumentHTML(doc: ExportDocumentData): string {
  const stamp = new Date().toLocaleString('id-ID', {
    dateStyle: 'full',
    timeStyle: 'short',
  });
  const renderTable = (headers: string[], data: (string | number)[][]) =>
    `<table><thead><tr>${headers.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${data
      .map(
        (row) =>
          `<tr>${row
            .map((v) => `<td>${esc(typeof v === 'number' ? money(v) : v ?? '')}</td>`)
            .join('')}</tr>`
      )
      .join('')}</tbody></table>`;

  return `<h2>${esc(doc.title)} — Kura Flow-In</h2><p>${esc(doc.filters)}<br>Dibuat: ${esc(
    stamp
  )}</p>${
    doc.metrics
      ? `<h3>Ringkasan keuangan</h3>${renderTable(['Keterangan', 'Nilai'], doc.metrics)}`
      : ''
  }<h3>Rincian transaksi</h3>${renderTable(doc.headers, doc.data)}${
    doc.stocks && doc.stockHeaders
      ? `<h3>Rincian produk dan stok</h3>${renderTable(doc.stockHeaders, doc.stocks)}`
      : ''
  }<p>Transaksi Void tidak dimasukkan dalam perhitungan. Nilai uang dalam Rupiah Indonesia.</p>`;
}

export type StoreReceiptBrand = Partial<
  Pick<UserProfile, 'businessName' | 'logoUrl' | 'address' | 'phoneNumber'>
> | null;

export function isSafeLogoSrc(src?: string | null): boolean {
  if (!src || src.length > 200000) return false;
  return (
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(src) ||
    /^https:\/\/[^\s]+$/.test(src)
  );
}

export async function compressLogoImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar yang valid (PNG, JPG, WebP, atau GIF).');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca gambar logo.'));
      el.src = objectUrl;
    });
    const maxDim = 240;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round((img.width || maxDim) * scale));
    const height = Math.max(1, Math.round((img.height || maxDim) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Browser tidak mendukung pemrosesan gambar.');
    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL('image/webp', 0.86);
    if (!dataUrl.startsWith('data:image/webp') || dataUrl.length > 150000) {
      dataUrl = canvas.toDataURL('image/png');
    }
    if (dataUrl.length > 150000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    }
    if (!isSafeLogoSrc(dataUrl)) {
      throw new Error('Ukuran gambar terlalu besar setelah dikompresi.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function compressProductImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar produk yang valid (PNG, JPG, WebP, atau GIF).');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca foto produk.'));
      el.src = objectUrl;
    });
    const maxDim = 200;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round((img.width || maxDim) * scale));
    const height = Math.max(1, Math.round((img.height || maxDim) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Browser tidak mendukung pemrosesan gambar.');
    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL('image/webp', 0.8);
    if (!dataUrl.startsWith('data:image/webp') || dataUrl.length > 90000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    }
    if (dataUrl.length > 120000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.62);
    }
    if (!isSafeLogoSrc(dataUrl) || dataUrl.length > 120000) {
      throw new Error('Ukuran foto produk terlalu besar setelah dikompresi.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function receiptBrandHeaderHTML(store: StoreReceiptBrand | undefined, subtitle: string): string {
  const storeName = store?.businessName?.trim() || 'Kura Flow-In';
  const initials =
    storeName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'KF';
  const logoHtml = isSafeLogoSrc(store?.logoUrl)
    ? `<div class="receipt-logo-wrap"><img src="${esc(store!.logoUrl)}" alt="${esc(storeName)}" class="receipt-logo" /></div>`
    : `<div class="receipt-logo-wrap"><div class="receipt-logo-monogram" aria-hidden="true">${esc(initials)}</div></div>`;
  const contactParts = [
    store?.address?.trim() ? esc(store.address.trim()) : '',
    store?.phoneNumber?.trim() ? `Telp: ${esc(store.phoneNumber.trim())}` : '',
  ].filter(Boolean);
  return `${logoHtml}<h2 class="receipt-store-title">${esc(storeName)}</h2><p class="receipt-subtitle">${esc(subtitle)}${
    contactParts.length ? `<br>${contactParts.join(' · ')}` : ''
  }</p>`;
}

export function receiptPrintHTML(
  rows: BusinessRecord[],
  s: BusinessRecord,
  store?: StoreReceiptBrand
): string {
  const total = saleTotal(s);
  const paid = Number(s.paid) || 0;
  const itemLines = parseLines(s);
  const pays = customerPayments(rows, s);
  return `${receiptBrandHeaderHTML(store, 'Struk Penjualan')}<p>No. ${esc(
    saleNumber(rows, s)
  )}<br>${fmtDateTime(s.date)}<br>Status: ${customerStatus(rows, s)}</p><div>${itemLines
    .map(
      (l) =>
        `<div class="print-ledger-line"><span>${esc(l.name)} × ${Number(
          l.qty
        )}<br><small>${money(l.sell)} / unit</small></span><b>${money(
          l.qty * l.sell
        )}</b></div>`
    )
    .join('')}<div class="print-ledger-line"><strong>Total item</strong><b>${sum(
    itemLines,
    (l) => Number(l.qty)
  )}</b></div><div class="print-ledger-line print-ledger-total"><strong>TOTAL</strong><b class="receipt-total-amount">${money(
    total
  )}</b></div><div class="print-ledger-line"><span>Metode pembayaran</span><b>${esc(
    s.category || 'Tunai'
  )}</b></div>${
    s.category === 'Hutang'
      ? `<div class="print-ledger-line"><span>Nama pihak berhutang</span><b>${esc(
          s.detail
        )}</b></div>`
      : ''
  }<div class="print-ledger-line"><span>Sudah dibayar</span><b>${money(
    s.category === 'Hutang' ? customerPaid(rows, s) : paid
  )}</b></div>${
    s.category === 'Hutang'
      ? `<div class="print-ledger-line"><span>Sisa hutang</span><b>${money(
          customerRemaining(rows, s)
        )}</b></div>${pays
          .map(
            (p) =>
              `<div class="print-ledger-line"><span>Cicilan ${fmtDate(p.date)} · ${esc(
                p.detail
              )}</span><b>${money(p.amount)}</b></div>`
          )
          .join('')}`
      : ''
  }${
    s.category === 'Tunai'
      ? `<div class="print-ledger-line"><span>Kembalian</span><b>${money(
          Math.max(0, paid - total)
        )}</b></div>`
      : ''
  }</div>`;
}

export function paymentReceiptPrintHTML(
  rows: BusinessRecord[],
  s: BusinessRecord,
  p: BusinessRecord,
  store?: StoreReceiptBrand
): string {
  return `${receiptBrandHeaderHTML(store, 'Bukti Pembayaran Hutang')}<p>No. transaksi: ${esc(
    saleNumber(rows, s)
  )}<br>Customer: ${esc(s.detail)}<br>Tanggal bayar: ${fmtDateTime(
    p.date
  )}</p><div><div class="print-ledger-line"><span>Total hutang</span><b>${money(
    saleTotal(s)
  )}</b></div><div class="print-ledger-line"><span>Pembayaran ini</span><b>${money(
    p.amount
  )}</b></div><div class="print-ledger-line"><span>Total sudah dibayar</span><b>${money(
    customerPaid(rows, s)
  )}</b></div><div class="print-ledger-line"><span>Sisa hutang</span><b>${money(
    customerRemaining(rows, s)
  )}</b></div><div class="print-ledger-line"><span>Status</span><b>${customerStatus(
    rows,
    s
  )}</b></div><div class="print-ledger-line"><span>Metode</span><b>${esc(
    p.category || 'Tunai'
  )}</b></div><div class="print-ledger-line"><span>Catatan</span><b>${esc(
    p.detail || '—'
  )}</b></div></div>`;
}

export function normalizeWhatsappNumber(input: string): string {
  const digits = String(input || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return '62' + digits.slice(1);
  }
  return digits;
}

export function isValidWhatsappNumber(input: string): boolean {
  const normalized = normalizeWhatsappNumber(input);
  return /^[0-9]{8,18}$/.test(normalized);
}

export function buildDailyWhatsappReportText(
  rows: BusinessRecord[],
  businessName: string,
  dateKeyStr: string = dayKey(nowIso())
): string {
  const stats = periodStats(rows, 'day', dateKeyStr);
  const overall = calcMetrics(rows);
  const receivable = customerReceivable(rows);
  const netProfit = stats.revenue - stats.cost - stats.ops;
  const grossProfit = stats.revenue - stats.cost;

  const restockToday =
    sum(
      byKind(rows, 'restock').filter((x) => !x.voided && inPeriod(x.date, 'day', dateKeyStr)),
      (x) => Number(x.amount)
    ) +
    sum(
      byKind(rows, 'batch').filter((x) => !x.voided && inPeriod(x.date, 'day', dateKeyStr)),
      (x) => Number(x.amount)
    );

  const productSalesMap: Record<string, { name: string; qty: number; total: number }> = {};
  stats.ss.forEach((s) => {
    parseLines(s).forEach((l) => {
      if (!productSalesMap[l.id]) {
        productSalesMap[l.id] = { name: l.name, qty: 0, total: 0 };
      }
      productSalesMap[l.id].qty += Number(l.qty);
      productSalesMap[l.id].total += Number(l.qty) * Number(l.sell);
    });
  });
  const topDaily = Object.values(productSalesMap)
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 3);

  const lowStocks = byKind(rows, 'product')
    .map((p) => ({ name: p.name, left: stockLeft(rows, p) }))
    .filter((x) => x.left < 5)
    .sort((a, b) => a.left - b.left)
    .slice(0, 5);

  const dateLabel = new Date(dateKeyStr + 'T12:00:00').toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const lines: string[] = [
    `*LAPORAN KEUANGAN HARIAN*`,
    `Usaha: *${businessName || 'Kura Flow-In'}*`,
    `Tanggal: ${dateLabel}`,
    ``,
    `*Ringkasan Hari Ini*`,
    `• Transaksi Aktif: ${stats.ss.length}`,
    `• Produk Terjual: ${units(stats.qty)} unit`,
    `• Omzet / Pemasukan: ${money(stats.revenue)}`,
    `• HPP Terjual: ${money(stats.cost)}`,
    `• Laba Kotor: ${money(grossProfit)}`,
    `• Biaya Operasional: ${money(stats.ops)}`,
    `• *Laba Bersih: ${money(netProfit)}*`,
    `• Belanja Stok / Batch: ${money(restockToday)}`,
    ``,
    `*Posisi Saldo Saat Ini*`,
    `• Saldo Kas: ${money(overall.cash)}`,
    `• Nilai Persediaan: ${money(overall.asset)}`,
    `• Piutang Customer: ${money(receivable)}`,
    `• Hutang Supplier: ${money(overall.debt)}`,
  ];

  if (topDaily.length > 0) {
    lines.push(``);
    lines.push(`*Produk Terlaris Hari Ini*`);
    topDaily.forEach((tp, idx) => {
      lines.push(`${idx + 1}. ${tp.name} (${units(tp.qty)} unit · ${money(tp.total)})`);
    });
  }

  if (lowStocks.length > 0) {
    lines.push(``);
    lines.push(`*Peringatan Stok Menipis (< 5 unit)*`);
    lowStocks.forEach((ls) => {
      lines.push(`• ${ls.name}: sisa ${units(ls.left)} unit`);
    });
  }

  lines.push(``);
  lines.push(`_Laporan otomatis pukul 22.00 · Kura Flow-In_`);

  return lines.join('\n').slice(0, 1950);
}


export interface ProductVelocityItem {
  product: BusinessRecord;
  soldQty: number;
  revenue: number;
  currentStock: number;
  stockValue: number;
  sellUnit: string;
}

export function productSalesVelocity(
  rows: BusinessRecord[],
  salesSubset?: BusinessRecord[]
): {
  fastMoving: ProductVelocityItem[];
  slowMoving: ProductVelocityItem[];
  all: ProductVelocityItem[];
} {
  const products = byKind(rows, 'product');
  const sales = salesSubset ?? activeSales(rows);

  const qtyById = new Map<string, number>();
  const revById = new Map<string, number>();

  for (const s of sales) {
    if (s.voided) continue;
    for (const line of parseLines(s)) {
      const q = Number(line.qty) || 0;
      const rev = q * (Number(line.sell) || 0);
      qtyById.set(line.id, (qtyById.get(line.id) || 0) + q);
      revById.set(line.id, (revById.get(line.id) || 0) + rev);
    }
  }

  const all: ProductVelocityItem[] = products.map((p) => {
    const uom = parseProductUom(p);
    return {
      product: p,
      soldQty: qtyById.get(p.ref_id) || 0,
      revenue: revById.get(p.ref_id) || 0,
      currentStock: stockLeft(rows, p),
      stockValue: inventoryValue(rows, p),
      sellUnit: uom.sellUnit || 'unit',
    };
  });

  const fastMoving = all
    .filter((item) => item.soldQty > 0)
    .sort((a, b) => b.soldQty - a.soldQty || b.revenue - a.revenue);

  const topIds = new Set(fastMoving.slice(0, 3).map((x) => x.product.ref_id));
  const slowCandidates =
    all.length > 3 ? all.filter((item) => !topIds.has(item.product.ref_id)) : all.slice();

  const slowMoving = slowCandidates.sort(
    (a, b) => a.soldQty - b.soldQty || b.currentStock - a.currentStock
  );

  return { fastMoving, slowMoving, all };
}

export function toTitleCase(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/(^|[\s/(\-])([a-z\u00C0-\u024F])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}
