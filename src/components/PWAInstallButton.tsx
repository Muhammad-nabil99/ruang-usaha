import React, { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Modal } from './Modal';

interface PWAInstallButtonProps {
  compact?: boolean;
  iconOnly?: boolean;
  onInstalledToast?: (msg: string) => void;
}

export function PWAInstallButton({
  compact = false,
  iconOnly = false,
  onInstalledToast,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={async () => {
          const accepted = await install();
          if (accepted && onInstalledToast) {
            onInstalledToast('Aplikasi Kura Flow-In berhasil dipasang untuk akses offline.');
          }
        }}
        title="Pasang sebagai Aplikasi Offline di perangkat Anda"
        aria-label="Pasang Aplikasi Offline"
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#93c5fd] bg-gradient-to-r from-[#eff6ff] to-[#fdf2f8] font-bold text-[#1d4ed8] transition-colors hover:border-[#ec4899] hover:text-[#db2777] whitespace-nowrap ${
          iconOnly ? 'h-9 w-9 p-0 text-xs' : compact ? 'h-9 px-2.5 text-xs' : 'px-3.5 py-2 text-xs'
        }`}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        {!iconOnly && <span>Pasang Aplikasi</span>}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Panduan pasang aplikasi di iPhone / iPad"
          aria-label="Pasang di iOS"
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#fbcfe8] bg-[#fdf2f8] font-bold text-[#db2777] whitespace-nowrap ${
            iconOnly ? 'h-9 w-9 p-0 text-xs' : compact ? 'h-9 px-2.5 text-xs' : 'px-3.5 py-2 text-xs'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" />
          {!iconOnly && <span>Pasang di iOS</span>}
        </button>

        <Modal
          open={showIOSGuide}
          title="Pasang Aplikasi di iPhone / iPad"
          onClose={() => setShowIOSGuide(false)}
        >
          <div className="space-y-3 text-xs leading-relaxed text-[#1e293b]">
            <p>
              Agar <strong>Kura Flow-In</strong> bisa dibuka seperti aplikasi biasa dan tetap berjalan
              saat mati lampu / tanpa internet:
            </p>
            <ol className="list-decimal space-y-2 pl-4 font-semibold">
              <li>
                Ketuk tombol <strong>Bagikan (Share)</strong> di bar bawah Safari.
              </li>
              <li>
                Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
              </li>
              <li>
                Ketuk <strong>Tambah (Add)</strong> di pojok kanan atas.
              </li>
            </ol>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="rounded-xl bg-[#2563eb] px-4 py-2 text-xs font-bold text-white"
              >
                Mengerti
              </button>
            </div>
          </div>
        </Modal>
      </>
    );
  }

  return null;
}
