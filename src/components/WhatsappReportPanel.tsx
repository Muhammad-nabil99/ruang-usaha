import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Copy, ExternalLink, MessageSquare, Send } from 'lucide-react';
import { fetchWhatsappGatewayStatusApi } from '../api/recordsApi';
import type { BusinessRecord, UserProfile, WaReportLog } from '../types';
import {
  buildDailyWhatsappReportText,
  copyToClipboard,
  dayKey,
  fmtDateTime,
  isValidWhatsappNumber,
  normalizeWhatsappNumber,
  nowIso,
} from '../utils/ledger';
import { TablePagination } from './TablePagination';

interface WhatsappReportPanelProps {
  rows: BusinessRecord[];
  profile: UserProfile | null;
  waLogs: WaReportLog[];
  busy: boolean;
  selectedDate: string;
  onSaveWhatsappSettings: (settings: {
    whatsappNumber: string;
    waDailyReportEnabled: boolean;
    waReportTime: string;
  }) => Promise<boolean>;
  onSendReportNow: (reportDate: string) => Promise<void>;
  onToast: (msg: string) => void;
}

export function WhatsappReportPanel({
  rows,
  profile,
  waLogs,
  busy,
  selectedDate,
  onSaveWhatsappSettings,
  onSendReportNow,
  onToast,
}: WhatsappReportPanelProps) {
  const [phoneInput, setPhoneInput] = useState(profile?.whatsappNumber || '');
  const [enabled, setEnabled] = useState(Boolean(profile?.waDailyReportEnabled));
  const [reportTime, setReportTime] = useState(profile?.waReportTime || '22:00');
  const [savingSettings, setSavingSettings] = useState(false);
  const [sendingNow, setSendingNow] = useState(false);
  const [gatewayStatus, setGatewayStatus] = useState<{
    loaded: boolean;
    configured: boolean;
    provider: string;
  }>({ loaded: false, configured: false, provider: 'none' });

  useEffect(() => {
    setPhoneInput(profile?.whatsappNumber || '');
    setEnabled(Boolean(profile?.waDailyReportEnabled));
    setReportTime(profile?.waReportTime || '22:00');
  }, [profile?.whatsappNumber, profile?.waDailyReportEnabled, profile?.waReportTime]);

  useEffect(() => {
    let active = true;
    fetchWhatsappGatewayStatusApi()
      .then((res) => {
        if (active) {
          setGatewayStatus({
            loaded: true,
            configured: Boolean(res.configured),
            provider: String(res.provider || 'none'),
          });
        }
      })
      .catch(() => {
        if (active) {
          setGatewayStatus({ loaded: true, configured: false, provider: 'none' });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const effectiveDate = useMemo(() => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) return selectedDate;
    return dayKey(nowIso());
  }, [selectedDate]);

  const [logsPage, setLogsPage] = useState(1);
  const LOGS_PAGE_SIZE = 5;
  const safeLogsPage = Math.min(
    logsPage,
    Math.max(1, Math.ceil(waLogs.length / LOGS_PAGE_SIZE))
  );
  const pagedWaLogs = waLogs.slice(
    (safeLogsPage - 1) * LOGS_PAGE_SIZE,
    safeLogsPage * LOGS_PAGE_SIZE
  );

  const previewText = useMemo(
    () =>
      buildDailyWhatsappReportText(
        rows,
        profile?.businessName || 'Kura Flow-In',
        effectiveDate
      ),
    [rows, profile?.businessName, effectiveDate]
  );

  const normalizedStoredPhone = normalizeWhatsappNumber(
    phoneInput || profile?.whatsappNumber || ''
  );

  const waDirectUrl = useMemo(() => {
    if (!isValidWhatsappNumber(normalizedStoredPhone)) return '';
    return `https://wa.me/${encodeURIComponent(normalizedStoredPhone)}?text=${encodeURIComponent(
      previewText
    )}`;
  }, [normalizedStoredPhone, previewText]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = normalizeWhatsappNumber(phoneInput);
    if (enabled && !isValidWhatsappNumber(cleaned)) {
      onToast('Masukkan nomor WhatsApp yang valid (contoh: 081234567890 atau 6281234567890).');
      return;
    }
    if (cleaned && !isValidWhatsappNumber(cleaned)) {
      onToast('Format nomor WhatsApp harus 8–18 digit angka.');
      return;
    }
    setSavingSettings(true);
    try {
      const ok = await onSaveWhatsappSettings({
        whatsappNumber: cleaned,
        waDailyReportEnabled: enabled && Boolean(cleaned),
        waReportTime: /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(reportTime) ? reportTime : '22:00',
      });
      if (ok) {
        onToast(
          enabled && cleaned
            ? `Pengaturan tersimpan. Laporan harian dijadwalkan pukul ${reportTime} ke ${cleaned}.`
            : 'Pengaturan WhatsApp tersimpan.'
        );
      }
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleTestSend() {
    if (!isValidWhatsappNumber(profile?.whatsappNumber || '')) {
      onToast('Simpan nomor WhatsApp terdaftar terlebih dahulu sebelum mengirim laporan.');
      return;
    }
    setSendingNow(true);
    try {
      await onSendReportNow(effectiveDate);
    } finally {
      setSendingNow(false);
    }
  }

  async function handleCopyPreview() {
    const ok = await copyToClipboard(previewText);
    onToast(ok ? 'Teks laporan harian berhasil disalin.' : 'Tidak dapat menyalin di browser ini.');
  }

  const todayStr = dayKey(nowIso());
  const sentToday = profile?.waLastSentDate === todayStr;

  return (
    <div className="no-print mt-5 rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#f1f5f9] pb-4">
        <div>
          <div className="flex items-center gap-2 text-[#0f172a]">
            <MessageSquare className="h-4 w-4 text-[#ec4899]" />
            <h3 className="text-[15px] font-bold tracking-tight">
              Laporan Keuangan Harian Otomatis via WhatsApp (Pukul 22.00)
            </h3>
          </div>
          <p className="mt-1 text-xs text-[#64748b]">
            Setiap pukul {profile?.waReportTime || '22:00'}, ringkasan omzet, HPP, biaya
            operasional, laba bersih, saldo kas, piutang/hutang, dan stok menipis dikirim ke
            nomor WhatsApp terdaftar Anda.
          </p>
        </div>

        <div className="text-right text-xs">
          {profile?.waDailyReportEnabled && profile.whatsappNumber ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#2563eb]">
              <CheckCircle2 className="h-4 w-4" />
              {sentToday
                ? `Terkirim untuk hari ini (${todayStr})`
                : `Aktif · Jadwal ${profile.waReportTime || '22:00'}`}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#64748b]">
              <Clock className="h-4 w-4" />
              Belum diaktifkan
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Left: Registration & Schedule Form */}
        <div>
          <form onSubmit={handleSave} className="space-y-3.5">
            <div>
              <label
                htmlFor="wa-phone-input"
                className="mb-1.5 block text-xs font-semibold text-[#334155]"
              >
                Nomor WhatsApp Terdaftar (08... atau 628...)
              </label>
              <input
                id="wa-phone-input"
                type="tel"
                maxLength={24}
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Contoh: 081234567890"
                className="min-h-[40px] w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] font-mono-num"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_140px]">
              <label className="flex items-center gap-2.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2.5 text-xs font-semibold text-[#0f172a]">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                />
                <span>Aktifkan laporan otomatis harian</span>
              </label>

              <div>
                <label
                  htmlFor="wa-time-input"
                  className="mb-1 block text-[11px] font-semibold text-[#334155]"
                >
                  Jam kirim otomatis
                </label>
                <input
                  id="wa-time-input"
                  type="time"
                  value={reportTime}
                  onChange={(e) => setReportTime(e.target.value)}
                  className="min-h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-sm font-mono-num text-[#0f172a]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={savingSettings || busy}
                className="rounded-xl bg-[#2563eb] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
              >
                {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan WA'}
              </button>

              <button
                type="button"
                disabled={sendingNow || busy || !isValidWhatsappNumber(profile?.whatsappNumber || '')}
                onClick={handleTestSend}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5 text-[#db2777]" />
                {sendingNow ? 'Mengirim...' : 'Kirim Laporan Hari Ini Sekarang'}
              </button>

              {waDirectUrl && (
                <a
                  href={waDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#fbcfe8] bg-[#fdf2f8] px-3.5 py-2 text-xs font-semibold text-[#db2777] hover:bg-[#fce7f3]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Buka di WhatsApp
                </a>
              )}
            </div>
          </form>

          {gatewayStatus.loaded && (
            <div
              className={`mt-4 rounded-xl border p-3.5 text-xs leading-relaxed ${
                gatewayStatus.configured
                  ? 'border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]'
                  : 'border-[#fbcfe8] bg-[#fdf2f8] text-[#9d174d]'
              }`}
            >
              {gatewayStatus.configured ? (
                <p>
                  <strong>Gateway Server Aktif ({gatewayStatus.provider}):</strong> Laporan
                  otomatis pukul {reportTime} akan dikirim langsung ke WhatsApp Anda saat sesi
                  aplikasi aktif pada waktu tersebut.
                </p>
              ) : (
                <div>
                  <p>
                    <strong>Pengiriman API Otomatis Menunggu Token Gateway:</strong> Untuk
                    pengiriman otomatis penuh langsung masuk ke WhatsApp tanpa membuka WhatsApp Web,
                    tambahkan salah satu kredensial di Secrets / <code>.env</code> server:{' '}
                    <code>FONNTE_TOKEN</code>, <code>WHATSAPP_CLOUD_TOKEN</code> +{' '}
                    <code>WHATSAPP_PHONE_NUMBER_ID</code>, atau <code>WHATSAPP_WEBHOOK_URL</code>.
                  </p>
                  <p className="mt-1.5">
                    Sementara belum ada token gateway, jadwal pukul {reportTime} tetap mencatat
                    riwayat laporan otomatis Anda dan tombol <strong>Buka di WhatsApp</strong>{' '}
                    dapat langsung mengirim laporan harian dalam 1 klik.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Live Report Preview */}
        <div className="flex flex-col rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0f172a]">
              Pratinjau Pesan Laporan ({effectiveDate})
            </span>
            <button
              type="button"
              onClick={handleCopyPreview}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0f172a] hover:bg-[#f1f5f9]"
            >
              <Copy className="h-3 w-3" />
              Salin Teks
            </button>
          </div>
          <pre className="max-h-[250px] flex-1 overflow-auto whitespace-pre-wrap rounded-xl border border-[#e2e8f0] bg-white p-3 font-mono text-[11.5px] leading-relaxed text-[#0f172a]">
            {previewText}
          </pre>
        </div>
      </div>

      {/* Delivery Logs Table */}
      <div className="mt-5 border-t border-[#f1f5f9] pt-4">
        <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#64748b]">
          Riwayat Pengiriman Laporan WhatsApp
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left">
            <thead>
              <tr className="bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                <th className="px-3.5 py-2.5">Waktu Log</th>
                <th className="px-3.5 py-2.5">Tanggal Laporan</th>
                <th className="px-3.5 py-2.5">Nomor WA</th>
                <th className="px-3.5 py-2.5">Pemicu</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9] text-xs">
              {pagedWaLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#64748b]">
                    Belum ada riwayat pengiriman laporan WhatsApp.
                  </td>
                </tr>
              ) : (
                pagedWaLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#f8fafc]">
                    <td className="px-3.5 py-2.5">{fmtDateTime(log.createdAt)}</td>
                    <td className="px-3.5 py-2.5 font-mono-num">{log.reportDate}</td>
                    <td className="px-3.5 py-2.5 font-mono-num">{log.phone}</td>
                    <td className="px-3.5 py-2.5">
                      {log.triggerMode === 'auto_2200' ? 'Otomatis 22.00' : 'Kirim Manual'}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`font-bold ${
                          log.status === 'sent'
                            ? 'text-[#2563eb]'
                            : log.status === 'pending_gateway'
                            ? 'text-[#db2777]'
                            : 'text-[#dc2626]'
                        }`}
                      >
                        {log.status === 'sent'
                          ? `Terkirim (${log.provider})`
                          : log.status === 'pending_gateway'
                          ? 'Menunggu Gateway'
                          : 'Gagal'}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-[#64748b]">
                      {log.errorMessage || 'Berhasil dikirim'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={safeLogsPage}
          pageSize={LOGS_PAGE_SIZE}
          totalItems={waLogs.length}
          onPageChange={setLogsPage}
        />
      </div>
    </div>
  );
}
