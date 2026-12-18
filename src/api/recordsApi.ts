import { supabase } from '../lib/supabaseClient';
import { handleDbError, OperationType, type AppUser } from '../lib/supabaseAuth';
import type {
  AdminRole,
  AdminUserOverview,
  BusinessRecord,
  RecordKind,
  UserProfile,
  WaReportLog,
} from '../types';
import { normalizeWhatsappNumber } from '../utils/ledger';
import {
  isNetworkOrOfflineError,
  loadCachedIsAdminSync,
  loadCachedProfile,
  saveCachedIsAdmin,
  saveCachedProfile,
} from '../utils/offlineStore';

type Unsubscribe = () => void;
type DbRow = Record<string, unknown>;

const ALLOWED_KINDS = new Set<string>([
  'product',
  'restock',
  'batch',
  'sale',
  'sale_sequence',
  'customer_payment',
  'payment',
  'debt',
  'expense',
  'capital',
  'stock_adjustment',
  'deleted_product',
]);

const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const WA_TIME_PATTERN = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const SAFE_DATA_IMAGE_PATTERN = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const SAFE_HTTPS_URL_PATTERN = /^https:\/\/[^\s]+$/;

export const SUPER_ADMIN_EMAIL = 'infodikbudsultra@gmail.com';

function sanitizeId(value: unknown, fallback?: string): string {
  const s = typeof value === 'string' ? value.trim() : '';
  if (ID_PATTERN.test(s)) return s;
  if (fallback && ID_PATTERN.test(fallback)) return fallback;
  return crypto.randomUUID();
}

function clampStr(value: unknown, maxLen: number): string {
  return String(value ?? '').slice(0, maxLen);
}

function safeNum(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function sanitizeLogoUrl(value: unknown): string {
  const s = typeof value === 'string' ? value.trim() : '';
  if (!s || s.length > 200000) return '';
  if (SAFE_DATA_IMAGE_PATTERN.test(s) || SAFE_HTTPS_URL_PATTERN.test(s)) return s;
  return '';
}

function sanitizePlainValue(v: unknown): string | number | boolean | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'string') return v.slice(0, 200);
  return String(v).slice(0, 200);
}

function sanitizeMap(
  obj: Record<string, unknown>,
  maxKeys = 20
): Record<string, string | number | boolean | null> {
  const result: Record<string, string | number | boolean | null> = {};
  const entries = Object.entries(obj).slice(0, maxKeys);
  for (const [k, v] of entries) {
    if (v === undefined) continue;
    const key = clampStr(k, 64);
    if (!key) continue;
    if (key === 'imageUrl') {
      const safeImg = sanitizeLogoUrl(v);
      if (safeImg) {
        result[key] = safeImg;
      }
      continue;
    }
    result[key] = sanitizePlainValue(v);
  }
  return result;
}

function extractNativePayload(
  kind: string,
  payloadStr: unknown
): {
  items?: Record<string, string | number | boolean | null>[];
  meta?: Record<string, string | number | boolean | null>;
} {
  if (typeof payloadStr !== 'string' || !payloadStr.trim()) {
    return {};
  }
  try {
    const parsed = JSON.parse(payloadStr);
    if ((kind === 'sale' || kind === 'batch') && Array.isArray(parsed)) {
      const items = parsed
        .slice(0, 200)
        .filter(
          (el): el is Record<string, unknown> =>
            Boolean(el) && typeof el === 'object' && !Array.isArray(el)
        )
        .map((el) => sanitizeMap(el, 12));
      return { items };
    }
    if (Array.isArray(parsed)) {
      const items = parsed
        .slice(0, 200)
        .filter(
          (el): el is Record<string, unknown> =>
            Boolean(el) && typeof el === 'object' && !Array.isArray(el)
        )
        .map((el) => sanitizeMap(el, 12));
      return { items };
    }
    if (parsed && typeof parsed === 'object') {
      return { meta: sanitizeMap(parsed as Record<string, unknown>, 20) };
    }
  } catch {
    return {};
  }
  return {};
}

