import React, { useEffect, useState } from 'react';
import { Bluetooth, Printer, RefreshCw } from 'lucide-react';
import type { BusinessRecord } from '../types';
import {
  customerPaid,
  customerPayments,
  customerRemaining,
  customerStatus,
  fmtDate,
  fmtDateTime,
  isSafeLogoSrc,
  money,
  parseLines,
  saleNumber,
  saleTotal,
  sum,
  type StoreReceiptBrand,
} from '../utils/ledger';
import {
  clearBluetoothPrinterSession,
  getConnectedBluetoothPrinterName,
  loadPaperScaleMode,
  loadPrintColorMode,
  printSaleReceiptBluetooth,
  subscribePaperScaleMode,
  subscribePrintColorMode,
  type PaperScaleMode,
  type PrintColorMode,
} from '../utils/posPrinter';
import { Modal } from './Modal';
import { PaperScaleSelect, PrintColorSelect } from './PaperScaleSelect';

interface ReceiptModalProps {
  rows: BusinessRecord[];
  sale: BusinessRecord | null;
  store?: StoreReceiptBrand;
  busy: boolean;
  allowVoid?: boolean;
  onClose: () => void;
  onPrint: (sale: BusinessRecord) => void;
  onVoid: (sale: BusinessRecord) => Promise<void>;
}

