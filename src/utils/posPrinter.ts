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
} from './ledger';

export type PaperScaleMode = 'auto' | '58mm' | '80mm' | 'a4';
export type PrintColorMode = 'bw' | 'color';

const PAPER_MODE_STORAGE_KEY = 'ru_print_paper_mode';
const PAPER_CHANGE_EVENT = 'ru:paper-mode-change';
const PRINT_COLOR_STORAGE_KEY = 'ru_print_color_mode';
const PRINT_COLOR_CHANGE_EVENT = 'ru:print-color-change';
const DYNAMIC_PRINT_STYLE_ID = 'ru-dynamic-print-style';

export const PRINT_COLOR_OPTIONS: { value: PrintColorMode; label: string; shortLabel: string }[] = [
  { value: 'bw', label: 'Hitam Putih (Thermal / Monokrom)', shortLabel: 'Hitam Putih' },
  { value: 'color', label: 'Berwarna (Logo & Aksen Penuh)', shortLabel: 'Berwarna' },
];

export const PAPER_SCALE_OPTIONS: { value: PaperScaleMode; label: string; shortLabel: string }[] = [
  { value: 'auto', label: 'Auto Scale (Semua Ukuran)', shortLabel: 'Auto Scale' },
  { value: '58mm', label: 'Thermal 58mm (Kasir / Bluetooth)', shortLabel: 'Thermal 58mm' },
  { value: '80mm', label: 'Thermal 80mm (Kasir / LAN / USB)', shortLabel: 'Thermal 80mm' },
  { value: 'a4', label: 'A4 / Dokumen Standar', shortLabel: 'A4 / Standar' },
];

