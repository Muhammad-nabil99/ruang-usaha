import type { BusinessRecord, UserProfile } from '../types';

export type OfflineOpType =
  | 'create'
  | 'update'
  | 'delete'
  | 'profile_update'
  | 'restore'
  | 'reset';

export interface OfflinePendingOp {
  id: string;
  type: OfflineOpType;
  createdAt: string;
  docId?: string;
  record?: BusinessRecord | Omit<BusinessRecord, '__backendId'>;
  backendId?: string;
  profileUpdates?: Partial<UserProfile>;
  records?: Partial<BusinessRecord>[];
  summaryLabel: string;
  kind?: string;
  amount?: number;
}

export interface OfflineSyncRecapItem {
  label: string;
  kind: string;
  amount: number;
  createdAt: string;
}

export interface OfflineSyncRecap {
  id: string;
  syncedAt: string;
  totalOps: number;
  salesCount: number;
  salesAmount: number;
  otherCount: number;
  items: OfflineSyncRecapItem[];
}

const IDB_NAME = 'ruang_usaha_offline_db';
const IDB_STORE = 'kv_store';
const IDB_VERSION = 1;

function profileKey(uid: string): string {
  return `ru_offline_profile_${uid}`;
}
function recordsKey(uid: string): string {
  return `ru_offline_records_${uid}`;
}
function adminKey(uid: string): string {
  return `ru_offline_admin_${uid}`;
}
function queueKey(uid: string): string {
  return `ru_offline_queue_${uid}`;
}
function recapsKey(uid: string): string {
  return `ru_offline_recaps_${uid}`;
}

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // Ignore IDB write error
  } finally {
    db.close();
  }
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openOfflineDb();
  if (!db) return null;
  try {
    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  } finally {
    db.close();
  }
}

function lsGet<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function lsSet(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota overflow; IndexedDB mirror handles large data
  }
}

export function loadCachedProfileSync(uid: string): UserProfile | null {
  return lsGet<UserProfile>(profileKey(uid));
}

export async function loadCachedProfile(uid: string): Promise<UserProfile | null> {
  const fromLs = lsGet<UserProfile>(profileKey(uid));
  if (fromLs) return fromLs;
  return idbGet<UserProfile>(profileKey(uid));
}

export function saveCachedProfile(uid: string, profile: UserProfile): void {
  lsSet(profileKey(uid), profile);
  void idbSet(profileKey(uid), profile);
}

export function loadCachedRecordsSync(uid: string): BusinessRecord[] {
  return lsGet<BusinessRecord[]>(recordsKey(uid)) || [];
}

export async function loadCachedRecords(uid: string): Promise<BusinessRecord[]> {
  const fromIdb = await idbGet<BusinessRecord[]>(recordsKey(uid));
  if (Array.isArray(fromIdb) && fromIdb.length > 0) return fromIdb;
  return lsGet<BusinessRecord[]>(recordsKey(uid)) || [];
}

export function saveCachedRecords(uid: string, records: BusinessRecord[]): void {
  lsSet(recordsKey(uid), records);
  void idbSet(recordsKey(uid), records);
}

export function loadCachedIsAdminSync(uid: string): boolean {
  return Boolean(lsGet<boolean>(adminKey(uid)));
}

export function saveCachedIsAdmin(uid: string, isAdmin: boolean): void {
  lsSet(adminKey(uid), isAdmin);
  void idbSet(adminKey(uid), isAdmin);
}

export function loadPendingQueueSync(uid: string): OfflinePendingOp[] {
  const data = lsGet<OfflinePendingOp[]>(queueKey(uid));
  return Array.isArray(data) ? data : [];
}

export async function loadPendingQueue(uid: string): Promise<OfflinePendingOp[]> {
  const fromIdb = await idbGet<OfflinePendingOp[]>(queueKey(uid));
  if (Array.isArray(fromIdb)) {
    const fromLs = loadPendingQueueSync(uid);
    if (fromLs.length > fromIdb.length) return fromLs;
    return fromIdb;
  }
  return loadPendingQueueSync(uid);
}

export function savePendingQueue(uid: string, queue: OfflinePendingOp[]): void {
  lsSet(queueKey(uid), queue);
  void idbSet(queueKey(uid), queue);
}

export function enqueuePendingOp(uid: string, op: OfflinePendingOp): OfflinePendingOp[] {
  const current = loadPendingQueueSync(uid);
  const next = [...current, op];
  savePendingQueue(uid, next);
  return next;
}

export function loadSyncRecapsSync(uid: string): OfflineSyncRecap[] {
  const data = lsGet<OfflineSyncRecap[]>(recapsKey(uid));
  return Array.isArray(data) ? data : [];
}

export async function loadSyncRecaps(uid: string): Promise<OfflineSyncRecap[]> {
  const fromIdb = await idbGet<OfflineSyncRecap[]>(recapsKey(uid));
  if (Array.isArray(fromIdb) && fromIdb.length > 0) return fromIdb;
  return loadSyncRecapsSync(uid);
}

export function appendSyncRecap(uid: string, recap: OfflineSyncRecap): OfflineSyncRecap[] {
  const current = loadSyncRecapsSync(uid);
  const next = [recap, ...current].slice(0, 25);
  lsSet(recapsKey(uid), next);
  void idbSet(recapsKey(uid), next);
  return next;
}

