import React, { useEffect } from 'react';
import { X } from 'lucide-react';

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
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disableClose) {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, disableClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0f172a]/45 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !disableClose) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-heading"
        className="w-full max-w-[600px] max-h-[90vh] overflow-y-auto rounded-2xl border border-[#bfdbfe] bg-gradient-to-br from-white via-[#f8fbff] to-[#fdf4fa] p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between gap-4 border-b border-[#bfdbfe]/60 pb-3.5">
          <h2 id="modal-heading" className="text-lg font-extrabold tracking-tight text-[#0f172a]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={disableClose}
            aria-label="Tutup"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#64748b] transition-colors hover:border-[#fbcfe8] hover:bg-[#fdf2f8] hover:text-[#db2777] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