export function loadPaperScaleMode(): PaperScaleMode {
  try {
    const raw = localStorage.getItem(PAPER_MODE_STORAGE_KEY);
    if (raw === 'auto' || raw === '58mm' || raw === '80mm' || raw === 'a4') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return 'auto';
}

export function savePaperScaleMode(mode: PaperScaleMode): void {
  try {
    localStorage.setItem(PAPER_MODE_STORAGE_KEY, mode);
    window.dispatchEvent(new CustomEvent<PaperScaleMode>(PAPER_CHANGE_EVENT, { detail: mode }));
  } catch {
    // Ignore storage errors
  }
}

export function subscribePaperScaleMode(callback: (mode: PaperScaleMode) => void): () => void {
  const handler = (ev: Event) => {
    const detail = (ev as CustomEvent<PaperScaleMode>).detail;
    if (detail) callback(detail);
  };
  const storageHandler = (ev: StorageEvent) => {
    if (ev.key === PAPER_MODE_STORAGE_KEY) {
      callback(loadPaperScaleMode());
    }
  };
  window.addEventListener(PAPER_CHANGE_EVENT, handler);
  window.addEventListener('storage', storageHandler);
  return () => {
    window.removeEventListener(PAPER_CHANGE_EVENT, handler);
    window.removeEventListener('storage', storageHandler);
  };
}

export function loadPrintColorMode(): PrintColorMode {
  try {
    const raw = localStorage.getItem(PRINT_COLOR_STORAGE_KEY);
    if (raw === 'bw' || raw === 'color') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return 'color';
}

export function savePrintColorMode(mode: PrintColorMode): void {
  try {
    localStorage.setItem(PRINT_COLOR_STORAGE_KEY, mode);
    window.dispatchEvent(
      new CustomEvent<PrintColorMode>(PRINT_COLOR_CHANGE_EVENT, { detail: mode })
    );
  } catch {
    // Ignore storage errors
  }
}

export function subscribePrintColorMode(callback: (mode: PrintColorMode) => void): () => void {
  const handler = (ev: Event) => {
    const detail = (ev as CustomEvent<PrintColorMode>).detail;
    if (detail) callback(detail);
  };
  const storageHandler = (ev: StorageEvent) => {
    if (ev.key === PRINT_COLOR_STORAGE_KEY) {
      callback(loadPrintColorMode());
    }
  };
  window.addEventListener(PRINT_COLOR_CHANGE_EVENT, handler);
  window.addEventListener('storage', storageHandler);
  return () => {
    window.removeEventListener(PRINT_COLOR_CHANGE_EVENT, handler);
    window.removeEventListener('storage', storageHandler);
  };
}

/**
 * Injects dynamic @page, CSS scaling variables, and print color mode (B&W vs Color)
 * right before window.print() so receipts and documents fit any printer.
 */
export function applyPrintPaperConfig(
  mode: PaperScaleMode,
  docType: 'receipt' | 'export',
  colorMode: PrintColorMode = loadPrintColorMode()
): void {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  document.body.classList.remove('print-bw', 'print-color');
  document.body.classList.add(colorMode === 'color' ? 'print-color' : 'print-bw');
  let pageRule = '';

  if (mode === '58mm') {
    pageRule = '@page { size: 58mm auto; margin: 1.5mm 1.5mm; }';
    root.style.setProperty('--print-receipt-max', '54mm');
    root.style.setProperty('--print-receipt-pad', '1.5mm 2mm');
    root.style.setProperty('--print-receipt-font', '9.5px');
    root.style.setProperty('--print-export-font', '8.2px');
    root.style.setProperty('--print-export-cell-pad', '2px 3px');
  } else if (mode === '80mm') {
    pageRule = '@page { size: 80mm auto; margin: 2mm 2.5mm; }';
    root.style.setProperty('--print-receipt-max', '74mm');
    root.style.setProperty('--print-receipt-pad', '2mm 2.5mm');
    root.style.setProperty('--print-receipt-font', '11px');
    root.style.setProperty('--print-export-font', '9px');
    root.style.setProperty('--print-export-cell-pad', '3px 4px');
  } else if (mode === 'a4') {
    pageRule = '@page { size: A4 portrait; margin: 10mm; }';
    root.style.setProperty('--print-receipt-max', '92mm');
    root.style.setProperty('--print-receipt-pad', '6mm 5mm');
    root.style.setProperty('--print-receipt-font', '12px');
    root.style.setProperty('--print-export-font', '11px');
    root.style.setProperty('--print-export-cell-pad', '6px 8px');
  } else {
    // Auto-scale: automatically adapts fluidly to whatever paper width the printer reports
    const autoMargin = docType === 'receipt' ? '2mm' : '7mm';
    pageRule = `@page { size: auto; margin: ${autoMargin}; }`;
    root.style.setProperty('--print-receipt-max', 'min(100%, 92mm)');
    root.style.setProperty('--print-receipt-pad', '2.5mm 2.5mm');
    root.style.setProperty('--print-receipt-font', 'clamp(9.5px, 2.7vw, 12px)');
    root.style.setProperty('--print-export-font', 'clamp(8px, 1.35vw, 11px)');
    root.style.setProperty('--print-export-cell-pad', 'clamp(2px, 0.7vw, 6px) clamp(3px, 0.9vw, 8px)');
  }

  let styleEl = document.getElementById(DYNAMIC_PRINT_STYLE_ID) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = DYNAMIC_PRINT_STYLE_ID;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = `@media print { ${pageRule} }`;
}

// ---------- Web Bluetooth & USB/Serial ESC/POS Engine ----------

interface BluetoothCharacteristicLike {
  properties?: {
    write?: boolean;
    writeWithoutResponse?: boolean;
  };
  writeValueWithResponse?: (value: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
  writeValue?: (value: BufferSource) => Promise<void>;
}

interface BluetoothServiceLike {
  getCharacteristics: () => Promise<BluetoothCharacteristicLike[]>;
}

interface BluetoothGattServerLike {
  connected: boolean;
  connect: () => Promise<BluetoothGattServerLike>;
  getPrimaryServices: () => Promise<BluetoothServiceLike[]>;
}

interface BluetoothDeviceLike {
  id: string;
  name?: string;
  gatt?: BluetoothGattServerLike;
  addEventListener?: (type: string, listener: () => void) => void;
}

interface BluetoothNavigatorLike {
  bluetooth?: {
    requestDevice: (options: {
      acceptAllDevices?: boolean;
      optionalServices?: string[];
    }) => Promise<BluetoothDeviceLike>;
  };
}

// Common GATT service UUIDs used by 58mm / 80mm BLE thermal POS printers
const COMMON_BLE_PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb', // Standard BLE thermal printer service
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', // ISSC / Microchip BLE UART (RPP02N, MPT-II, Xprinter)
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2', // Generic BLE POS printer SPP
  '0000ff00-0000-1000-8000-00805f9b34fb', // Generic thermal printer BLE FF00
  '0000ffe0-0000-1000-8000-00805f9b34fb', // HM-10 / JDY BLE UART
  '0000ae30-0000-1000-8000-00805f9b34fb', // Portable mini thermal printer
  '0000fee7-0000-1000-8000-00805f9b34fb', // POS BLE service
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e', // Nordic UART Service
];

let cachedBleDevice: BluetoothDeviceLike | null = null;
let cachedBleChar: BluetoothCharacteristicLike | null = null;

export function isWebBluetoothAvailable(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as unknown as BluetoothNavigatorLike;
  return Boolean(nav.bluetooth && typeof nav.bluetooth.requestDevice === 'function');
}

export function getConnectedBluetoothPrinterName(): string | null {
  if (cachedBleDevice?.gatt?.connected && cachedBleChar) {
    return cachedBleDevice.name || 'Printer Bluetooth';
  }
  return null;
}

export function clearBluetoothPrinterSession(): void {
  cachedBleChar = null;
  cachedBleDevice = null;
}

function escPosColsForPaper(mode: PaperScaleMode): number {
  if (mode === '80mm' || mode === 'a4') return 48;
  return 32; // Safe default for 58mm & portable Auto-Scale Bluetooth printers
}

function toAsciiThermal(input: string): string {
  return String(input || '')
    .replace(/[×✕]/g, 'x')
    .replace(/[·•]/g, '-')
    .replace(/[—–]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E\n]/g, ' ');
}

function wrapText(text: string, width: number): string[] {
  const clean = toAsciiThermal(text).trim();
  if (!clean) return [''];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      if (w.length <= width) {
        current = w;
      } else {
        for (let i = 0; i < w.length; i += width) {
          lines.push(w.slice(i, i + width));
        }
      }
    } else if (current.length + 1 + w.length <= width) {
      current += ' ' + w;
    } else {
      lines.push(current);
      if (w.length <= width) {
        current = w;
      } else {
        current = '';
        for (let i = 0; i < w.length; i += width) {
          const slice = w.slice(i, i + width);
          if (i + width < w.length) lines.push(slice);
          else current = slice;
        }
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function formatLeftRight(left: string, right: string, cols: number): string[] {
  const r = toAsciiThermal(right).trim();
  const lClean = toAsciiThermal(left).trim();
  if (!r) return wrapText(lClean, cols);
  if (lClean.length + 1 + r.length <= cols) {
    const spaces = Math.max(1, cols - lClean.length - r.length);
    return [lClean + ' '.repeat(spaces) + r];
  }
  const wrapped = wrapText(lClean, cols);
  const last = wrapped[wrapped.length - 1] || '';
  if (last.length + 1 + r.length <= cols) {
    wrapped[wrapped.length - 1] = last + ' '.repeat(cols - last.length - r.length) + r;
    return wrapped;
  }
  wrapped.push(' '.repeat(Math.max(0, cols - r.length)) + r);
  return wrapped;
}

class EscPosBuilder {
  private bytes: number[] = [];

  init(): this {
    this.bytes.push(0x1b, 0x40); // ESC @
    return this;
  }

  align(mode: 'left' | 'center' | 'right'): this {
    const n = mode === 'center' ? 1 : mode === 'right' ? 2 : 0;
    this.bytes.push(0x1b, 0x61, n);
    return this;
  }

  bold(on: boolean): this {
    this.bytes.push(0x1b, 0x45, on ? 1 : 0);
    return this;
  }

  size(scale: 'normal' | 'tall' | 'large'): this {
    const val = scale === 'large' ? 0x11 : scale === 'tall' ? 0x01 : 0x00;
    this.bytes.push(0x1d, 0x21, val);
    return this;
  }

  line(text = ''): this {
    const clean = toAsciiThermal(text);
    for (let i = 0; i < clean.length; i++) {
      this.bytes.push(clean.charCodeAt(i) & 0x7f);
    }
    this.bytes.push(0x0a);
    return this;
  }

  wrappedLines(text: string, cols: number): this {
    for (const l of wrapText(text, cols)) {
      this.line(l);
    }
    return this;
  }

  lr(left: string, right: string, cols: number): this {
    for (const l of formatLeftRight(left, right, cols)) {
      this.line(l);
    }
    return this;
  }

  divider(cols: number, ch = '-'): this {
    return this.line(ch.repeat(cols));
  }

  feed(lines = 3): this {
    this.bytes.push(0x1b, 0x64, Math.max(1, Math.min(10, lines)));
    return this;
  }

  cut(): this {
    this.bytes.push(0x1d, 0x56, 0x42, 0x00); // GS V 66 0 (partial cut if cutter exists)
    return this;
  }

  rawBytes(arr: Uint8Array): this {
    for (let i = 0; i < arr.length; i++) {
      this.bytes.push(arr[i]);
    }
    return this;
  }

  build(): Uint8Array {
    return new Uint8Array(this.bytes);
  }
}

export async function buildStoreLogoEscPosBytes(
  logoUrl?: string | null,
  cols = 32
): Promise<Uint8Array | null> {
  if (typeof document === 'undefined' || !isSafeLogoSrc(logoUrl)) {
    return null;
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      if (/^https:\/\//i.test(logoUrl!)) {
        el.crossOrigin = 'anonymous';
      }
      const timer = window.setTimeout(() => reject(new Error('Logo timeout')), 1500);
      el.onload = () => {
        window.clearTimeout(timer);
        resolve(el);
      };
      el.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error('Logo gagal dimuat'));
      };
      el.src = logoUrl!;
    });

    const maxW = cols >= 42 ? 176 : 128;
    const maxH = 88;
    const rawW = img.naturalWidth || img.width || maxW;
    const rawH = img.naturalHeight || img.height || maxH;
    const scale = Math.min(maxW / rawW, maxH / rawH, 1);

    const width = Math.max(8, Math.floor((rawW * scale) / 8) * 8);
    const height = Math.max(8, Math.round(rawH * (width / rawW)));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // White background so transparent PNG logos convert cleanly to thermal ink
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const imageData = ctx.getImageData(0, 0, width, height).data;
    const gray = new Float32Array(width * height);
    for (let i = 0; i < width * height; i++) {
      const r = imageData[i * 4];
      const g = imageData[i * 4 + 1];
      const b = imageData[i * 4 + 2];
      const a = imageData[i * 4 + 3] / 255;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) * a + 255 * (1 - a);
      gray[i] = lum;
    }

    // Floyd-Steinberg dithering for sharp monochrome logo output
    const bytesPerRow = width / 8;
    const raster = new Uint8Array(bytesPerRow * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        const oldVal = gray[idx];
        const newVal = oldVal < 145 ? 0 : 255;
        const err = oldVal - newVal;
        if (newVal === 0) {
          raster[y * bytesPerRow + (x >> 3)] |= 0x80 >> (x & 7);
        }
        if (x + 1 < width) gray[idx + 1] += (err * 7) / 16;
        if (y + 1 < height) {
          if (x > 0) gray[(y + 1) * width + (x - 1)] += (err * 3) / 16;
          gray[(y + 1) * width + x] += (err * 5) / 16;
          if (x + 1 < width) gray[(y + 1) * width + (x + 1)] += err / 16;
        }
      }
    }

    // ESC a 1 (center) + GS v 0 m xL xH yL yH + raster + LF
    const header = [
      0x1b,
      0x61,
      0x01,
      0x1d,
      0x76,
      0x30,
      0x00,
      bytesPerRow & 0xff,
      (bytesPerRow >> 8) & 0xff,
      height & 0xff,
      (height >> 8) & 0xff,
    ];
    const out = new Uint8Array(header.length + raster.length + 1);
    out.set(header, 0);
    out.set(raster, header.length);
    out[out.length - 1] = 0x0a;
    return out;
  } catch {
    return null;
  }
}

