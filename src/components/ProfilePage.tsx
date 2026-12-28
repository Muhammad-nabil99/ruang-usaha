import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Lock,
  MapPin,
  Phone,
  Share2,
  Store,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import type { PageId, UserProfile } from '../types';
import {
  compressLogoImage,
  isSafeLogoSrc,
  isValidWhatsappNumber,
  normalizeWhatsappNumber,
} from '../utils/ledger';
import { ThemePickerPanel } from './ThemePickerPanel';

interface ProfilePageProps {
  profile: UserProfile | null;
  busy: boolean;
  hasPasswordProvider: boolean;
  onPasswordUpdated?: () => Promise<void> | void;
  onSaveProfile: (updates: {
    displayName: string;
    businessName: string;
    phoneNumber: string;
    address: string;
    socialMedia: string;
    logoUrl?: string;
    whatsappNumber?: string;
    waDailyReportEnabled?: boolean;
  }) => Promise<boolean>;
  onNavigate: (page: PageId) => void;
  onToast: (msg: string) => void;
}

export function ProfilePage({
  profile,
  busy,
  hasPasswordProvider,
  onPasswordUpdated,
  onSaveProfile,
  onNavigate,
  onToast,
}: ProfilePageProps) {
  const [displayName, setDisplayName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [address, setAddress] = useState('');
  const [socialMedia, setSocialMedia] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoProcessing, setLogoProcessing] = useState(false);
  const [syncWhatsapp, setSyncWhatsapp] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName || '');
    setBusinessName(profile.businessName || '');
    setPhoneNumber(profile.phoneNumber || '');
    setAddress(profile.address || '');
    setSocialMedia(profile.socialMedia || '');
    setLogoUrl(profile.logoUrl || '');
    setSyncWhatsapp(false);
  }, [profile]);

  async function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoProcessing(true);
    try {
      const compressed = await compressLogoImage(file);
      setLogoUrl(compressed);
      onToast('Logo toko berhasil dimuat. Klik Simpan Profil User untuk menerapkan.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memproses gambar logo.');
    } finally {
      setLogoProcessing(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;

    const cleanName = displayName.trim();
    const cleanBusiness = businessName.trim();
    const cleanPhone = phoneNumber.replace(/[^0-9+\-\s()]/g, '').trim();
    const cleanAddress = address.trim();
    const cleanSocial = socialMedia.trim();

    if (!cleanName || !cleanBusiness) {
      onToast('Nama dan nama usaha wajib diisi.');
      return;
    }

    if (syncWhatsapp) {
      const normalizedWa = normalizeWhatsappNumber(cleanPhone);
      if (!isValidWhatsappNumber(normalizedWa)) {
        onToast('Nomor HP belum valid untuk disinkronkan ke WhatsApp (minimal 8 digit).');
        return;
      }
      const ok = await onSaveProfile({
        displayName: cleanName,
        businessName: cleanBusiness,
        phoneNumber: cleanPhone,
        address: cleanAddress,
        socialMedia: cleanSocial,
        logoUrl,
        whatsappNumber: normalizedWa,
        waDailyReportEnabled: true,
      });
      if (ok) {
        setSyncWhatsapp(false);
        onToast('Profil user, logo toko, dan WhatsApp laporan harian tersimpan.');
      }
      return;
    }

    const ok = await onSaveProfile({
      displayName: cleanName,
      businessName: cleanBusiness,
      phoneNumber: cleanPhone,
      address: cleanAddress,
      socialMedia: cleanSocial,
      logoUrl,
    });
    if (ok) {
      onToast('Profil user & logo toko berhasil diperbarui.');
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');

    if (hasPasswordProvider && !currentPassword.trim()) {
      setPwError('Masukkan kata sandi saat ini terlebih dahulu.');
      return;
    }
    if (newPassword.length < 6) {
      setPwError('Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    if (hasPasswordProvider && currentPassword === newPassword) {
      setPwError('Kata sandi baru harus berbeda dari kata sandi saat ini.');
      return;
    }

    setPwBusy(true);
    try {
      if (hasPasswordProvider && profile?.email) {
        const { error: verifyErr } = await supabase.auth.signInWithPassword({
          email: profile.email,
          password: currentPassword,
        });
        if (verifyErr) {
          setPwError('Kata sandi saat ini tidak sesuai.');
          return;
        }
      }

      const { error } = await supabase.auth.updateUser({
        password: newPassword,
        data: { has_local_password: true },
      });
      if (error) {
        const msg = error.message || '';
        if (/same password|different from the old/i.test(msg)) {
          setPwError('Kata sandi baru harus berbeda dari kata sandi sebelumnya.');
        } else if (/weak|at least/i.test(msg)) {
          setPwError('Kata sandi terlalu lemah. Gunakan minimal 6 karakter.');
        } else {
          setPwError(msg || 'Gagal memperbarui kata sandi. Coba lagi.');
        }
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      const successText = hasPasswordProvider
        ? 'Kata sandi akun berhasil diperbarui.'
        : 'Kata sandi akun berhasil dibuat. Sekarang Anda juga bisa login dengan email & kata sandi.';
      setPwSuccess(successText);
      onToast(successText);
      if (onPasswordUpdated) {
        await onPasswordUpdated();
      }
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.');
    } finally {
      setPwBusy(false);
    }
  }

  const hasValidLogo = isSafeLogoSrc(logoUrl);
  const savedLogoValid = isSafeLogoSrc(profile?.logoUrl);

  return (
    <section className="pt-5">
      <div className="mb-5">
        <h2 className="text-xl font-bold tracking-tight text-[#0f172a]">Profil User &amp; Toko</h2>
        <p className="mt-1 text-[13px] text-[#64748b]">
          Kelola identitas pemilik, foto/logo toko, nomor HP, alamat, dan akun media sosial usaha Anda.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.25fr_0.9fr]">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 md:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h3 className="mb-4 text-[15px] font-bold tracking-tight text-[#0f172a]">
            Input Data Profil User
          </h3>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Foto / Logo Toko Upload */}
            <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
              <div className="flex flex-wrap items-center gap-4">
                <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white p-1 shadow-xs">
                  {hasValidLogo ? (
                    <img
                      src={logoUrl}
                      alt={businessName || 'Logo Toko'}
                      className="h-full w-full object-contain rounded-xl"
                    />
                  ) : (
                    <span className="grid h-full w-full place-items-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0284C7] text-lg font-extrabold text-white">
                      {(businessName || displayName || 'KF').slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="text-xs font-bold text-[#0f172a]">Foto atau Logo Toko</div>
                  <p className="text-[11px] leading-relaxed text-[#64748b]">
                    Tampil sebagai logo utama di samping nama toko dan otomatis muncul di tengah atas
                    struk penjualan.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleLogoFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={logoProcessing || busy}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#bfdbfe] bg-white px-3 py-1.5 text-xs font-semibold text-[#2563eb] transition-colors hover:bg-[#eff6ff] disabled:opacity-50"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>
                        {logoProcessing
                          ? 'Memproses...'
                          : hasValidLogo
                          ? 'Ganti Foto / Logo'
                          : 'Upload Foto / Logo'}
                      </span>
                    </button>
                    {hasValidLogo && (
                      <button
                        type="button"
                        disabled={logoProcessing || busy}
                        onClick={() => setLogoUrl('')}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#fecaca] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#dc2626] hover:bg-[#fef2f2] disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="user-prof-name"
                  className="mb-1.5 block text-xs font-semibold text-[#334155]"
                >
                  Nama
                </label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                  <input
                    id="user-prof-name"
                    type="text"
                    required
                    maxLength={120}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    className="min-h-[42px] w-full rounded-xl border border-[#e2e8f0] bg-white pr-3 pl-9 py-2 text-sm text-[#0f172a]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="user-prof-business"
                  className="mb-1.5 block text-xs font-semibold text-[#334155]"
                >
                  Nama Usaha / Toko
                </label>
                <div className="relative">
                  <Store className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                  <input
                    id="user-prof-business"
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
            </div>

            <div>
              <label
                htmlFor="user-prof-phone"
                className="mb-1.5 block text-xs font-semibold text-[#334155]"
              >
                Nomor HP
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                <input
                  id="user-prof-phone"
                  type="tel"
                  maxLength={24}
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="min-h-[42px] w-full rounded-xl border border-[#e2e8f0] bg-white pr-3 pl-9 py-2 text-sm font-mono-num text-[#0f172a]"
                />
              </div>
              <label className="mt-2 inline-flex items-center gap-2 text-xs font-medium text-[#64748b]">
                <input
                  type="checkbox"
                  checked={syncWhatsapp}
                  onChange={(e) => setSyncWhatsapp(e.target.checked)}
                />
                Gunakan nomor HP ini juga sebagai nomor WhatsApp laporan harian (22.00)
              </label>
            </div>

            <div>
              <label
                htmlFor="user-prof-address"
                className="mb-1.5 block text-xs font-semibold text-[#334155]"
              >
                Alamat
              </label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[#94a3b8]" />
                <textarea
                  id="user-prof-address"
                  rows={3}
                  maxLength={300}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Contoh: Jl. Ahmad Yani No. 45, Kel. Kadia, Kota Kendari"
                  className="w-full rounded-xl border border-[#e2e8f0] bg-white pr-3 pl-9 py-2.5 text-sm text-[#0f172a]"
                />
              </div>
              <span className="mt-1 block text-right text-[11px] text-[#94a3b8] font-mono-num">
                {address.length}/300
              </span>
            </div>

            <div>
              <label
                htmlFor="user-prof-social"
                className="mb-1.5 block text-xs font-semibold text-[#334155]"
              >
                Media Sosial
              </label>
              <div className="relative">
                <Share2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                <input
                  id="user-prof-social"
                  type="text"
                  maxLength={200}
                  value={socialMedia}
                  onChange={(e) => setSocialMedia(e.target.value)}
                  placeholder="Contoh: IG @warungmajujaya · TikTok @warungmaju · FB Warung Maju"
                  className="min-h-[42px] w-full rounded-xl border border-[#e2e8f0] bg-white pr-3 pl-9 py-2 text-sm text-[#0f172a]"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={busy || logoProcessing || !profile}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#ec4899] px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:opacity-95 disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                {busy ? 'Menyimpan...' : 'Simpan Profil User'}
              </button>
            </div>
          </form>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <h3 className="mb-4 text-[15px] font-bold tracking-tight text-[#0f172a]">
              Ringkasan Kartu Profil
            </h3>

            <div className="mb-4 flex items-center gap-3 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3">
              {savedLogoValid ? (
                <img
                  src={profile!.logoUrl}
                  alt={profile?.businessName || 'Logo Toko'}
                  className="h-11 w-11 shrink-0 rounded-xl border border-[#e2e8f0] bg-white object-contain p-0.5"
                />
              ) : (
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0284C7] text-sm font-extrabold text-white">
                  {(profile?.businessName || 'KF').slice(0, 2).toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <div className="truncate text-sm font-extrabold text-[#0f172a]">
                  {profile?.businessName || '—'}
                </div>
                <div className="truncate text-xs text-[#64748b]">{profile?.email || '—'}</div>
              </div>
            </div>

            <dl className="divide-y divide-[#f1f5f9] text-sm">
              <div className="py-3 first:pt-0">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
                  Nama Pemilik
                </dt>
                <dd className="mt-0.5 font-bold text-[#0f172a]">
                  {profile?.displayName || '—'}
                </dd>
              </div>
              <div className="py-3">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
                  Nomor HP
                </dt>
                <dd className="mt-0.5 font-mono-num font-bold text-[#0f172a]">
                  {profile?.phoneNumber || 'Belum diisi'}
                </dd>
              </div>
              <div className="py-3">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
                  Alamat
                </dt>
                <dd className="mt-0.5 whitespace-pre-line text-xs leading-relaxed text-[#334155]">
                  {profile?.address || 'Belum diisi'}
                </dd>
              </div>
              <div className="py-3 last:pb-0">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
                  Media Sosial
                </dt>
                <dd className="mt-0.5 break-words text-xs font-semibold text-[#db2777]">
                  {profile?.socialMedia || 'Belum diisi'}
                </dd>
              </div>
            </dl>

            <div className="mt-4 border-t border-[#f1f5f9] pt-4 flex items-center justify-between gap-3">
              <div className="text-xs text-[#64748b]">
                WhatsApp Laporan 22.00:{' '}
                <strong className="font-mono-num text-[#0f172a]">
                  {profile?.whatsappNumber ? `+${profile.whatsappNumber}` : 'Belum diatur'}
                </strong>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="text-xs font-semibold text-[#2563eb] hover:text-[#db2777] hover:underline whitespace-nowrap"
              >
                Atur di Laporan →
              </button>
            </div>
          </div>

          {/* Card Ganti Password */}
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="mb-3.5 flex items-center gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                <KeyRound className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-[15px] font-bold tracking-tight text-[#0f172a]">
                  {hasPasswordProvider ? 'Ganti Kata Sandi' : 'Buat Kata Sandi Akun'}
                </h3>
                <p className="text-[11px] text-[#64748b]">
                  {hasPasswordProvider
                    ? 'Perbarui kata sandi login akun Kura Flow-In Anda.'
                    : 'Akun Google Anda belum memiliki kata sandi. Buat kata sandi baru tanpa perlu kata sandi lama.'}
                </p>
              </div>
            </div>

            {pwError && (
              <div
                role="alert"
                className="mb-3 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs font-medium text-[#b91c1c]"
              >
                {pwError}
              </div>
            )}
            {pwSuccess && (
              <div
                role="status"
                className="mb-3 rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2 text-xs font-medium text-[#15803d]"
              >
                {pwSuccess}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-3">
              {hasPasswordProvider && (
                <div>
                  <label
                    htmlFor="prof-current-pw"
                    className="mb-1 block text-xs font-semibold text-[#334155]"
                  >
                    Kata Sandi Saat Ini
                  </label>
                  <div className="flex items-center rounded-xl border border-[#e2e8f0] bg-white px-3 transition-colors focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/15">
                    <Lock className="h-4 w-4 shrink-0 text-[#94a3b8]" />
                    <input
                      id="prof-current-pw"
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Masukkan kata sandi saat ini"
                      className="min-h-[40px] w-full flex-1 border-0 bg-transparent px-2.5 py-2 text-sm text-[#0f172a] placeholder:text-[#94a3b8] focus:outline-none focus:ring-0"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="prof-new-pw"
                  className="mb-1 block text-xs font-semibold text-[#334155]"
                >
                  Kata Sandi Baru
                </label>
                <div className="flex items-center rounded-xl border border-[#e2e8f0] bg-white pl-3 pr-1.5 transition-colors focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/15">
                  <Lock className="h-4 w-4 shrink-0 text-[#94a3b8]" />
                  <input
                    id="prof-new-pw"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="min-h-[40px] w-full flex-1 border-0 bg-transparent px-2.5 py-2 text-sm text-[#0f172a] placeholder:text-[#94a3b8] focus:outline-none focus:ring-0"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    aria-label={showNewPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#64748b] transition-colors hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                  >
                    {showNewPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="prof-confirm-pw"
                  className="mb-1 block text-xs font-semibold text-[#334155]"
                >
                  Konfirmasi Kata Sandi Baru
                </label>
                <div className="flex items-center rounded-xl border border-[#e2e8f0] bg-white px-3 transition-colors focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/15">
                  <Lock className="h-4 w-4 shrink-0 text-[#94a3b8]" />
                  <input
                    id="prof-confirm-pw"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi baru"
                    className="min-h-[40px] w-full flex-1 border-0 bg-transparent px-2.5 py-2 text-sm text-[#0f172a] placeholder:text-[#94a3b8] focus:outline-none focus:ring-0"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={pwBusy || !profile}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-4 py-2.5 text-xs font-bold text-white shadow-[0_8px_20px_-8px_rgba(37,99,235,0.5)] transition-all hover:from-[#1D4ED8] hover:to-[#0369A1] disabled:opacity-50"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>
                  {pwBusy
                    ? 'Menyimpan...'
                    : hasPasswordProvider
                    ? 'Simpan Kata Sandi Baru'
                    : 'Buat Kata Sandi'}
                </span>
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <ThemePickerPanel compact />
          </div>
        </div>
      </div>
    </section>
  );
}
