import React from 'react';
import {
  CheckCircle2,
  CloudOff,
  CloudUpload,
  HardDriveDownload,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { fmtDateTime, money } from '../utils/ledger';
import type { OfflinePendingOp, OfflineSyncRecap } from '../utils/offlineStore';
import { Modal } from './Modal';
import { PWAInstallButton } from './PWAInstallButton';

interface OfflineIndicatorProps {
  pendingCount: number;
  onOpenModal: () => void;
}

export function OfflineIndicator({ pendingCount, onOpenModal }: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus();

  if (isOnline && pendingCount === 0) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={onOpenModal}
      className={`no-print fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold shadow-lg ${
        !isOnline
          ? 'border-[#f59e0b] bg-[#fffbeb] text-[#92400e]'
          : 'border-[#93c5fd] bg-[#eff6ff] text-[#1d4ed8]'
      }`}
    >
      <span
        className={`h-2.5 w-2.5 rounded-full animate-pulse ${
          !isOnline ? 'bg-[#d97706]' : 'bg-[#2563eb]'
        }`}
      />
      <span>
        {!isOnline
          ? `Mode Offline Aktif · ${pendingCount} Data Tersimpan Lokal`
          : `${pendingCount} Data Offline Menunggu Rekap Cloud`}
      </span>
    </button>
  );
}

interface OfflineSyncModalProps {
  open: boolean;
  onClose: () => void;
  isOnline: boolean;
  syncing: boolean;
  pendingQueue: OfflinePendingOp[];
  syncRecaps: OfflineSyncRecap[];
  onSyncNow: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function OfflineSyncModal({
  open,
  onClose,
  isOnline,
  syncing,
  pendingQueue,
  syncRecaps,
  onSyncNow,
  onToast,
}: OfflineSyncModalProps) {
  const { isInstalled } = usePWAInstall();

  const pendingSalesCount = pendingQueue.filter(
    (op) => op.type === 'create' && op.kind === 'sale'
  ).length;
  const pendingSalesAmount = pendingQueue
    .filter((op) => op.type === 'create' && op.kind === 'sale')
    .reduce((acc, op) => acc + (Number(op.amount) || 0), 0);

  return (
    <Modal open={open} title="Mode Offline, Aplikasi & Rekap Cloud" onClose={onClose}>
      <div className="space-y-4">
        {/* Status Card */}
        <div className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white shadow-xs ${
                  isOnline
                    ? 'bg-gradient-to-br from-[#2563eb] to-[#16a34a]'
                    : 'bg-gradient-to-br from-[#d97706] to-[#ec4899]'
                }`}
              >
                {isOnline ? <Wifi className="h-5 w-5" /> : <WifiOff className="h-5 w-5" />}
              </div>
              <div>
                <div className="text-sm font-extrabold text-[#0f172a]">
                  {isOnline ? 'Jaringan Normal (Online)' : 'Jaringan Terputus (Mode Offline)'}
                </div>
                <div className="text-xs font-medium text-[#334155]">
                  {isInstalled
                    ? 'Berjalan sebagai Aplikasi Terpasang · Penyimpanan Lokal Aktif'
                    : 'Cache Offline & Penyimpanan Darurat Perangkat Aktif'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <PWAInstallButton onInstalledToast={onToast} />
              {isOnline && pendingQueue.length > 0 && (
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => void onSyncNow()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#ec4899] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  <span>{syncing ? 'Menyinkronkan...' : 'Sinkronkan & Rekap'}</span>
                </button>
              )}
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-[#334155]">
            Jika terjadi gangguan internet atau mati lampu, Anda tetap dapat membuka aplikasi,
            melayani kasir, mencetak struk, mencatat pengeluaran, dan stok tetap terpotong. Semua
            perubahan tersimpan aman di perangkat dan akan otomatis direkap ke cloud begitu jaringan
            kembali normal.
          </p>
        </div>

        {/* Pending Queue Section */}
        <div className="rounded-xl border border-[#e2e8f0] bg-white p-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#0f172a]">
              {pendingQueue.length > 0 ? (
                <CloudOff className="h-4 w-4 text-[#db2777]" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-[#16a34a]" />
              )}
              <span>Antrean Data Belum Terekap ({pendingQueue.length})</span>
            </h3>
            {pendingSalesCount > 0 && (
              <span className="rounded-lg bg-[#fdf2f8] px-2.5 py-1 font-mono-num text-xs font-bold text-[#db2777]">
                {pendingSalesCount} Penjualan · {money(pendingSalesAmount)}
              </span>
            )}
          </div>

          {pendingQueue.length === 0 ? (
            <div className="rounded-xl border border-[#dcfce7] bg-[#f0fdf4] px-3.5 py-3 text-xs font-semibold text-[#166534]">
              Semua transaksi dan data usaha sudah terekap penuh ke database cloud.
            </div>
          ) : (
            <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
              {pendingQueue.map((op) => (
                <div
                  key={op.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#fbcfe8] bg-[#fdf2f8]/60 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <strong className="block truncate font-bold text-[#0f172a]">
                      {op.summaryLabel}
                    </strong>
                    <span className="block text-[11px] text-[#334155]">
                      Dicatat lokal: {fmtDateTime(op.createdAt)}
                    </span>
                  </div>
                  {Number(op.amount) > 0 && (
                    <strong className="shrink-0 font-mono-num font-bold text-[#db2777]">
                      {money(op.amount)}
                    </strong>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sync Recap History */}
        <div className="rounded-xl border border-[#e2e8f0] bg-white p-4">
          <h3 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-[#0f172a]">
            <CloudUpload className="h-4 w-4 text-[#2563eb]" />
            <span>Riwayat Rekap Otomatis Saat Online ({syncRecaps.length})</span>
          </h3>

          {syncRecaps.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-3 text-xs text-[#334155]">
              <HardDriveDownload className="h-4 w-4 shrink-0 text-[#2563eb]" />
              <span>
                Belum ada riwayat rekapan offline. Saat ada transaksi di mode offline lalu jaringan
                pulih, ringkasan rekapan otomatis akan muncul di sini.
              </span>
            </div>
          ) : (
            <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1">
              {syncRecaps.map((recap) => (
                <div
                  key={recap.id}
                  className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff]/50 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-[#0f172a]">
                      Terekap {recap.totalOps} aktivitas ({fmtDateTime(recap.syncedAt)})
                    </strong>
                    {recap.salesCount > 0 && (
                      <span className="rounded-md bg-[#2563eb] px-2 py-0.5 font-mono-num text-[11px] font-bold text-white">
                        {recap.salesCount} Kasir · {money(recap.salesAmount)}
                      </span>
                    )}
                  </div>
                  <ul className="mt-2 space-y-1 border-t border-[#bfdbfe]/60 pt-2 text-[11px] text-[#334155]">
                    {recap.items
                      .filter((it) => it.kind !== 'sale_sequence')
                      .slice(0, 6)
                      .map((it, idx) => (
                        <li key={idx} className="flex items-center justify-between gap-2">
                          <span className="truncate">• {it.label}</span>
                          {it.amount > 0 && (
                            <strong className="shrink-0 font-mono-num text-[#0f172a]">
                              {money(it.amount)}
                            </strong>
                          )}
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-bold text-[#0f172a]"
          >
            Tutup
          </button>
        </div>
      </div>
    </Modal>
  );
}
