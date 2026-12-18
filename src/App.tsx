import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, ImagePlus, Palette, RefreshCw, Search, Trash2, Wifi, WifiOff } from 'lucide-react';
import {
  checkIsSuperAdminApi,
  createRecordApi,
  deleteRecordApi,
  dispatchWhatsappDailyReportApi,
  ensureUserProfile,
  resetAllRecordsApi,
  restoreRecordsApi,
  subscribeUserRecords,
  subscribeWaReportLogs,
  updateRecordApi,
  updateUserProfileApi,
} from './api/recordsApi';
import { AuthScreen } from './components/AuthScreen';
import { BrandIcon } from './components/BrandIcon';
import { DashboardPage } from './components/DashboardPage';
import { DataPage } from './components/DataPage';
import { DebtsPage } from './components/DebtsPage';
import { FinancePage } from './components/FinancePage';
import { HistoryPage } from './components/HistoryPage';
import { Modal } from './components/Modal';
import { OfflineIndicator, OfflineSyncModal } from './components/OfflineSyncModal';
import { PosPage } from './components/PosPage';
import { ProductsPage } from './components/ProductsPage';
import { ProfilePage } from './components/ProfilePage';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReportsPage } from './components/ReportsPage';
import { Sidebar } from './components/Sidebar';
import { SuperAdminPage } from './components/SuperAdminPage';
import { ThemePickerPanel } from './components/ThemePickerPanel';
import { LandingPage } from './landing/LandingPage';
import { supabase } from './lib/supabaseClient';
import { getCurrentAppUser, toAppUser, type AppUser } from './lib/supabaseAuth';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import type { BusinessRecord, PageId, UserProfile, WaReportLog } from './types';
import { applyAppTheme, subscribeAppTheme } from './utils/appTheme';
import {
  allDebts,
  buildDailyWhatsappReportText,
  byKind,
  compressLogoImage,
  dayKey,
  debtRemaining,
  isSafeLogoSrc,
  isSameDayRecord,
  isValidWhatsappNumber,
  money,
  normalizeWhatsappNumber,
  nowIso,
  saleNumber,
  saleTotal,
  stockLeft,
} from './utils/ledger';
import {
  applyPrintPaperConfig,
  loadPaperScaleMode,
  loadPrintColorMode,
} from './utils/posPrinter';
import {
  appendSyncRecap,
  applyPendingOpsToRecords,
  describeRecordOp,
  enqueuePendingOp,
  isNetworkOrOfflineError,
  loadCachedIsAdminSync,
  loadCachedProfileSync,
  loadCachedRecords,
  loadCachedRecordsSync,
  loadPendingQueue,
  loadPendingQueueSync,
  loadSyncRecaps,
  loadSyncRecapsSync,
  saveCachedProfile,
  saveCachedRecords,
  savePendingQueue,
  type OfflinePendingOp,
  type OfflineSyncRecap,
} from './utils/offlineStore';

const PAGE_TITLES: Record<PageId, string> = {
  dashboard: 'Ringkasan Pembukuan',
  products: 'Produk & Stok',
  pos: 'Kasir / POS',
  history: 'Riwayat Transaksi',
  finance: 'Keuangan',
  reports: 'Laporan',
  debts: 'Hutang Belanja',
  data: 'Data & Cadangan',
  profile: 'Profil User',
  superadmin: 'Super Admin',
};

const QUICK_MENU_ITEMS: { id: PageId; label: string; keywords: string }[] = [
  { id: 'dashboard', label: 'Ringkasan Pembukuan', keywords: 'dashboard kas pemasukan pengeluaran' },
  { id: 'pos', label: 'Kasir / Transaksi Baru', keywords: 'pos kasir jual bayar keranjang' },
  { id: 'products', label: 'Produk & Stok', keywords: 'produk stok satuan uom batch restok' },
  { id: 'history', label: 'Riwayat Transaksi', keywords: 'riwayat struk void piutang' },
  { id: 'finance', label: 'Pembukuan Keuangan', keywords: 'keuangan modal biaya arus kas' },
  { id: 'reports', label: 'Laporan & WhatsApp 22.00', keywords: 'laporan wa whatsapp ekspor pdf excel' },
  { id: 'debts', label: 'Hutang Belanja', keywords: 'hutang supplier cicilan' },
  { id: 'data', label: 'Data & Cadangan', keywords: 'backup cadangan restore json reset' },
  { id: 'profile', label: 'Profil User', keywords: 'profil nama hp alamat sosmed' },
  { id: 'superadmin', label: 'Super Admin', keywords: 'super admin lintas user rekapan semua transaksi' },
];

const PENDING_PROFILE_STORAGE_KEY = 'ru_pending_profile_meta';

function getUserInitials(profile: UserProfile | null, user: AppUser | null): string {
  const source = profile?.businessName || profile?.displayName || user?.displayName || user?.email || 'KF';
  const words = source.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function formatReadableError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(err.message) as { error?: string };
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('Quota exceeded')) {
        return 'Kuota harian database tercapai. Kuota akan direset besok.';
      }
      if (parsed.error.includes('insufficient permissions')) {
        return 'Akses ditolak. Pastikan akun Anda sudah terverifikasi.';
      }
      return parsed.error;
    }
  } catch {
    // Plain error message
  }
  return err.message || fallback;
}

function withNetworkTimeout<T>(promise: Promise<T>, ms = 5000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error('network timeout'));
    }, ms);
    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function detectWorkspaceRouteFromLocation(): {
  view: 'landing' | 'workspace';
  authMode: 'login' | 'register';
} {
  if (typeof window === 'undefined') {
    return { view: 'landing', authMode: 'login' };
  }
  const pathname = window.location.pathname.toLowerCase();
  const search = window.location.search;
  const hash = window.location.hash;
  const isAuthCallback =
    /[?&](code|token_hash|error_description)=/.test(search) ||
    /access_token=|type=(signup|recovery|magiclink)/.test(hash);

  if (pathname.startsWith('/register')) {
    return { view: 'workspace', authMode: 'register' };
  }
  if (
    isAuthCallback ||
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/app') ||
    pathname.startsWith('/login')
  ) {
    return { view: 'workspace', authMode: 'login' };
  }
  return { view: 'landing', authMode: 'login' };
}

