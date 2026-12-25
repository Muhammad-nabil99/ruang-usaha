import React from 'react';
import { Bluetooth, Copy, Printer, Sheet } from 'lucide-react';
import { Modal } from './Modal';
import { PaperScaleSelect, PrintColorSelect } from './PaperScaleSelect';

interface PrintExportModalProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onExportPdf: () => void;
  onPrintBluetooth: () => void;
  onExportExcel: () => void;
  onCopyCsv: () => void;
  extraContent?: React.ReactNode;
}

export function PrintExportModal({
  open,
  title = 'Cetak & Ekspor Data',
  subtitle = 'Atur ukuran kertas dan warna cetak, lalu pilih format cetak atau ekspor yang diinginkan.',
  onClose,
  onExportPdf,
  onPrintBluetooth,
  onExportExcel,
  onCopyCsv,
  extraContent,
}: PrintExportModalProps) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-[#64748b]">{subtitle}</p>

        {/* Pengaturan Kertas & Warna Cetak */}
        <div className="rounded-2xl border border-[#dbeafe] bg-[#EFF6FF]/60 p-4">
          <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[#1E3A8A]">
            Pengaturan Cetak
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <PaperScaleSelect compact />
            <PrintColorSelect compact />
          </div>
        </div>

        {/* Pilihan Aksi Cetak & Ekspor */}
        <div>
          <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
            Pilih Aksi Cetak / Ekspor
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onExportPdf();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-4 py-3 text-xs font-bold text-white shadow-[0_10px_22px_-8px_rgba(37,99,235,0.5)] transition-all hover:from-[#1D4ED8] hover:to-[#0369A1]"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak / Unduh PDF</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onPrintBluetooth();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#93c5fd] bg-[#EFF6FF] px-4 py-3 text-xs font-bold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]"
            >
              <Bluetooth className="h-4 w-4" />
              <span>Cetak Bluetooth</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onExportExcel();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#e2e8f0] bg-white px-4 py-3 text-xs font-bold text-[#0F172A] transition-colors hover:border-[#2563EB]/50 hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
            >
              <Sheet className="h-4 w-4 text-[#16a34a]" />
              <span>Unduh Excel (.xls)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onCopyCsv();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#e2e8f0] bg-white px-4 py-3 text-xs font-bold text-[#0F172A] transition-colors hover:border-[#2563EB]/50 hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
            >
              <Copy className="h-4 w-4 text-[#2563EB]" />
              <span>Salin Rekapan CSV</span>
            </button>
          </div>
        </div>

        {extraContent && (
          <div className="border-t border-[#e2e8f0] pt-3.5">{extraContent}</div>
        )}
      </div>
    </Modal>
  );
}