export function applyPendingOpsToRecords(
  baseRecords: BusinessRecord[],
  queue: OfflinePendingOp[]
): BusinessRecord[] {
  if (!queue.length) return baseRecords;
  let rows = [...baseRecords];

  for (const op of queue) {
    if (op.type === 'reset') {
      rows = [];
      continue;
    }

    if (op.type === 'create' && op.record && op.docId) {
      const exists = rows.some((r) => r.__backendId === op.docId);
      if (!exists) {
        rows.push({
          ...(op.record as Omit<BusinessRecord, '__backendId'>),
          __backendId: op.docId,
        });
      }
      continue;
    }

    if (op.type === 'update' && op.record) {
      const rec = op.record as BusinessRecord;
      const idx = rows.findIndex(
        (r) =>
          (rec.__backendId && r.__backendId === rec.__backendId) ||
          (r.ref_id === rec.ref_id && r.kind === rec.kind)
      );
      if (idx !== -1) {
        rows[idx] = { ...rows[idx], ...rec };
      }
      continue;
    }

    if (op.type === 'delete' && op.backendId) {
      rows = rows.filter((r) => r.__backendId !== op.backendId);
      continue;
    }

    if (op.type === 'restore' && Array.isArray(op.records)) {
      const existingKeys = new Set(rows.map((r) => `${r.ref_id}|${r.kind}`));
      for (const item of op.records) {
        if (
          item &&
          typeof item.ref_id === 'string' &&
          typeof item.kind === 'string' &&
          !existingKeys.has(`${item.ref_id}|${item.kind}`)
        ) {
          existingKeys.add(`${item.ref_id}|${item.kind}`);
          rows.push({
            __backendId: crypto.randomUUID(),
            kind: item.kind,
            ref_id: item.ref_id,
            name: String(item.name || ''),
            category: String(item.category || ''),
            buy: Number(item.buy) || 0,
            sell: Number(item.sell) || 0,
            stock: Number(item.stock) || 0,
            amount: Number(item.amount) || 0,
            paid: Number(item.paid) || 0,
            date: String(item.date || ''),
            due: String(item.due || ''),
            detail: String(item.detail || ''),
            payload: String(item.payload || ''),
            voided: Boolean(item.voided),
          });
        }
      }
    }
  }

  return rows;
}

export function describeRecordOp(
  opType: 'create' | 'update' | 'delete',
  record?: Partial<BusinessRecord>
): { summaryLabel: string; kind: string; amount: number } {
  const kind = String(record?.kind || 'record');
  const name = String(record?.name || 'Catatan');
  const amount = Number(record?.amount) || 0;

  if (opType === 'delete') {
    return {
      summaryLabel: `Hapus ${kind}: ${name}`,
      kind,
      amount,
    };
  }

  if (opType === 'update') {
    if (record?.voided) {
      return {
        summaryLabel: `Void ${name}`,
        kind,
        amount,
      };
    }
    if (kind === 'sale_sequence') {
      return {
        summaryLabel: `Nomor urut transaksi (${name})`,
        kind,
        amount: 0,
      };
    }
    return {
      summaryLabel: `Ubah ${kind}: ${name}`,
      kind,
      amount,
    };
  }

  switch (kind) {
    case 'sale':
      return {
        summaryLabel: `Penjualan Kasir: ${name}${record?.category ? ` (${record.category})` : ''}`,
        kind,
        amount,
      };
    case 'product':
      return {
        summaryLabel: `Produk Baru: ${name}`,
        kind,
        amount: Number(record?.sell) || 0,
      };
    case 'restock':
      return {
        summaryLabel: `Restok Barang: ${name}`,
        kind,
        amount,
      };
    case 'batch':
      return {
        summaryLabel: `Produksi Batch: ${name}`,
        kind,
        amount,
      };
    case 'customer_payment':
      return {
        summaryLabel: `Cicilan Piutang: ${name}`,
        kind,
        amount,
      };
    case 'payment':
      return {
        summaryLabel: `Bayar Hutang Supplier: ${name}`,
        kind,
        amount,
      };
    case 'debt':
      return {
        summaryLabel: `Hutang Belanja: ${name}`,
        kind,
        amount,
      };
    case 'expense':
      return {
        summaryLabel: `Pengeluaran: ${name}`,
        kind,
        amount,
      };
    case 'capital':
      return {
        summaryLabel: `Tambah Modal: ${name}`,
        kind,
        amount,
      };
    case 'stock_adjustment':
      return {
        summaryLabel: `Penyesuaian Stok: ${name}`,
        kind,
        amount: 0,
      };
    case 'deleted_product':
      return {
        summaryLabel: `Catatan Produk Dihapus: ${name}`,
        kind,
        amount: 0,
      };
    case 'sale_sequence':
      return {
        summaryLabel: `Nomor urut transaksi (${name})`,
        kind,
        amount: 0,
      };
    default:
      return {
        summaryLabel: `${kind}: ${name}`,
        kind,
        amount,
      };
  }
}

export function isNetworkOrOfflineError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  if (
    msg.includes('permission') ||
    msg.includes('insufficient permissions') ||
    msg.includes('invalid-argument')
  ) {
    return false;
  }
  return (
    msg.includes('offline') ||
    msg.includes('unavailable') ||
    msg.includes('network') ||
    msg.includes('failed to get document') ||
    msg.includes('client is offline') ||
    msg.includes('timeout') ||
    msg.includes('deadline-exceeded')
  );
}
