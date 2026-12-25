import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Download, X } from 'lucide-react';
import { CustomSelect } from '../../components/CustomSelect';
import { PricingTier, formatRupiah } from '../data/landingData';
import { InfoTopic } from './Footer';

export type ModalState =
  | { type: 'closed' }
  | { type: 'login' }
  | { type: 'trial'; selectedPlan?: PricingTier; billingCycle: 'monthly' | 'yearly' }
  | { type: 'contact'; billingCycle: 'monthly' | 'yearly' }
  | { type: 'demo' }
  | { type: 'info'; topic: InfoTopic };

interface ActionModalsProps {
  modal: ModalState;
  onClose: () => void;
  onSwitchToTrial: () => void;
}

export function ActionModals({
  modal,
  onClose,
  onSwitchToTrial,
}: ActionModalsProps) {
  const [name, setName] = useState('');
  const [business, setBusiness] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [branches, setBranches] = useState('3-5 Cabang');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const [demoReport, setDemoReport] = useState<'cashflow' | 'pnl' | 'balance'>('cashflow');
  const [exportNotice, setExportNotice] = useState('');

  useEffect(() => {
    setError('');
    setSubmitted(false);
    setExportNotice('');
  }, [modal]);

  useEffect(() => {
    if (modal.type === 'closed') return;
    document.documentElement.classList.add('kf-modal-open');
    document.body.classList.add('kf-modal-open');
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.documentElement.classList.remove('kf-modal-open');
      document.body.classList.remove('kf-modal-open');
    };
  }, [modal.type, onClose]);

  if (modal.type === 'closed') return null;

  const validateEmail = (value: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!validateEmail(email)) {
      setError('Mohon masukkan alamat email bisnis yang valid.');
      return;
    }
    if (modal.type === 'login' && password.trim().length < 6) {
      setError('Kata sandi minimal terdiri dari 6 karakter.');
      return;
    }
    if ((modal.type === 'trial' || modal.type === 'contact') && !name.trim()) {
      setError('Mohon lengkapi nama lengkap Anda.');
      return;
    }
    if ((modal.type === 'trial' || modal.type === 'contact') && !business.trim()) {
      setError('Mohon tuliskan nama usaha atau perusahaan Anda.');
      return;
    }
    setError('');
    setSubmitted(true);
  };

  const handleDownloadSample = (format: 'PDF' | 'Excel') => {
    setExportNotice(
      `Contoh laporan ${
        demoReport === 'cashflow'
          ? 'Arus Kas'
          : demoReport === 'pnl'
            ? 'Laba Rugi'
            : 'Neraca'
      } (${format}) siap diunduh pada akun percobaan Anda.`
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#081226]/55 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="kf-scrollbar fade-swap relative w-full max-w-lg rounded-3xl bg-white/95 backdrop-blur-2xl border border-white/95 shadow-[0_32px_80px_-20px_rgba(37,99,235,0.34)] overflow-hidden max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="h-1 w-full bg-gradient-to-r from-[#2563EB] via-[#38BDF8] to-[#0284C7]"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup jendela"
          className="absolute top-4 right-4 w-9 h-9 rounded-xl inline-flex items-center justify-center text-[#0F172A]/65 hover:text-[#2563EB] hover:bg-[#DBEAFE]/60 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Info Topic Modal */}
        {modal.type === 'info' && (
          <div className="p-7 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
              {modal.topic.category}
            </p>
            <h3 className="mt-2 font-display text-2xl font-bold text-[#0F172A] pr-8">
              {modal.topic.title}
            </h3>
            <p className="mt-4 text-sm sm:text-base text-[#0F172A]/75 leading-relaxed">
              {modal.topic.body}
            </p>
            <div className="mt-7 flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-[#2563EB]/20 text-sm font-semibold text-[#0F172A] hover:border-[#2563EB]"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={onSwitchToTrial}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] text-white text-sm font-semibold hover:from-[#1D4ED8] hover:to-[#0369A1]"
              >
                Daftar Sekarang
              </button>
            </div>
          </div>
        )}

        {/* Interactive Demo Report Preview Modal */}
        {modal.type === 'demo' && (
          <div className="p-7 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
              Demo Laporan Otomatis
            </p>
            <h3 className="mt-2 font-display text-2xl font-bold text-[#0F172A] pr-8">
              Pratinjau Laporan Keuangan Real-Time
            </h3>
            <p className="mt-2 text-sm text-[#0F172A]/70">
              Pilih jenis laporan untuk melihat struktur ringkasan otomatis Kura Flow-In.
            </p>

            <div className="mt-5 inline-flex p-1 rounded-xl bg-[#DBEAFE]/65 border border-white">
              {(
                [
                  { id: 'cashflow', label: 'Arus Kas' },
                  { id: 'pnl', label: 'Laba Rugi' },
                  { id: 'balance', label: 'Neraca' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setDemoReport(tab.id);
                    setExportNotice('');
                  }}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                    demoReport === tab.id
                      ? 'bg-white text-[#2563EB] shadow-xs'
                      : 'text-[#0F172A]/65 hover:text-[#0F172A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="mt-5 rounded-2xl border border-[#2563EB]/15 bg-white/70 p-4 space-y-2.5 text-sm">
              {demoReport === 'cashflow' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#0F172A]/70">Kas Masuk Operasional</span>
                    <span className="font-mono font-semibold text-[#2563EB] tabular-nums">
                      +Rp 174.000.000
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#0F172A]/70">Kas Keluar HPP &amp; Biaya</span>
                    <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                      -Rp 116.000.000
                    </span>
                  </div>
                  <div className="pt-2.5 border-t border-[#2563EB]/12 flex justify-between font-semibold">
                    <span>Arus Kas Bersih Desember</span>
                    <span className="font-mono text-[#2563EB] tabular-nums">
                      +Rp 58.000.000
                    </span>
                  </div>
                </>
              )}

              {demoReport === 'pnl' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#0F172A]/70">Pendapatan Kotor</span>
                    <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                      Rp 182.400.000
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#0F172A]/70">Harga Pokok Penjualan (HPP)</span>
                    <span className="font-mono font-semibold text-[#0F172A]/80 tabular-nums">
                      -Rp 74.900.000
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#0F172A]/70">Biaya Operasional &amp; Gaji</span>
                    <span className="font-mono font-semibold text-[#0F172A]/80 tabular-nums">
                      -Rp 55.600.000
                    </span>
                  </div>
                  <div className="pt-2.5 border-t border-[#2563EB]/12 flex justify-between font-semibold">
                    <span>Laba Bersih (28,5%)</span>
                    <span className="font-mono text-[#2563EB] tabular-nums">
                      Rp 51.900.000
                    </span>
                  </div>
                </>
              )}

              {demoReport === 'balance' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#0F172A]/70">Kas &amp; Setara Kas</span>
                    <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                      Rp 248.650.000
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#0F172A]/70">Piutang Usaha Aktif</span>
                    <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                      Rp 44.200.000
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#0F172A]/70">Kewajiban Jangka Pendek</span>
                    <span className="font-mono font-semibold text-[#0F172A]/80 tabular-nums">
                      Rp 31.850.000
                    </span>
                  </div>
                  <div className="pt-2.5 border-t border-[#2563EB]/12 flex justify-between font-semibold">
                    <span>Total Ekuitas Bersih</span>
                    <span className="font-mono text-[#2563EB] tabular-nums">
                      Rp 261.000.000
                    </span>
                  </div>
                </>
              )}
            </div>

            {exportNotice && (
              <p className="mt-3 text-xs font-medium text-[#1E3A8A] bg-[#DBEAFE]/80 border border-[#93C5FD]/50 rounded-xl px-3.5 py-2.5">
                {exportNotice}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadSample('PDF')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/80 border border-[#2563EB]/20 text-xs font-semibold text-[#0F172A] hover:border-[#2563EB]"
                >
                  <Download className="w-3.5 h-3.5 text-[#2563EB]" />
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadSample('Excel')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/80 border border-[#2563EB]/20 text-xs font-semibold text-[#0F172A] hover:border-[#2563EB]"
                >
                  <Download className="w-3.5 h-3.5 text-[#2563EB]" />
                  Excel
                </button>
              </div>
              <button
                type="button"
                onClick={onSwitchToTrial}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] text-white text-sm font-semibold hover:from-[#1D4ED8] hover:to-[#0369A1]"
              >
                Buat Akun
              </button>
            </div>
          </div>
        )}

        {/* Auth / Trial / Enterprise Contact Forms */}
        {(modal.type === 'login' ||
          modal.type === 'trial' ||
          modal.type === 'contact') && (
          <div className="p-7 sm:p-8">
            {submitted ? (
              <div className="py-6 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-[#DBEAFE] text-[#2563EB] inline-flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h3 className="font-display text-2xl font-bold text-[#0F172A]">
                  {modal.type === 'login'
                    ? 'Permintaan Masuk Terverifikasi'
                    : modal.type === 'contact'
                      ? 'Permintaan Konsultasi Diterima'
                      : 'Akun Kura Flow-In Anda Sedang Disiapkan'}
                </h3>
                <p className="text-sm text-[#0F172A]/72 max-w-sm mx-auto leading-relaxed">
                  {modal.type === 'login'
                    ? `Tautan akses aman telah dikirim ke ${email}.`
                    : modal.type === 'contact'
                      ? `Tim spesialis Enterprise Kura Flow-In akan menghubungi ${name} (${business}) melalui ${email} dalam 1 hari kerja.`
                      : `Selamat datang, ${name}! Aktivasi akun untuk ${business} telah dikirim ke ${email}.`}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] text-white text-sm font-semibold hover:from-[#1D4ED8] hover:to-[#0369A1]"
                  >
                    Kembali ke Halaman
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  {modal.type === 'login'
                    ? 'Akses Akun'
                    : modal.type === 'contact'
                      ? 'Paket Premium Enterprise'
                      : 'Daftar Akun Baru'}
                </p>
                <h3 className="mt-1.5 font-display text-2xl font-bold text-[#0F172A] pr-8">
                  {modal.type === 'login'
                    ? 'Masuk ke Kura Flow-In'
                    : modal.type === 'contact'
                      ? 'Hubungi Tim Konsultan Kami'
                      : modal.selectedPlan
                        ? `Mulai dengan Paket ${modal.selectedPlan.name}`
                        : 'Buat Akun Kura Flow-In'}
                </h3>

                {modal.type === 'trial' && modal.selectedPlan && (
                  <div className="mt-4 px-4 py-3 rounded-xl glass-blue-tint flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-medium text-[#0F172A]">
                      Paket {modal.selectedPlan.name} (
                      {modal.billingCycle === 'yearly' ? 'Tahunan · Hemat 20%' : 'Bulanan'}
                      )
                    </span>
                    <span className="font-mono font-bold text-[#2563EB] tabular-nums">
                      {formatRupiah(
                        modal.billingCycle === 'yearly'
                          ? modal.selectedPlan.yearlyPrice
                          : modal.selectedPlan.monthlyPrice
                      )}
                      /bln
                    </span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
                  {modal.type !== 'login' && (
                    <>
                      <div>
                        <label
                          htmlFor="sf-name"
                          className="block text-xs font-semibold text-[#0F172A] mb-1.5"
                        >
                          Nama Lengkap
                        </label>
                        <input
                          id="sf-name"
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Contoh: Budi Santoso"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-[#2563EB]/20 text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="sf-business"
                          className="block text-xs font-semibold text-[#0F172A] mb-1.5"
                        >
                          Nama Usaha / Perusahaan
                        </label>
                        <input
                          id="sf-business"
                          type="text"
                          value={business}
                          onChange={(e) => setBusiness(e.target.value)}
                          placeholder="Contoh: Kopi Karsa Roastery"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-[#2563EB]/20 text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label
                      htmlFor="sf-email"
                      className="block text-xs font-semibold text-[#0F172A] mb-1.5"
                    >
                      Email Bisnis
                    </label>
                    <input
                      id="sf-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@perusahaan.co.id"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-[#2563EB]/20 text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                    />
                  </div>

                  {modal.type === 'login' && (
                    <div>
                      <label
                        htmlFor="sf-password"
                        className="block text-xs font-semibold text-[#0F172A] mb-1.5"
                      >
                        Kata Sandi
                      </label>
                      <input
                        id="sf-password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-[#2563EB]/20 text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                      />
                    </div>
                  )}

                  {modal.type === 'contact' && (
                    <div>
                      <label
                        htmlFor="sf-branches"
                        className="block text-xs font-semibold text-[#0F172A] mb-1.5"
                      >
                        Jumlah Cabang / Unit Usaha
                      </label>
                      <CustomSelect
                        id="sf-branches"
                        value={branches}
                        onChange={(e) => setBranches(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 border border-[#2563EB]/20 text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                      >
                        <option value="3-5 Cabang">3 – 5 Cabang</option>
                        <option value="6-15 Cabang">6 – 15 Cabang</option>
                        <option value="16+ Cabang">Lebih dari 15 Cabang</option>
                      </CustomSelect>
                    </div>
                  )}

                  {error && (
                    <p
                      role="alert"
                      className="text-xs font-medium text-red-700 bg-red-50/90 border border-red-200 rounded-xl px-3 py-2"
                    >
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    className={`w-full py-3 px-5 rounded-xl text-sm font-semibold transition-all ${
                      modal.type === 'contact'
                        ? 'bg-[#0F172A] text-[#BAE6FD] hover:bg-[#1E293B]'
                        : 'bg-gradient-to-r from-[#2563EB] to-[#0284C7] text-white shadow-[0_10px_24px_-8px_rgba(37,99,235,0.5)] hover:from-[#1D4ED8] hover:to-[#0369A1]'
                    }`}
                  >
                    {modal.type === 'login'
                      ? 'Masuk ke Dashboard'
                      : modal.type === 'contact'
                        ? 'Jadwalkan Diskusi Enterprise'
                        : 'Daftar Sekarang'}
                  </button>
                </form>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
