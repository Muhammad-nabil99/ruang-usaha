import React, { useEffect, useState } from 'react';
import { Contrast, Printer } from 'lucide-react';
import { CustomSelect } from './CustomSelect';
import {
  loadPaperScaleMode,
  loadPrintColorMode,
  PAPER_SCALE_OPTIONS,
  PRINT_COLOR_OPTIONS,
  savePaperScaleMode,
  savePrintColorMode,
  subscribePaperScaleMode,
  subscribePrintColorMode,
  type PaperScaleMode,
  type PrintColorMode,
} from '../utils/posPrinter';

interface PaperScaleSelectProps {
  compact?: boolean;
  onChange?: (mode: PaperScaleMode) => void;
}

export function PaperScaleSelect({ compact = false, onChange }: PaperScaleSelectProps) {
  const [mode, setMode] = useState<PaperScaleMode>(() => loadPaperScaleMode());

  useEffect(() => {
    return subscribePaperScaleMode((next) => {
      setMode(next);
    });
  }, []);

  return (
    <label
      className={`inline-flex items-center gap-1.5 rounded-xl border border-[#bfdbfe] bg-white px-2.5 text-xs font-semibold text-[#1e293b] ${
        compact ? 'py-1.5' : 'py-2'
      }`}
      title="Pilih ukuran kertas atau Auto Scale untuk semua mesin printer kasir & dokumen"
    >
      <Printer className="h-3.5 w-3.5 shrink-0 text-[#2563eb]" />
      <span className="hidden sm:inline text-[11px] font-bold text-[#475569]">Kertas:</span>
      <CustomSelect
        aria-label="Ukuran kertas cetak"
        value={mode}
        onChange={(e) => {
          const next = e.target.value as PaperScaleMode;
          setMode(next);
          savePaperScaleMode(next);
          onChange?.(next);
        }}
        className="bg-transparent pr-1 text-xs font-bold text-[#0f172a] focus:outline-none cursor-pointer"
      >
        {PAPER_SCALE_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {compact ? opt.shortLabel : opt.label}
          </option>
        ))}
      </CustomSelect>
    </label>
  );
}

interface PrintColorSelectProps {
  compact?: boolean;
  onChange?: (mode: PrintColorMode) => void;
}

export function PrintColorSelect({ compact = false, onChange }: PrintColorSelectProps) {
  const [colorMode, setColorMode] = useState<PrintColorMode>(() => loadPrintColorMode());

  useEffect(() => {
    return subscribePrintColorMode((next) => {
      setColorMode(next);
    });
  }, []);

  return (
    <label
      className={`inline-flex items-center gap-1.5 rounded-xl border border-[#fbcfe8] bg-white px-2.5 text-xs font-semibold text-[#1e293b] ${
        compact ? 'py-1.5' : 'py-2'
      }`}
      title="Pilih jenis cetak Hitam Putih (thermal/monokrom) atau Berwarna (logo & warna penuh)"
    >
      <Contrast className="h-3.5 w-3.5 shrink-0 text-[#db2777]" />
      <span className="hidden sm:inline text-[11px] font-bold text-[#475569]">Cetak:</span>
      <CustomSelect
        aria-label="Jenis warna cetak"
        value={colorMode}
        onChange={(e) => {
          const next = e.target.value as PrintColorMode;
          setColorMode(next);
          savePrintColorMode(next);
          onChange?.(next);
        }}
        className="bg-transparent pr-1 text-xs font-bold text-[#0f172a] focus:outline-none cursor-pointer"
      >
        {PRINT_COLOR_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {compact ? opt.shortLabel : opt.label}
          </option>
        ))}
      </CustomSelect>
    </label>
  );
}