export function buildSaleReceiptEscPos(
  rows: BusinessRecord[],
  sale: BusinessRecord,
  store?: StoreReceiptBrand,
  paperMode: PaperScaleMode = 'auto',
  logoBytes?: Uint8Array | null
): Uint8Array {
  const cols = escPosColsForPaper(paperMode);
  const storeName = store?.businessName?.trim() || 'Kura Flow-In';
  const total = saleTotal(sale);
  const paid = Number(sale.paid) || 0;
  const itemLines = parseLines(sale);
  const pays = customerPayments(rows, sale);
  const status = customerStatus(rows, sale);

  const b = new EscPosBuilder().init();

  if (logoBytes && logoBytes.length > 0) {
    b.rawBytes(logoBytes);
  }

  b.align('center').bold(true).size(cols >= 42 ? 'large' : 'tall');
  b.wrappedLines(storeName, cols >= 42 ? Math.floor(cols / 2) : cols);
  b.size('normal').bold(false);
  b.line('STRUK PENJUALAN');
  if (store?.address?.trim()) b.wrappedLines(store.address.trim(), cols);
  if (store?.phoneNumber?.trim()) b.wrappedLines(`Telp: ${store.phoneNumber.trim()}`, cols);
  b.divider(cols, '=');

  b.align('left');
  b.lr('No.', saleNumber(rows, sale), cols);
  b.lr('Waktu', fmtDateTime(sale.date), cols);
  b.lr('Status', status, cols);
  b.divider(cols);

  for (const l of itemLines) {
    const qty = Number(l.qty);
    b.wrappedLines(`${l.name} x ${qty}`, cols);
    b.lr(`  @ ${money(l.sell)}`, money(qty * l.sell), cols);
  }

  b.divider(cols);
  b.lr('Total item', String(sum(itemLines, (l) => Number(l.qty))), cols);
  b.bold(true);
  b.lr('TOTAL', money(total), cols);
  b.bold(false);
  b.lr('Metode', sale.category || 'Tunai', cols);

  if (sale.category === 'Hutang') {
    b.lr('Customer', sale.detail || '-', cols);
    b.lr('Sudah bayar', money(customerPaid(rows, sale)), cols);
    b.lr('Sisa hutang', money(customerRemaining(rows, sale)), cols);
    for (const p of pays) {
      b.lr(`Cicilan ${fmtDate(p.date)}`, money(p.amount), cols);
    }
  } else {
    b.lr('Bayar', money(paid), cols);
    b.lr('Kembalian', money(Math.max(0, paid - total)), cols);
  }

  b.divider(cols, '=');
  b.align('center').line('Terima kasih telah berbelanja');
  b.feed(4).cut();

  return b.build();
}