function unwrap<T>(res: { data: T; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data;
}

function buildRecordRow(uid: string, record: Partial<BusinessRecord>): DbRow {
  const kind = ALLOWED_KINDS.has(String(record.kind))
    ? (String(record.kind) as RecordKind)
    : 'expense';
  const refId = sanitizeId(record.ref_id);
  const { items, meta } = extractNativePayload(kind, record.payload);

  const row: DbRow = {
    owner_id: uid,
    kind,
    ref_id: refId,
    name: clampStr(record.name, 200),
    category: clampStr(record.category, 100),
    buy: safeNum(record.buy),
    sell: safeNum(record.sell),
    stock: safeNum(record.stock),
    amount: safeNum(record.amount),
    paid: safeNum(record.paid),
    date: clampStr(record.date || new Date().toISOString(), 64),
    due: clampStr(record.due, 64),
    detail: clampStr(record.detail, 500),
    voided: Boolean(record.voided),
  };

  if (items !== undefined) row.items = items;
  if (meta !== undefined) row.meta = meta;
  return row;
}

function mapRowToRecord(data: DbRow): BusinessRecord & { _sortMs: number } {
  const id = String(data.id ?? '');
  let payload = '';
  if (Array.isArray(data.items)) {
    payload = JSON.stringify(data.items);
  } else if (data.meta && typeof data.meta === 'object') {
    payload = JSON.stringify(data.meta);
  }

  let sortMs = 0;
  if (typeof data.created_at === 'string') {
    const parsed = Date.parse(data.created_at);
    if (Number.isFinite(parsed)) sortMs = parsed;
  }
  if (!sortMs && typeof data.date === 'string') {
    const parsed = Date.parse(data.date);
    if (Number.isFinite(parsed)) sortMs = parsed;
  }

  return {
    __backendId: id,
    kind: String(data.kind ?? ''),
    ref_id: String(data.ref_id ?? id),
    name: String(data.name ?? ''),
    category: String(data.category ?? ''),
    buy: safeNum(data.buy),
    sell: safeNum(data.sell),
    stock: safeNum(data.stock),
    amount: safeNum(data.amount),
    paid: safeNum(data.paid),
    date: String(data.date ?? ''),
    due: String(data.due ?? ''),
    detail: String(data.detail ?? ''),
    payload,
    voided: Boolean(data.voided),
    _sortMs: sortMs,
  };
}

function sortAndStrip(mapped: (BusinessRecord & { _sortMs: number })[]): BusinessRecord[] {
  mapped.sort(
    (a, b) => a._sortMs - b._sortMs || (a.__backendId || '').localeCompare(b.__backendId || '')
  );
  return mapped.map(({ _sortMs: _omit, ...rec }) => rec);
}

function mapRowToWaLog(data: DbRow, uid: string): WaReportLog {
  const status =
    data.status === 'sent' || data.status === 'pending_gateway' || data.status === 'failed'
      ? data.status
      : 'pending_gateway';
  const triggerMode = data.trigger_mode === 'auto_2200' ? 'auto_2200' : 'manual_test';
  return {
    id: String(data.id ?? ''),
    ownerId: String(data.owner_id || uid),
    reportDate: String(data.report_date || ''),
    phone: String(data.phone || ''),
    status,
    provider: String(data.provider || 'none'),
    triggerMode,
    summaryText: String(data.summary_text || ''),
    errorMessage: String(data.error_message || ''),
    createdAt:
      typeof data.created_at === 'string' ? data.created_at : String(data.report_date || ''),
  } as WaReportLog;
}

function mapRowToUserProfile(data: DbRow, fallbackUid = ''): UserProfile {
  const rawPhone = normalizeWhatsappNumber(String(data.whatsapp_number || ''));
  const rawTime = String(data.wa_report_time || '22:00');
  return {
    uid: String(data.uid || fallbackUid),
    email: String(data.email || ''),
    displayName: String(data.display_name || 'Pemilik Usaha'),
    businessName: String(data.business_name || 'Usaha Saya'),
    phoneNumber: clampStr(data.phone_number || rawPhone || '', 24),
    address: clampStr(data.address || '', 300),
    socialMedia: clampStr(data.social_media || '', 200),
    logoUrl: sanitizeLogoUrl(data.logo_url),
    whatsappNumber: rawPhone.slice(0, 24),
    waDailyReportEnabled: Boolean(data.wa_daily_report_enabled),
    waReportTime: WA_TIME_PATTERN.test(rawTime) ? rawTime : '22:00',
    waLastSentDate: clampStr(data.wa_last_sent_date || '', 10),
  };
}

function profileToRow(profile: UserProfile): DbRow {
  return {
    uid: profile.uid,
    email: profile.email,
    display_name: profile.displayName,
    business_name: profile.businessName,
    phone_number: profile.phoneNumber,
    address: profile.address,
    social_media: profile.socialMedia,
    logo_url: profile.logoUrl,
    whatsapp_number: profile.whatsappNumber,
    wa_daily_report_enabled: profile.waDailyReportEnabled,
    wa_report_time: profile.waReportTime,
    wa_last_sent_date: profile.waLastSentDate,
  };
}

export async function ensureUserProfile(
  user: AppUser,
  preferredDisplayName?: string,
  preferredBusinessName?: string,
  preferredWhatsappNumber?: string
): Promise<UserProfile> {
  const path = `profiles/${user.uid}`;
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
  try {
    if (!isOnline) {
      const cached = await loadCachedProfile(user.uid);
      if (cached) return cached;
    }

    if (isOnline) {
      let row: DbRow | null = null;
      try {
        row = unwrap(
          await supabase.from('profiles').select().eq('uid', user.uid).maybeSingle()
        ) as DbRow | null;
      } catch (getErr) {
        if (isNetworkOrOfflineError(getErr)) {
          const cached = await loadCachedProfile(user.uid);
          if (cached) return cached;
        } else {
          throw getErr;
        }
      }

      if (row) {
        const profile = mapRowToUserProfile(row, user.uid);
        if (!profile.email) profile.email = user.email || '';
        saveCachedProfile(user.uid, profile);
        return profile;
      }
    }

    const meta = user.metadata || {};
    const metaDisplay = typeof meta.display_name === 'string' ? meta.display_name : '';
    const metaBusiness = typeof meta.business_name === 'string' ? meta.business_name : '';
    const metaWhatsapp = typeof meta.whatsapp_number === 'string' ? meta.whatsapp_number : '';

    const email = clampStr(user.email || `${user.uid}@user.local`, 200);
    const fallbackName = email.includes('@') ? email.split('@')[0] : 'Pemilik Usaha';
    const displayName =
      clampStr(
        preferredDisplayName?.trim() ||
          metaDisplay.trim() ||
          user.displayName?.trim() ||
          fallbackName,
        120
      ) || 'Pemilik Usaha';
    const businessName =
      clampStr(
        preferredBusinessName?.trim() || metaBusiness.trim() || `Usaha ${displayName}`,
        120
      ) || 'Usaha Saya';
    const whatsappNumber = normalizeWhatsappNumber(
      preferredWhatsappNumber || metaWhatsapp || ''
    ).slice(0, 24);

    const createdProfile: UserProfile = {
      uid: user.uid,
      email,
      displayName,
      businessName,
      phoneNumber: whatsappNumber,
      address: '',
      socialMedia: '',
      logoUrl: '',
      whatsappNumber,
      waDailyReportEnabled: whatsappNumber.length >= 8,
      waReportTime: '22:00',
      waLastSentDate: '',
    };

    if (!isOnline) {
      saveCachedProfile(user.uid, createdProfile);
      return createdProfile;
    }

    unwrap(
      await supabase
        .from('profiles')
        .upsert(profileToRow(createdProfile), { onConflict: 'uid', ignoreDuplicates: true })
    );

    saveCachedProfile(user.uid, createdProfile);
    return createdProfile;
  } catch (error) {
    if (isNetworkOrOfflineError(error)) {
      const cached = await loadCachedProfile(user.uid);
      if (cached) return cached;
    }
    handleDbError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileApi(
  profile: UserProfile,
  updates: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'businessName'
      | 'phoneNumber'
      | 'address'
      | 'socialMedia'
      | 'logoUrl'
      | 'whatsappNumber'
      | 'waDailyReportEnabled'
      | 'waReportTime'
      | 'waLastSentDate'
    >
  >
): Promise<UserProfile> {
  const path = `profiles/${profile.uid}`;
  const displayName =
    updates.displayName !== undefined
      ? clampStr(updates.displayName.trim(), 120) || profile.displayName
      : profile.displayName;
  const businessName =
    updates.businessName !== undefined
      ? clampStr(updates.businessName.trim(), 120) || profile.businessName
      : profile.businessName;
  const phoneNumber =
    updates.phoneNumber !== undefined
      ? clampStr(updates.phoneNumber.replace(/[^0-9+\-\s()]/g, '').trim(), 24)
      : profile.phoneNumber;
  const address =
    updates.address !== undefined ? clampStr(updates.address.trim(), 300) : profile.address;
  const socialMedia =
    updates.socialMedia !== undefined
      ? clampStr(updates.socialMedia.trim(), 200)
      : profile.socialMedia;
  const logoUrl =
    updates.logoUrl !== undefined
      ? sanitizeLogoUrl(updates.logoUrl)
      : sanitizeLogoUrl(profile.logoUrl);
  const whatsappNumber =
    updates.whatsappNumber !== undefined
      ? normalizeWhatsappNumber(updates.whatsappNumber).slice(0, 24)
      : profile.whatsappNumber;
  const waDailyReportEnabled =
    updates.waDailyReportEnabled !== undefined
      ? Boolean(updates.waDailyReportEnabled)
      : profile.waDailyReportEnabled;
  const waReportTime =
    updates.waReportTime !== undefined && WA_TIME_PATTERN.test(updates.waReportTime)
      ? updates.waReportTime
      : WA_TIME_PATTERN.test(profile.waReportTime)
      ? profile.waReportTime
      : '22:00';
  const waLastSentDate =
    updates.waLastSentDate !== undefined
      ? clampStr(updates.waLastSentDate, 10)
      : profile.waLastSentDate;

  const next: UserProfile = {
    ...profile,
    displayName,
    businessName,
    phoneNumber,
    address,
    socialMedia,
    logoUrl,
    whatsappNumber,
    waDailyReportEnabled,
    waReportTime,
    waLastSentDate,
  };

  try {
    unwrap(await supabase.from('profiles').upsert(profileToRow(next), { onConflict: 'uid' }));
    return next;
  } catch (error) {
    handleDbError(error, OperationType.UPDATE, path);
  }
}

async function fetchRecordRows(uid: string): Promise<DbRow[]> {
  const { data, error } = await supabase
    .from('records')
    .select()
    .eq('owner_id', uid)
    .order('created_at', { ascending: true })
    .range(0, 4999);
  if (error) throw error;
  return (data || []) as DbRow[];
}

export function subscribeUserRecords(
  uid: string,
  onData: (records: BusinessRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `records?owner_id=${uid}`;
  const byId = new Map<string, DbRow>();
  let closed = false;
  let initialLoaded = false;
  const buffered: Array<{ eventType: string; newRow: DbRow; oldRow: DbRow }> = [];

  const emit = () => {
    if (closed) return;
    onData(sortAndStrip(Array.from(byId.values()).map(mapRowToRecord)));
  };

  const applyChange = (eventType: string, newRow: DbRow, oldRow: DbRow) => {
    if (eventType === 'DELETE') {
      const id = String(oldRow.id ?? '');
      if (id) byId.delete(id);
    } else {
      const id = String(newRow.id ?? '');
      if (id) byId.set(id, newRow);
    }
  };

  const reportError = (error: unknown) => {
    if (closed) return;
    try {
      handleDbError(error, OperationType.LIST, path);
    } catch (wrapped) {
      onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  const loadAll = async () => {
    try {
      const rows = await fetchRecordRows(uid);
      if (closed) return;
      byId.clear();
      for (const r of rows) byId.set(String(r.id), r);
      initialLoaded = true;
      for (const ev of buffered.splice(0)) applyChange(ev.eventType, ev.newRow, ev.oldRow);
      emit();
    } catch (error) {
      reportError(error);
    }
  };

  const channel = supabase
    .channel(`records:${uid}:${crypto.randomUUID()}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'records', filter: `owner_id=eq.${uid}` },
      (payload) => {
        const ev = {
          eventType: payload.eventType,
          newRow: (payload.new || {}) as DbRow,
          oldRow: (payload.old || {}) as DbRow,
        };
        if (!initialLoaded) {
          buffered.push(ev);
          return;
        }
        applyChange(ev.eventType, ev.newRow, ev.oldRow);
        emit();
      }
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED' && initialLoaded) void loadAll();
    });

  void loadAll();

  const handleOnline = () => void loadAll();
  if (typeof window !== 'undefined') window.addEventListener('online', handleOnline);

  return () => {
    closed = true;
    if (typeof window !== 'undefined') window.removeEventListener('online', handleOnline);
    void supabase.removeChannel(channel);
  };
}

export async function createRecordApi(
  uid: string,
  record: Omit<BusinessRecord, '__backendId'>,
  explicitDocId?: string
): Promise<string> {
  const docId = explicitDocId ? sanitizeId(explicitDocId) : crypto.randomUUID();
  const path = `records/${docId}`;
  const row = buildRecordRow(uid, record);
  try {
    unwrap(await supabase.from('records').upsert({ id: docId, ...row }, { onConflict: 'id' }));
    return docId;
  } catch (error) {
    handleDbError(error, OperationType.CREATE, path);
  }
}

export async function updateRecordApi(uid: string, record: BusinessRecord): Promise<void> {
  if (!record.__backendId) {
    throw new Error('ID catatan tidak ditemukan.');
  }
  const docId = sanitizeId(record.__backendId);
  const path = `records/${docId}`;
  try {
    if (record.voided) {
      unwrap(
        await supabase.from('records').update({ voided: true }).eq('id', docId).eq('owner_id', uid)
      );
      return;
    }

    const fullData = buildRecordRow(uid, record);
    const updatePayload: DbRow = {
      name: fullData.name,
      category: fullData.category,
      buy: fullData.buy,
      sell: fullData.sell,
      stock: fullData.stock,
      amount: fullData.amount,
      paid: fullData.paid,
      date: fullData.date,
      due: fullData.due,
      detail: fullData.detail,
    };
    if (fullData.items !== undefined) updatePayload.items = fullData.items;
    if (fullData.meta !== undefined) updatePayload.meta = fullData.meta;

    unwrap(
      await supabase.from('records').update(updatePayload).eq('id', docId).eq('owner_id', uid)
    );
  } catch (error) {
    handleDbError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRecordApi(uid: string, backendId: string): Promise<void> {
  const docId = sanitizeId(backendId);
  const path = `records/${docId}`;
  try {
    unwrap(await supabase.from('records').delete().eq('id', docId).eq('owner_id', uid));
  } catch (error) {
    handleDbError(error, OperationType.DELETE, path);
  }
}

export async function restoreRecordsApi(
  uid: string,
  records: Partial<BusinessRecord>[],
  existingRows: BusinessRecord[]
): Promise<number> {
  const existingKeys = new Set(existingRows.map((r) => `${r.ref_id}|${r.kind}`));
  const validIncoming = records.filter(
    (r) =>
      r &&
      typeof r.ref_id === 'string' &&
      typeof r.kind === 'string' &&
      ALLOWED_KINDS.has(r.kind) &&
      !existingKeys.has(`${r.ref_id}|${r.kind}`)
  );

  if (existingRows.length + validIncoming.length > 999) {
    throw new Error('Pemulihan melebihi batas 999 catatan.');
  }

  const path = 'records';
  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < validIncoming.length; i += CHUNK_SIZE) {
      const slice = validIncoming.slice(i, i + CHUNK_SIZE);
      const rows = slice.map((item) => ({
        id: crypto.randomUUID(),
        ...buildRecordRow(uid, item),
      }));
      unwrap(await supabase.from('records').insert(rows));
    }
    return validIncoming.length;
  } catch (error) {
    handleDbError(error, OperationType.WRITE, path);
  }
}

export async function resetAllRecordsApi(
  uid: string,
  currentRows: BusinessRecord[]
): Promise<void> {
  const targets = currentRows
    .map((r) => r.__backendId)
    .filter((id): id is string => Boolean(id))
    .map((id) => sanitizeId(id));
  const path = 'records';
  const CHUNK_SIZE = 200;
  try {
    for (let i = 0; i < targets.length; i += CHUNK_SIZE) {
      const slice = targets.slice(i, i + CHUNK_SIZE);
      unwrap(await supabase.from('records').delete().eq('owner_id', uid).in('id', slice));
    }
  } catch (error) {
    handleDbError(error, OperationType.DELETE, path);
  }
}

export function subscribeWaReportLogs(
  uid: string,
  onData: (logs: WaReportLog[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `wa_logs?owner_id=${uid}`;
  let closed = false;

  const load = async () => {
    try {
      const rows = unwrap(
        await supabase
          .from('wa_logs')
          .select()
          .eq('owner_id', uid)
          .order('created_at', { ascending: false })
          .limit(30)
      ) as DbRow[] | null;
      if (closed) return;
      onData((rows || []).map((r) => mapRowToWaLog(r, uid)));
    } catch (error) {
      if (closed) return;
      try {
        handleDbError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  };

  const channel = supabase
    .channel(`wa_logs:${uid}:${crypto.randomUUID()}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'wa_logs', filter: `owner_id=eq.${uid}` },
      () => void load()
    )
    .subscribe();

  void load();

  return () => {
    closed = true;
    void supabase.removeChannel(channel);
  };
}

export async function createWaReportLogApi(
  uid: string,
  log: Omit<WaReportLog, 'id' | 'ownerId' | 'createdAt'>
): Promise<void> {
  const docId = crypto.randomUUID();
  const path = `wa_logs/${docId}`;
  const phone = normalizeWhatsappNumber(log.phone).slice(0, 24) || '0';
  try {
    unwrap(
      await supabase.from('wa_logs').insert({
        id: docId,
        owner_id: uid,
        report_date: clampStr(log.reportDate || 'unknown', 16),
        phone,
        status: log.status,
        provider: clampStr(log.provider || 'none', 40),
        trigger_mode: log.triggerMode,
        summary_text: clampStr(log.summaryText || '-', 2000),
        error_message: clampStr(log.errorMessage || '', 300),
      })
    );
  } catch (error) {
    handleDbError(error, OperationType.CREATE, path);
  }
}

export async function fetchWhatsappGatewayStatusApi(): Promise<{
  configured: boolean;
  provider: string;
}> {
  try {
    const res = await fetch('/api/whatsapp/status');
    if (!res.ok) {
      return { configured: false, provider: 'none' };
    }
    return res.json();
  } catch {
    return { configured: false, provider: 'none' };
  }
}

export async function dispatchWhatsappDailyReportApi(params: {
  uid: string;
  phone: string;
  message: string;
  reportDate: string;
  businessName: string;
  triggerMode: 'auto_2200' | 'manual_test';
}): Promise<{
  delivered: boolean;
  provider: string;
  status: 'sent' | 'pending_gateway' | 'failed';
  errorMessage: string;
}> {
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    throw new Error('Pengguna belum masuk.');
  }
  const normalizedPhone = normalizeWhatsappNumber(params.phone);

  let delivered = false;
  let provider = 'none';
  let status: 'sent' | 'pending_gateway' | 'failed' = 'pending_gateway';
  let errorMessage = '';

  try {
    const res = await fetch('/api/whatsapp/send-report', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        phone: normalizedPhone,
        message: params.message,
        reportDate: params.reportDate,
        businessName: params.businessName,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      delivered?: boolean;
      provider?: string;
      reason?: string;
      error?: string;
    };
    provider = String(data.provider || 'none');
    if (res.ok && data.delivered) {
      delivered = true;
      status = 'sent';
    } else if (res.ok && data.reason === 'GATEWAY_NOT_CONFIGURED') {
      status = 'pending_gateway';
      errorMessage = 'Gateway WhatsApp server belum dikonfigurasi.';
    } else {
      status = 'failed';
      errorMessage = String(data.error || `Gagal mengirim (HTTP ${res.status}).`);
    }
  } catch (err) {
    status = 'failed';
    errorMessage = err instanceof Error ? err.message : 'Koneksi server gagal.';
  }

  await createWaReportLogApi(params.uid, {
    reportDate: params.reportDate,
    phone: normalizedPhone,
    status,
    provider,
    triggerMode: params.triggerMode,
    summaryText: params.message,
    errorMessage,
  });

  return { delivered, provider, status, errorMessage };
}

export async function checkIsSuperAdminApi(user: AppUser): Promise<boolean> {
  if (!user.emailVerified) return false;
  if (user.email?.toLowerCase() === SUPER_ADMIN_EMAIL) {
    saveCachedIsAdmin(user.uid, true);
    return true;
  }
  const path = `admins/${user.uid}`;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return loadCachedIsAdminSync(user.uid);
  }
  try {
    const row = unwrap(
      await supabase.from('admins').select('role').eq('uid', user.uid).maybeSingle()
    ) as DbRow | null;
    const ok = Boolean(row) && row?.role === 'super_admin';
    saveCachedIsAdmin(user.uid, ok);
    return ok;
  } catch (error) {
    if (isNetworkOrOfflineError(error)) {
      return loadCachedIsAdminSync(user.uid);
    }
    handleDbError(error, OperationType.GET, path);
  }
}

export async function fetchAllUsersDirectoryApi(): Promise<UserProfile[]> {
  const path = 'profiles';
  try {
    const rows = unwrap(
      await supabase.from('profiles').select().range(0, 9999)
    ) as DbRow[] | null;
    return (rows || [])
      .map((r) => mapRowToUserProfile(r))
      .sort((a, b) => a.businessName.localeCompare(b.businessName, 'id'));
  } catch (error) {
    handleDbError(error, OperationType.LIST, path);
  }
}

export async function fetchUserRecordsOnceApi(uid: string): Promise<BusinessRecord[]> {
  const safeUid = sanitizeId(uid);
  const path = `records?owner_id=${safeUid}`;
  try {
    const rows = await fetchRecordRows(safeUid);
    return sortAndStrip(rows.map(mapRowToRecord));
  } catch (error) {
    handleDbError(error, OperationType.LIST, path);
  }
}

export async function fetchUserWaLogsCountApi(uid: string): Promise<number> {
  const safeUid = sanitizeId(uid);
  const path = `wa_logs?owner_id=${safeUid}`;
  try {
    const res = await supabase
      .from('wa_logs')
      .select('id', { count: 'exact', head: true })
      .eq('owner_id', safeUid);
    if (res.error) throw res.error;
    return res.count ?? 0;
  } catch (error) {
    handleDbError(error, OperationType.LIST, path);
  }
}

export async function fetchAdminsListApi(): Promise<AdminRole[]> {
  const path = 'admins';
  try {
    const rows = unwrap(await supabase.from('admins').select()) as DbRow[] | null;
    return (rows || []).map((data) => ({
      uid: String(data.uid || ''),
      email: String(data.email || ''),
      role: 'super_admin',
      grantedBy: String(data.granted_by || ''),
      createdAt: typeof data.created_at === 'string' ? data.created_at : '',
    }));
  } catch (error) {
    handleDbError(error, OperationType.LIST, path);
  }
}

export async function fetchAllUsersAndRecordsApi(): Promise<{
  users: AdminUserOverview[];
  admins: AdminRole[];
}> {
  const [profiles, admins] = await Promise.all([
    fetchAllUsersDirectoryApi(),
    fetchAdminsListApi(),
  ]);
  const users = await Promise.all(
    profiles.map(async (profile) => {
      const [records, waLogsCount] = await Promise.all([
        fetchUserRecordsOnceApi(profile.uid),
        fetchUserWaLogsCountApi(profile.uid),
      ]);
      return { profile, records, waLogsCount };
    })
  );
  return { users, admins };
}

export async function grantSuperAdminApi(
  targetUser: UserProfile,
  grantedByUid: string
): Promise<void> {
  const safeUid = sanitizeId(targetUser.uid);
  const path = `admins/${safeUid}`;
  try {
    unwrap(
      await supabase.from('admins').upsert(
        {
          uid: safeUid,
          email: clampStr(targetUser.email, 200),
          role: 'super_admin',
          granted_by: sanitizeId(grantedByUid),
        },
        { onConflict: 'uid', ignoreDuplicates: true }
      )
    );
  } catch (error) {
    handleDbError(error, OperationType.CREATE, path);
  }
}

export async function revokeSuperAdminApi(targetUid: string): Promise<void> {
  const safeUid = sanitizeId(targetUid);
  const path = `admins/${safeUid}`;
  try {
    unwrap(await supabase.from('admins').delete().eq('uid', safeUid));
  } catch (error) {
    handleDbError(error, OperationType.DELETE, path);
  }
}
