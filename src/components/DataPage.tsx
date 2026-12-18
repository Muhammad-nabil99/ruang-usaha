import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  Lock,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import type { BusinessRecord } from '../types';
import { copyToClipboard, dayKey, downloadBlob, nowIso } from '../utils/ledger';
import { Modal } from './Modal';

interface DataPageProps {
  rows: BusinessRecord[];
  busy: boolean;
  accountEmail: string;
  hasPasswordProvider: boolean;
  onVerifyResetAuth: (password: string) => Promise<{ ok: boolean; error?: string }>;
  onRestore: (records: Partial<BusinessRecord>[]) => Promise<number | null>;
  onResetAll: () => Promise<boolean>;
  onResetLocalState: () => void;
  onToast: (msg: string) => void;
}

const RESET_LABELS: Record<string, string> = {
  product: 'Produk dan stok awal',
  restock: 'Restok dan tambahan stok',
  batch: 'Batch produksi',
  sale: 'Penjualan dan transaksi void',
  customer_payment: 'Pembayaran piutang customer',
  payment: 'Cicilan hutang supplier',
  debt: 'Hutang supplier',
  expense: 'Pengeluaran operasional',
  capital: 'Modal dan pemasukan',
  stock_adjustment: 'Koreksi stok',
  deleted_product: 'Catatan produk dihapus',
};