export function buildPaymentReceiptEscPos(
  rows: BusinessRecord[],
  sale: BusinessRecord,
  payment: BusinessRecord,
  store?: StoreReceiptBrand,
  paperMode: PaperScaleMode = 'auto',
  logoBytes?: Uint8Array | null
): Uint8Array {
  const cols = escPosColsForPaper(paperMode);
  const storeName = store?.businessName?.trim() || 'Kura Flow-In';

  const b = new EscPosBuilder().init();
  if (logoBytes && logoBytes.length > 0) {
    b.rawBytes(logoBytes);
  }
  b.align('center').bold(true).size(cols >= 42 ? 'large' : 'tall');
  b.wrappedLines(storeName, cols >= 42 ? Math.floor(cols / 2) : cols);
  b.size('normal').bold(false);
  b.line('BUKTI PEMBAYARAN HUTANG');
  if (store?.address?.trim()) b.wrappedLines(store.address.trim(), cols);
  if (store?.phoneNumber?.trim()) b.wrappedLines(`Telp: ${store.phoneNumber.trim()}`, cols);
  b.divider(cols, '=');

  b.align('left');
  b.lr('No. Transaksi', saleNumber(rows, sale), cols);
  b.lr('Customer', sale.detail || '-', cols);
  b.lr('Tanggal Bayar', fmtDateTime(payment.date), cols);
  b.divider(cols);
  b.lr('Total Hutang', money(saleTotal(sale)), cols);
  b.bold(true);
  b.lr('Pembayaran Ini', money(payment.amount), cols);
  b.bold(false);
  b.lr('Total Dibayar', money(customerPaid(rows, sale)), cols);
  b.lr('Sisa Hutang', money(customerRemaining(rows, sale)), cols);
  b.lr('Status', customerStatus(rows, sale), cols);
  b.lr('Metode', payment.category || 'Tunai', cols);
  if (payment.detail) b.wrappedLines(`Catatan: ${payment.detail}`, cols);

  b.divider(cols, '=');
  b.align('center').line('Terima kasih');
  b.feed(4).cut();

  return b.build();
}