export function ReceiptModal({
  rows,
  sale,
  store,
  busy,
  allowVoid = true,
  onClose,
  onPrint,
  onVoid,
}: ReceiptModalProps) {
  const [confirmVoid, setConfirmVoid] = useState(false);
  const [paperMode, setPaperMode] = useState<PaperScaleMode>(() => loadPaperScaleMode());
  const [colorMode, setColorMode] = useState<PrintColorMode>(() => loadPrintColorMode());
  const [btPrinting, setBtPrinting] = useState(false);
  const [btPrinterName, setBtPrinterName] = useState<string | null>(() =>
    getConnectedBluetoothPrinterName()
  );
  const [btStatusMsg, setBtStatusMsg] = useState('');
  const [btErrorMsg, setBtErrorMsg] = useState('');

  useEffect(() => {
    setConfirmVoid(false);
    setBtStatusMsg('');
    setBtErrorMsg('');
    setBtPrinterName(getConnectedBluetoothPrinterName());
  }, [sale?.ref_id]);

  useEffect(() => {
    const unsubPaper = subscribePaperScaleMode((next) => setPaperMode(next));
    const unsubColor = subscribePrintColorMode((next) => setColorMode(next));
    return () => {
      unsubPaper();
      unsubColor();
    };
  }, []);

  if (!sale) return null;

  const total = saleTotal(sale);
  const paid = Number(sale.paid) || 0;
  const itemLines = parseLines(sale);
  const pays = customerPayments(rows, sale);
  const status = customerStatus(rows, sale);

  const storeName = store?.businessName?.trim() || 'Kura Flow-In';
  const showLogo = isSafeLogoSrc(store?.logoUrl);
  const storeInitials =
    storeName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'KF';
  const isBwPreview = colorMode === 'bw';

  const handleBluetoothPrint = async (forceNewDevice = false) => {
    setBtPrinting(true);
    setBtErrorMsg('');
    setBtStatusMsg('');
    try {
      const name = await printSaleReceiptBluetooth(
        rows,
        sale,
        store,
        paperMode,
        forceNewDevice
      );
      setBtPrinterName(name);
      setBtStatusMsg(`Struk & logo toko berhasil dikirim ke printer Bluetooth: ${name}`);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal mencetak via Bluetooth. Pastikan printer menyala & dalam jangkauan.';
      if (!/User cancelled|canceled/i.test(msg)) {
        setBtErrorMsg(msg);
      }
    } finally {
      setBtPrinting(false);
    }
  };

  const previewWidthClass =
    paperMode === '58mm'
      ? 'mx-auto max-w-[250px]'
      : paperMode === '80mm'
      ? 'mx-auto max-w-[330px]'
      : 'w-full';

  return (
    <Modal open={Boolean(sale)} title="Detail Transaksi" onClose={onClose}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#bfdbfe] bg-[#eff6ff]/70 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <PaperScaleSelect compact onChange={setPaperMode} />
          <PrintColorSelect compact onChange={setColorMode} />
        </div>
        <span className="text-[11px] font-semibold text-[#334155]">
          {isBwPreview ? 'Cetak Hitam Putih' : 'Cetak Berwarna'} ·{' '}
          {paperMode === 'auto'
            ? 'Auto Scale'
            : paperMode === '58mm'
            ? 'Thermal 58mm'
            : paperMode === '80mm'
            ? 'Thermal 80mm'
            : 'Standar A4'}
        </span>
      </div>

      <div className={`space-y-3 text-sm text-[#0f172a] transition-all ${previewWidthClass}`}>
        <div className="text-center space-y-1">
          <div className="flex justify-center pb-1">
            {showLogo ? (
              <img
                src={store!.logoUrl}
                alt={storeName}
                className={`h-16 w-16 rounded-xl border border-[#e2e8f0] bg-white object-contain p-1 shadow-xs transition-all ${
                  isBwPreview ? 'grayscale contrast-125' : ''
                }`}
              />
            ) : (
              <span
                className={`grid h-14 w-14 place-items-center rounded-xl text-base font-extrabold text-white shadow-xs ${
                  isBwPreview
                    ? 'bg-[#0f172a]'
                    : 'bg-gradient-to-br from-[#2563eb] to-[#ec4899]'
                }`}
              >
                {storeInitials}
              </span>
            )}
          </div>
          <h3
            className={`text-center text-base font-extrabold ${
              isBwPreview ? 'text-[#000000]' : 'text-[#0f172a]'
            }`}
          >
            {storeName}
          </h3>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
            Struk Penjualan
          </div>
          {(store?.address || store?.phoneNumber) && (
            <div className="text-[11px] text-[#64748b]">
              {[store?.address?.trim(), store?.phoneNumber?.trim() ? `Telp: ${store.phoneNumber.trim()}` : '']
                .filter(Boolean)
                .join(' · ')}
            </div>
          )}
        </div>
        <div className="text-xs text-[#64748b] leading-relaxed">
          <div>No. {saleNumber(rows, sale)}</div>
          <div>{fmtDateTime(sale.date)}</div>
          <div>Status: {status}</div>
        </div>

        <div className="divide-y divide-[#f1f5f9] border-y border-[#e2e8f0]">
          {itemLines.map((l, idx) => (
            <div key={idx} className="flex items-center justify-between gap-4 py-2.5 text-xs">
              <span>
                <strong className="font-semibold text-[#0f172a]">
                  {l.name} × {Number(l.qty)}
                </strong>
                <span className="block text-[11px] text-[#64748b]">
                  {money(l.sell)} / unit
                </span>
              </span>
              <b className="font-mono-num">{money(l.qty * l.sell)}</b>
            </div>
          ))}
          <div className="flex items-center justify-between gap-4 py-2.5 text-xs">
            <strong>Total item</strong>
            <b className="font-mono-num">{sum(itemLines, (l) => Number(l.qty))}</b>
          </div>
          <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <strong>TOTAL</strong>
            <b
              className={`font-mono-num ${
                isBwPreview ? 'text-[#000000]' : 'text-[#2563eb]'
              }`}
            >
              {money(total)}
            </b>
          </div>
          <div className="flex items-center justify-between gap-4 py-2.5 text-xs">
            <span>Metode pembayaran</span>
            <b>{sale.category || 'Tunai'}</b>
          </div>
          {sale.category === 'Hutang' && (
            <div className="flex items-center justify-between gap-4 py-2.5 text-xs">
              <span>Nama pihak berhutang</span>
              <b>{sale.detail}</b>
            </div>
          )}
          <div className="flex items-center justify-between gap-4 py-2.5 text-xs">
            <span>Sudah dibayar</span>
            <b className="font-mono-num">
              {money(sale.category === 'Hutang' ? customerPaid(rows, sale) : paid)}
            </b>
          </div>
          {sale.category === 'Hutang' && (
            <>
              <div className="flex items-center justify-between gap-4 py-2.5 text-xs">
                <span>Sisa hutang</span>
                <b className="font-mono-num">{money(customerRemaining(rows, sale))}</b>
              </div>
              {pays.map((p) => (
                <div
                  key={p.__backendId || p.ref_id}
                  className="flex items-center justify-between gap-4 py-2 text-xs text-[#64748b]"
                >
                  <span>
                    Cicilan {fmtDate(p.date)} · {p.detail || '—'}
                  </span>
                  <b className="font-mono-num text-[#0f172a]">{money(p.amount)}</b>
                </div>
              ))}
            </>
          )}
          {sale.category === 'Tunai' && (
            <div className="flex items-center justify-between gap-4 py-2.5 text-xs">
              <span>Kembalian</span>
              <b className="font-mono-num">{money(Math.max(0, paid - total))}</b>
            </div>
          )}
        </div>
      </div>

      {btPrinterName && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-3 py-2 text-xs font-semibold text-[#1d4ed8]">
          <span className="inline-flex items-center gap-1.5">
            <Bluetooth className="h-3.5 w-3.5 shrink-0" />
            Terhubung: {btPrinterName}
          </span>
          <button
            type="button"
            disabled={btPrinting}
            onClick={() => {
              clearBluetoothPrinterSession();
              setBtPrinterName(null);
              void handleBluetoothPrint(true);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[#93c5fd] bg-white px-2 py-1 text-[11px] font-bold text-[#1d4ed8] hover:bg-[#dbeafe]"
          >
            <RefreshCw className="h-3 w-3" />
            Ganti Printer
          </button>
        </div>
      )}

      {btStatusMsg && (
        <div className="mt-2 rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2 text-xs font-semibold text-[#15803d]">
          {btStatusMsg}
        </div>
      )}

      {btErrorMsg && (
        <div
          role="alert"
          className="mt-2 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs font-semibold text-[#dc2626]"
        >
          {btErrorMsg}
        </div>
      )}

      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-sm font-semibold text-[#334155] hover:bg-[#f8fafc]"
        >
          Tutup
        </button>
        <button
          type="button"
          disabled={btPrinting}
          onClick={() => void handleBluetoothPrint(false)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#93c5fd] bg-[#eff6ff] px-4 py-2 text-sm font-semibold text-[#1d4ed8] hover:bg-[#dbeafe] disabled:opacity-50"
        >
          <Bluetooth className="h-4 w-4 shrink-0" />
          {btPrinting ? 'Mencetak...' : 'Cetak Bluetooth'}
        </button>
        <button
          type="button"
          onClick={() => onPrint(sale)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-sm font-semibold text-[#0f172a] hover:border-[#fbcfe8] hover:bg-[#fdf2f8] hover:text-[#db2777]"
        >
          <Printer className="h-4 w-4 shrink-0" />
          Cetak Struk / POS
        </button>
        <button
          type="button"
          onClick={() => onPrint(sale)}
          className="rounded-xl bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1d4ed8]"
        >
          Unduh PDF
        </button>
        {allowVoid && !sale.voided && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              if (!confirmVoid) {
                setConfirmVoid(true);
                return;
              }
              await onVoid(sale);
            }}
            className="rounded-xl border border-[#fecaca] bg-white px-4 py-2 text-sm font-semibold text-[#dc2626] hover:bg-[#fef2f2] disabled:opacity-50"
          >
            {busy
              ? 'Memproses...'
              : confirmVoid
              ? 'Klik lagi untuk konfirmasi void'
              : 'Void Transaksi'}
          </button>
        )}
      </div>
    </Modal>
  );
}