export default function App() {
  const isOnline = useOnlineStatus();
  const initialRoute = useMemo(() => detectWorkspaceRouteFromLocation(), []);
  const [appView, setAppView] = useState<'landing' | 'workspace'>(initialRoute.view);
  const [initialAuthMode, setInitialAuthMode] = useState<'login' | 'register'>(
    initialRoute.authMode
  );
  const [selectedPlanBadge, setSelectedPlanBadge] = useState('');
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<AppUser | null>(null);
  const [authTick, setAuthTick] = useState(0);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const [page, setPage] = useState<PageId>('dashboard');
  const [cloudRows, setCloudRows] = useState<BusinessRecord[]>([]);
  const [pendingQueue, setPendingQueue] = useState<OfflinePendingOp[]>([]);
  const [syncRecaps, setSyncRecaps] = useState<OfflineSyncRecap[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [offlineModalOpen, setOfflineModalOpen] = useState(false);

  const rows = useMemo(
    () => applyPendingOpsToRecords(cloudRows, pendingQueue),
    [cloudRows, pendingQueue]
  );

  const [waLogs, setWaLogs] = useState<WaReportLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const syncingRef = useRef(false);
  const wasOfflineRef = useRef(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  const waDispatchingRef = useRef(false);
  const deleteAuthTimestampRef = useRef<number>(0);
  const [toastMsg, setToastMsg] = useState('');
  const [printHtml, setPrintHtml] = useState('');
  const toastTimer = useRef<number | null>(null);

  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editBusinessName, setEditBusinessName] = useState('');
  const [editPhoneNumber, setEditPhoneNumber] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editSocialMedia, setEditSocialMedia] = useState('');
  const [editLogoUrl, setEditLogoUrl] = useState('');
  const [editLogoProcessing, setEditLogoProcessing] = useState(false);
  const modalLogoInputRef = useRef<HTMLInputElement>(null);
  const [editWhatsappNumber, setEditWhatsappNumber] = useState('');
  const [editWaEnabled, setEditWaEnabled] = useState(false);

  useEffect(() => {
    applyAppTheme();
    return subscribeAppTheme(() => {});
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const nextRoute = detectWorkspaceRouteFromLocation();
      setAppView(nextRoute.view);
      setInitialAuthMode(nextRoute.authMode);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateToWorkspace = useCallback(
    (mode: 'login' | 'register' = 'login', planName?: string) => {
      setInitialAuthMode(mode);
      setSelectedPlanBadge(planName || '');
      setAppView('workspace');
      if (typeof window !== 'undefined') {
        const targetPath = '/dashboard';
        if (window.location.pathname !== targetPath) {
          window.history.pushState({}, '', targetPath);
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    []
  );

  const navigateToLanding = useCallback(() => {
    setAppView('landing');
    if (typeof window !== 'undefined') {
      if (window.location.pathname !== '/') {
        window.history.pushState({}, '', '/');
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const showToast = useCallback((text: string) => {
    setToastMsg(text);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(''), 4500);
  }, []);

  const handlePendingProfileMeta = useCallback(
    (uid: string, displayName: string, businessName: string, whatsappNumber: string) => {
      try {
        sessionStorage.setItem(
          PENDING_PROFILE_STORAGE_KEY,
          JSON.stringify({ uid, displayName, businessName, whatsappNumber })
        );
      } catch {
        // Ignore storage errors
      }
    },
    []
  );

  useEffect(() => {
    const applyUser = (user: AppUser | null) => {
      setAuthUser((prev) => {
        // Keep the same object when nothing relevant changed (avoids re-subscribing on token refresh).
        if (
          prev &&
          user &&
          prev.uid === user.uid &&
          prev.emailVerified === user.emailVerified &&
          prev.email === user.email
        ) {
          return prev;
        }
        return user;
      });
      setAuthReady(true);
      if (!user || !user.emailVerified) {
        setProfile(null);
        setIsSuperAdmin(false);
        setCloudRows([]);
        setPendingQueue([]);
        setSyncRecaps([]);
        setWaLogs([]);
        setLoading(false);
        setPage('dashboard');
      }
    };

    void supabase.auth.getSession().then(({ data }) => applyUser(toAppUser(data.session?.user)));
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      applyUser(toAppUser(session?.user));
    });
    return () => authListener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!authReady || !authUser || !authUser.emailVerified) {
      return;
    }

    let active = true;
    let unsubscribeRecords: (() => void) | null = null;
    let unsubscribeWaLogs: (() => void) | null = null;

    // Immediate offline-first hydration from localStorage + IndexedDB so power outages / offline restarts boot instantly
    const cachedProfile = loadCachedProfileSync(authUser.uid);
    const cachedRows = loadCachedRecordsSync(authUser.uid);
    const initialQueue = loadPendingQueueSync(authUser.uid);
    const initialRecaps = loadSyncRecapsSync(authUser.uid);
    const cachedAdmin = loadCachedIsAdminSync(authUser.uid);

    if (cachedProfile) setProfile(cachedProfile);
    if (cachedRows.length > 0) setCloudRows(cachedRows);
    setPendingQueue(initialQueue);
    setSyncRecaps(initialRecaps);
    if (cachedAdmin) setIsSuperAdmin(true);
    setLoading(!cachedProfile && cachedRows.length === 0);

    void loadCachedRecords(authUser.uid).then((idbRows) => {
      if (active && idbRows.length > 0) {
        setCloudRows((prev) => (prev.length === 0 ? idbRows : prev));
        setLoading(false);
      }
    });
    void loadPendingQueue(authUser.uid).then((q) => {
      if (active && q.length > 0) setPendingQueue(q);
    });
    void loadSyncRecaps(authUser.uid).then((recaps) => {
      if (active && recaps.length > 0) setSyncRecaps(recaps);
    });

    let pendingDisplay = '';
    let pendingBusiness = '';
    let pendingWhatsapp = '';
    try {
      const raw = sessionStorage.getItem(PENDING_PROFILE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          uid?: string;
          displayName?: string;
          businessName?: string;
          whatsappNumber?: string;
        };
        if (parsed.uid === authUser.uid) {
          pendingDisplay = parsed.displayName || '';
          pendingBusiness = parsed.businessName || '';
          pendingWhatsapp = parsed.whatsappNumber || '';
        }
      }
    } catch {
      // Ignore storage errors
    }

    checkIsSuperAdminApi(authUser)
      .then((ok) => {
        if (active) setIsSuperAdmin(ok);
      })
      .catch(() => {
        if (active) setIsSuperAdmin(loadCachedIsAdminSync(authUser.uid));
      });

    ensureUserProfile(authUser, pendingDisplay, pendingBusiness, pendingWhatsapp)
      .then((userProfile) => {
        if (!active) return;
        setProfile(userProfile);
        saveCachedProfile(authUser.uid, userProfile);
        try {
          sessionStorage.removeItem(PENDING_PROFILE_STORAGE_KEY);
        } catch {
          // Ignore storage errors
        }
        unsubscribeRecords = subscribeUserRecords(
          authUser.uid,
          (records) => {
            if (!active) return;
            setCloudRows(records);
            saveCachedRecords(authUser.uid, records);
            setLoading(false);
          },
          (err) => {
            if (!active) return;
            setLoading(false);
            if (!isNetworkOrOfflineError(err)) {
              showToast(formatReadableError(err, 'Data usaha tidak dapat dimuat.'));
            }
          }
        );
        unsubscribeWaLogs = subscribeWaReportLogs(
          authUser.uid,
          (logs) => {
            if (!active) return;
            setWaLogs(logs);
          },
          (err) => {
            if (!active) return;
            if (!isNetworkOrOfflineError(err)) {
              showToast(formatReadableError(err, 'Riwayat laporan WhatsApp gagal dimuat.'));
            }
          }
        );
      })
      .catch((err) => {
        if (!active) return;
        setLoading(false);
        if (!isNetworkOrOfflineError(err) || !loadCachedProfileSync(authUser.uid)) {
          showToast(formatReadableError(err, 'Gagal menyiapkan profil akun Anda.'));
        }
      });

    return () => {
      active = false;
      if (unsubscribeRecords) unsubscribeRecords();
      if (unsubscribeWaLogs) unsubscribeWaLogs();
    };
  }, [authReady, authUser, authTick, showToast]);

  const handleVerificationReloaded = useCallback(async () => {
    const { data, error } = await supabase.auth.refreshSession();
    if (error) throw error;
    setAuthUser(toAppUser(data.user ?? data.session?.user));
    setAuthTick((t) => t + 1);
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
      setProfileModalOpen(false);
      navigateToLanding();
    } catch (err) {
      showToast(formatReadableError(err, 'Gagal keluar dari akun.'));
    }
  }, [navigateToLanding, showToast]);

  useEffect(() => {
    const cleanupPrint = () => {
      document.body.classList.remove('receipt-print', 'export-print', 'print-bw', 'print-color');
    };
    window.addEventListener('afterprint', cleanupPrint);
    return () => window.removeEventListener('afterprint', cleanupPrint);
  }, []);

  const handlePrintHtml = useCallback((html: string, mode: 'receipt' | 'export' = 'receipt') => {
    const paperMode = loadPaperScaleMode();
    const colorMode = loadPrintColorMode();
    applyPrintPaperConfig(paperMode, mode, colorMode);
    setPrintHtml(html);
    document.body.classList.remove('receipt-print', 'export-print');
    document.body.classList.add(mode === 'export' ? 'export-print' : 'receipt-print');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const container = document.getElementById('receipt-print-area');
        const imgs = container ? Array.from(container.querySelectorAll('img')) : [];
        const waitImages = Promise.all(
          imgs.map((img) => {
            if (img.complete) return Promise.resolve();
            return new Promise<void>((resolve) => {
              const done = () => resolve();
              img.addEventListener('load', done, { once: true });
              img.addEventListener('error', done, { once: true });
            });
          })
        );
        const timeout = new Promise<void>((resolve) => setTimeout(resolve, 350));
        void Promise.race([waitImages, timeout]).then(() => {
          window.print();
          setTimeout(() => {
            document.body.classList.remove(
              'receipt-print',
              'export-print',
              'print-bw',
              'print-color'
            );
          }, 1200);
        });
      });
    });
  }, []);

  const flushOfflineQueue = useCallback(async () => {
    if (!authUser || !authUser.emailVerified) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    if (syncingRef.current) return;

    const uid = authUser.uid;
    const queue = loadPendingQueueSync(uid);
    if (queue.length === 0) return;

    syncingRef.current = true;
    setSyncing(true);

    let remaining = [...queue];
    const succeeded: OfflinePendingOp[] = [];
    let workingProfile = profile || loadCachedProfileSync(uid);

    try {
      for (const op of queue) {
        try {
          if (op.type === 'create' && op.record) {
            await withNetworkTimeout(
              createRecordApi(uid, op.record as Omit<BusinessRecord, '__backendId'>, op.docId),
              10000
            );
          } else if (op.type === 'update' && op.record) {
            await withNetworkTimeout(updateRecordApi(uid, op.record as BusinessRecord), 10000);
          } else if (op.type === 'delete' && op.backendId) {
            await withNetworkTimeout(deleteRecordApi(uid, op.backendId), 10000);
          } else if (op.type === 'profile_update' && op.profileUpdates && workingProfile) {
            const updatedProf = await withNetworkTimeout(
              updateUserProfileApi(workingProfile, op.profileUpdates),
              10000
            );
            workingProfile = updatedProf;
            setProfile(updatedProf);
            saveCachedProfile(uid, updatedProf);
          } else if (op.type === 'restore' && op.records) {
            await withNetworkTimeout(restoreRecordsApi(uid, op.records, cloudRows), 15000);
          } else if (op.type === 'reset') {
            await withNetworkTimeout(resetAllRecordsApi(uid, cloudRows), 15000);
          }

          succeeded.push(op);
          remaining = remaining.filter((item) => item.id !== op.id);
          savePendingQueue(uid, remaining);
          setPendingQueue(remaining);
        } catch (err) {
          if (isNetworkOrOfflineError(err)) {
            break;
          }
          const msg = err instanceof Error ? err.message.toLowerCase() : '';
          if (msg.includes('not-found') || msg.includes('no document to update')) {
            remaining = remaining.filter((item) => item.id !== op.id);
            savePendingQueue(uid, remaining);
            setPendingQueue(remaining);
            continue;
          }
          showToast('Sebagian sinkronisasi tertahan: ' + formatReadableError(err, 'periksa data.'));
          break;
        }
      }

      if (succeeded.length > 0) {
        const meaningful = succeeded.filter((op) => op.kind !== 'sale_sequence');
        const salesOps = succeeded.filter((op) => op.type === 'create' && op.kind === 'sale');
        const salesCount = salesOps.length;
        const salesAmount = salesOps.reduce((sumVal, op) => sumVal + (Number(op.amount) || 0), 0);
        const totalOps = meaningful.length > 0 ? meaningful.length : succeeded.length;
        const recap: OfflineSyncRecap = {
          id: crypto.randomUUID(),
          syncedAt: nowIso(),
          totalOps,
          salesCount,
          salesAmount,
          otherCount: Math.max(0, totalOps - salesCount),
          items: (meaningful.length > 0 ? meaningful : succeeded).map((op) => ({
            label: op.summaryLabel,
            kind: op.kind || op.type,
            amount: Number(op.amount) || 0,
            createdAt: op.createdAt,
          })),
        };
        const updatedRecaps = appendSyncRecap(uid, recap);
        setSyncRecaps(updatedRecaps);

        if (salesCount > 0) {
          showToast(
            `Jaringan normal kembali! ${salesCount} transaksi offline (${money(
              salesAmount
            )}) & ${totalOps} aktivitas berhasil direkap ke cloud.`
          );
        } else {
          showToast(
            `Jaringan normal kembali! ${totalOps} data offline berhasil direkap ke cloud.`
          );
        }
      }
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [authUser, cloudRows, profile, showToast]);

  // Monitor online/offline transitions & auto-sync when connection returns
  useEffect(() => {
    if (!authReady || !authUser || !authUser.emailVerified) return;

    if (!isOnline) {
      if (!wasOfflineRef.current) {
        wasOfflineRef.current = true;
        showToast(
          'Koneksi terputus. Mode Offline aktif — aplikasi tetap bisa dipakai & data akan direkap saat jaringan normal.'
        );
      }
      return;
    }

    wasOfflineRef.current = false;
    void flushOfflineQueue();

    const interval = window.setInterval(() => {
      if (loadPendingQueueSync(authUser.uid).length > 0) {
        void flushOfflineQueue();
      }
    }, 20000);
    return () => window.clearInterval(interval);
  }, [isOnline, authReady, authUser, flushOfflineQueue, showToast]);

  const handleCreate = useCallback(
    async (record: Omit<BusinessRecord, '__backendId'>): Promise<boolean> => {
      if (!authUser || !authUser.emailVerified) return false;
      if (busyRef.current) {
        showToast('Tunggu proses sebelumnya selesai.');
        return false;
      }
      busyRef.current = true;
      setBusy(true);
      const docId = crypto.randomUUID();

      const enqueueCreate = () => {
        const meta = describeRecordOp('create', record);
        const nextQueue = enqueuePendingOp(authUser.uid, {
          id: crypto.randomUUID(),
          type: 'create',
          createdAt: nowIso(),
          docId,
          record,
          summaryLabel: meta.summaryLabel,
          kind: meta.kind,
          amount: meta.amount,
        });
        setPendingQueue(nextQueue);
      };

      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          enqueueCreate();
          return true;
        }
        await withNetworkTimeout(createRecordApi(authUser.uid, record, docId), 5000);
        return true;
      } catch (err) {
        if (isNetworkOrOfflineError(err)) {
          enqueueCreate();
          return true;
        }
        showToast('Gagal menyimpan: ' + formatReadableError(err, 'coba lagi.'));
        return false;
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [authUser, showToast]
  );

  const handleUpdate = useCallback(
    async (record: BusinessRecord): Promise<boolean> => {
      if (!authUser || !authUser.emailVerified) return false;
      if (busyRef.current) {
        showToast('Tunggu proses sebelumnya selesai.');
        return false;
      }
      busyRef.current = true;
      setBusy(true);

      const enqueueUpdate = () => {
        const meta = describeRecordOp('update', record);
        const nextQueue = enqueuePendingOp(authUser.uid, {
          id: crypto.randomUUID(),
          type: 'update',
          createdAt: nowIso(),
          record,
          summaryLabel: meta.summaryLabel,
          kind: meta.kind,
          amount: meta.amount,
        });
        setPendingQueue(nextQueue);
      };

      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          enqueueUpdate();
          return true;
        }
        await withNetworkTimeout(updateRecordApi(authUser.uid, record), 5000);
        return true;
      } catch (err) {
        if (isNetworkOrOfflineError(err)) {
          enqueueUpdate();
          return true;
        }
        showToast('Gagal menyimpan: ' + formatReadableError(err, 'coba lagi.'));
        return false;
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [authUser, showToast]
  );

  const handleDelete = useCallback(
    async (backendId: string): Promise<boolean> => {
      if (!authUser || !authUser.emailVerified) return false;
      const targetRecord = rows.find((r) => r.__backendId === backendId);
      if (
        targetRecord &&
        !isSameDayRecord(targetRecord.date) &&
        Date.now() - deleteAuthTimestampRef.current > 120_000
      ) {
        showToast(
          'Hapus transaksi/item hari sebelumnya wajib verifikasi password akun terlebih dahulu.'
        );
        return false;
      }
      busyRef.current = true;
      setBusy(true);

      const enqueueDelete = () => {
        const meta = describeRecordOp('delete', targetRecord);
        const nextQueue = enqueuePendingOp(authUser.uid, {
          id: crypto.randomUUID(),
          type: 'delete',
          createdAt: nowIso(),
          backendId,
          summaryLabel: meta.summaryLabel,
          kind: meta.kind,
          amount: meta.amount,
        });
        setPendingQueue(nextQueue);
      };

      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          enqueueDelete();
          return true;
        }
        await withNetworkTimeout(deleteRecordApi(authUser.uid, backendId), 5000);
        return true;
      } catch (err) {
        if (isNetworkOrOfflineError(err)) {
          enqueueDelete();
          return true;
        }
        showToast('Gagal menghapus: ' + formatReadableError(err, 'coba lagi.'));
        return false;
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [authUser, rows, showToast]
  );

  const handleRestore = useCallback(
    async (records: Partial<BusinessRecord>[]): Promise<number | null> => {
      if (!authUser || !authUser.emailVerified) return null;
      busyRef.current = true;
      setBusy(true);

      const enqueueRestore = () => {
        const nextQueue = enqueuePendingOp(authUser.uid, {
          id: crypto.randomUUID(),
          type: 'restore',
          createdAt: nowIso(),
          records,
          summaryLabel: `Pulihkan Cadangan (${records.length} catatan)`,
          kind: 'restore',
          amount: 0,
        });
        setPendingQueue(nextQueue);
        return records.length;
      };

      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          return enqueueRestore();
        }
        return await withNetworkTimeout(restoreRecordsApi(authUser.uid, records, rows), 10000);
      } catch (err) {
        if (isNetworkOrOfflineError(err)) {
          return enqueueRestore();
        }
        showToast('Pemulihan gagal: ' + formatReadableError(err, 'coba lagi.'));
        return null;
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [authUser, rows, showToast]
  );

  const handleResetAll = useCallback(async (): Promise<boolean> => {
    if (!authUser || !authUser.emailVerified) return false;
    busyRef.current = true;
    setBusy(true);
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const nextQueue = enqueuePendingOp(authUser.uid, {
          id: crypto.randomUUID(),
          type: 'reset',
          createdAt: nowIso(),
          summaryLabel: 'Reset Seluruh Data Usaha',
          kind: 'reset',
          amount: 0,
        });
        setPendingQueue(nextQueue);
        return true;
      }
      await withNetworkTimeout(resetAllRecordsApi(authUser.uid, rows), 10000);
      return true;
    } catch (err) {
      if (isNetworkOrOfflineError(err)) {
        const nextQueue = enqueuePendingOp(authUser.uid, {
          id: crypto.randomUUID(),
          type: 'reset',
          createdAt: nowIso(),
          summaryLabel: 'Reset Seluruh Data Usaha',
          kind: 'reset',
          amount: 0,
        });
        setPendingQueue(nextQueue);
        return true;
      }
      showToast('Reset gagal: ' + formatReadableError(err, 'coba lagi.'));
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [authUser, rows, showToast]);

  const handleVerifyAccountForReset = useCallback(
    async (password: string): Promise<{ ok: boolean; error?: string }> => {
      const currentUser = await getCurrentAppUser();
      if (!currentUser) {
        return { ok: false, error: 'Sesi akun tidak ditemukan. Silakan masuk ulang.' };
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return {
          ok: false,
          error:
            'Verifikasi password akun memerlukan koneksi internet aktif sebelum melanjutkan.',
        };
      }
      const hasPassword = currentUser.providerData.some((p) => p.providerId === 'password');
      if (hasPassword) {
        if (!currentUser.email) {
          return { ok: false, error: 'Email akun tidak tersedia untuk verifikasi.' };
        }
        if (!password) {
          return { ok: false, error: 'Masukkan password akun Anda untuk menyetujui tindakan ini.' };
        }
        try {
          const { data, error } = await withNetworkTimeout(
            supabase.auth.signInWithPassword({ email: currentUser.email, password }),
            10000
          );
          if (error) throw error;
          if (data.user?.id !== currentUser.uid) {
            return { ok: false, error: 'Akun yang diverifikasi berbeda dengan akun aktif.' };
          }
          deleteAuthTimestampRef.current = Date.now();
          return { ok: true };
        } catch (err) {
          const code =
            typeof err === 'object' && err !== null && 'code' in err
              ? String((err as { code?: unknown }).code)
              : '';
          const msg = err instanceof Error ? err.message : String(err);
          if (code === 'invalid_credentials' || /invalid login credentials/i.test(msg)) {
            return {
              ok: false,
              error: 'Password akun salah. Persetujuan ditolak.',
            };
          }
          if (code === 'over_request_rate_limit' || /rate limit|too many/i.test(msg)) {
            return {
              ok: false,
              error: 'Terlalu banyak percobaan password salah. Tunggu sebentar lalu coba lagi.',
            };
          }
          if (isNetworkOrOfflineError(err) || /failed to fetch/i.test(msg)) {
            return {
              ok: false,
              error: 'Gagal terhubung ke server autentikasi. Periksa koneksi internet Anda.',
            };
          }
          return {
            ok: false,
            error: formatReadableError(err, 'Verifikasi password akun gagal.'),
          };
        }
      }

      try {
        const { data, error } = await withNetworkTimeout(supabase.auth.getUser(), 10000);
        if (error) throw error;
        if (!data.user || data.user.id !== currentUser.uid) {
          return {
            ok: false,
            error: 'Akun Google yang terverifikasi berbeda dengan akun yang sedang aktif.',
          };
        }
        deleteAuthTimestampRef.current = Date.now();
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (isNetworkOrOfflineError(err) || /failed to fetch/i.test(msg)) {
          return {
            ok: false,
            error: 'Gagal terhubung ke server untuk verifikasi akun. Periksa koneksi internet Anda.',
          };
        }
        return {
          ok: false,
          error: formatReadableError(
            err,
            'Verifikasi ulang akun Google gagal. Silakan masuk ulang.'
          ),
        };
      }
    },
    []
  );

  const clearDeleteAuth = useCallback(() => {
    deleteAuthTimestampRef.current = 0;
  }, []);

  const handleSaveWhatsappSettings = useCallback(
    async (settings: {
      whatsappNumber: string;
      waDailyReportEnabled: boolean;
      waReportTime: string;
    }): Promise<boolean> => {
      if (!profile) return false;
      const applyLocalProfile = () => {
        const updatedLocal = { ...profile, ...settings };
        setProfile(updatedLocal);
        saveCachedProfile(profile.uid, updatedLocal);
        const nextQueue = enqueuePendingOp(profile.uid, {
          id: crypto.randomUUID(),
          type: 'profile_update',
          createdAt: nowIso(),
          profileUpdates: settings,
          summaryLabel: 'Perbarui Pengaturan WhatsApp',
          kind: 'profile',
          amount: 0,
        });
        setPendingQueue(nextQueue);
      };

      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          applyLocalProfile();
          return true;
        }
        const updated = await withNetworkTimeout(updateUserProfileApi(profile, settings), 5000);
        setProfile(updated);
        saveCachedProfile(profile.uid, updated);
        return true;
      } catch (err) {
        if (isNetworkOrOfflineError(err)) {
          applyLocalProfile();
          return true;
        }
        showToast('Gagal menyimpan pengaturan WhatsApp: ' + formatReadableError(err, 'coba lagi.'));
        return false;
      }
    },
    [profile, showToast]
  );

  const handleSendWhatsappReportNow = useCallback(
    async (reportDate: string) => {
      if (!authUser || !profile || !isValidWhatsappNumber(profile.whatsappNumber)) {
        showToast('Nomor WhatsApp belum terdaftar dengan valid.');
        return;
      }
      if (waDispatchingRef.current) return;
      waDispatchingRef.current = true;
      try {
        const message = buildDailyWhatsappReportText(rows, profile.businessName, reportDate);
        const res = await dispatchWhatsappDailyReportApi({
          uid: authUser.uid,
          phone: profile.whatsappNumber,
          message,
          reportDate,
          businessName: profile.businessName,
          triggerMode: 'manual_test',
        });
        if (res.delivered) {
          const updated = await updateUserProfileApi(profile, { waLastSentDate: reportDate });
          setProfile(updated);
          showToast(`Laporan keuangan harian berhasil dikirim ke WhatsApp (${res.provider}).`);
        } else if (res.status === 'pending_gateway') {
          showToast(
            'Riwayat tercatat, namun token gateway WA server belum diatur. Gunakan tombol Buka di WhatsApp untuk kirim instan.'
          );
        } else {
          showToast('Pengiriman WhatsApp gagal: ' + res.errorMessage);
        }
      } catch (err) {
        showToast('Gagal mengirim laporan WhatsApp: ' + formatReadableError(err, 'coba lagi.'));
      } finally {
        waDispatchingRef.current = false;
      }
    },
    [authUser, profile, rows, showToast]
  );

  // Automatic daily 22:00 WhatsApp financial report scheduler
  useEffect(() => {
    if (
      !authReady ||
      !authUser ||
      !authUser.emailVerified ||
      !profile ||
      !profile.waDailyReportEnabled ||
      !isValidWhatsappNumber(profile.whatsappNumber) ||
      loading
    ) {
      return;
    }

    const checkAndDispatchDailyReport = async () => {
      if (waDispatchingRef.current) return;
      const now = new Date();
      const todayStr = dayKey(now);
      if (profile.waLastSentDate === todayStr) return;

      const targetTime = profile.waReportTime || '22:00';
      const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      if (currentHHMM < targetTime) return;

      waDispatchingRef.current = true;
      try {
        const message = buildDailyWhatsappReportText(rows, profile.businessName, todayStr);
        const res = await dispatchWhatsappDailyReportApi({
          uid: authUser.uid,
          phone: profile.whatsappNumber,
          message,
          reportDate: todayStr,
          businessName: profile.businessName,
          triggerMode: 'auto_2200',
        });
        const updated = await updateUserProfileApi(profile, { waLastSentDate: todayStr });
        setProfile(updated);
        if (res.delivered) {
          showToast(`Laporan keuangan harian (${targetTime}) otomatis terkirim ke WhatsApp.`);
        } else if (res.status === 'pending_gateway') {
          showToast(
            `Jadwal laporan harian ${targetTime} tercatat. Atur token gateway WA di server atau kirim lewat menu Laporan.`
          );
        }
      } catch {
        // Logged via handleDbError
      } finally {
        waDispatchingRef.current = false;
      }
    };

    void checkAndDispatchDailyReport();
    const timer = window.setInterval(() => {
      void checkAndDispatchDailyReport();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [authReady, authUser, profile, rows, loading, showToast]);

  function openProfileModal() {
    if (!profile) return;
    setEditDisplayName(profile.displayName);
    setEditBusinessName(profile.businessName);
    setEditPhoneNumber(profile.phoneNumber || '');
    setEditAddress(profile.address || '');
    setEditSocialMedia(profile.socialMedia || '');
    setEditLogoUrl(profile.logoUrl || '');
    setEditWhatsappNumber(profile.whatsappNumber);
    setEditWaEnabled(profile.waDailyReportEnabled);
    setProfileModalOpen(true);
  }

  async function handleModalLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setEditLogoProcessing(true);
    try {
      const compressed = await compressLogoImage(file);
      setEditLogoUrl(compressed);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memproses logo toko.');
    } finally {
      setEditLogoProcessing(false);
    }
  }

  const handleSaveUserProfilePage = useCallback(
    async (updates: {
      displayName: string;
      businessName: string;
      phoneNumber: string;
      address: string;
      socialMedia: string;
      logoUrl?: string;
      whatsappNumber?: string;
      waDailyReportEnabled?: boolean;
    }): Promise<boolean> => {
      if (!profile) return false;
      setBusy(true);
      const applyOffline = () => {
        const updatedLocal = { ...profile, ...updates };
        setProfile(updatedLocal);
        saveCachedProfile(profile.uid, updatedLocal);
        setPendingQueue(
          enqueuePendingOp(profile.uid, {
            id: crypto.randomUUID(),
            type: 'profile_update',
            createdAt: nowIso(),
            profileUpdates: updates,
            summaryLabel: 'Perbarui Profil Usaha & Logo',
            kind: 'profile',
            amount: 0,
          })
        );
      };
      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          applyOffline();
          return true;
        }
        const updated = await withNetworkTimeout(updateUserProfileApi(profile, updates), 5000);
        setProfile(updated);
        saveCachedProfile(profile.uid, updated);
        return true;
      } catch (err) {
        if (isNetworkOrOfflineError(err)) {
          applyOffline();
          return true;
        }
        showToast('Gagal memperbarui profil user: ' + formatReadableError(err, 'coba lagi.'));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [profile, showToast]
  );

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    if (!editDisplayName.trim() || !editBusinessName.trim()) {
      showToast('Nama pemilik dan nama usaha wajib diisi.');
      return;
    }
    const cleanPhone = normalizeWhatsappNumber(editWhatsappNumber);
    if (editWaEnabled && !isValidWhatsappNumber(cleanPhone)) {
      showToast('Masukkan nomor WhatsApp yang valid untuk mengaktifkan laporan harian.');
      return;
    }
    if (cleanPhone && !isValidWhatsappNumber(cleanPhone)) {
      showToast('Format nomor WhatsApp tidak valid.');
      return;
    }
    const profilePatch = {
      displayName: editDisplayName,
      businessName: editBusinessName,
      phoneNumber: editPhoneNumber,
      address: editAddress,
      socialMedia: editSocialMedia,
      logoUrl: editLogoUrl,
      whatsappNumber: cleanPhone,
      waDailyReportEnabled: editWaEnabled && Boolean(cleanPhone),
    };
    setBusy(true);
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const updatedLocal = { ...profile, ...profilePatch };
        setProfile(updatedLocal);
        saveCachedProfile(profile.uid, updatedLocal);
        setPendingQueue(
          enqueuePendingOp(profile.uid, {
            id: crypto.randomUUID(),
            type: 'profile_update',
            createdAt: nowIso(),
            profileUpdates: profilePatch,
            summaryLabel: 'Perbarui Profil Usaha & Logo',
            kind: 'profile',
            amount: 0,
          })
        );
        setProfileModalOpen(false);
        showToast('Profil user disimpan lokal (mode offline) & akan direkap saat online.');
        return;
      }
      const updated = await withNetworkTimeout(updateUserProfileApi(profile, profilePatch), 5000);
      setProfile(updated);
      saveCachedProfile(profile.uid, updated);
      setProfileModalOpen(false);
      showToast('Profil user & logo toko diperbarui.');
    } catch (err) {
      if (isNetworkOrOfflineError(err)) {
        const updatedLocal = { ...profile, ...profilePatch };
        setProfile(updatedLocal);
        saveCachedProfile(profile.uid, updatedLocal);
        setPendingQueue(
          enqueuePendingOp(profile.uid, {
            id: crypto.randomUUID(),
            type: 'profile_update',
            createdAt: nowIso(),
            profileUpdates: profilePatch,
            summaryLabel: 'Perbarui Profil Usaha & Logo',
            kind: 'profile',
            amount: 0,
          })
        );
        setProfileModalOpen(false);
        showToast('Profil user disimpan lokal (jaringan terputus) & akan direkap saat normal.');
        return;
      }
      showToast('Gagal memperbarui profil: ' + formatReadableError(err, 'coba lagi.'));
    } finally {
      setBusy(false);
    }
  }

  const lowStockCount = useMemo(
    () => byKind(rows, 'product').filter((p) => stockLeft(rows, p) < 5).length,
    [rows]
  );

  const dueSoonCount = useMemo(
    () =>
      allDebts(rows).filter((d) => {
        const rem = debtRemaining(rows, d);
        if (rem <= 0 || !d.due) return false;
        const days = Math.ceil(
          (new Date(d.due + 'T23:59:59').getTime() - Date.now()) / 86400000
        );
        return days <= 7;
      }).length,
    [rows]
  );

  const quickSearchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];
    const results: { key: string; title: string; subtitle: string; target: PageId }[] = [];

    QUICK_MENU_ITEMS.forEach((m) => {
      if (m.id === 'superadmin' && !isSuperAdmin) return;
      if (m.label.toLowerCase().includes(q) || m.keywords.includes(q)) {
        results.push({
          key: `menu-${m.id}`,
          title: m.label,
          subtitle: 'Menu aplikasi',
          target: m.id,
        });
      }
    });

    byKind(rows, 'product')
      .filter((p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((p) => {
        results.push({
          key: `prod-${p.ref_id}`,
          title: p.name,
          subtitle: `Produk · ${p.category} · Stok ${stockLeft(rows, p)}`,
          target: 'products',
        });
      });

    byKind(rows, 'sale')
      .filter(
        (s) =>
          saleNumber(rows, s).toLowerCase().includes(q) ||
          (s.detail || '').toLowerCase().includes(q)
      )
      .slice(-3)
      .reverse()
      .forEach((s) => {
        results.push({
          key: `sale-${s.ref_id}`,
          title: saleNumber(rows, s),
          subtitle: `Transaksi · ${money(saleTotal(s))}`,
          target: 'history',
        });
      });

    return results.slice(0, 7);
  }, [globalQuery, rows, isSuperAdmin]);

  if (appView === 'landing') {
    return (
      <LandingPage
        isAuthenticated={Boolean(authReady && authUser && authUser.emailVerified)}
        onEnterApp={navigateToWorkspace}
      />
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-blue-mesh grid place-items-center px-6">
        <div className="rounded-3xl glass-surface-strong px-8 py-6 text-center">
          <div className="mx-auto flex justify-center">
            <BrandIcon size="lg" />
          </div>
          <p className="mt-3 text-sm font-bold text-[#0F172A]">Menyiapkan sesi Kura Flow-In...</p>
        </div>
      </div>
    );
  }

  if (!authUser || !authUser.emailVerified) {
    return (
      <AuthScreen
        unverifiedUser={authUser && !authUser.emailVerified ? authUser : null}
        initialMode={initialAuthMode}
        selectedPlanBadge={selectedPlanBadge}
        onBackToLanding={navigateToLanding}
        onVerificationReloaded={handleVerificationReloaded}
        onPendingProfileMeta={handlePendingProfileMeta}
      />
    );
  }

  return (
    <>
      <div
        id="app-shell"
        className={`flex bg-transparent overflow-x-hidden ${
          page === 'dashboard' ? 'min-h-dvh lg:h-dvh lg:overflow-hidden' : 'min-h-screen'
        }`}
      >
        <Sidebar
          activePage={page}
          profile={profile}
          isSuperAdmin={isSuperAdmin}
          lowStockCount={lowStockCount}
          dueSoonCount={dueSoonCount}
          onNavigate={setPage}
          onOpenProfileModal={openProfileModal}
          onGoToLanding={navigateToLanding}
          onSignOut={handleSignOut}
        />

        <main
          className={`min-w-0 flex-1 bg-transparent max-w-[1600px] mx-auto px-3 sm:px-4 md:px-6 lg:px-7 ${
            page === 'dashboard'
              ? 'pt-2.5 pb-3 flex flex-col lg:h-dvh lg:overflow-hidden'
              : 'pt-3 pb-12 md:pt-5'
          }`}
        >
          <header
            className={`app-topbar shrink-0 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/85 bg-white/70 px-3.5 sm:px-4 shadow-[0_12px_30px_-14px_rgba(37,99,235,0.18)] backdrop-blur-xl ${
              page === 'dashboard' ? 'min-h-[54px] py-1.5' : 'min-h-[64px] py-2.5'
            }`}
          >
            {/* Search Bar (Left) */}
            <div className="relative flex-1 min-w-[200px] max-w-[440px]">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#2563eb]" />
              <input
                type="search"
                value={globalQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
                onChange={(e) => setGlobalQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && quickSearchResults.length > 0) {
                    setPage(quickSearchResults[0].target);
                    setGlobalQuery('');
                    setSearchFocused(false);
                  }
                }}
                aria-label="Cari menu, produk, atau transaksi"
                placeholder={`Cari menu, produk, atau ${PAGE_TITLES[page].toLowerCase()}...`}
                className="h-9 w-full rounded-xl border border-[#bfdbfe]/80 bg-white/95 pr-3 pl-9 text-[13px] font-medium text-[#0f172a] placeholder:text-[#64748b] transition-colors focus:border-[#2563eb] focus:bg-white focus:outline-none"
              />

              {searchFocused && globalQuery.trim().length > 0 && (
                <div className="absolute top-full left-0 right-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-lg">
                  {quickSearchResults.length === 0 ? (
                    <div className="px-3.5 py-3 text-xs text-[#64748b]">
                      Tidak ditemukan hasil untuk &ldquo;{globalQuery}&rdquo;.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#f1f5f9]">
                      {quickSearchResults.map((res) => (
                        <button
                          key={res.key}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setPage(res.target);
                            setGlobalQuery('');
                            setSearchFocused(false);
                          }}
                          className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#eff6ff]"
                        >
                          <div className="min-w-0">
                            <strong className="block truncate text-xs font-semibold text-[#0f172a]">
                              {res.title}
                            </strong>
                            <span className="block truncate text-[11px] text-[#64748b]">
                              {res.subtitle}
                            </span>
                          </div>
                          <span className="shrink-0 text-[11px] font-semibold text-[#2563eb]">
                            Buka →
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Controls */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <PWAInstallButton compact onInstalledToast={showToast} />

              <button
                type="button"
                onClick={() => setOfflineModalOpen(true)}
                title="Status Koneksi, Mode Offline & Rekap Sinkronisasi"
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold whitespace-nowrap transition-colors ${
                  !isOnline
                    ? 'border-[#f59e0b] bg-[#fffbeb] text-[#92400e]'
                    : pendingQueue.length > 0
                    ? 'border-[#f472b6] bg-[#fdf2f8] text-[#db2777]'
                    : 'border-[#86efac] bg-[#f0fdf4] text-[#15803d]'
                }`}
              >
                {syncing ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : isOnline ? (
                  <Wifi className="h-3.5 w-3.5" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {syncing
                    ? 'Menyinkron...'
                    : !isOnline
                    ? `Offline (${pendingQueue.length})`
                    : pendingQueue.length > 0
                    ? `Rekap (${pendingQueue.length})`
                    : 'Online · Terekap'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setThemeModalOpen(true)}
                title="Ubah warna tema aplikasi (tunggal atau gradasi)"
                aria-label="Ubah warna tema aplikasi"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#334155] transition-colors hover:border-[#bfdbfe] hover:bg-[#eff6ff]"
              >
                <Palette className="h-4 w-4 text-[#2563eb]" />
                <span className="hidden sm:inline">Tema</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (lowStockCount > 0) setPage('products');
                  else if (dueSoonCount > 0) setPage('debts');
                  else showToast('Semua stok barang dan tagihan dalam kondisi aman.');
                }}
                title="Lihat item yang perlu perhatian"
                aria-label="Lihat item yang perlu perhatian"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#e2e8f0] bg-white text-[#475569] transition-colors hover:border-[#fbcfe8] hover:bg-[#fdf2f8] hover:text-[#db2777]"
              >
                <Bell className="h-4 w-4" />
                {lowStockCount + dueSoonCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#ec4899]" />
                )}
              </button>

              <button
                type="button"
                onClick={openProfileModal}
                title="Ubah nama usaha & pemilik"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-left text-xs font-semibold text-[#0f172a] transition-colors hover:border-[#bfdbfe] hover:bg-[#eff6ff]/50"
              >
                <span className="grid h-5 w-5 place-items-center rounded-full bg-gradient-to-br from-[#dbeafe] to-[#fce7f3] text-[10px] font-extrabold text-[#1d4ed8]">
                  {getUserInitials(profile, authUser)}
                </span>
                <span className="hidden sm:inline max-w-[120px] truncate">
                  {profile?.displayName || authUser.email}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPage('reports')}
                className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#0f172a] transition-colors hover:bg-[#f8fafc] whitespace-nowrap"
              >
                <span>Laporan</span>
              </button>

              <button
                type="button"
                onClick={() => setPage('pos')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#ec4899] px-3.5 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95 whitespace-nowrap"
              >
                <span aria-hidden="true" className="text-sm leading-none">+</span>
                <span>Transaksi Baru</span>
              </button>
            </div>
          </header>

          {loading ? (
            <div className="py-16 text-center text-sm text-[#64748b]">
              Memuat data usaha Anda...
            </div>
          ) : (
            <>
              {page === 'dashboard' && (
                <DashboardPage
                  rows={rows}
                  businessName={profile?.businessName || 'Kura Flow-In'}
                  onNavigate={setPage}
                />
              )}
              {page === 'products' && (
                <ProductsPage
                  rows={rows}
                  busy={busy}
                  accountEmail={authUser.email || profile?.email || ''}
                  hasPasswordProvider={authUser.providerData.some(
                    (p) => p.providerId === 'password'
                  )}
                  onVerifyAccountAuth={handleVerifyAccountForReset}
                  onClearDeleteAuth={clearDeleteAuth}
                  onCreate={handleCreate}
                  onUpdate={handleUpdate}
                  onDelete={handleDelete}
                  onToast={showToast}
                />
              )}
              {page === 'pos' && (
                <PosPage
                  rows={rows}
                  profile={profile}
                  busy={busy}
                  accountEmail={authUser.email || profile?.email || ''}
                  hasPasswordProvider={authUser.providerData.some(
                    (p) => p.providerId === 'password'
                  )}
                  onVerifyAccountAuth={handleVerifyAccountForReset}
                  onClearDeleteAuth={clearDeleteAuth}
                  onCreate={handleCreate}
                  onUpdate={handleUpdate}
                  onDelete={handleDelete}
                  onPrintHtml={handlePrintHtml}
                  onToast={showToast}
                />
              )}
              {page === 'history' && (
                <HistoryPage
                  rows={rows}
                  profile={profile}
                  busy={busy}
                  accountEmail={authUser.email || profile?.email || ''}
                  hasPasswordProvider={authUser.providerData.some(
                    (p) => p.providerId === 'password'
                  )}
                  onVerifyAccountAuth={handleVerifyAccountForReset}
                  onClearDeleteAuth={clearDeleteAuth}
                  onCreate={handleCreate}
                  onUpdate={handleUpdate}
                  onDelete={handleDelete}
                  onPrintHtml={handlePrintHtml}
                  onToast={showToast}
                />
              )}
              {page === 'finance' && (
                <FinancePage
                  rows={rows}
                  busy={busy}
                  onCreate={handleCreate}
                  onToast={showToast}
                />
              )}
              {page === 'reports' && (
                <ReportsPage
                  rows={rows}
                  profile={profile}
                  waLogs={waLogs}
                  busy={busy}
                  onSaveWhatsappSettings={handleSaveWhatsappSettings}
                  onSendWhatsappReportNow={handleSendWhatsappReportNow}
                  onPrintHtml={handlePrintHtml}
                  onToast={showToast}
                />
              )}
              {page === 'debts' && (
                <DebtsPage
                  rows={rows}
                  busy={busy}
                  onCreate={handleCreate}
                  onToast={showToast}
                />
              )}
              {page === 'data' && (
                <DataPage
                  rows={rows}
                  busy={busy}
                  accountEmail={authUser.email || profile?.email || ''}
                  hasPasswordProvider={authUser.providerData.some(
                    (p) => p.providerId === 'password'
                  )}
                  onVerifyResetAuth={handleVerifyAccountForReset}
                  onRestore={handleRestore}
                  onResetAll={handleResetAll}
                  onResetLocalState={() => {}}
                  onToast={showToast}
                />
              )}
              {page === 'profile' && (
                <ProfilePage
                  profile={profile}
                  busy={busy}
                  onSaveProfile={handleSaveUserProfilePage}
                  onNavigate={setPage}
                  onToast={showToast}
                />
              )}
              {page === 'superadmin' && isSuperAdmin && (
                <SuperAdminPage
                  currentUid={authUser.uid}
                  onPrintHtml={handlePrintHtml}
                  onToast={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      <Modal
        open={profileModalOpen}
        title="Profil Usaha"
        onClose={() => setProfileModalOpen(false)}
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="flex items-center gap-3.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3">
            <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-[#e2e8f0] bg-white p-1">
              {isSafeLogoSrc(editLogoUrl) ? (
                <img
                  src={editLogoUrl}
                  alt={editBusinessName || 'Logo Toko'}
                  className="h-full w-full rounded-lg object-contain"
                />
              ) : (
                <span className="grid h-full w-full place-items-center rounded-lg bg-gradient-to-br from-[#2563EB] to-[#0284C7] text-sm font-extrabold text-white">
                  {(editBusinessName || editDisplayName || 'KF').slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-xs font-bold text-[#0f172a]">Foto / Logo Toko</div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={modalLogoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleModalLogoChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={editLogoProcessing || busy}
                  onClick={() => modalLogoInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#bfdbfe] bg-white px-2.5 py-1 text-xs font-semibold text-[#2563eb] hover:bg-[#eff6ff] disabled:opacity-50"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>
                    {editLogoProcessing
                      ? 'Memproses...'
                      : isSafeLogoSrc(editLogoUrl)
                      ? 'Ganti Logo'
                      : 'Upload Logo'}
                  </span>
                </button>
                {isSafeLogoSrc(editLogoUrl) && (
                  <button
                    type="button"
                    disabled={editLogoProcessing || busy}
                    onClick={() => setEditLogoUrl('')}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#fecaca] bg-white px-2 py-1 text-xs font-semibold text-[#dc2626] hover:bg-[#fef2f2]"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>
            </div>
          </div>
          <div>
            <label htmlFor="prof-owner" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Nama Pemilik
            </label>
            <input
              id="prof-owner"
              required
              maxLength={120}
              value={editDisplayName}
              onChange={(e) => setEditDisplayName(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm text-[#0f172a]"
            />
          </div>
          <div>
            <label htmlFor="prof-biz" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Nama Usaha / Toko
            </label>
            <input
              id="prof-biz"
              required
              maxLength={120}
              value={editBusinessName}
              onChange={(e) => setEditBusinessName(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm text-[#0f172a]"
            />
          </div>
          <div>
            <label htmlFor="prof-hp" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Nomor HP
            </label>
            <input
              id="prof-hp"
              type="tel"
              maxLength={24}
              placeholder="Contoh: 081234567890"
              value={editPhoneNumber}
              onChange={(e) => setEditPhoneNumber(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm font-mono-num text-[#0f172a]"
            />
          </div>
          <div>
            <label htmlFor="prof-addr" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Alamat
            </label>
            <textarea
              id="prof-addr"
              rows={2}
              maxLength={300}
              placeholder="Alamat usaha / pemilik"
              value={editAddress}
              onChange={(e) => setEditAddress(e.target.value)}
              className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm text-[#0f172a]"
            />
          </div>
          <div>
            <label htmlFor="prof-social" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Media Sosial
            </label>
            <input
              id="prof-social"
              type="text"
              maxLength={200}
              placeholder="Contoh: IG @usahakita · TikTok @usahakita"
              value={editSocialMedia}
              onChange={(e) => setEditSocialMedia(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm text-[#0f172a]"
            />
          </div>
          <div>
            <label htmlFor="prof-wa" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Nomor WhatsApp Terdaftar (Laporan Harian 22.00)
            </label>
            <input
              id="prof-wa"
              type="tel"
              maxLength={24}
              placeholder="Contoh: 081234567890"
              value={editWhatsappNumber}
              onChange={(e) => setEditWhatsappNumber(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm font-mono-num text-[#0f172a]"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#0f172a]">
            <input
              type="checkbox"
              checked={editWaEnabled}
              onChange={(e) => setEditWaEnabled(e.target.checked)}
            />
            Aktifkan laporan keuangan harian otomatis pukul 22.00
          </label>
          <p className="text-xs text-[#64748b]">
            Akun terdaftar: <strong className="text-[#0f172a]">{profile?.email}</strong>
          </p>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setProfileModalOpen(false)}
              className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-sm font-semibold text-[#334155] hover:bg-[#f8fafc]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
            >
              {busy ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={themeModalOpen}
        title="Pengaturan Tema & Warna"
        onClose={() => setThemeModalOpen(false)}
      >
        <div className="space-y-4">
          <ThemePickerPanel />
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => setThemeModalOpen(false)}
              className="rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1d4ed8]"
            >
              Selesai
            </button>
          </div>
        </div>
      </Modal>

      <OfflineSyncModal
        open={offlineModalOpen}
        onClose={() => setOfflineModalOpen(false)}
        isOnline={isOnline}
        syncing={syncing}
        pendingQueue={pendingQueue}
        syncRecaps={syncRecaps}
        onSyncNow={flushOfflineQueue}
        onToast={showToast}
      />

      <OfflineIndicator
        pendingCount={pendingQueue.length}
        onOpenModal={() => setOfflineModalOpen(true)}
      />

      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed right-5 bottom-5 z-50 max-w-[360px] rounded-xl border border-[#bfdbfe]/30 bg-[#0f172a] px-4 py-3 text-sm font-medium text-white shadow-xl"
        >
          {toastMsg}
        </div>
      )}

      <article
        id="receipt-print-area"
        aria-label="Struk penjualan"
        dangerouslySetInnerHTML={{ __html: printHtml }}
      />
    </>
  );
}