async function resolveBluetoothCharacteristic(
  forceNewDevice = false
): Promise<{ deviceName: string; char: BluetoothCharacteristicLike }> {
  if (!isWebBluetoothAvailable()) {
    throw new Error(
      'Browser/perangkat ini tidak mendukung Web Bluetooth langsung. Gunakan tombol "Cetak Struk" lalu pilih printer Bluetooth Anda dari dialog cetak sistem.'
    );
  }

  if (!forceNewDevice && cachedBleDevice?.gatt?.connected && cachedBleChar) {
    return {
      deviceName: cachedBleDevice.name || 'Printer Bluetooth',
      char: cachedBleChar,
    };
  }

  const nav = navigator as unknown as BluetoothNavigatorLike;
  let device = cachedBleDevice;
  if (forceNewDevice || !device) {
    device = await nav.bluetooth!.requestDevice({
      acceptAllDevices: true,
      optionalServices: COMMON_BLE_PRINTER_SERVICES,
    });
    cachedBleDevice = device;
    cachedBleChar = null;
    device.addEventListener?.('gattserverdisconnected', () => {
      cachedBleChar = null;
    });
  }

  if (!device.gatt) {
    throw new Error('Perangkat Bluetooth yang dipilih tidak mendukung koneksi printer GATT.');
  }

  const server = device.gatt.connected ? device.gatt : await device.gatt.connect();
  const services = await server.getPrimaryServices();

  let foundChar: BluetoothCharacteristicLike | null = null;
  for (const svc of services) {
    try {
      const chars = await svc.getCharacteristics();
      const writable = chars.find(
        (c) => c.properties?.writeWithoutResponse || c.properties?.write
      );
      if (writable) {
        foundChar = writable;
        break;
      }
    } catch {
      // Skip unreadable service
    }
  }

  if (!foundChar) {
    cachedBleDevice = null;
    cachedBleChar = null;
    throw new Error(
      'Karakteristik cetak tidak ditemukan pada perangkat ini. Pastikan printer thermal Bluetooth menyala atau gunakan "Cetak Struk" via printer sistem.'
    );
  }

  cachedBleChar = foundChar;
  return {
    deviceName: device.name || 'Printer Bluetooth',
    char: foundChar,
  };
}

