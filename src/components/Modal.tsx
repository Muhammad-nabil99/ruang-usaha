import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

let activeModalCount = 0;

function lockBackgroundScroll() {
  activeModalCount += 1;
  if (activeModalCount === 1) {
    document.documentElement.classList.add('kf-modal-open');
    document.body.classList.add('kf-modal-open');
  }
}

function unlockBackgroundScroll() {
  activeModalCount = Math.max(0, activeModalCount - 1);
  if (activeModalCount === 0) {
    document.documentElement.classList.remove('kf-modal-open');
    document.body.classList.remove('kf-modal-open');
  }
}

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  disableClose?: boolean;
  children: React.ReactNode;
}

export function Modal({ open, title, onClose, disableClose = false, children }: ModalProps) {
  useEffect(() => {
    if (!open) return;

    lockBackgroundScroll();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disableClose) {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      unlockBackgroundScroll();
    };
  }, [open, onClose, disableClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9990] flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget && !disableClose) onClose();
      }}
      onWheel={(e) => {
        if (e.target === e.currentTarget) e.preventDefault();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-heading"
        className="fade-swap flex max-h-[88vh] w-full max-w-[600px] flex-col overflow-hidden rounded-3xl border border-white/95 bg-white/95 shadow-[0_32px_80px_-20px_rgba(37,99,235,0.32)] backdrop-blur-2xl"
      >
        {/* Top Kura Flow-In Primary Cobalt Accent Strip */}
        <div
          aria-hidden="true"
          className="h-1 w-full shrink-0 bg-gradient-to-r from-[#2563EB] via-[#38BDF8] to-[#0284C7]"
        />

        {/* Pinned Header */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[#dbeafe]/80 bg-gradient-to-r from-[#EFF6FF]/80 to-white px-6 py-4">
          <h2
            id="modal-heading"
            className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F172A]"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={disableClose}
            aria-label="Tutup"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#dbeafe] bg-white text-[#64748b] transition-colors hover:border-[#2563EB]/40 hover:bg-[#EFF6FF] hover:text-[#2563EB] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body with Custom Slim Cobalt Scrollbar */}
        <div className="kf-scrollbar min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
