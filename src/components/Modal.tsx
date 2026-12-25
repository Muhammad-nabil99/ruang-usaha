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
      className="fixed inset-0 z-[9990] flex items-center justify-center bg-[#0F172A]/55 p-4"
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
        className="fade-swap flex max-h-[88vh] w-full max-w-[600px] flex-col overflow-hidden rounded-xl border-[2.5px] border-[#0F172A] bg-white shadow-[8px_8px_0px_#0F172A]"
      >
        {/* Pinned Neo-Brutalist Header */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b-2 border-[#0F172A] bg-[#BAE6FD] px-6 py-4">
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
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[#0F172A] bg-white text-[#0F172A] shadow-[2px_2px_0px_#0F172A] transition-all hover:bg-[#2563EB] hover:text-white active:translate-x-[1px] active:translate-y-[1px] active:shadow-none disabled:opacity-50"
          >
            <X className="h-4 w-4 stroke-[2.5]" />
          </button>
        </div>

        {/* Scrollable Body with Custom Slim Scrollbar */}
        <div className="kf-scrollbar min-h-0 flex-1 overflow-y-auto bg-white px-6 py-5">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