async function writeChunk(char: BluetoothCharacteristicLike, chunk: Uint8Array): Promise<void> {
  const buf = new ArrayBuffer(chunk.byteLength);
  new Uint8Array(buf).set(chunk);
  if (char.properties?.writeWithoutResponse && char.writeValueWithoutResponse) {
    await char.writeValueWithoutResponse(buf);
    return;
  }
  if (char.writeValueWithResponse) {
    await char.writeValueWithResponse(buf);
    return;
  }
  if (char.writeValue) {
    await char.writeValue(buf);
    return;
  }
  throw new Error('Printer Bluetooth tidak menerima data tulis.');
}

async function sendEscPosToBluetooth(
  payload: Uint8Array,
  forceNewDevice = false
): Promise<string> {
  const { deviceName, char } = await resolveBluetoothCharacteristic(forceNewDevice);

  // Use safe MTU chunking; drop down to 20 bytes if larger MTU fails
  let chunkSize = 100;
  let offset = 0;
  while (offset < payload.length) {
    const slice = payload.slice(offset, offset + chunkSize);
    try {
      await writeChunk(char, slice);
      offset += slice.length;
    } catch (err) {
      if (chunkSize > 20) {
        chunkSize = 20;
        continue;
      }
      cachedBleChar = null;
      throw err;
    }
    if (offset < payload.length) {
      await new Promise((r) => setTimeout(r, 15));
    }
  }

  return deviceName;
}