export function DataPage({
  rows,
  busy,
  accountEmail,
  hasPasswordProvider,
  onVerifyResetAuth,
  onRestore,
  onResetAll,
  onResetLocalState,
  onToast,
}: DataPageProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [incomingRecords, setIncomingRecords] = useState<Partial<BusinessRecord>[] | null>(
    null
  );
  const [restoreOpen, setRestoreOpen] = useState(false);

  // Two-step Reset modal state
  const [resetStep, setResetStep] = useState<0 | 1 | 2>(0);
  const [resetWithBackup, setResetWithBackup] = useState(false);
  const [resetPhrase, setResetPhrase] = useState('');
  const [resetBackupCopied, setResetBackupCopied] = useState(false);
  const [resetSavedConfirmed, setResetSavedConfirmed] = useState(false);
  const [resetSureConfirmed, setResetSureConfirmed] = useState(false);
  const [resetPassword, setResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetGoogleVerified, setResetGoogleVerified] = useState(false);
  const [verifyingReset, setVerifyingReset] = useState(false);
  const [resetAuthError, setResetAuthError] = useState('');
  const [resetStatus, setResetStatus] = useState('');

  const summaryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    rows.forEach((r) => counts.set(r.kind, (counts.get(r.kind) || 0) + 1));
    const allKeys = [...new Set([...Object.keys(RESET_LABELS), ...counts.keys()])];
    return allKeys.map((k) => ({
      key: k,
      label: RESET_LABELS[k] || 'Catatan ' + k,
      count: counts.get(k) || 0,
    }));
  }, [rows]);

  function makeBackupJson(): string {
    return JSON.stringify(
      {
        format: 'ruang-usaha-v1',
        exported_at: nowIso(),
        records: rows.map(({ __backendId: _omit, ...rest }) => rest),
      },
      null,
      2
    );
  }

  async function handleCopyBackup() {
    const ok = await copyToClipboard(makeBackupJson());
    onToast(
      ok
        ? 'Berhasil disalin. Tempel ke berkas Anda.'
        : 'Tidak dapat menyalin di browser ini.'
    );
  }

  function handleDownloadBackup() {
    const filename = `kura-flow-in-backup-${dayKey(nowIso())}.json`;
    downloadBlob(makeBackupJson(), filename, 'application/json;charset=utf-8');
    onToast(`Berkas ${filename} berhasil diunduh.`);
  }

  async function handleCheckRestoreFile() {
    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      onToast('Pilih berkas JSON terlebih dahulu.');
      return;
    }
    let data: { format?: string; records?: unknown };
    try {
      data = JSON.parse(await file.text());
    } catch {
      onToast('Berkas JSON tidak valid.');
      return;
    }
    if (
      (data.format !== 'ruang-usaha-v1' && data.format !== 'kura-flow-in-v1') ||
      !Array.isArray(data.records)
    ) {
      onToast('Format cadangan tidak dikenali.');
      return;
    }
    const existing = new Set(rows.map((r) => `${r.ref_id}|${r.kind}`));
    const incoming = data.records.filter(
      (r): r is Partial<BusinessRecord> =>
        Boolean(r) &&
        typeof r.ref_id === 'string' &&
        typeof r.kind === 'string' &&
        !existing.has(`${r.ref_id}|${r.kind}`)
    );
    if (rows.length + incoming.length > 999) {
      onToast('Pemulihan melebihi batas 999 catatan.');
      return;
    }
    if (!incoming.length) {
      onToast('Tidak ada catatan baru untuk dipulihkan.');
      return;
    }
    setIncomingRecords(incoming);
    setRestoreOpen(true);
  }

  async function handleConfirmRestore() {
    if (!incomingRecords) return;
    const added = await onRestore(incomingRecords);
    if (added !== null) {
      setRestoreOpen(false);
      setIncomingRecords(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      onToast(`${added} catatan berhasil dipulihkan.`);
    }
  }

  function resetModalFields() {
    setResetWithBackup(false);
    setResetPhrase('');
    setResetBackupCopied(false);
    setResetSavedConfirmed(false);
    setResetSureConfirmed(false);
    setResetPassword('');
    setShowResetPassword(false);
    setResetGoogleVerified(false);
    setVerifyingReset(false);
    setResetAuthError('');
  }

  function openResetModal() {
    resetModalFields();
    setResetStep(1);
  }

  function closeResetModal() {
    if (busy || verifyingReset) return;
    resetModalFields();
    setResetStep(0);
  }

  async function handleCopyResetBackup() {
    const ok = await copyToClipboard(makeBackupJson());
    setResetBackupCopied(ok);
    setResetSavedConfirmed(false);
    if (!ok) {
      onToast('Gagal menyalin cadangan. Tidak ada data yang dihapus.');
    }
  }

  async function handleVerifyGoogleClick() {
    setResetAuthError('');
    setVerifyingReset(true);
    try {
      const res = await onVerifyResetAuth('');
      if (res.ok) {
        setResetGoogleVerified(true);
      } else {
        setResetGoogleVerified(false);
        setResetAuthError(res.error || 'Verifikasi ulang akun Google gagal.');
      }
    } finally {
      setVerifyingReset(false);
    }
  }

  async function handleCommitReset() {
    setResetAuthError('');
    if (!resetSureConfirmed) {
      setResetAuthError('Centang persetujuan "Saya yakin ingin menghapus semua data" terlebih dahulu.');
      return;
    }
    if (resetWithBackup && (!resetBackupCopied || !resetSavedConfirmed)) return;

    if (hasPasswordProvider) {
      if (!resetPassword) {
        setResetAuthError('Masukkan password akun Anda untuk menyetujui reset data.');
        return;
      }
      setVerifyingReset(true);
      try {
        const authRes = await onVerifyResetAuth(resetPassword);
        if (!authRes.ok) {
          setResetAuthError(authRes.error || 'Password akun salah. Reset data dibatalkan.');
          return;
        }
      } finally {
        setVerifyingReset(false);
      }
    } else if (!resetGoogleVerified) {
      setResetAuthError('Verifikasi ulang akun Google Anda terlebih dahulu untuk menyetujui reset.');
      return;
    }

    const totalBefore = rows.length;
    const ok = await onResetAll();
    if (ok) {
      onResetLocalState();
      if (fileInputRef.current) fileInputRef.current.value = '';
      const stamp = new Date().toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'medium',
      });
      setResetStatus(
        `Semua data berhasil direset ke nol · ${stamp}. ${totalBefore} catatan dihapus; produk, stok, transaksi, piutang/hutang, keuangan, dan laporan kosong. Semua jumlah 0 dan nilai uang Rp 0.`
      );
      resetModalFields();
      setResetStep(0);
      onToast(`Semua data berhasil direset ke nol · ${stamp}`);
    }
  }

  return (
    <section className="pt-5">
      <div className="mb-5">
        <h2 className="text-xl font-bold tracking-tight text-[#0f172a]">
          Data &amp; cadangan
        </h2>
        <p className="mt-1 text-[13px] text-[#64748b]">
          Data produk, stok, penjualan, transaksi, keuangan, dan hutang tersimpan aman dan
          terisolasi khusus untuk akun Anda. Cadangkan atau pulihkan catatan di sini.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h3 className="mb-2 text-[15px] font-bold tracking-tight text-[#0f172a]">
            Cadangkan data
          </h3>
          <p className="mb-4 text-xs text-[#64748b]">
            Salin seluruh data sebagai JSON, atau unduh berkas cadangan JSON langsung.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyBackup}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2563eb] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d4ed8]"
            >
              <Copy className="h-4 w-4" />
              Salin JSON Cadangan
            </button>
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-2 rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-semibold text-[#0f172a] hover:border-[#fbcfe8] hover:bg-[#fdf2f8] hover:text-[#db2777]"
            >
              <Download className="h-4 w-4" />
              Unduh JSON
            </button>
          </div>
          <p className="mt-4 text-xs font-medium text-[#64748b] font-mono-num">
            {rows.length} dari maksimal 999 catatan tersimpan.
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h3 className="mb-2 text-[15px] font-bold tracking-tight text-[#0f172a]">
            Pulihkan dari berkas JSON
          </h3>
          <p className="mb-3 text-xs text-[#64748b]">
            Pilih cadangan sebelumnya. Data yang sudah ada tidak ditimpa; catatan dengan ID yang
            sama dilewati.
          </p>
          <label
            htmlFor="restore-file"
            className="mb-1.5 block text-xs font-semibold text-[#334155]"
          >
            Berkas cadangan
          </label>
          <input
            ref={fileInputRef}
            id="restore-file"
            type="file"
            accept=".json,application/json"
            className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs text-[#0f172a]"
          />
          <button
            type="button"
            onClick={handleCheckRestoreFile}
            disabled={busy}
            className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-4 py-2 text-xs font-semibold text-[#1d4ed8] hover:bg-[#dbeafe] disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            Pulihkan Data
          </button>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <h3 className="mb-2 text-[15px] font-bold tracking-tight text-[#0f172a]">
          Pengaturan / Admin · Reset Data
        </h3>
        <p className="mb-4 text-xs text-[#64748b]">
          Kosongkan seluruh catatan usaha secara permanen. Pengaturan aplikasi dan fitur cadangan
          tetap tersedia.
        </p>
        <button
          type="button"
          onClick={openResetModal}
          disabled={busy}
          className="rounded-xl border border-[#fecaca] bg-white px-4 py-2 text-xs font-semibold text-[#dc2626] hover:bg-[#fef2f2] disabled:opacity-50"
        >
          Reset Semua Data ke Nol
        </button>
        {resetStatus && (
          <p role="status" aria-live="polite" className="mt-3 text-xs text-[#2563eb]">
            {resetStatus}
          </p>
        )}
      </div>

      {/* Restore Confirmation Modal */}
      <Modal
        open={restoreOpen}
        title="Konfirmasi Pemulihan"
        disableClose={busy}
        onClose={() => setRestoreOpen(false)}
      >
        <p className="text-sm text-[#0f172a]">
          Tambahkan <strong>{incomingRecords?.length || 0} catatan</strong> dari cadangan?
          Catatan yang sudah ada akan dilewati. Proses ini tidak dapat dibatalkan sekaligus.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => setRestoreOpen(false)}
            className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-sm font-semibold text-[#334155] hover:bg-[#f8fafc]"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleConfirmRestore}
            className="rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
          >
            {busy ? 'Memulihkan...' : 'Ya, Pulihkan'}
          </button>
        </div>
      </Modal>

      {/* Reset Step 1 & 2 Modal */}
      <Modal
        open={resetStep > 0}
        title={
          resetStep === 2
            ? 'Yakin Hapus Data? · Persetujuan Reset ke Nol'
            : 'Peringatan Hapus Data · Reset Semua Data ke Nol'
        }
        disableClose={busy || verifyingReset}
        onClose={closeResetModal}
      >
        {resetStep === 1 ? (
          <div className="space-y-3 text-sm text-[#0f172a]">
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3.5 text-[#991b1b]"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#dc2626]" />
              <div className="space-y-1 text-xs leading-relaxed">
                <p className="font-extrabold text-[#b91c1c]">
                  Peringatan: Apakah Anda yakin ingin menghapus semua data usaha?
                </p>
                <p>
                  Semua catatan operasional dan keuangan akan dihapus permanen dan tidak dapat
                  dibatalkan: produk, stok, restok, batch, penjualan dan void, cicilan, modal,
                  pengeluaran, koreksi stok, serta seluruh riwayat dan rekap turunannya menjadi 0.
                </p>
              </div>
            </div>
            <p className="text-xs text-[#64748b]">
              Pengaturan aplikasi, format Rupiah, konfigurasi backup/restore, dan akun pengguna
              tidak dihapus.
            </p>
            <ul className="max-h-[150px] list-disc space-y-1 overflow-auto rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3 pl-7 text-xs">
              {summaryCounts.map((item) => (
                <li key={item.key}>
                  {item.label}: <strong className="font-mono-num">{item.count}</strong>
                </li>
              ))}
            </ul>
            <label className="flex items-center gap-2 pt-1 text-xs font-medium text-[#334155]">
              <input
                type="checkbox"
                checked={resetWithBackup}
                onChange={(e) => setResetWithBackup(e.target.checked)}
              />
              Buat cadangan JSON sebelum reset (salin lalu simpan sendiri)
            </label>
            <div>
              <label
                htmlFor="reset-phrase"
                className="mb-1.5 block text-xs font-semibold text-[#334155]"
              >
                Ketik persis <strong>RESET SEMUA DATA</strong> untuk melanjutkan
              </label>
              <input
                id="reset-phrase"
                autoComplete="off"
                value={resetPhrase}
                onChange={(e) => setResetPhrase(e.target.value)}
                placeholder="RESET SEMUA DATA"
                className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a]"
              />
            </div>
            <p className="text-xs text-[#64748b]">Belum ada catatan yang diubah.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeResetModal}
                className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-sm font-semibold text-[#334155] hover:bg-[#f8fafc]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={resetPhrase !== 'RESET SEMUA DATA'}
                onClick={() => {
                  setResetAuthError('');
                  setResetSureConfirmed(false);
                  setResetPassword('');
                  setResetGoogleVerified(false);
                  setResetStep(2);
                }}
                className="rounded-xl border border-[#fecaca] bg-white px-4 py-2 text-sm font-semibold text-[#dc2626] hover:bg-[#fef2f2] disabled:opacity-50"
              >
                Lanjut ke Persetujuan Akhir
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5 text-sm text-[#0f172a]">
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border-2 border-[#fca5a5] bg-[#fef2f2] p-3.5 text-[#991b1b]"
            >
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#dc2626]" />
              <div className="space-y-1 text-xs leading-relaxed">
                <p className="text-sm font-extrabold text-[#b91c1c]">
                  Yakin hapus seluruh data ke nol?
                </p>
                <p>
                  <strong className="font-mono-num">{rows.length} catatan</strong> akan dihapus
                  permanen. Produk, stok awal, penjualan, piutang, hutang, kas, dan laporan
                  dikosongkan menjadi <strong>0 / Rp 0</strong>. Tidak ada cara membatalkan setelah
                  proses dimulai.
                </p>
              </div>
            </div>

            {resetWithBackup ? (
              <div className="space-y-2.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 text-xs">
                <p>
                  Langkah cadangan: salin JSON, tempel ke berkas Anda dan simpan. Penghapusan
                  hanya dapat dimulai setelah Anda menyatakan cadangan sudah tersimpan.
                </p>
                <button
                  type="button"
                  onClick={handleCopyResetBackup}
                  className="rounded-xl bg-[#2563eb] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1d4ed8]"
                >
                  Salin JSON Cadangan
                </button>
                <label className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    disabled={!resetBackupCopied}
                    checked={resetSavedConfirmed}
                    onChange={(e) => setResetSavedConfirmed(e.target.checked)}
                  />
                  Saya sudah menempel dan menyimpan cadangan JSON
                </label>
                {resetBackupCopied && (
                  <p className="text-[#2563eb]">
                    JSON berhasil disalin. Tempel dan simpan ke berkas sebelum melanjutkan.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#64748b]">
                Anda memilih melanjutkan tanpa cadangan JSON.
              </p>
            )}

            {/* Persetujuan Yakin Hapus */}
            <label className="flex items-start gap-2.5 rounded-xl border border-[#fecaca] bg-[#fff5f5] p-3 text-xs font-semibold text-[#991b1b] cursor-pointer">
              <input
                type="checkbox"
                checked={resetSureConfirmed}
                onChange={(e) => {
                  setResetSureConfirmed(e.target.checked);
                  setResetAuthError('');
                }}
                className="mt-0.5"
              />
              <span>
                Ya, saya benar-benar yakin ingin menghapus seluruh data usaha ke nol secara permanen.
              </span>
            </label>

            {/* Persetujuan Password Akun */}
            <div className="space-y-2.5 rounded-xl border border-[#bfdbfe] bg-[#f8fbff] p-3.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#1e3a8a]">
                <Lock className="h-4 w-4 text-[#2563eb]" />
                <span>Persetujuan Pemilik Akun</span>
              </div>
              {accountEmail && (
                <p className="text-[11px] text-[#475569]">
                  Akun aktif: <strong className="text-[#0f172a]">{accountEmail}</strong>
                </p>
              )}

              {hasPasswordProvider ? (
                <div>
                  <label
                    htmlFor="reset-account-password"
                    className="mb-1.5 block text-xs font-semibold text-[#334155]"
                  >
                    Masukkan Password Akun untuk Persetujuan Reset Data
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                    <input
                      id="reset-account-password"
                      type={showResetPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      disabled={busy || verifyingReset}
                      value={resetPassword}
                      onChange={(e) => {
                        setResetPassword(e.target.value);
                        setResetAuthError('');
                      }}
                      placeholder="Masukkan password akun Anda"
                      className="min-h-[40px] w-full rounded-xl border border-[#cbd5e1] bg-white pr-10 pl-9 py-2 text-sm text-[#0f172a]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword((v) => !v)}
                      aria-label={showResetPassword ? 'Sembunyikan password' : 'Lihat password'}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-[#64748b] hover:text-[#0f172a]"
                    >
                      {showResetPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 text-xs text-[#334155]">
                  <p className="leading-relaxed text-[#475569]">
                    Akun Anda masuk menggunakan Google tanpa password email terpisah. Setujui reset
                    data dengan verifikasi ulang akun Google Anda.
                  </p>
                  {resetGoogleVerified ? (
                    <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2 text-xs font-bold text-[#15803d]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Persetujuan akun Google terverifikasi</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={busy || verifyingReset}
                      onClick={handleVerifyGoogleClick}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#bfdbfe] bg-white px-3.5 py-2 text-xs font-bold text-[#1d4ed8] hover:bg-[#eff6ff] disabled:opacity-50"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>
                        {verifyingReset
                          ? 'Memverifikasi akun Google...'
                          : 'Verifikasi Ulang Akun Google untuk Persetujuan'}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {resetAuthError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs font-semibold text-[#b91c1c]"
                >
                  {resetAuthError}
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={busy || verifyingReset}
                onClick={() => {
                  setResetAuthError('');
                  setResetStep(1);
                }}
                className="rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2 text-sm font-semibold text-[#334155] hover:bg-[#f8fafc] disabled:opacity-50"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={busy || verifyingReset}
                onClick={closeResetModal}
                className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-sm font-semibold text-[#334155] hover:bg-[#f8fafc] disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={
                  busy ||
                  verifyingReset ||
                  !resetSureConfirmed ||
                  (resetWithBackup && (!resetBackupCopied || !resetSavedConfirmed)) ||
                  (hasPasswordProvider ? !resetPassword : !resetGoogleVerified)
                }
                onClick={handleCommitReset}
                className="rounded-xl bg-[#dc2626] px-4 py-2 text-sm font-semibold text-white hover:bg-[#b91c1c] disabled:opacity-50"
              >
                {verifyingReset
                  ? 'Memverifikasi akun...'
                  : busy
                  ? 'Menghapus...'
                  : 'Ya, Saya Yakin Hapus & Reset ke Nol'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
