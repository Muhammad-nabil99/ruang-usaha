export type RecordKind =
  | 'product'
  | 'restock'
  | 'batch'
  | 'sale'
  | 'sale_sequence'
  | 'customer_payment'
  | 'payment'
  | 'debt'
  | 'expense'
  | 'capital'
  | 'stock_adjustment'
  | 'deleted_product';

export interface BusinessRecord {
  __backendId?: string;
  kind: RecordKind | string;
  ref_id: string;
  name: string;
  category: string;
  buy: number;
  sell: number;
  stock: number;
  amount: number;
  paid: number;
  date: string;
  due: string;
  detail: string;
  payload: string;
  voided: boolean;
}

export interface SaleLine {
  id: string;
  name: string;
  qty: number;
  buy: number;
  sell: number;
  unit?: string;
  deduction?: number;
}

export interface ProductUom {
  sellUnit: string;
  stockUnit: string;
  conversionRatio: number;
  deductionPerSale: number;
}

export interface BatchOutput {
  id: string;
  name?: string;
  qty: number;
  cost: number;
}

export interface RestockPayload {
  reference?: string;
  before?: number;
  after?: number;
  note?: string;
  oldBuy?: number;
  newBuy?: number | null;
  oldSell?: number;
  newSell?: number | null;
  stockUnit?: string;
  inputQty?: number;
  conversionRatio?: number;
}

export interface DeletedProductMeta {
  createdAt?: string;
  deletedAt?: string;
  initialStock: number;
  openingValue: number;
  restockCount: number;
  restockQty: number;
  restockAmount: number;
  adjustCount: number;
  adjustDelta: number;
  batchQty: number;
  soldQty: number;
  remainingStock: number;
  remainingValue: number;
  sellUnit: string;
  stockUnit: string;
  reason?: string;
  imageUrl?: string;
}

export type PageId =
  | 'dashboard'
  | 'products'
  | 'pos'
  | 'history'
  | 'finance'
  | 'reports'
  | 'debts'
  | 'data'
  | 'profile'
  | 'superadmin';

export type PeriodMode = 'day' | 'week' | 'month' | 'year';
export type HistoryPeriodMode = 'all' | 'day' | 'week' | 'month' | 'year' | 'custom';

export interface StockSnapshot {
  initial: number;
  added: number;
  sales: number;
  current: number;
}

export interface FinanceEvent {
  date: string;
  name: string;
  type: string;
  amount: number;
}

export interface DebtItem extends BusinessRecord {
  ref_id: string;
}

export interface CustomerGroupRow {
  name: string;
  count: number;
  total: number;
  paid: number;
  remaining: number;
  history: string;
}

export interface HistoryFilters {
  search: string;
  period: HistoryPeriodMode;
  from: string;
  to: string;
  method: string;
  status: '' | 'active' | 'void';
  debtStatus: '' | 'Belum Lunas' | 'Sebagian' | 'Lunas';
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  businessName: string;
  phoneNumber: string;
  address: string;
  socialMedia: string;
  logoUrl?: string;
  whatsappNumber: string;
  waDailyReportEnabled: boolean;
  waReportTime: string;
  waLastSentDate: string;
}

export interface WaReportLog {
  id: string;
  ownerId: string;
  reportDate: string;
  phone: string;
  status: 'sent' | 'pending_gateway' | 'failed';
  provider: string;
  triggerMode: 'auto_2200' | 'manual_test';
  summaryText: string;
  errorMessage: string;
  createdAt: string;
}

export interface AdminRole {
  uid: string;
  email: string;
  role: 'super_admin';
  grantedBy: string;
  createdAt: string;
}

export interface AdminUserOverview {
  profile: UserProfile;
  records: BusinessRecord[];
  waLogsCount: number;
}