export async function printSaleReceiptBluetooth(
  rows: BusinessRecord[],
  sale: BusinessRecord,
  store?: StoreReceiptBrand,
  paperMode: PaperScaleMode = 'auto',
  forceNewDevice = false
): Promise<string> {
  const cols = escPosColsForPaper(paperMode);
  const logoBytes = await buildStoreLogoEscPosBytes(store?.logoUrl, cols);
  const escpos = buildSaleReceiptEscPos(rows, sale, store, paperMode, logoBytes);
  return sendEscPosToBluetooth(escpos, forceNewDevice);
}

export async function printPaymentReceiptBluetooth(
  rows: BusinessRecord[],
  sale: BusinessRecord,
  payment: BusinessRecord,
  store?: StoreReceiptBrand,
  paperMode: PaperScaleMode = 'auto',
  forceNewDevice = false
): Promise<string> {
  const cols = escPosColsForPaper(paperMode);
  const logoBytes = await buildStoreLogoEscPosBytes(store?.logoUrl, cols);
  const escpos = buildPaymentReceiptEscPos(rows, sale, payment, store, paperMode, logoBytes);
  return sendEscPosToBluetooth(escpos, forceNewDevice);
}

export function buildHtmlDocumentEscPos(
  html: string,
  paperMode: PaperScaleMode = 'auto'
): Uint8Array {
  const cols = escPosColsForPaper(paperMode);
  const b = new EscPosBuilder().init();

  if (typeof DOMParser === 'undefined') {
    const plain = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    b.wrappedLines(plain, cols).feed(4).cut();
    return b.build();
  }

  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) {
    b.line('Dokumen kosong').feed(4).cut();
    return b.build();
  }

  const walk = (el: Element) => {
    const tag = el.tagName.toLowerCase();
    if (tag === 'h1' || tag === 'h2') {
      const txt = (el.textContent || '').trim();
      if (txt) {
        b.align('center').bold(true).wrappedLines(txt, cols).bold(false).align('left');
        b.divider(cols, '=');
      }
      return;
    }
    if (tag === 'h3' || tag === 'h4') {
      const txt = (el.textContent || '').trim();
      if (txt) {
        b.line('');
        b.bold(true).wrappedLines(txt, cols).bold(false);
        b.divider(cols, '-');
      }
      return;
    }
    if (tag === 'p') {
      const raw = (el.innerHTML || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '');
      for (const line of raw.split('\n')) {
        const trimmed = line.trim();
        if (trimmed) b.wrappedLines(trimmed, cols);
      }
      return;
    }
    if (tag === 'table') {
      const headers = Array.from(el.querySelectorAll('thead th')).map((th) =>
        (th.textContent || '').trim()
      );
      const bodyRows = Array.from(el.querySelectorAll('tbody tr'));
      if (bodyRows.length === 0) {
        b.line('(Tidak ada data)').divider(cols, '-');
        return;
      }
      for (const tr of bodyRows) {
        const cells = Array.from(tr.querySelectorAll('td')).map((td) =>
          (td.textContent || '').trim()
        );
        if (cells.length === 2 && headers.length <= 2) {
          b.lr(cells[0], cells[1], cols);
        } else {
          cells.forEach((cell, idx) => {
            const label = headers[idx] ? `${headers[idx]}: ` : '';
            if (cell) b.wrappedLines(`${label}${cell}`, cols);
          });
          b.divider(cols, '-');
        }
      }
      return;
    }
    if (el.classList.contains('print-ledger-line')) {
      const children = Array.from(el.children);
      const left = (children[0]?.textContent || '').trim();
      const right = (children[1]?.textContent || '').trim();
      if (left || right) b.lr(left, right, cols);
      return;
    }
    Array.from(el.children).forEach(walk);
  };

  Array.from(root.children).forEach(walk);
  b.divider(cols, '=').feed(4).cut();
  return b.build();
}

export async function printHtmlBluetooth(
  html: string,
  paperMode: PaperScaleMode = 'auto',
  forceNewDevice = false
): Promise<string> {
  const escpos = buildHtmlDocumentEscPos(html, paperMode);
  return sendEscPosToBluetooth(escpos, forceNewDevice);
}

