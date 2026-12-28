import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lock,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  Store,
  User as UserIcon,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { getCurrentAppUser, type AppUser } from '../lib/supabaseAuth';
import { isValidWhatsappNumber, normalizeWhatsappNumber } from '../utils/ledger';
import { BrandIcon } from './BrandIcon';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthScreenProps {
  unverifiedUser: AppUser | null;
  initialMode?: 'login' | 'register';
  recoveryMode?: boolean;
  setupPasswordMode?: boolean;
  accountEmail?: string;
  selectedPlanBadge?: string;
  onBackToLanding?: () => void;
  onRecoveryComplete?: () => Promise<void> | void;
  onSkipPasswordSetup?: () => void;
  onVerificationReloaded: () => Promise<void>;
  onPendingProfileMeta: (
    uid: string,
    displayName: string,
    businessName: string,
    whatsappNumber: string
  ) => void;
}

function mapAuthError(err: unknown): { message: string; showProviderHint: boolean } {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const rawMsg = err instanceof Error ? err.message : String(err ?? '');

  if (
    code === 'email_provider_disabled' ||
    code === 'provider_disabled' ||
    /provider is not enabled|unsupported provider/i.test(rawMsg)
  ) {
    return {
      message: 'Metode login ini belum diaktifkan di Supabase Dashboard untuk proyek ini.',
      showProviderHint: true,
    };
  }
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(rawMsg)) {
    return {
      message: 'Email atau kata sandi tidak sesuai. Periksa kembali lalu coba lagi.',
      showProviderHint: false,
    };
  }
  if (code === 'email_not_confirmed' || /email not confirmed/i.test(rawMsg)) {
    return {
      message:
        'Email Anda belum terverifikasi. Klik tautan verifikasi yang dikirim ke email Anda, lalu masuk kembali.',
      showProviderHint: false,
    };
  }
  if (
    code === 'user_already_exists' ||
    code === 'email_exists' ||
    /already registered/i.test(rawMsg)
  ) {
    return {
      message: 'Email ini sudah terdaftar. Silakan pindah ke tab Masuk untuk login.',
      showProviderHint: false,
    };
  }
  if (code === 'weak_password' || /password should be/i.test(rawMsg)) {
    return {
      message: 'Kata sandi terlalu lemah. Gunakan minimal 6 karakter.',
      showProviderHint: false,
    };
  }
  if (
    code === 'email_address_invalid' ||
    /invalid format|unable to validate email/i.test(rawMsg)
  ) {
    return {
      message: 'Format alamat email tidak valid.',
      showProviderHint: false,
    };
  }
  if (
    code === 'over_request_rate_limit' ||
    code === 'over_email_send_rate_limit' ||
    /rate limit|too many/i.test(rawMsg)
  ) {
    return {
      message: 'Terlalu banyak percobaan. Tunggu beberapa saat sebelum mencoba lagi.',
      showProviderHint: false,
    };
  }
  if (/failed to fetch|network/i.test(rawMsg)) {
    return {
      message: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.',
      showProviderHint: false,
    };
  }
  return {
    message: rawMsg || 'Autentikasi gagal. Periksa koneksi internet Anda lalu coba lagi.',
    showProviderHint: false,
  };
}

