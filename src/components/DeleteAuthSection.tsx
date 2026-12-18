import React, { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';

interface DeleteAuthSectionProps {
  requiresPassword: boolean;
  accountEmail: string;
  hasPasswordProvider: boolean;
  password: string;
  onPasswordChange: (value: string) => void;
  googleVerified: boolean;
  onVerifyGoogleClick: () => void;
  verifying: boolean;
  disabled?: boolean;
  authError: string;
  itemLabel?: string;
}

export function DeleteAuthSection({
  requiresPassword,
  accountEmail,
  hasPasswordProvider,
  password,
  onPasswordChange,
  googleVerified,
  onVerifyGoogleClick,
  verifying,
  disabled = false,
  authError,
  itemLabel = 'item',
}: DeleteAuthSectionProps) {
  const [showPassword, setShowPassword] = useState(false);

  if (!requiresPassword) {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-3.5 py-2.5 text-xs font-semibold text-[#1d4ed8]">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#2563eb]" />
        <span>
          Transaksi / {itemLabel} dibuat pada hari yang sama — dapat langsung dihapus tanpa
          password akun.
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-[#fbcfe8] bg-[#fdf2f8]/80 p-3.5">
      <div className="flex items-start gap-2 text-xs font-bold text-[#9d174d]">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#db2777]" />
        <div>
          <span className="block">Wajib Password Akun (Hari Sebelumnya)</span>
          <span className="mt-0.5 block font-medium text-[#831843]">
            Hapus {itemLabel} hanya bebas dilakukan pada hari yang sama. Karena {itemLabel} ini
            berasal dari hari sebelumnya, masukkan password akun untuk melanjutkan.
          </span>
        </div>
      </div>

      {accountEmail && (
        <p className="text-[11px] text-[#475569]">
          Akun aktif: <strong className="text-[#0f172a]">{accountEmail}</strong>
        </p>
      )}

      {hasPasswordProvider ? (
        <div>
          <label
            htmlFor="delete-account-password"
            className="mb-1.5 block text-xs font-semibold text-[#334155]"
          >
            Password Akun
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
            <input
              id="delete-account-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              disabled={disabled || verifying}
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              placeholder="Masukkan password akun Anda"
              className="min-h-[40px] w-full rounded-xl border border-[#cbd5e1] bg-white pr-10 pl-9 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-[#64748b] hover:text-[#0f172a]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2 text-xs text-[#334155]">
          <p className="leading-relaxed text-[#475569]">
            Akun Anda masuk menggunakan Google tanpa password email terpisah. Lakukan verifikasi
            ulang sesi akun Google untuk menyetujui penghapusan {itemLabel} hari sebelumnya.
          </p>
          {googleVerified ? (
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2 text-xs font-bold text-[#15803d]">
              <CheckCircle2 className="h-4 w-4" />
              <span>Verifikasi akun Google berhasil</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={disabled || verifying}
              onClick={onVerifyGoogleClick}
              className="inline-flex items-center gap-2 rounded-xl border border-[#bfdbfe] bg-white px-3.5 py-2 text-xs font-bold text-[#1d4ed8] hover:bg-[#eff6ff] disabled:opacity-50"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>
                {verifying
                  ? 'Memverifikasi akun Google...'
                  : 'Verifikasi Ulang Akun Google untuk Menghapus'}
              </span>
            </button>
          )}
        </div>
      )}

      {authError && (
        <div
          role="alert"
          className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs font-semibold text-[#b91c1c]"
        >
          {authError}
        </div>
      )}
    </div>
  );
}