function getAuthRedirectUrl(): string {
  const configuredBase = String(import.meta.env.VITE_APP_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (configuredBase) {
    return `${configuredBase}/dashboard`;
  }
  return typeof window !== 'undefined' ? `${window.location.origin}/dashboard` : '';
}

function readUrlAuthError(): { message: string; showProviderHint: boolean } | null {
  if (typeof window === 'undefined') return null;
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const errCode =
    searchParams.get('error_code') ||
    hashParams.get('error_code') ||
    searchParams.get('error') ||
    hashParams.get('error') ||
    '';
  const errDesc =
    searchParams.get('error_description') || hashParams.get('error_description') || '';
  if (!errCode && !errDesc) return null;

  if (errCode === 'otp_expired' || /expired/i.test(errDesc)) {
    return {
      message:
        'Tautan verifikasi atau reset kata sandi sudah kedaluwarsa. Silakan kirim ulang tautan baru.',
      showProviderHint: false,
    };
  }
  if (/provider is not enabled|unsupported provider/i.test(errDesc)) {
    return {
      message: 'Login Google belum diaktifkan di Supabase Dashboard untuk proyek ini.',
      showProviderHint: true,
    };
  }
  if (errCode === 'access_denied') {
    return {
      message: 'Proses login atau verifikasi dibatalkan. Silakan coba lagi.',
      showProviderHint: false,
    };
  }
  return {
    message: errDesc || 'Terjadi kendala saat memproses tautan autentikasi. Silakan coba lagi.',
    showProviderHint: false,
  };
}

export function AuthScreen({
  unverifiedUser,
  initialMode = 'login',
  recoveryMode = false,
  setupPasswordMode = false,
  accountEmail = '',
  selectedPlanBadge = '',
  onBackToLanding,
  onRecoveryComplete,
  onSkipPasswordSetup,
  onVerificationReloaded,
  onPendingProfileMeta,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [showProviderHint, setShowProviderHint] = useState(false);

  useEffect(() => {
    const urlErr = readUrlAuthError();
    if (urlErr) {
      setErrorMsg(urlErr.message);
      setShowProviderHint(urlErr.showProviderHint);
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }, []);

  async function handleForgotPasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setShowProviderHint(false);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg('Masukkan alamat email akun Anda terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: getAuthRedirectUrl(),
      });
      if (error) throw error;
      setInfoMsg(
        'Tautan reset kata sandi telah dikirim ke email Anda. Periksa kotak masuk atau folder spam, lalu klik tautan untuk membuat kata sandi baru.'
      );
    } catch (err) {
      const mapped = mapAuthError(err);
      setErrorMsg(mapped.message);
      setShowProviderHint(mapped.showProviderHint);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateRecoveredPassword(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (newPassword.length < 6) {
      setErrorMsg('Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
        data: { has_local_password: true },
      });
      if (error) throw error;
      setNewPassword('');
      setConfirmNewPassword('');
      setInfoMsg('Kata sandi berhasil disimpan. Mengalihkan ke dashboard...');
      if (onRecoveryComplete) {
        await onRecoveryComplete();
      }
    } catch (err) {
      const mapped = mapAuthError(err);
      setErrorMsg(mapped.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleAuth() {
    setErrorMsg('');
    setInfoMsg('');
    setShowProviderHint(false);
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: getAuthRedirectUrl(),
          queryParams: { prompt: 'select_account' },
        },
      });
      if (error) throw error;
    } catch (err) {
      const mapped = mapAuthError(err);
      setErrorMsg(mapped.message);
      setShowProviderHint(mapped.showProviderHint);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setShowProviderHint(false);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg('Email dan kata sandi wajib diisi.');
      return;
    }
    if (mode === 'register' && password.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.');
      return;
    }
    if (mode === 'register' && (!displayName.trim() || !businessName.trim())) {
      setErrorMsg('Nama pemilik dan nama usaha wajib diisi.');
      return;
    }
    if (mode === 'register' && whatsappNumber.trim() && !isValidWhatsappNumber(whatsappNumber)) {
      setErrorMsg('Format nomor WhatsApp tidak valid. Gunakan angka 08... atau 628...');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) throw error;
      } else {
        const ownerName = displayName.trim().slice(0, 120);
        const storeName = businessName.trim().slice(0, 120);
        const waNormalized = normalizeWhatsappNumber(whatsappNumber).slice(0, 24);
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: getAuthRedirectUrl(),
            data: {
              display_name: ownerName,
              business_name: storeName,
              whatsapp_number: waNormalized,
            },
          },
        });
        if (error) throw error;
        if (
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          throw Object.assign(new Error('User already registered'), {
            code: 'user_already_exists',
          });
        }
        if (data.user) {
          onPendingProfileMeta(data.user.id, ownerName, storeName, waNormalized);
        }
        if (!data.session) {
          setInfoMsg(
            'Akun dibuat. Tautan verifikasi telah dikirim ke email Anda. Verifikasi email terlebih dahulu, lalu masuk ke ruang kerja.'
          );
        }
      }
    } catch (err) {
      const mapped = mapAuthError(err);
      setErrorMsg(mapped.message);
      setShowProviderHint(mapped.showProviderHint);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendVerification() {
    if (!unverifiedUser?.email) return;
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: unverifiedUser.email,
        options: { emailRedirectTo: getAuthRedirectUrl() },
      });
      if (error) throw error;
      setInfoMsg(
        'Email verifikasi baru telah dikirim. Periksa kotak masuk atau folder spam Anda.'
      );
    } catch (err) {
      const mapped = mapAuthError(err);
      setErrorMsg(mapped.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCheckVerified() {
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      await onVerificationReloaded();
      const current = await getCurrentAppUser();
      if (current && !current.emailVerified) {
        setInfoMsg(
          'Email Anda belum terverifikasi. Klik tautan pada email lalu coba muat ulang.'
        );
      }
    } catch (err) {
      const mapped = mapAuthError(err);
      setErrorMsg(mapped.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      await supabase.auth.signOut();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-root min-h-screen bg-blue-mesh flex flex-col lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Left Brand Panel (Matching Kura Flow-In FinalCtaBanner Cobalt-Sky Gradient) */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#1D4ED8] to-[#0284C7] text-white px-6 py-10 md:px-12 md:py-14 flex flex-col justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#7DD3FC]/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-[#38BDF8]/20 blur-3xl"
        />
        <div className="relative z-10">
          <div className="flex items-center gap-3 text-[22px] font-display font-extrabold tracking-tight">
            <BrandIcon size="md" className="ring-1 ring-white/25" />
            <span>Kura Flow-In</span>
          </div>

          <div className="mt-10 max-w-[460px]">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#BAE6FD]">
              Platform Manajemen Cashflow &amp; POS Bisnis
            </p>
            <h1 className="mt-2.5 font-display text-3xl md:text-[36px] font-bold leading-[1.15] tracking-tight text-white">
              Setiap usaha punya ruang pembukuan terpisah.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#E0F2FE]/90">
              Masuk atau daftar untuk mengelola kasir, stok barang, produksi batch, piutang
              pelanggan, serta laporan laba rugi dalam akun Anda sendiri yang terisolasi aman di
              Supabase.
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-10 grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-[480px]">
          <div className="rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-md">
            <ShieldCheck className="h-5 w-5 text-[#7DD3FC]" />
            <h2 className="mt-2.5 text-sm font-bold text-white">Isolasi Data Per Akun</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#E0F2FE]/85">
              Data produk, stok, penjualan, dan kas dilindungi Row Level Security per pemiliknya.
            </p>
          </div>
          <div className="rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-md">
            <Store className="h-5 w-5 text-[#BAE6FD]" />
            <h2 className="mt-2.5 text-sm font-bold text-white">Sinkron Lintas Perangkat</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#E0F2FE]/85">
              Buka kasir dan pembukuan Anda dari perangkat mana saja dengan akun yang sama.
            </p>
          </div>
        </div>
      </div>

      {/* Right Auth Panel */}
      <div className="flex flex-col items-center justify-center gap-3 px-6 py-10 md:px-12">
        {onBackToLanding && (
          <div className="w-full max-w-[430px] flex justify-start">
            <button
              type="button"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#bfdbfe] bg-white/85 px-3.5 py-1.5 text-xs font-bold text-[#1e3a8a] shadow-xs transition-colors hover:bg-[#eff6ff] hover:text-[#2563eb]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Beranda
            </button>
          </div>
        )}
        <div className="auth-card w-full max-w-[430px] rounded-3xl glass-surface-strong p-6 md:p-8">
          {recoveryMode || setupPasswordMode ? (
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#eff6ff] text-[#2563eb]">
                <Lock className="h-5 w-5" />
              </div>
              <h2 className="mt-4 font-display text-xl font-extrabold tracking-tight text-[#0f172a]">
                {setupPasswordMode ? 'Atur Kata Sandi Akun Anda' : 'Buat Kata Sandi Baru'}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#64748b]">
                {setupPasswordMode ? (
                  <>
                    Anda masuk menggunakan akun Google{' '}
                    {accountEmail ? (
                      <strong className="text-[#0f172a]">{accountEmail}</strong>
                    ) : null}
                    . Buat kata sandi agar akun Anda lebih aman dan bisa masuk juga menggunakan
                    email &amp; password.
                  </>
                ) : (
                  'Masukkan kata sandi baru untuk akun Kura Flow-In Anda agar dapat kembali masuk.'
                )}
              </p>

              {errorMsg && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#b91c1c]"
                >
                  {errorMsg}
                </div>
              )}
              {infoMsg && (
                <div
                  role="status"
                  className="mt-4 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-3.5 py-2.5 text-xs font-medium text-[#1d4ed8]"
                >
                  {infoMsg}
                </div>
              )}

              <form onSubmit={handleUpdateRecoveredPassword} className="mt-5 space-y-3.5">
                <div>
                  <label
                    htmlFor="auth-new-password"
                    className="mb-1.5 block text-xs font-semibold text-[#334155]"
                  >
                    Kata Sandi Baru
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                    <input
                      id="auth-new-password"
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="min-h-[42px] w-full rounded-xl border border-[#e2e8f0] bg-white pr-3 pl-9 py-2 text-sm text-[#0f172a]"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="auth-confirm-new-password"
                    className="mb-1.5 block text-xs font-semibold text-[#334155]"
                  >
                    Konfirmasi Kata Sandi Baru
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                    <input
                      id="auth-confirm-new-password"
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Ulangi kata sandi baru"
                      className="min-h-[42px] w-full rounded-xl border border-[#e2e8f0] bg-white pr-3 pl-9 py-2 text-sm text-[#0f172a]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-4 py-3 text-sm font-bold text-white shadow-[0_12px_26px_-8px_rgba(37,99,235,0.55)] transition-all hover:from-[#1D4ED8] hover:to-[#0369A1] disabled:opacity-50"
                >
                  <span>
                    {submitting
                      ? 'Menyimpan...'
                      : setupPasswordMode
                      ? 'Simpan Kata Sandi & Masuk'
                      : 'Simpan Kata Sandi Baru'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                {setupPasswordMode && onSkipPasswordSetup && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={onSkipPasswordSetup}
                    className="inline-flex w-full items-center justify-center rounded-xl px-4 py-2 text-xs font-semibold text-[#64748b] transition-colors hover:text-[#2563EB]"
                  >
                    Lewati dulu, atur nanti di Profil User
                  </button>
                )}
              </form>
            </div>
          ) : unverifiedUser ? (
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#eff6ff] to-[#fdf2f8] text-[#2563eb]">
                <Mail className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-xl font-extrabold tracking-tight text-[#0f172a]">
                Verifikasi email Anda
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#64748b]">
                Demi keamanan data usaha Anda, verifikasi alamat email{' '}
                <strong className="text-[#0f172a]">{unverifiedUser.email}</strong> sebelum mengakses
                ruang kerja.
              </p>

              {errorMsg && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#b91c1c]"
                >
                  {errorMsg}
                </div>
              )}
              {infoMsg && (
                <div
                  role="status"
                  className="mt-4 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-3.5 py-2.5 text-xs font-medium text-[#1d4ed8]"
                >
                  {infoMsg}
                </div>
              )}

              <div className="mt-5 space-y-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleCheckVerified}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563eb] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {submitting ? 'Memeriksa...' : 'Saya Sudah Verifikasi (Muat Ulang)'}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleResendVerification}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#e2e8f0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0f172a] hover:bg-[#fdf2f8] hover:border-[#fbcfe8] hover:text-[#db2777] disabled:opacity-50"
                >
                  <RefreshCw className="h-4 w-4" />
                  Kirim Ulang Email Verifikasi
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSignOut}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-transparent px-4 py-2 text-xs font-semibold text-[#64748b] hover:text-[#0f172a]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Keluar &amp; Gunakan Akun Lain
                </button>
              </div>
            </div>
          ) : (
            <div>
              {mode === 'forgot' ? (
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setErrorMsg('');
                      setInfoMsg('');
                      setShowProviderHint(false);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2563EB] hover:text-[#1D4ED8]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Kembali ke Masuk
                  </button>

                  <h2 className="mt-4 font-display text-xl font-extrabold tracking-tight text-[#0F172A]">
                    Lupa Kata Sandi?
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#64748b]">
                    Masukkan alamat email terdaftar Anda. Kami akan mengirimkan tautan untuk
                    mengatur ulang kata sandi akun Anda.
                  </p>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="mt-4 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#b91c1c]"
                    >
                      {errorMsg}
                    </div>
                  )}
                  {infoMsg && (
                    <div
                      role="status"
                      className="mt-4 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-3.5 py-2.5 text-xs font-medium text-[#1d4ed8]"
                    >
                      {infoMsg}
                    </div>
                  )}

                  <form onSubmit={handleForgotPasswordSubmit} className="mt-5 space-y-4">
                    <div>
                      <label
                        htmlFor="auth-forgot-email"
                        className="mb-1.5 block text-xs font-semibold text-[#334155]"
                      >
                        Alamat Email
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                        <input
                          id="auth-forgot-email"
                          type="email"
                          required
                          maxLength={200}
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="nama@usahaanda.com"
                          className="min-h-[42px] w-full rounded-xl border border-[#e2e8f0] bg-white pr-3 pl-9 py-2 text-sm text-[#0f172a]"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-4 py-3 text-sm font-bold text-white shadow-[0_12px_26px_-8px_rgba(37,99,235,0.55)] transition-all hover:from-[#1D4ED8] hover:to-[#0369A1] disabled:opacity-50"
                    >
                      <span>{submitting ? 'Mengirim...' : 'Kirim Tautan Reset Password'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </form>
                </div>
              ) : (
                <>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#DBEAFE]/60 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setInfoMsg('');
                    setShowProviderHint(false);
                  }}
                  className={`rounded-lg py-2.5 text-xs font-bold transition-all ${
                    mode === 'login'
                      ? 'bg-gradient-to-r from-[#2563EB] to-[#0284C7] text-white shadow-[0_8px_18px_-6px_rgba(37,99,235,0.5)]'
                      : 'text-[#1E3A8A]/75 hover:bg-white/60 hover:text-[#2563EB]'
                  }`}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg('');
                    setInfoMsg('');
                    setShowProviderHint(false);
                  }}
                  className={`rounded-lg py-2.5 text-xs font-bold transition-all ${
                    mode === 'register'
                      ? 'bg-gradient-to-r from-[#2563EB] to-[#0284C7] text-white shadow-[0_8px_18px_-6px_rgba(37,99,235,0.5)]'
                      : 'text-[#1E3A8A]/75 hover:bg-white/60 hover:text-[#2563EB]'
                  }`}
                >
                  Daftar Akun Baru
                </button>
              </div>

              <h2 className="mt-5 font-display text-xl font-extrabold tracking-tight text-[#0F172A]">
                {mode === 'login' ? 'Masuk ke Kura Flow-In' : 'Buat Akun Kura Flow-In'}
              </h2>
              {mode === 'register' && selectedPlanBadge && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#bfdbfe] bg-[#eff6ff] px-2.5 py-1 text-[11px] font-bold text-[#1d4ed8]">
                  <span>Paket dipilih: {selectedPlanBadge}</span>
                </div>
              )}
              <p className="mt-1 text-xs text-[#64748b]">
                {mode === 'login'
                  ? 'Akses catatan transaksi, produk, dan kas usaha Anda.'
                  : 'Daftar untuk membuat pembukuan pribadi yang terpisah dari pengguna lain.'}
              </p>

              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleAuth}
                className="mt-5 inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#e2e8f0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0f172a] hover:bg-[#f8fafc] disabled:opacity-50"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                {mode === 'login' ? 'Masuk dengan Google' : 'Daftar dengan Google'}
              </button>

              <div className="my-5 flex items-center gap-3 text-[11px] font-semibold text-[#94a3b8]">
                <span className="h-px flex-1 bg-[#e2e8f0]" />
                <span>atau gunakan email</span>
                <span className="h-px flex-1 bg-[#e2e8f0]" />
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#b91c1c]"
                >
                  {errorMsg}
                  {showProviderHint && (
                    <div className="mt-2 border-t border-[#fecaca] pt-2 text-[11px] leading-relaxed text-[#991b1b]">
                      Aktifkan provider di Supabase Dashboard →{' '}
                      <strong>Authentication</strong> → <strong>Sign In / Providers</strong> →
                      aktifkan <strong>Email</strong> dan/atau <strong>Google</strong>.
                    </div>
                  )}
                </div>
              )}

              {infoMsg && (
                <div
                  role="status"
                  className="mb-4 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-3.5 py-2.5 text-xs font-medium text-[#1d4ed8]"
                >
                  {infoMsg}
                </div>
              )}

              <form onSubmit={handleEmailSubmit} className="space-y-3.5">
                {mode === 'register' && (
                  <>
                    <div>
                      <label
                        htmlFor="auth-owner-name"
                        className="mb-1.5 block text-xs font-semibold text-[#334155]"
                      >
                        Nama Pemilik
                      </label>
                      <div className="relative">
                        <UserIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                        <input
                          id="auth-owner-name"
                          type="text"
                          required
                          maxLength={120}
                          autoComplete="name"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="Contoh: Budi Santoso"
                          className="min-h-[42px] w-full rounded-xl border border-[#e2e8f0] bg-white pr-3 pl-9 py-2 text-sm text-[#0f172a]"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="auth-business-name"
                        className="mb-1.5 block text-xs font-semibold text-[#334155]"
                      >
                        Nama Usaha / Toko
                      </label>
                      <div className="relative">
                        <Store className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                        <input
                          id="auth-business-name"
                          type="text"
                          required
                          maxLength={120}
                          value={businessName}
                          onChange={(e) => setBusinessName(e.target.value)}
                          placeholder="Contoh: Warung Maju Jaya"
                          className="min-h-[42px] w-full rounded-xl border border-[#e2e8f0] bg-white pr-3 pl-9 py-2 text-sm text-[#0f172a]"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="auth-whatsapp"
                        className="mb-1.5 block text-xs font-semibold text-[#334155]"
                      >
                        Nomor WhatsApp (Laporan Harian 22.00 · Opsional)
                      </label>
                      <div className="relative">
                        <Phone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                        <input
                          id="auth-whatsapp"
                          type="tel"
                          maxLength={24}
                          autoComplete="tel"
                          value={whatsappNumber}
                          onChange={(e) => setWhatsappNumber(e.target.value)}
                          placeholder="Contoh: 081234567890"
                          className="min-h-[42px] w-full rounded-xl border border-[#e2e8f0] bg-white pr-3 pl-9 py-2 text-sm text-[#0f172a] font-mono-num"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="mb-1.5 block text-xs font-semibold text-[#334155]"
                  >
                    Alamat Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      maxLength={200}
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@usahaanda.com"
                      className="min-h-[42px] w-full rounded-xl border border-[#e2e8f0] bg-white pr-3 pl-9 py-2 text-sm text-[#0f172a]"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-semibold text-[#334155]"
                    >
                      Kata Sandi
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setErrorMsg('');
                          setInfoMsg('');
                          setShowProviderHint(false);
                        }}
                        className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline"
                      >
                        Lupa kata sandi?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={6}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="min-h-[42px] w-full rounded-xl border border-[#e2e8f0] bg-white pr-3 pl-9 py-2 text-sm text-[#0f172a]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-4 py-3 text-sm font-bold text-white shadow-[0_12px_26px_-8px_rgba(37,99,235,0.55)] transition-all hover:from-[#1D4ED8] hover:to-[#0369A1] disabled:opacity-50"
                >
                  <span>
                    {submitting
                      ? 'Memproses...'
                      : mode === 'login'
                      ? 'Masuk ke Akun'
                      : 'Daftar & Buat Akun'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
                </>
              )}
            </div>
          )}
        </div>
        <div className="flex justify-center">
          <PWAInstallButton />
        </div>
      </div>
    </div>
  );
}
