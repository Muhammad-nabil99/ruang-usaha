import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  ImagePlus,
  Lock,
  Minus,
  PackagePlus,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type { BusinessRecord } from '../types';
import {
  batchResidual,
  batchUnitsForProduct,
  byKind,
  compressProductImage,
  createRecord,
  dayKey,
  debtPaid,
  findProduct,
  fmtDate,
  fmtDateTime,
  inventoryValue,
  isSafeLogoSrc,
  isSameDayRecord,
  money,
  moneyInput,
  nowIso,
  parseBatchOutputs,
  parseDeletedProductMeta,
  parseMoney,
  parseProductImage,
  parseProductUom,
  parseRestockPayload,
  soldForProduct,
  stockLeft,
  stockSnapshot,
  sum,
  units,
} from '../utils/ledger';
import {
  ALL_COMMON_UNITS,
  CATEGORY_GROUPS,
  CATEGORY_UOM_PRESETS,
  findCategoryPreset,
} from '../utils/productCatalog';
import { CustomSelect } from './CustomSelect';
import { DeleteAuthSection } from './DeleteAuthSection';
import { Modal } from './Modal';
import { MoneyInput } from './MoneyInput';
import { TablePagination } from './TablePagination';

interface ProductsPageProps {
  rows: BusinessRecord[];
  busy: boolean;
  accountEmail: string;
  hasPasswordProvider: boolean;
  onVerifyAccountAuth: (password: string) => Promise<{ ok: boolean; error?: string }>;
  onClearDeleteAuth: () => void;
  onCreate: (record: Omit<BusinessRecord, '__backendId'>) => Promise<boolean>;
  onUpdate: (record: BusinessRecord) => Promise<boolean>;
  onDelete: (backendId: string) => Promise<boolean>;
  onToast: (msg: string) => void;
}

interface BatchLineDraft {
  key: string;
  id: string;
  qty: string;
  cost: string;
}

export function ProductsPage({
  rows,
  busy,
  accountEmail,
  hasPasswordProvider,
  onVerifyAccountAuth,
  onClearDeleteAuth,
  onCreate,
  onUpdate,
  onDelete,
  onToast,
}: ProductsPageProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [stockFrom, setStockFrom] = useState('');
  const [stockTo, setStockTo] = useState('');
  const [sortOrder, setSortOrder] = useState<
    'sales_desc' | 'sales_asc' | 'stock_desc' | 'stock_asc' | 'name_asc'
  >('sales_desc');
  const [productsPage, setProductsPage] = useState(1);
  const [batchPage, setBatchPage] = useState(1);
  const [restockPage, setRestockPage] = useState(1);
  const [deletedPage, setDeletedPage] = useState(1);
  const PRODUCTS_PAGE_SIZE = 6;
  const SUB_TABLE_PAGE_SIZE = 5;

  // Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<BusinessRecord | null>(null);
  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState('Makanan');
  const [pCustomCategory, setPCustomCategory] = useState('');
  const [pSellUnit, setPSellUnit] = useState('Porsi');
  const [pStockUnit, setPStockUnit] = useState('Porsi');
  const [pConversionRatio, setPConversionRatio] = useState('1');
  const [pDeductionPerSale, setPDeductionPerSale] = useState('1');
  const [showAdvancedUom, setShowAdvancedUom] = useState(false);
  const [pBuy, setPBuy] = useState('Rp 0');
  const [pSell, setPSell] = useState('Rp 0');
  const [pStock, setPStock] = useState('0');
  const [pStockAdjustMode, setPStockAdjustMode] = useState<'none' | 'add' | 'reduce'>('none');
  const [pStockAdjustQty, setPStockAdjustQty] = useState('1');
  const [pStockAdjustNote, setPStockAdjustNote] = useState('');
  const [pImageUrl, setPImageUrl] = useState('');
  const [pImageProcessing, setPImageProcessing] = useState(false);
  const productImageInputRef = useRef<HTMLInputElement>(null);
  const [showUomGuide, setShowUomGuide] = useState(false);

  // Restock modal state
  const [restockModalOpen, setRestockModalOpen] = useState(false);
  const [rProductId, setRProductId] = useState('');
  const [rQty, setRQty] = useState('1');
  const [rUseBulkUnit, setRUseBulkUnit] = useState(false);
  const [rPrice, setRPrice] = useState('');
  const [rUpdateSell, setRUpdateSell] = useState(false);
  const [rNewSell, setRNewSell] = useState('Rp 0');
  const [rMethod, setRMethod] = useState<'tunai' | 'tempo'>('tunai');
  const [rSupplier, setRSupplier] = useState('');
  const [rDue, setRDue] = useState('');
  const [rNote, setRNote] = useState('');

  // Batch modal state
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState<BusinessRecord | null>(null);
  const [bNumber, setBNumber] = useState('');
  const [bDate, setBDate] = useState('');
  const [bCost, setBCost] = useState('Rp 0');
  const [bMethod, setBMethod] = useState<'tunai' | 'tempo'>('tunai');
  const [bSupplier, setBSupplier] = useState('');
  const [bDue, setBDue] = useState('');
  const [bLines, setBLines] = useState<BatchLineDraft[]>([]);

  // Product Delete modal state
  const [deleteTarget, setDeleteTarget] = useState<BusinessRecord | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteGoogleVerified, setDeleteGoogleVerified] = useState(false);
  const [deleteAuthError, setDeleteAuthError] = useState('');
  const [verifyingDelete, setVerifyingDelete] = useState(false);

  // Deleted-product log Delete modal state
  const [deletedLogTarget, setDeletedLogTarget] = useState<BusinessRecord | null>(null);
  const [deletedLogPassword, setDeletedLogPassword] = useState('');
  const [deletedLogGoogleVerified, setDeletedLogGoogleVerified] = useState(false);
  const [deletedLogAuthError, setDeletedLogAuthError] = useState('');
  const [verifyingDeletedLog, setVerifyingDeletedLog] = useState(false);

  // Batch Delete modal state
  const [batchDeleteTarget, setBatchDeleteTarget] = useState<BusinessRecord | null>(null);
  const [deletingBatch, setDeletingBatch] = useState(false);
  const [batchDeletePassword, setBatchDeletePassword] = useState('');
  const [batchDeleteGoogleVerified, setBatchDeleteGoogleVerified] = useState(false);
  const [batchDeleteAuthError, setBatchDeleteAuthError] = useState('');
  const [verifyingBatchDelete, setVerifyingBatchDelete] = useState(false);

  const products = useMemo(() => byKind(rows, 'product'), [rows]);
  const presetCategorySet = useMemo(
    () => new Set(CATEGORY_UOM_PRESETS.map((c) => c.value)),
    []
  );
  const customCategories = useMemo(
    () =>
      [...new Set(products.map((p) => p.category).filter(Boolean))]
        .filter((c) => !presetCategorySet.has(c))
        .sort(),
    [products, presetCategorySet]
  );

  const rankedProducts = useMemo(() => {
    const withSnaps = products.map((p) => ({
      product: p,
      snap: stockSnapshot(rows, p, stockFrom, stockTo),
    }));
    const bySalesDesc = withSnaps
      .slice()
      .sort(
        (a, b) =>
          b.snap.sales - a.snap.sales ||
          b.snap.current - a.snap.current ||
          a.product.name.localeCompare(b.product.name, 'id')
      );
    const rankMap = new Map<string, number>();
    bySalesDesc.forEach((item, idx) => {
      rankMap.set(item.product.ref_id, idx + 1);
    });

    const q = search.toLowerCase();
    const filtered = withSnaps
      .filter(
        ({ product: p }) =>
          (!categoryFilter || p.category === categoryFilter) &&
          p.name.toLowerCase().includes(q)
      )
      .map((item) => ({
        ...item,
        rank: rankMap.get(item.product.ref_id) || 0,
      }));

    filtered.sort((a, b) => {
      switch (sortOrder) {
        case 'sales_asc':
          return (
            a.snap.sales - b.snap.sales ||
            b.snap.current - a.snap.current ||
            a.product.name.localeCompare(b.product.name, 'id')
          );
        case 'stock_desc':
          return (
            b.snap.current - a.snap.current ||
            b.snap.sales - a.snap.sales ||
            a.product.name.localeCompare(b.product.name, 'id')
          );
        case 'stock_asc':
          return (
            a.snap.current - b.snap.current ||
            b.snap.sales - a.snap.sales ||
            a.product.name.localeCompare(b.product.name, 'id')
          );
        case 'name_asc':
          return a.product.name.localeCompare(b.product.name, 'id');
        case 'sales_desc':
        default:
          return (
            b.snap.sales - a.snap.sales ||
            b.snap.current - a.snap.current ||
            a.product.name.localeCompare(b.product.name, 'id')
          );
      }
    });

    return filtered;
  }, [products, rows, stockFrom, stockTo, categoryFilter, search, sortOrder]);

  const topSellingItem = useMemo(() => {
    if (!rankedProducts.length) return null;
    return rankedProducts.reduce((best, cur) =>
      cur.rank < best.rank ? cur : best
    );
  }, [rankedProducts]);

  const totalSoldFiltered = useMemo(
    () => sum(rankedProducts, (item) => item.snap.sales),
    [rankedProducts]
  );

  const lowStockTopItem = useMemo(
    () =>
      rankedProducts
        .filter((item) => item.snap.current < 5)
        .sort((a, b) => a.rank - b.rank)[0] || null,
    [rankedProducts]
  );

  const lowStockCount = useMemo(
    () => rankedProducts.filter((item) => item.snap.current < 5).length,
    [rankedProducts]
  );

  const restockHistory = useMemo(
    () =>
      [...byKind(rows, 'restock'), ...byKind(rows, 'stock_adjustment')]
        .filter((r) => !r.voided)
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date)),
    [rows]
  );

  const batchHistory = useMemo(
    () =>
      byKind(rows, 'batch')
        .filter((b) => !b.voided)
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date)),
    [rows]
  );

  const deletedProductHistory = useMemo(
    () =>
      byKind(rows, 'deleted_product')
        .filter((d) => !d.voided)
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date)),
    [rows]
  );

  function applyPresetUnits(categoryVal: string) {
    const preset = findCategoryPreset(categoryVal);
    if (!preset) return;
    setPSellUnit(preset.defaultSellUnit);
    setPStockUnit(preset.defaultStockUnit);
    setPConversionRatio(String(preset.defaultConversionRatio));
    setPDeductionPerSale(String(preset.defaultDeductionPerSale));
  }

  function openProductForm(p?: BusinessRecord) {
    setEditingProduct(p || null);
    setPName(p?.name || '');
    if (p) {
      if (presetCategorySet.has(p.category)) {
        setPCategory(p.category);
        setPCustomCategory('');
      } else {
        setPCategory('__custom__');
        setPCustomCategory(p.category || '');
      }
      const uom = parseProductUom(p);
      setPSellUnit(uom.sellUnit);
      setPStockUnit(uom.stockUnit);
      setPConversionRatio(String(uom.conversionRatio));
      setPDeductionPerSale(String(uom.deductionPerSale));
      setShowAdvancedUom(
        uom.conversionRatio !== 1 ||
          uom.deductionPerSale !== 1 ||
          uom.stockUnit !== uom.sellUnit
      );
    } else {
      setPCategory('Makanan');
      setPCustomCategory('');
      applyPresetUnits('Makanan');
      setShowAdvancedUom(false);
    }
    setPBuy(moneyInput(p?.buy || 0));
    setPSell(moneyInput(p?.sell || 0));
    setPStock('0');
    setPStockAdjustMode('none');
    setPStockAdjustQty('1');
    setPStockAdjustNote('');
    setPImageUrl(p ? parseProductImage(p) : '');
    setProductModalOpen(true);
  }

  async function handleProductImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPImageProcessing(true);
    try {
      const compressed = await compressProductImage(file);
      setPImageUrl(compressed);
      onToast('Foto produk berhasil dimuat. Klik Simpan Produk untuk menyimpan.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memproses foto produk.');
    } finally {
      setPImageProcessing(false);
    }
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    const name = pName.trim();
    const category =
      pCategory === '__custom__' ? pCustomCategory.trim() : pCategory.trim();
    const buy = parseMoney(pBuy);
    const sell = parseMoney(pSell);
    const stock = Number(pStock);
    const conversionRatio = Number(pConversionRatio);
    const deductionPerSale = Number(pDeductionPerSale);
    const sellUnit = pSellUnit.trim() || 'Unit';
    const stockUnit = pStockUnit.trim() || sellUnit;
    const baseUnit = deductionPerSale !== 1 ? stockUnit : sellUnit;
    const adjustQty = Number(pStockAdjustQty);
    const isAdjustingStock = Boolean(editingProduct && pStockAdjustMode !== 'none');

    if (!name || !category) {
      onToast('Nama produk dan kategori wajib diisi.');
      return;
    }
    if (!Number.isFinite(buy) || !Number.isFinite(sell) || buy < 0 || sell < 0) {
      onToast('Harga tidak boleh negatif.');
      return;
    }
    if (!Number.isFinite(conversionRatio) || conversionRatio <= 0) {
      onToast('Rasio konversi satuan harus lebih dari 0.');
      return;
    }
    if (!Number.isFinite(deductionPerSale) || deductionPerSale <= 0) {
      onToast('Takaran pengurangan stok harus lebih dari 0.');
      return;
    }
    if (!editingProduct && (!Number.isFinite(stock) || stock < 0)) {
      onToast('Stok awal tidak boleh negatif.');
      return;
    }
    if (isAdjustingStock) {
      if (!Number.isFinite(adjustQty) || adjustQty <= 0) {
        onToast('Jumlah penambahan atau pengurangan stok harus lebih dari 0.');
        return;
      }
      if (editingProduct) {
        const currentStock = stockLeft(rows, editingProduct);
        if (pStockAdjustMode === 'reduce' && adjustQty > currentStock) {
          onToast(
            `Pengurangan (${units(adjustQty)} ${baseUnit}) melebihi stok saat ini (${units(currentStock)} ${baseUnit}).`
          );
          return;
        }
      }
      if (rows.length >= 999) {
        onToast('Batas 999 catatan tercapai.');
        return;
      }
    }

    const uomPayload = JSON.stringify({
      sellUnit,
      stockUnit,
      conversionRatio,
      deductionPerSale,
      ...(pImageUrl && isSafeLogoSrc(pImageUrl) ? { imageUrl: pImageUrl } : {}),
    });

    const ok = editingProduct
      ? await onUpdate({ ...editingProduct, name, category, buy, sell, payload: uomPayload })
      : await onCreate(
          createRecord('product', { name, category, buy, sell, stock, payload: uomPayload })
        );

    if (!ok) return;

    if (editingProduct && isAdjustingStock) {
      const signedDelta = pStockAdjustMode === 'add' ? adjustQty : -adjustQty;
      const beforeStock = stockLeft(rows, editingProduct);
      const afterStock = beforeStock + signedDelta;
      const adjEntry = createRecord('stock_adjustment', {
        ref_id: editingProduct.ref_id,
        name,
        category: pStockAdjustMode === 'add' ? 'tambah' : 'kurang',
        stock: signedDelta,
        buy,
        amount: 0,
        detail:
          pStockAdjustNote.trim() ||
          (pStockAdjustMode === 'add'
            ? 'Penambahan stok via Edit Produk'
            : 'Pengurangan stok via Edit Produk'),
        payload: JSON.stringify({
          reference:
            'ADJ-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase(),
          before: beforeStock,
          after: afterStock,
          note: pStockAdjustNote.trim(),
          stockUnit: baseUnit,
          mode: pStockAdjustMode,
        }),
      });
      const adjOk = await onCreate(adjEntry);
      if (!adjOk) {
        setProductModalOpen(false);
        onToast('Data produk tersimpan, tetapi penyesuaian stok gagal dicatat.');
        return;
      }
      setProductModalOpen(false);
      onToast(
        `Produk tersimpan · Stok ${name}: ${units(beforeStock)} → ${units(afterStock)} ${baseUnit}.`
      );
      return;
    }

    setProductModalOpen(false);
    onToast('Produk tersimpan.');
  }

  function openRestockForm(selected?: BusinessRecord) {
    const sorted = products.slice().sort((a, b) => a.name.localeCompare(b.name, 'id'));
    if (!sorted.length) {
      onToast('Tambahkan produk terlebih dahulu.');
      return;
    }
    const target = selected || sorted[0];
    const targetUom = parseProductUom(target);
    setRProductId(target.ref_id);
    setRQty('1');
    setRUseBulkUnit(targetUom.conversionRatio > 1);
    setRPrice('');
    setRUpdateSell(false);
    setRNewSell(moneyInput(target.sell || 0));
    setRMethod('tunai');
    setRSupplier('');
    setRDue('');
    setRNote('');
    setRestockModalOpen(true);
  }

  async function handleSaveRestock(e: React.FormEvent) {
    e.preventDefault();
    const p = findProduct(rows, rProductId);
    if (!p) {
      onToast('Pilih produk yang tersedia.');
      return;
    }
    const pUom = parseProductUom(p);
    const inputQty = Number(rQty);
    const multiplier = rUseBulkUnit && pUom.conversionRatio > 1 ? pUom.conversionRatio : 1;
    const qty = inputQty * multiplier;
    const rawPrice = rPrice.trim();
    const enteredPrice = rawPrice ? parseMoney(rawPrice) : Number(p.buy) * multiplier;
    const price = enteredPrice / multiplier;
    const newSell = parseMoney(rNewSell);

    if (!Number.isFinite(inputQty) || inputQty <= 0) {
      onToast('Jumlah stok masuk harus lebih dari 0.');
      return;
    }
    if (
      !Number.isFinite(price) ||
      price < 0 ||
      (rUpdateSell && (!Number.isFinite(newSell) || newSell < 0))
    ) {
      onToast('Harga harus berupa angka Rupiah yang valid.');
      return;
    }
    if (rMethod === 'tempo' && (!rSupplier.trim() || !rDue)) {
      onToast('Isi pemasok dan tanggal jatuh tempo untuk pembelian tempo.');
      return;
    }
    if (rows.length >= 999) {
      onToast('Batas 999 catatan tercapai.');
      return;
    }

    const before = stockLeft(rows, p);
    const baseUnitLabel = pUom.deductionPerSale !== 1 ? pUom.stockUnit : pUom.sellUnit;
    const reference =
      'RST-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    const entry = createRecord('restock', {
      ref_id: p.ref_id,
      name: p.name,
      category: rMethod,
      stock: qty,
      buy: price,
      amount: qty * price,
      detail: rSupplier.trim(),
      due: rDue,
      payload: JSON.stringify({
        reference,
        before,
        after: before + qty,
        note: rNote.trim(),
        oldBuy: Number(p.buy),
        newBuy: rawPrice ? price : null,
        oldSell: Number(p.sell),
        newSell: rUpdateSell ? newSell : null,
        stockUnit: rUseBulkUnit ? pUom.stockUnit : baseUnitLabel,
        inputQty,
        conversionRatio: multiplier,
      }),
    });

    const created = await onCreate(entry);
    if (!created) return;

    if (rawPrice || rUpdateSell) {
      const updated = await onUpdate({
        ...p,
        buy: rawPrice ? price : p.buy,
        sell: rUpdateSell ? newSell : p.sell,
      });
      if (!updated) {
        setRestockModalOpen(false);
        onToast(
          'Stok tercatat, tetapi harga produk gagal diperbarui. Coba edit harga produk secara manual.'
        );
        return;
      }
    }

    setRestockModalOpen(false);
    onToast(
      `Restok berhasil · ${p.name}: ${units(before)} → ${units(before + qty)} ${baseUnitLabel}.`
    );
  }

  function openBatchForm(existingBatch?: BusinessRecord) {
    if (!products.length && !existingBatch) {
      onToast('Tambahkan produk terlebih dahulu.');
      return;
    }
    if (existingBatch) {
      const existingOutputs = parseBatchOutputs(existingBatch);
      setEditingBatch(existingBatch);
      setBNumber(existingBatch.name || '');
      setBDate(dayKey(existingBatch.date) || dayKey(nowIso()));
      setBCost(moneyInput(existingBatch.amount || 0));
      setBMethod(existingBatch.category === 'tempo' ? 'tempo' : 'tunai');
      setBSupplier(existingBatch.detail || '');
      setBDue(existingBatch.due || '');
      setBLines(
        existingOutputs.length > 0
          ? existingOutputs.map((out) => ({
              key: crypto.randomUUID(),
              id: out.id,
              qty: String(out.qty),
              cost: moneyInput(out.cost),
            }))
          : products.length > 0
          ? [
              {
                key: crypto.randomUUID(),
                id: products[0].ref_id,
                qty: '1',
                cost: 'Rp 0',
              },
            ]
          : []
      );
    } else {
      setEditingBatch(null);
      setBNumber('BAT-' + Date.now());
      setBDate(dayKey(nowIso()));
      setBCost('Rp 0');
      setBMethod('tunai');
      setBSupplier('');
      setBDue('');
      setBLines([
        {
          key: crypto.randomUUID(),
          id: products[0].ref_id,
          qty: '1',
          cost: 'Rp 0',
        },
      ]);
    }
    setBatchModalOpen(true);
  }

  async function handleSaveBatch(e: React.FormEvent) {
    e.preventDefault();
    const cost = parseMoney(bCost);
    const number = bNumber.trim();
    const output = bLines.map((l) => ({
      id: l.id,
      qty: Number(l.qty),
      cost: parseMoney(l.cost),
    }));

    if (!number || !bDate || !Number.isFinite(cost) || cost <= 0) {
      onToast('Isi nomor batch, tanggal, dan biaya bahan baku yang valid.');
      return;
    }
    if (
      byKind(rows, 'batch').some(
        (b) => b.name === number && b.ref_id !== editingBatch?.ref_id
      )
    ) {
      onToast('Nomor batch sudah digunakan.');
      return;
    }
    if (
      !output.length ||
      output.some(
        (x) =>
          !Number.isInteger(x.qty) ||
          x.qty <= 0 ||
          !Number.isFinite(x.cost) ||
          x.cost < 0
      ) ||
      new Set(output.map((x) => x.id)).size !== output.length
    ) {
      onToast('Isi output positif, alokasi valid, dan jangan ulang produk.');
      return;
    }
    if (sum(output, (x) => x.cost) > cost + 0.001) {
      onToast('Total alokasi tidak boleh melebihi biaya batch.');
      return;
    }
    if (bMethod === 'tempo' && (!bSupplier.trim() || !bDue)) {
      onToast('Isi pemasok dan jatuh tempo untuk pembelian tempo.');
      return;
    }

    const mappedPayload = JSON.stringify(
      output.map((x) => {
        const existingOut = editingBatch
          ? parseBatchOutputs(editingBatch).find((oldItem) => oldItem.id === x.id)
          : undefined;
        return {
          ...x,
          name: findProduct(rows, x.id)?.name || existingOut?.name || '',
        };
      })
    );

    if (editingBatch) {
      const oldOutputs = parseBatchOutputs(editingBatch);
      for (const oldOut of oldOutputs) {
        const prod = findProduct(rows, oldOut.id);
        if (!prod) continue;
        const nextOut = output.find((x) => x.id === oldOut.id);
        const newQty = nextOut ? nextOut.qty : 0;
        const delta = newQty - Number(oldOut.qty);
        if (delta < 0 && stockLeft(rows, prod) + delta < -0.0001) {
          onToast(
            `Output ${prod.name} tidak dapat dikurangi (${units(oldOut.qty)} → ${units(
              newQty
            )}) karena sebagian stok sudah terjual.`
          );
          return;
        }
      }

      const batchDebtKey = editingBatch.__backendId || editingBatch.ref_id;
      const paidForBatch = debtPaid(rows, batchDebtKey);
      if (paidForBatch > 0 && bMethod !== 'tempo') {
        onToast(
          'Batch ini sudah memiliki pembayaran cicilan hutang supplier, sehingga metode tetap harus Tempo.'
        );
        return;
      }
      if (bMethod === 'tempo' && cost + 0.001 < paidForBatch) {
        onToast(
          `Total biaya bahan baku tidak boleh kurang dari total cicilan terbayar (${money(
            paidForBatch
          )}).`
        );
        return;
      }

      const updatedBatch: BusinessRecord = {
        ...editingBatch,
        name: number,
        date: new Date(bDate + 'T12:00:00').toISOString(),
        category: bMethod,
        amount: cost,
        detail: bSupplier.trim(),
        due: bMethod === 'tempo' ? bDue : '',
        payload: mappedPayload,
      };
      if (await onUpdate(updatedBatch)) {
        setBatchModalOpen(false);
        setEditingBatch(null);
        onToast('Riwayat produksi / batch diperbarui.');
      }
      return;
    }

    if (rows.length >= 999) {
      onToast('Batas 999 catatan tercapai.');
      return;
    }

    const entry = createRecord('batch', {
      name: number,
      date: new Date(bDate + 'T12:00:00').toISOString(),
      category: bMethod,
      amount: cost,
      detail: bSupplier.trim(),
      due: bDue,
      payload: mappedPayload,
    });

    if (await onCreate(entry)) {
      setBatchModalOpen(false);
      onToast(
        'Batch tersimpan. Stok output bertambah; biaya belum teralokasi tetap persediaan bahan baku.'
      );
    }
  }

  const productDeleteRequiresPassword = useMemo(
    () => (deleteTarget ? !isSameDayRecord(deleteTarget.date) : false),
    [deleteTarget]
  );

  const deletedLogRequiresPassword = useMemo(
    () => (deletedLogTarget ? !isSameDayRecord(deletedLogTarget.date) : false),
    [deletedLogTarget]
  );

  const batchDeleteRequiresPassword = useMemo(
    () => (batchDeleteTarget ? !isSameDayRecord(batchDeleteTarget.date) : false),
    [batchDeleteTarget]
  );

  function getProductDeleteSummary(p: BusinessRecord) {
    const restockRows = byKind(rows, 'restock').filter(
      (r) => !r.voided && r.ref_id === p.ref_id
    );
    const adjustRows = byKind(rows, 'stock_adjustment').filter(
      (r) => !r.voided && r.ref_id === p.ref_id
    );
    const restockQty = sum(restockRows, (r) => Number(r.stock) || 0);
    const restockAmount = sum(restockRows, (r) => Number(r.amount) || 0);
    const adjustDelta = sum(adjustRows, (r) => Number(r.stock) || 0);
    const batchQty = batchUnitsForProduct(rows, p.ref_id);
    const soldQty = soldForProduct(rows, p.ref_id);
    const remainingStock = stockLeft(rows, p);
    const remainingValue = inventoryValue(rows, p);
    const uom = parseProductUom(p);
    return {
      restockCount: restockRows.length,
      restockQty,
      restockAmount,
      adjustCount: adjustRows.length,
      adjustDelta,
      batchQty,
      soldQty,
      remainingStock,
      remainingValue,
      uom,
      hasHistory:
        soldQty > 0 || restockRows.length > 0 || adjustRows.length > 0 || batchQty > 0,
    };
  }

  function handleRequestDelete(p: BusinessRecord) {
    setDeleteReason('');
    setDeletePassword('');
    setDeleteGoogleVerified(false);
    setDeleteAuthError('');
    setDeleteTarget(p);
  }

  function handleRequestDeleteLog(d: BusinessRecord) {
    setDeletedLogPassword('');
    setDeletedLogGoogleVerified(false);
    setDeletedLogAuthError('');
    setDeletedLogTarget(d);
  }

  function openBatchDeleteModal(b: BusinessRecord) {
    setBatchDeletePassword('');
    setBatchDeleteGoogleVerified(false);
    setBatchDeleteAuthError('');
    setBatchDeleteTarget(b);
  }

  async function handleVerifyProductDeleteGoogle() {
    setDeleteAuthError('');
    setVerifyingDelete(true);
    try {
      const res = await onVerifyAccountAuth('');
      if (res.ok) setDeleteGoogleVerified(true);
      else setDeleteAuthError(res.error || 'Verifikasi ulang akun Google gagal.');
    } finally {
      setVerifyingDelete(false);
    }
  }

  async function handleVerifyDeletedLogGoogle() {
    setDeletedLogAuthError('');
    setVerifyingDeletedLog(true);
    try {
      const res = await onVerifyAccountAuth('');
      if (res.ok) setDeletedLogGoogleVerified(true);
      else setDeletedLogAuthError(res.error || 'Verifikasi ulang akun Google gagal.');
    } finally {
      setVerifyingDeletedLog(false);
    }
  }

  async function handleVerifyBatchDeleteGoogle() {
    setBatchDeleteAuthError('');
    setVerifyingBatchDelete(true);
    try {
      const res = await onVerifyAccountAuth('');
      if (res.ok) setBatchDeleteGoogleVerified(true);
      else setBatchDeleteAuthError(res.error || 'Verifikasi ulang akun Google gagal.');
    } finally {
      setVerifyingBatchDelete(false);
    }
  }

  async function confirmProductDelete() {
    if (!deleteTarget || !deleteTarget.__backendId) return;
    setDeleteAuthError('');
    if (productDeleteRequiresPassword) {
      if (hasPasswordProvider) {
        if (!deletePassword) {
          setDeleteAuthError(
            'Masukkan password akun Anda untuk menghapus produk yang dibuat di hari sebelumnya.'
          );
          return;
        }
        setVerifyingDelete(true);
        try {
          const authRes = await onVerifyAccountAuth(deletePassword);
          if (!authRes.ok) {
            setDeleteAuthError(authRes.error || 'Password akun salah. Penghapusan dibatalkan.');
            return;
          }
        } finally {
          setVerifyingDelete(false);
        }
      } else if (!deleteGoogleVerified) {
        setDeleteAuthError('Verifikasi ulang akun Google Anda terlebih dahulu.');
        return;
      }
    }

    const stats = getProductDeleteSummary(deleteTarget);
    const deletedAt = nowIso();
    const trimmedReason = deleteReason.trim().slice(0, 190);
    const initialStock = Number(deleteTarget.stock) || 0;
    const openingValue = initialStock * (Number(deleteTarget.buy) || 0);
    const img = parseProductImage(deleteTarget);
    const baseUnit =
      stats.uom.deductionPerSale !== 1 ? stats.uom.stockUnit : stats.uom.sellUnit;

    const summaryNote =
      trimmedReason ||
      (stats.restockCount > 0
        ? `Dihapus setelah ${stats.restockCount}× restok (${units(stats.restockQty)} ${baseUnit})`
        : stats.soldQty > 0
        ? `Dihapus setelah ${units(stats.soldQty)} ${stats.uom.sellUnit} terjual`
        : 'Dihapus dari daftar produk');

    const logEntry = createRecord('deleted_product', {
      ref_id: deleteTarget.ref_id,
      name: deleteTarget.name,
      category: deleteTarget.category,
      buy: Number(deleteTarget.buy) || 0,
      sell: Number(deleteTarget.sell) || 0,
      stock: stats.remainingStock,
      amount: stats.restockAmount,
      paid: initialStock,
      date: deletedAt,
      due: dayKey(deleteTarget.date),
      detail: summaryNote,
      payload: JSON.stringify({
        createdAt: deleteTarget.date,
        deletedAt,
        initialStock,
        openingValue,
        restockCount: stats.restockCount,
        restockQty: stats.restockQty,
        restockAmount: stats.restockAmount,
        adjustCount: stats.adjustCount,
        adjustDelta: stats.adjustDelta,
        batchQty: stats.batchQty,
        soldQty: stats.soldQty,
        remainingStock: stats.remainingStock,
        remainingValue: stats.remainingValue,
        sellUnit: stats.uom.sellUnit,
        stockUnit: stats.uom.stockUnit,
        reason: trimmedReason,
        ...(img ? { imageUrl: img } : {}),
      }),
    });

    try {
      let deletedOk = false;
      let logOk = false;
      if (rows.length >= 999) {
        deletedOk = await onDelete(deleteTarget.__backendId);
        if (deletedOk) {
          logOk = await onCreate(logEntry);
        }
      } else {
        logOk = await onCreate(logEntry);
        if (logOk) {
          deletedOk = await onDelete(deleteTarget.__backendId);
        }
      }

      if (deletedOk) {
        const deletedName = deleteTarget.name;
        setDeleteTarget(null);
        setDeleteReason('');
        setDeletePassword('');
        setDeleteGoogleVerified(false);
        onToast(
          logOk
            ? `Produk ${deletedName} dihapus dan dicatat ke Catatan Produk Dihapus.`
            : `Produk ${deletedName} dihapus.`
        );
      }
    } finally {
      onClearDeleteAuth();
    }
  }

  async function confirmDeletedLogDelete() {
    if (!deletedLogTarget || !deletedLogTarget.__backendId) return;
    setDeletedLogAuthError('');
    if (deletedLogRequiresPassword) {
      if (hasPasswordProvider) {
        if (!deletedLogPassword) {
          setDeletedLogAuthError(
            'Masukkan password akun Anda untuk menghapus catatan produk hari sebelumnya.'
          );
          return;
        }
        setVerifyingDeletedLog(true);
        try {
          const authRes = await onVerifyAccountAuth(deletedLogPassword);
          if (!authRes.ok) {
            setDeletedLogAuthError(authRes.error || 'Password akun salah. Penghapusan dibatalkan.');
            return;
          }
        } finally {
          setVerifyingDeletedLog(false);
        }
      } else if (!deletedLogGoogleVerified) {
        setDeletedLogAuthError('Verifikasi ulang akun Google Anda terlebih dahulu.');
        return;
      }
    }

    try {
      if (await onDelete(deletedLogTarget.__backendId)) {
        const targetName = deletedLogTarget.name;
        setDeletedLogTarget(null);
        setDeletedLogPassword('');
        setDeletedLogGoogleVerified(false);
        onToast(`Catatan penghapusan ${targetName} dihapus.`);
      }
    } finally {
      onClearDeleteAuth();
    }
  }

  async function confirmBatchDelete() {
    if (!batchDeleteTarget || !batchDeleteTarget.__backendId) return;
    setBatchDeleteAuthError('');
    if (batchDeleteRequiresPassword) {
      if (hasPasswordProvider) {
        if (!batchDeletePassword) {
          setBatchDeleteAuthError(
            'Masukkan password akun Anda untuk menghapus riwayat produksi hari sebelumnya.'
          );
          return;
        }
        setVerifyingBatchDelete(true);
        try {
          const authRes = await onVerifyAccountAuth(batchDeletePassword);
          if (!authRes.ok) {
            setBatchDeleteAuthError(
              authRes.error || 'Password akun salah. Penghapusan dibatalkan.'
            );
            return;
          }
        } finally {
          setVerifyingBatchDelete(false);
        }
      } else if (!batchDeleteGoogleVerified) {
        setBatchDeleteAuthError('Verifikasi ulang akun Google Anda terlebih dahulu.');
        return;
      }
    }

    setDeletingBatch(true);
    try {
      const batchDebtKeys = new Set(
        [batchDeleteTarget.__backendId, batchDeleteTarget.ref_id].filter(Boolean)
      );
      const linkedPayments = byKind(rows, 'payment').filter(
        (pay) => batchDebtKeys.has(pay.ref_id) && Boolean(pay.__backendId)
      );
      for (const pay of linkedPayments) {
        if (!pay.__backendId) continue;
        await onDelete(pay.__backendId);
      }

      const ok = await onDelete(batchDeleteTarget.__backendId);
      if (ok) {
        const batchName = batchDeleteTarget.name;
        setBatchDeleteTarget(null);
        setBatchDeletePassword('');
        setBatchDeleteGoogleVerified(false);
        onToast(`Batch ${batchName} berhasil dihapus dan stok hasil produksi dikoreksi.`);
      }
    } finally {
      onClearDeleteAuth();
      setDeletingBatch(false);
    }
  }

  const batchTotalCost = parseMoney(bCost) || 0;
  const batchAllocated = sum(bLines, (l) => parseMoney(l.cost) || 0);
  const selectedRestockProduct = findProduct(rows, rProductId);

  return (
    <section className="pt-5">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#0f172a]">
            Produk &amp; inventaris
          </h2>
          <p className="mt-1 text-[13px] text-[#64748b]">
            Kelola harga, kategori, dan persediaan barang.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowUomGuide((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0f172a] hover:border-[#bfdbfe] hover:bg-[#eff6ff] whitespace-nowrap"
          >
            <BookOpen className="h-4 w-4 text-[#2563eb]" />
            {showUomGuide ? 'Tutup Panduan Satuan' : 'Panduan Kategori & Satuan (UoM)'}
          </button>
          <button
            type="button"
            onClick={() => openBatchForm()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0f172a] hover:border-[#fbcfe8] hover:bg-[#fdf2f8] whitespace-nowrap"
          >
            Catat Produksi / Batch
          </button>
          <button
            type="button"
            onClick={() => openRestockForm()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0f172a] hover:border-[#bfdbfe] hover:bg-[#eff6ff] whitespace-nowrap"
          >
            <PackagePlus className="h-4 w-4 text-[#ec4899]" />
            Tambah Stok
          </button>
          <button
            type="button"
            onClick={() => openProductForm()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#ec4899] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Tambah Produk
          </button>
        </div>
      </div>

      {showUomGuide && (
        <div className="mb-5 rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-bold tracking-tight text-[#0f172a]">
                Panduan Kategori Produk &amp; Satuan (Unit of Measurement / UoM)
              </h3>
              <p className="mt-0.5 text-xs text-[#64748b]">
                Menentukan Satuan Jual, Satuan Stok/Beli, dan rasio konversi menjaga akurasi
                pengurangan stok otomatis, harga grosir/eceran, serta takaran bahan baku (resep).
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {CATEGORY_GROUPS.map((groupName) => (
              <div key={groupName}>
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#1d4ed8]">
                  {groupName}
                </h4>
                <div className="overflow-x-auto rounded-xl border border-[#e2e8f0]">
                  <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-[#f8fafc] font-bold text-[#64748b]">
                        <th className="px-3 py-2.5">Kategori Utama</th>
                        <th className="px-3 py-2.5">Contoh Produk</th>
                        <th className="px-3 py-2.5">Satuan Jual (Kasir / Eceran)</th>
                        <th className="px-3 py-2.5">Satuan Stok / Grosir / Bahan Baku</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f5f9]">
                      {CATEGORY_UOM_PRESETS.filter((c) => c.group === groupName).map((item) => (
                        <tr key={item.value} className="hover:bg-[#f8fafc]/80">
                          <td className="px-3 py-2 font-semibold text-[#0f172a]">{item.label}</td>
                          <td className="px-3 py-2 text-[#64748b]">{item.examples}</td>
                          <td className="px-3 py-2 font-semibold text-[#2563eb]">
                            {item.sellUnits.join(', ')}
                          </td>
                          <td className="px-3 py-2 text-[#334155]">{item.stockUnits.join(', ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] p-3.5 text-xs text-[#0f172a]">
            <strong className="block font-bold text-[#1d4ed8]">
              Tips Konversi Multi-Satuan di Kasir:
            </strong>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#334155]">
              <li>
                <strong>1 Dus Mie Instan = 40 Pcs:</strong> Saat belanja input 1 Dus, saat kasir
                jual otomatis berkurang 1 Pcs.
              </li>
              <li>
                <strong>1 Renceng Kopi = 10 Sachet:</strong> Stok grosir dikonversi ke satuan
                eceran saat restok.
              </li>
              <li>
                <strong>1 Kg Biji Kopi = 1.000 Gram:</strong> Jika 1 Cup kopi butuh takaran 18 gr,
                stok otomatis terpotong 18 gr setiap 1 Cup terjual.
              </li>
            </ul>
          </div>
        </div>
      )}

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <span className="mb-1 block text-[11px] font-medium text-[#64748b]">
            Penjualan Tertinggi (#1)
          </span>
          <strong className="block truncate text-sm font-bold text-[#0f172a]">
            {topSellingItem ? topSellingItem.product.name : '—'}
          </strong>
          <span className="mt-1 block text-xs text-[#2563eb] font-mono-num font-bold">
            {topSellingItem
              ? `${units(topSellingItem.snap.sales)} terjual · sisa stok ${units(
                  topSellingItem.snap.current
                )} unit`
              : 'Belum ada data'}
          </span>
        </div>
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <span className="mb-1 block text-[11px] font-medium text-[#64748b]">
            Total Unit Terjual
          </span>
          <strong className="font-mono-num text-base font-bold text-[#0f172a]">
            {units(totalSoldFiltered)} unit
          </strong>
          <span className="mt-1 block text-xs text-[#64748b]">
            Dari {rankedProducts.length} produk pada daftar aktif
          </span>
        </div>
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <span className="mb-1 block text-[11px] font-medium text-[#64748b]">
            Stok Menipis (&lt; 5 unit)
          </span>
          <strong
            className={`font-mono-num text-base font-bold ${
              lowStockCount > 0 ? 'text-[#db2777]' : 'text-[#2563eb]'
            }`}
          >
            {lowStockCount} produk
          </strong>
          <span className="mt-1 block truncate text-xs text-[#64748b]">
            {lowStockTopItem
              ? `Prioritas restok: #${lowStockTopItem.rank} ${lowStockTopItem.product.name}`
              : 'Semua stok dalam batas aman'}
          </span>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Cari produk"
          placeholder="Cari nama produk..."
          className="min-h-[40px] w-full max-w-[240px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] placeholder:text-[#94a3b8] focus:border-[#2563eb] focus:outline-none"
        />
        <CustomSelect
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter kategori"
          className="min-h-[40px] w-full max-w-[230px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
        >
          <option value="">Semua kategori</option>
          {CATEGORY_GROUPS.map((groupName) => (
            <optgroup key={groupName} label={groupName}>
              {CATEGORY_UOM_PRESETS.filter((c) => c.group === groupName).map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </optgroup>
          ))}
          {customCategories.length > 0 && (
            <optgroup label="Kategori Tambahan (Kustom)">
              {customCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </optgroup>
          )}
        </CustomSelect>
        <CustomSelect
          value={sortOrder}
          onChange={(e) =>
            setSortOrder(
              e.target.value as
                | 'sales_desc'
                | 'sales_asc'
                | 'stock_desc'
                | 'stock_asc'
                | 'name_asc'
            )
          }
          aria-label="Urutkan peringkat stok"
          className="min-h-[40px] w-full max-w-[260px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm font-semibold text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
        >
          <option value="sales_desc">Ranking: Penjualan Tertinggi → Terendah</option>
          <option value="sales_asc">Ranking: Penjualan Terendah → Tertinggi</option>
          <option value="stock_desc">Stok Saat Ini: Terbanyak → Tersedikit</option>
          <option value="stock_asc">Stok Saat Ini: Tersedikit → Terbanyak</option>
          <option value="name_asc">Nama Produk: A → Z</option>
        </CustomSelect>
        <label htmlFor="stock-from" className="text-xs font-semibold text-[#64748b] ml-1">
          Dari tanggal
        </label>
        <input
          id="stock-from"
          type="date"
          value={stockFrom}
          onChange={(e) => setStockFrom(e.target.value)}
          className="min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
        />
        <label htmlFor="stock-to" className="text-xs font-semibold text-[#64748b] ml-1">
          Sampai tanggal
        </label>
        <input
          id="stock-to"
          type="date"
          value={stockTo}
          onChange={(e) => setStockTo(e.target.value)}
          className="min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
        />
      </div>

      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6b7280]">
        <span className="font-semibold text-[#111827]">Indikator Status Stok:</span>
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#059669]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#16a34a]" />
            Hijau: Aman (≥ 5)
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#b45309]">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#f59e0b] opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#d97706]" />
            </span>
            Kuning: Berkurang (1–4)
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#dc2626]">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#ef4444] opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#dc2626]" />
            </span>
            Merah: Habis (0)
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="overflow-x-auto">
        <table className="w-full min-w-[840px] border-collapse text-left">
          <thead>
            <tr className="bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
              <th className="px-4 py-3.5">Peringkat</th>
              <th className="px-4 py-3.5">Produk</th>
              <th className="px-4 py-3.5">Harga beli</th>
              <th className="px-4 py-3.5">Harga jual</th>
              <th className="px-4 py-3.5">Margin</th>
              <th className="px-4 py-3.5">Stok Awal</th>
              <th className="px-4 py-3.5">Tambahan Stok</th>
              <th
                className="px-4 py-3.5"
                aria-sort={
                  sortOrder === 'sales_desc'
                    ? 'descending'
                    : sortOrder === 'sales_asc'
                    ? 'ascending'
                    : 'none'
                }
              >
                <button
                  type="button"
                  onClick={() =>
                    setSortOrder((prev) =>
                      prev === 'sales_desc' ? 'sales_asc' : 'sales_desc'
                    )
                  }
                  title="Urutkan Terjual: Terbanyak atau Terendah"
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 -mx-2 -my-1 uppercase tracking-wider transition-colors whitespace-nowrap ${
                    sortOrder === 'sales_desc' || sortOrder === 'sales_asc'
                      ? 'bg-[#eff6ff] text-[#1d4ed8]'
                      : 'text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#0f172a]'
                  }`}
                >
                  <span>Terjual</span>
                  {sortOrder === 'sales_desc' ? (
                    <>
                      <ArrowDown className="h-3.5 w-3.5 shrink-0" />
                      <span className="text-[10px] font-bold normal-case tracking-normal">
                        Terbanyak
                      </span>
                    </>
                  ) : sortOrder === 'sales_asc' ? (
                    <>
                      <ArrowUp className="h-3.5 w-3.5 shrink-0" />
                      <span className="text-[10px] font-bold normal-case tracking-normal">
                        Terendah
                      </span>
                    </>
                  ) : (
                    <ArrowUpDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
                  )}
                </button>
              </th>
              <th
                className="px-4 py-3.5"
                aria-sort={
                  sortOrder === 'stock_desc'
                    ? 'descending'
                    : sortOrder === 'stock_asc'
                    ? 'ascending'
                    : 'none'
                }
              >
                <button
                  type="button"
                  onClick={() =>
                    setSortOrder((prev) =>
                      prev === 'stock_desc' ? 'stock_asc' : 'stock_desc'
                    )
                  }
                  title="Urutkan Stok Saat Ini: Terbanyak atau Terendah"
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 -mx-2 -my-1 uppercase tracking-wider transition-colors whitespace-nowrap ${
                    sortOrder === 'stock_desc' || sortOrder === 'stock_asc'
                      ? 'bg-[#fdf2f8] text-[#db2777]'
                      : 'text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#0f172a]'
                  }`}
                >
                  <span>Stok Saat Ini</span>
                  {sortOrder === 'stock_desc' ? (
                    <>
                      <ArrowDown className="h-3.5 w-3.5 shrink-0" />
                      <span className="text-[10px] font-bold normal-case tracking-normal">
                        Terbanyak
                      </span>
                    </>
                  ) : sortOrder === 'stock_asc' ? (
                    <>
                      <ArrowUp className="h-3.5 w-3.5 shrink-0" />
                      <span className="text-[10px] font-bold normal-case tracking-normal">
                        Terendah
                      </span>
                    </>
                  ) : (
                    <ArrowUpDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
                  )}
                </button>
              </th>
              <th className="px-4 py-3.5">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
            {rankedProducts.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-10 text-center text-xs text-[#64748b]">
                  Belum ada produk yang cocok.
                </td>
              </tr>
            ) : (
              rankedProducts
                .slice(
                  (Math.min(productsPage, Math.max(1, Math.ceil(rankedProducts.length / PRODUCTS_PAGE_SIZE))) - 1) * PRODUCTS_PAGE_SIZE,
                  Math.min(productsPage, Math.max(1, Math.ceil(rankedProducts.length / PRODUCTS_PAGE_SIZE))) * PRODUCTS_PAGE_SIZE
                )
                .map(({ product: p, snap, rank }) => {
                const uom = parseProductUom(p);
                const baseUnit = uom.deductionPerSale !== 1 ? uom.stockUnit : uom.sellUnit;
                const stockState =
                  snap.current <= 0 ? 'empty' : snap.current < 5 ? 'low' : 'safe';
                return (
                  <tr
                    key={p.ref_id}
                    className={
                      stockState === 'empty'
                        ? 'bg-[#fef2f2]/70 hover:bg-[#fee2e2]/60'
                        : stockState === 'low'
                        ? 'bg-[#fffbeb]/70 hover:bg-[#fef3c7]/60'
                        : 'hover:bg-[#f8fafc]/80'
                    }
                  >
                    <td className="px-4 py-3.5 font-mono-num">
                      <span
                        className={`text-xs font-bold ${
                          rank === 1
                            ? 'text-[#2563eb]'
                            : rank <= 3
                            ? 'text-[#db2777]'
                            : 'text-[#64748b]'
                        }`}
                      >
                        #{rank}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        {parseProductImage(p) && (
                          <img
                            src={parseProductImage(p)}
                            alt={p.name}
                            className="h-9 w-9 shrink-0 rounded-xl border border-[#e2e8f0] bg-white object-cover shadow-2xs"
                          />
                        )}
                        <div className="min-w-0">
                          <strong className="block font-semibold text-[#0f172a]">{p.name}</strong>
                          <span className="mt-0.5 block text-[11px] text-[#64748b]">
                            {p.category} · Jual/{uom.sellUnit}
                            {uom.conversionRatio > 1 && uom.deductionPerSale === 1
                              ? ` · 1 ${uom.stockUnit} = ${units(uom.conversionRatio)} ${uom.sellUnit}`
                              : uom.deductionPerSale !== 1
                              ? ` · Takaran ${units(uom.deductionPerSale)} ${uom.stockUnit}/${uom.sellUnit}`
                              : ''}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono-num text-[#334155]">{money(p.buy)}</td>
                    <td className="px-4 py-3.5 font-mono-num text-[#0f172a]">{money(p.sell)}</td>
                    <td className="px-4 py-3.5 font-mono-num font-semibold text-[#2563eb]">
                      {money(p.sell - p.buy)}
                    </td>
                    <td className="px-4 py-3.5 font-mono-num text-[#334155]">
                      {units(snap.initial)} {baseUnit}
                    </td>
                    <td className="px-4 py-3.5 font-mono-num text-[#334155]">
                      {units(snap.added)} {baseUnit}
                    </td>
                    <td className="px-4 py-3.5 font-mono-num font-bold text-[#0f172a]">
                      {units(snap.sales)} {uom.sellUnit}
                    </td>
                    <td className="px-4 py-3.5 font-mono-num">
                      <div className="flex items-center gap-2">
                        {stockState === 'empty' ? (
                          <span
                            title="Stok Habis"
                            aria-label="Lampu peringatan merah: stok habis"
                            className="relative flex h-3 w-3 shrink-0"
                          >
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#ef4444] opacity-80" />
                            <span className="relative inline-flex h-3 w-3 animate-pulse rounded-full bg-[#dc2626] shadow-[0_0_8px_rgba(220,38,38,0.7)]" />
                          </span>
                        ) : stockState === 'low' ? (
                          <span
                            title="Stok Berkurang / Menipis"
                            aria-label="Lampu peringatan kuning: stok berkurang"
                            className="relative flex h-3 w-3 shrink-0"
                          >
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#f59e0b] opacity-80" />
                            <span className="relative inline-flex h-3 w-3 animate-pulse rounded-full bg-[#d97706] shadow-[0_0_8px_rgba(217,119,6,0.65)]" />
                          </span>
                        ) : (
                          <span
                            title="Stok Aman"
                            aria-label="Lampu hijau: stok aman"
                            className="relative flex h-3 w-3 shrink-0"
                          >
                            <span className="relative inline-flex h-3 w-3 rounded-full bg-[#16a34a] shadow-[0_0_6px_rgba(22,163,74,0.45)]" />
                          </span>
                        )}
                        <div>
                          <span
                            className={`font-bold ${
                              stockState === 'empty'
                                ? 'text-[#dc2626]'
                                : stockState === 'low'
                                ? 'text-[#b45309]'
                                : 'text-[#059669]'
                            }`}
                          >
                            {units(snap.current)} {baseUnit}
                          </span>
                          <span
                            className={`block text-[11px] font-semibold ${
                              stockState === 'empty'
                                ? 'text-[#dc2626]'
                                : stockState === 'low'
                                ? 'text-[#b45309]'
                                : 'text-[#059669]'
                            }`}
                          >
                            {stockState === 'empty'
                              ? 'Habis'
                              : stockState === 'low'
                              ? 'Berkurang'
                              : 'Aman'}
                          </span>
                        </div>
                      </div>
                      {uom.conversionRatio > 1 && uom.deductionPerSale === 1 && snap.current > 0 && (
                        <span className="mt-0.5 block pl-5 text-[11px] text-[#6b7280]">
                          ≈ {units(snap.current / uom.conversionRatio)} {uom.stockUnit}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => openProductForm(p)}
                          className="text-xs font-semibold text-[#2563eb] hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openRestockForm(p)}
                          className="text-xs font-semibold text-[#db2777] hover:underline"
                        >
                          Restok
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRequestDelete(p)}
                          title={
                            isSameDayRecord(p.date)
                              ? `Hapus produk ${p.name}`
                              : `Hapus produk dari hari sebelumnya (wajib password akun)`
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#dc2626] hover:underline"
                        >
                          {!isSameDayRecord(p.date) && <Lock className="h-3 w-3" />}
                          <span>Hapus</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        </div>
        <TablePagination
          page={Math.min(productsPage, Math.max(1, Math.ceil(rankedProducts.length / PRODUCTS_PAGE_SIZE)))}
          pageSize={PRODUCTS_PAGE_SIZE}
          totalItems={rankedProducts.length}
          onPageChange={setProductsPage}
        />
      </div>

      {/* Riwayat Produksi / Batch */}
      <div className="mt-5 rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <h3 className="mb-4 text-[15px] font-bold tracking-tight text-[#0f172a]">
          Riwayat produksi / batch
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left">
            <thead>
              <tr className="bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                <th className="px-4 py-3">Batch / tanggal</th>
                <th className="px-4 py-3">Biaya bahan baku</th>
                <th className="px-4 py-3">Alokasi produk &amp; output</th>
                <th className="px-4 py-3">Total dialokasikan</th>
                <th className="px-4 py-3">Sisa biaya bahan baku</th>
                <th className="px-4 py-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
              {batchHistory.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#64748b]">
                    Belum ada produksi.
                  </td>
                </tr>
              ) : (
                batchHistory
                  .slice(
                    (Math.min(batchPage, Math.max(1, Math.ceil(batchHistory.length / SUB_TABLE_PAGE_SIZE))) - 1) * SUB_TABLE_PAGE_SIZE,
                    Math.min(batchPage, Math.max(1, Math.ceil(batchHistory.length / SUB_TABLE_PAGE_SIZE))) * SUB_TABLE_PAGE_SIZE
                  )
                  .map((b) => {
                  const outputs = parseBatchOutputs(b);
                  const allocated = sum(outputs, (x) => Number(x.cost));
                  const residual = batchResidual(b);
                  const sameDay = isSameDayRecord(b.date);
                  return (
                    <tr key={b.__backendId || b.ref_id} className="hover:bg-[#f8fafc]/80">
                      <td className="px-4 py-3">
                        <strong className="block font-semibold text-[#0f172a]">{b.name}</strong>
                        <span className="text-[11px] text-[#64748b]">
                          {fmtDate(b.date)} · {b.category === 'tempo' ? 'Tempo' : 'Tunai'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono-num text-[#0f172a]">{money(b.amount)}</td>
                      <td className="px-4 py-3 text-[#334155]">
                        {outputs.map((x, idx) => {
                          const activeProd = findProduct(rows, x.id);
                          return (
                            <div key={idx}>
                              {activeProd?.name || x.name}
                              {!activeProd && (
                                <span className="ml-1 text-[11px] font-medium text-[#94a3b8]">
                                  (produk dihapus)
                                </span>
                              )}{' '}
                              · {units(x.qty)} unit · {money(x.cost)} ({money(x.cost / x.qty)}/unit)
                            </div>
                          );
                        })}
                      </td>
                      <td className="px-4 py-3 font-mono-num text-[#0f172a]">
                        {money(allocated)}
                      </td>
                      <td className="px-4 py-3 font-mono-num text-[#0f172a]">
                        <strong>{money(residual)}</strong>
                        {residual > 0 && (
                          <span className="block text-[11px] text-[#64748b]">
                            Belum dialokasikan; masih persediaan bahan baku.
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="inline-flex items-center justify-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openBatchForm(b)}
                            title={`Edit batch ${b.name}`}
                            aria-label={`Edit batch ${b.name}`}
                            className="inline-flex items-center gap-1 rounded-xl border border-[#bfdbfe] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#2563eb] transition-colors hover:bg-[#eff6ff] disabled:opacity-40 whitespace-nowrap"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy || !b.__backendId}
                            onClick={() => openBatchDeleteModal(b)}
                            title={
                              sameDay
                                ? `Hapus batch ${b.name}`
                                : `Hapus batch hari sebelumnya (wajib password akun)`
                            }
                            aria-label={`Hapus batch ${b.name}`}
                            className="inline-flex items-center gap-1 rounded-xl border border-[#fecaca] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#dc2626] transition-colors hover:bg-[#fef2f2] disabled:opacity-40 whitespace-nowrap"
                          >
                            {sameDay ? (
                              <Trash2 className="h-3.5 w-3.5" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                            <span>Hapus</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={Math.min(batchPage, Math.max(1, Math.ceil(batchHistory.length / SUB_TABLE_PAGE_SIZE)))}
          pageSize={SUB_TABLE_PAGE_SIZE}
          totalItems={batchHistory.length}
          onPageChange={setBatchPage}
          className="mt-3 rounded-xl border border-[#e2e8f0]/80"
        />
      </div>

      {/* Riwayat Penambahan & Penyesuaian Stok */}
      <div className="mt-5 rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <h3 className="mb-4 text-[15px] font-bold tracking-tight text-[#0f172a]">
          Riwayat penambahan &amp; penyesuaian stok
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] border-collapse text-left">
            <thead>
              <tr className="bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                <th className="px-4 py-3">Referensi / waktu</th>
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3">Sebelum</th>
                <th className="px-4 py-3">Perubahan</th>
                <th className="px-4 py-3">Sesudah</th>
                <th className="px-4 py-3">Modal / unit</th>
                <th className="px-4 py-3">Pemasok / catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
              {restockHistory.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-[#64748b]">
                    Belum ada penambahan atau penyesuaian stok.
                  </td>
                </tr>
              ) : (
                restockHistory
                  .slice(
                    (Math.min(restockPage, Math.max(1, Math.ceil(restockHistory.length / SUB_TABLE_PAGE_SIZE))) - 1) * SUB_TABLE_PAGE_SIZE,
                    Math.min(restockPage, Math.max(1, Math.ceil(restockHistory.length / SUB_TABLE_PAGE_SIZE))) * SUB_TABLE_PAGE_SIZE
                  )
                  .map((r) => {
                  const info = parseRestockPayload(r);
                  const qtyDelta = Number(r.stock) || 0;
                  const isReduction = qtyDelta < 0;
                  return (
                    <tr key={r.__backendId || r.ref_id} className="hover:bg-[#f8fafc]/80">
                      <td className="px-4 py-3">
                        <strong className="block font-mono text-xs text-[#0f172a]">
                          {info.reference || r.__backendId?.slice(0, 8) || '—'}
                        </strong>
                        <span className="text-[11px] text-[#64748b]">
                          {fmtDateTime(r.date)}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-[#0f172a]">
                        <span>{r.name}</span>
                        {!findProduct(rows, r.ref_id) && (
                          <span className="ml-1.5 inline-block rounded bg-[#f1f5f9] px-1.5 py-0.5 text-[10px] font-semibold text-[#64748b]">
                            Produk dihapus
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono-num text-[#334155]">
                        {info.before ?? '—'}
                      </td>
                      <td
                        className={`px-4 py-3 font-mono-num font-semibold ${
                          isReduction ? 'text-[#db2777]' : 'text-[#2563eb]'
                        }`}
                      >
                        {qtyDelta >= 0 ? `+${units(qtyDelta)}` : units(qtyDelta)}
                      </td>
                      <td className="px-4 py-3 font-mono-num text-[#0f172a]">
                        {info.after ?? '—'}
                      </td>
                      <td className="px-4 py-3 font-mono-num text-[#0f172a]">{money(r.buy)}</td>
                      <td className="px-4 py-3 text-[#334155]">
                        {r.detail || '—'}
                        {info.note && info.note !== r.detail && (
                          <span className="block text-[11px] text-[#64748b]">{info.note}</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={Math.min(restockPage, Math.max(1, Math.ceil(restockHistory.length / SUB_TABLE_PAGE_SIZE)))}
          pageSize={SUB_TABLE_PAGE_SIZE}
          totalItems={restockHistory.length}
          onPageChange={setRestockPage}
          className="mt-3 rounded-xl border border-[#e2e8f0]/80"
        />
      </div>

      {/* Catatan Produk yang Sudah Pernah Dihapus */}
      <div className="mt-5 rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#fef2f2] text-[#dc2626]">
              <Archive className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-[15px] font-bold tracking-tight text-[#0f172a]">
                Catatan produk yang pernah dihapus
              </h3>
              <p className="text-xs text-[#64748b]">
                Arsip produk yang sudah dihapus agar riwayat restok, penjualan, dan pembukuan tetap terjaga akurat.
              </p>
            </div>
          </div>
          <span className="rounded-lg bg-[#f8fafc] border border-[#e2e8f0] px-2.5 py-1 text-xs font-semibold text-[#475569]">
            {deletedProductHistory.length} arsip
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                <th className="px-4 py-3">Waktu dihapus</th>
                <th className="px-4 py-3">Produk &amp; kategori</th>
                <th className="px-4 py-3">Harga terakhir</th>
                <th className="px-4 py-3">Ringkasan stok</th>
                <th className="px-4 py-3">Total belanja restok</th>
                <th className="px-4 py-3">Catatan / alasan</th>
                <th className="px-4 py-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
              {deletedProductHistory.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-[#64748b]">
                    Belum ada produk yang pernah dihapus.
                  </td>
                </tr>
              ) : (
                deletedProductHistory
                  .slice(
                    (Math.min(deletedPage, Math.max(1, Math.ceil(deletedProductHistory.length / SUB_TABLE_PAGE_SIZE))) - 1) * SUB_TABLE_PAGE_SIZE,
                    Math.min(deletedPage, Math.max(1, Math.ceil(deletedProductHistory.length / SUB_TABLE_PAGE_SIZE))) * SUB_TABLE_PAGE_SIZE
                  )
                  .map((d) => {
                  const meta = parseDeletedProductMeta(d);
                  const baseUnit = meta.stockUnit || meta.sellUnit || 'unit';
                  const sameDayLog = isSameDayRecord(d.date);
                  const createdLabel = meta.createdAt
                    ? fmtDate(meta.createdAt)
                    : d.due
                    ? fmtDate(d.due)
                    : '';
                  return (
                    <tr key={d.__backendId || `${d.ref_id}-${d.date}`} className="hover:bg-[#f8fafc]/80">
                      <td className="px-4 py-3">
                        <strong className="block text-xs font-semibold text-[#0f172a]">
                          {fmtDateTime(meta.deletedAt || d.date)}
                        </strong>
                        {createdLabel && (
                          <span className="text-[11px] text-[#64748b]">
                            Dibuat: {createdLabel}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          {meta.imageUrl && (
                            <img
                              src={meta.imageUrl}
                              alt={d.name}
                              className="h-8 w-8 shrink-0 rounded-lg border border-[#e2e8f0] object-cover opacity-80"
                            />
                          )}
                          <div className="min-w-0">
                            <strong className="block font-semibold text-[#0f172a]">{d.name}</strong>
                            <span className="block text-[11px] text-[#64748b]">
                              {d.category || 'Tanpa kategori'} · {meta.sellUnit}
                            </span>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {meta.restockCount > 0 && (
                                <span className="rounded bg-[#eff6ff] px-1.5 py-0.5 text-[10px] font-semibold text-[#1d4ed8]">
                                  {meta.restockCount}× Restok
                                </span>
                              )}
                              {meta.soldQty > 0 && (
                                <span className="rounded bg-[#fdf2f8] px-1.5 py-0.5 text-[10px] font-semibold text-[#be185d]">
                                  {units(meta.soldQty)} Terjual
                                </span>
                              )}
                              {meta.batchQty > 0 && (
                                <span className="rounded bg-[#f5f3ff] px-1.5 py-0.5 text-[10px] font-semibold text-[#6d28d9]">
                                  Batch +{units(meta.batchQty)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono-num text-xs text-[#334155]">
                        <div>Beli: {money(d.buy)}</div>
                        <div className="font-semibold text-[#0f172a]">Jual: {money(d.sell)}</div>
                      </td>
                      <td className="px-4 py-3 font-mono-num text-xs text-[#334155]">
                        <div>
                          Awal: <strong>{units(meta.initialStock)}</strong> · Restok:{' '}
                          <strong>+{units(meta.restockQty + meta.batchQty)}</strong>
                        </div>
                        <div>
                          Terjual: <strong>{units(meta.soldQty)}</strong> · Sisa saat dihapus:{' '}
                          <strong
                            className={
                              meta.remainingStock > 0 ? 'text-[#b45309]' : 'text-[#0f172a]'
                            }
                          >
                            {units(meta.remainingStock)} {baseUnit}
                          </strong>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono-num text-[#0f172a]">
                        <strong>{money(meta.restockAmount)}</strong>
                        {meta.remainingValue > 0 && (
                          <span className="block text-[11px] text-[#64748b]">
                            Nilai sisa stok: {money(meta.remainingValue)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#334155]">
                        {meta.reason || d.detail || '—'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          disabled={busy || !d.__backendId}
                          onClick={() => handleRequestDeleteLog(d)}
                          title={
                            sameDayLog
                              ? `Hapus catatan ${d.name}`
                              : `Hapus catatan hari sebelumnya (wajib password akun)`
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-[#fecaca] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#dc2626] hover:bg-[#fef2f2] disabled:opacity-40 whitespace-nowrap"
                        >
                          {sameDayLog ? (
                            <Trash2 className="h-3.5 w-3.5" />
                          ) : (
                            <Lock className="h-3.5 w-3.5" />
                          )}
                          <span>Hapus Catatan</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={Math.min(deletedPage, Math.max(1, Math.ceil(deletedProductHistory.length / SUB_TABLE_PAGE_SIZE)))}
          pageSize={SUB_TABLE_PAGE_SIZE}
          totalItems={deletedProductHistory.length}
          onPageChange={setDeletedPage}
          className="mt-3 rounded-xl border border-[#e2e8f0]/80"
        />
      </div>

      {/* Modal Tambah / Edit Produk */}
      <Modal
        open={productModalOpen}
        title={editingProduct ? 'Edit Produk' : 'Tambah Produk'}
        onClose={() => setProductModalOpen(false)}
      >
        {(() => {
          const activeCategoryName =
            pCategory === '__custom__' ? pCustomCategory : pCategory;
          const activePreset = findCategoryPreset(activeCategoryName);
          const sellUnitOptions = [
            ...new Set(
              [...(activePreset?.sellUnits || []), pSellUnit, ...ALL_COMMON_UNITS].filter(Boolean)
            ),
          ];
          const stockUnitOptions = [
            ...new Set(
              [...(activePreset?.stockUnits || []), pStockUnit, ...ALL_COMMON_UNITS].filter(Boolean)
            ),
          ];
          const buyPreview = parseMoney(pBuy);
          const sellPreview = parseMoney(pSell);
          const marginPreview =
            Number.isFinite(buyPreview) && Number.isFinite(sellPreview)
              ? sellPreview - buyPreview
              : 0;
          return (
            <form onSubmit={handleSaveProduct} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="p-name" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Nama Produk
                </label>
                <input
                  id="p-name"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Contoh: Nasi Goreng Spesial / Kopi Susu / Beras 5 Kg"
                  className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                />
              </div>

              {/* Foto Produk (Opsional) */}
              <div className="sm:col-span-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
                <div className="flex flex-wrap items-center gap-3.5">
                  <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-[#bfdbfe] bg-white p-0.5 shadow-2xs">
                    {isSafeLogoSrc(pImageUrl) ? (
                      <img
                        src={pImageUrl}
                        alt={pName || 'Foto Produk'}
                        className="h-full w-full rounded-lg object-cover"
                      />
                    ) : (
                      <ImagePlus className="h-5 w-5 text-[#94a3b8]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-xs font-bold text-[#0f172a]">Foto Produk (Opsional)</div>
                    <p className="text-[11px] leading-relaxed text-[#64748b]">
                      Muncul di kartu pilihan kasir dan keranjang belanja saat dipilih.
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <input
                        ref={productImageInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={handleProductImageChange}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={pImageProcessing || busy}
                        onClick={() => productImageInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#bfdbfe] bg-white px-3 py-1.5 text-xs font-semibold text-[#2563eb] transition-colors hover:bg-[#eff6ff] disabled:opacity-50"
                      >
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>
                          {pImageProcessing
                            ? 'Memproses...'
                            : isSafeLogoSrc(pImageUrl)
                            ? 'Ganti Foto'
                            : 'Upload Foto Produk'}
                        </span>
                      </button>
                      {isSafeLogoSrc(pImageUrl) && (
                        <button
                          type="button"
                          disabled={pImageProcessing || busy}
                          onClick={() => setPImageUrl('')}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#fecaca] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#dc2626] hover:bg-[#fef2f2] disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="p-cat" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Kategori
                </label>
                <CustomSelect
                  id="p-cat"
                  value={pCategory}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setPCategory(nextVal);
                    if (nextVal !== '__custom__' && !editingProduct) {
                      applyPresetUnits(nextVal);
                    }
                  }}
                  className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm font-medium text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                >
                  {CATEGORY_GROUPS.map((groupName) => (
                    <optgroup key={groupName} label={groupName}>
                      {CATEGORY_UOM_PRESETS.filter((c) => c.group === groupName).map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                  <option value="__custom__">Lainnya (tulis manual)</option>
                </CustomSelect>
                {pCategory === '__custom__' && (
                  <input
                    id="p-cat-custom"
                    required
                    value={pCustomCategory}
                    onChange={(e) => setPCustomCategory(e.target.value)}
                    placeholder="Nama kategori baru..."
                    className="mt-2 w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                  />
                )}
              </div>

              <div>
                <label
                  htmlFor="p-sell-unit"
                  className="mb-1.5 block text-xs font-semibold text-[#334155]"
                >
                  Satuan Jual
                </label>
                <CustomSelect
                  id="p-sell-unit"
                  value={pSellUnit}
                  onChange={(e) => {
                    const nextUnit = e.target.value;
                    setPSellUnit(nextUnit);
                    if (!showAdvancedUom) {
                      setPStockUnit(nextUnit);
                      setPConversionRatio('1');
                      setPDeductionPerSale('1');
                    }
                  }}
                  className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                >
                  {sellUnitOptions.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </CustomSelect>
              </div>

              <div>
                <label htmlFor="p-buy" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Harga Modal / Beli (Rp)
                </label>
                <MoneyInput id="p-buy" value={pBuy} onValueChange={setPBuy} required />
              </div>

              <div>
                <label htmlFor="p-sell" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Harga Jual per {pSellUnit} (Rp)
                </label>
                <MoneyInput id="p-sell" value={pSell} onValueChange={setPSell} required />
                <span
                  className={`mt-1 block text-[11px] font-semibold font-mono-num ${
                    marginPreview >= 0 ? 'text-[#2563eb]' : 'text-[#db2777]'
                  }`}
                >
                  Estimasi margin: {money(marginPreview)} / {pSellUnit}
                </span>
              </div>

              {!editingProduct ? (
                <div className="sm:col-span-2">
                  <label htmlFor="p-stock" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                    Stok Awal ({Number(pDeductionPerSale) !== 1 ? pStockUnit : pSellUnit})
                  </label>
                  <input
                    id="p-stock"
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm font-mono-num text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                  />
                </div>
              ) : (
                (() => {
                  const baseUnit = Number(pDeductionPerSale) !== 1 ? pStockUnit : pSellUnit;
                  const currentStock = stockLeft(rows, editingProduct);
                  const qtyNum = Number(pStockAdjustQty);
                  const validQty = Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum : 0;
                  const delta =
                    pStockAdjustMode === 'add'
                      ? validQty
                      : pStockAdjustMode === 'reduce'
                      ? -validQty
                      : 0;
                  const nextStock = currentStock + delta;
                  const exceedsStock =
                    pStockAdjustMode === 'reduce' && validQty > currentStock;
                  return (
                    <div className="sm:col-span-2 rounded-xl border border-[#bfdbfe] bg-[#f8fbff] p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-[#0f172a]">
                            Sesuaikan Jumlah / Stok Produk
                          </div>
                          <div className="text-[11px] text-[#64748b]">
                            Tambahkan atau kurangi stok produk yang sudah diinput sebelumnya.
                          </div>
                        </div>
                        <div className="rounded-lg border border-[#bfdbfe] bg-white px-2.5 py-1 text-xs font-semibold text-[#1e3a8a] font-mono-num">
                          Stok Saat Ini: {units(currentStock)} {baseUnit}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setPStockAdjustMode('none')}
                          className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                            pStockAdjustMode === 'none'
                              ? 'border-[#2563eb] bg-[#eff6ff] text-[#1d4ed8]'
                              : 'border-[#e2e8f0] bg-white text-[#64748b] hover:bg-[#f8fafc]'
                          }`}
                        >
                          Tidak Diubah
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPStockAdjustMode('reduce');
                            if (!pStockAdjustQty || Number(pStockAdjustQty) <= 0) {
                              setPStockAdjustQty('1');
                            }
                          }}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                            pStockAdjustMode === 'reduce'
                              ? 'border-[#f472b6] bg-[#fdf2f8] text-[#be185d]'
                              : 'border-[#e2e8f0] bg-white text-[#334155] hover:border-[#fbcfe8] hover:bg-[#fdf2f8]'
                          }`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                          <span>Kurangi Produk</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPStockAdjustMode('add');
                            if (!pStockAdjustQty || Number(pStockAdjustQty) <= 0) {
                              setPStockAdjustQty('1');
                            }
                          }}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                            pStockAdjustMode === 'add'
                              ? 'border-[#2563eb] bg-[#2563eb] text-white'
                              : 'border-[#e2e8f0] bg-white text-[#334155] hover:border-[#bfdbfe] hover:bg-[#eff6ff]'
                          }`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Tambah Produk</span>
                        </button>
                      </div>

                      {pStockAdjustMode !== 'none' && (
                        <div className="grid grid-cols-1 gap-3 border-t border-[#dbeafe] pt-3 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="p-adjust-qty"
                              className="mb-1 block text-[11px] font-semibold text-[#334155]"
                            >
                              Jumlah {pStockAdjustMode === 'add' ? 'Ditambahkan' : 'Dikurangi'} ({baseUnit})
                            </label>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                aria-label="Kurangi 1"
                                onClick={() => {
                                  const next = Math.max(0, (Number(pStockAdjustQty) || 0) - 1);
                                  setPStockAdjustQty(String(next));
                                }}
                                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#e2e8f0] bg-white text-[#0f172a] hover:bg-[#f1f5f9]"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <input
                                id="p-adjust-qty"
                                type="number"
                                min={0.01}
                                step="any"
                                required
                                value={pStockAdjustQty}
                                onChange={(e) => setPStockAdjustQty(e.target.value)}
                                className="min-h-[40px] w-full rounded-xl border border-[#cbd5e1] bg-white px-3 py-2 text-center text-sm font-bold font-mono-num text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                              />
                              <button
                                type="button"
                                aria-label="Tambah 1"
                                onClick={() => {
                                  const next = (Number(pStockAdjustQty) || 0) + 1;
                                  setPStockAdjustQty(String(next));
                                }}
                                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#e2e8f0] bg-white text-[#0f172a] hover:bg-[#f1f5f9]"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor="p-adjust-note"
                              className="mb-1 block text-[11px] font-semibold text-[#334155]"
                            >
                              Catatan Penyesuaian (Opsional)
                            </label>
                            <input
                              id="p-adjust-note"
                              type="text"
                              maxLength={200}
                              value={pStockAdjustNote}
                              onChange={(e) => setPStockAdjustNote(e.target.value)}
                              placeholder={
                                pStockAdjustMode === 'add'
                                  ? 'Contoh: Tambahan stok fisik'
                                  : 'Contoh: Barang rusak / koreksi hitung'
                              }
                              className="w-full min-h-[40px] rounded-xl border border-[#cbd5e1] bg-white px-3 py-2 text-xs text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                            />
                          </div>

                          <div
                            className={`sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold font-mono-num ${
                              exceedsStock
                                ? 'border-[#fecaca] bg-[#fef2f2] text-[#dc2626]'
                                : pStockAdjustMode === 'add'
                                ? 'border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]'
                                : 'border-[#fbcfe8] bg-[#fdf2f8] text-[#be185d]'
                            }`}
                          >
                            <span>
                              {exceedsStock
                                ? `Pengurangan melebihi stok saat ini (${units(currentStock)} ${baseUnit}).`
                                : `Perubahan stok: ${units(currentStock)} ${
                                    pStockAdjustMode === 'add' ? '+' : '−'
                                  } ${units(validQty)} ${baseUnit}`}
                            </span>
                            {!exceedsStock && (
                              <span className="font-extrabold">
                                Stok Baru: {units(nextStock)} {baseUnit}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()
              )}

              <div className="sm:col-span-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedUom((v) => !v)}
                    className="text-xs font-semibold text-[#2563eb] hover:underline"
                  >
                    {showAdvancedUom
                      ? '− Sembunyikan Konversi Grosir & Takaran'
                      : '+ Atur Satuan Beli / Konversi Grosir & Takaran (Opsional)'}
                  </button>
                  {activePreset?.examples && (
                    <span className="text-[11px] text-[#64748b]">
                      Contoh: {activePreset.examples}
                    </span>
                  )}
                </div>

                {showAdvancedUom && (
                  <div className="mt-3 grid grid-cols-1 gap-3 border-t border-[#e2e8f0] pt-3 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="p-stock-unit"
                        className="mb-1 block text-[11px] font-semibold text-[#334155]"
                      >
                        Satuan Beli / Grosir
                      </label>
                      <CustomSelect
                        id="p-stock-unit"
                        value={pStockUnit}
                        onChange={(e) => setPStockUnit(e.target.value)}
                        className="w-full min-h-[38px] rounded-xl border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-xs text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                      >
                        {stockUnitOptions.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </CustomSelect>
                    </div>
                    <div>
                      <label
                        htmlFor="p-conv-ratio"
                        className="mb-1 block text-[11px] font-semibold text-[#334155]"
                      >
                        1 {pStockUnit} = ... {Number(pDeductionPerSale) !== 1 ? pStockUnit : pSellUnit}
                      </label>
                      <input
                        id="p-conv-ratio"
                        type="number"
                        min={1}
                        step="any"
                        required
                        value={pConversionRatio}
                        onChange={(e) => setPConversionRatio(e.target.value)}
                        className="w-full min-h-[38px] rounded-xl border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-xs font-mono-num text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="p-deduct"
                        className="mb-1 block text-[11px] font-semibold text-[#334155]"
                      >
                        Potong Stok / 1 {pSellUnit}
                      </label>
                      <input
                        id="p-deduct"
                        type="number"
                        min={0.01}
                        step="any"
                        required
                        value={pDeductionPerSale}
                        onChange={(e) => setPDeductionPerSale(e.target.value)}
                        className="w-full min-h-[38px] rounded-xl border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-xs font-mono-num text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                      />
                    </div>
                    {activePreset?.conversionHint && (
                      <p className="sm:col-span-3 text-[11px] text-[#2563eb]">
                        {activePreset.conversionHint}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="sm:col-span-2 mt-1 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-[#2563eb] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                >
                  {busy ? 'Menyimpan...' : 'Simpan Produk'}
                </button>
              </div>
            </form>
          );
        })()}
      </Modal>

      {/* Modal Tambah Stok */}
      <Modal
        open={restockModalOpen}
        title="Tambah Stok"
        onClose={() => setRestockModalOpen(false)}
      >
        {(() => {
          const rUom = selectedRestockProduct ? parseProductUom(selectedRestockProduct) : null;
          const rBaseUnit = rUom
            ? rUom.deductionPerSale !== 1
              ? rUom.stockUnit
              : rUom.sellUnit
            : 'unit';
          const rRatio = rUom && rUseBulkUnit && rUom.conversionRatio > 1 ? rUom.conversionRatio : 1;
          const rConvertedTotal = (Number(rQty) || 0) * rRatio;
          const rEnteredPriceNum = rPrice.trim() ? parseMoney(rPrice) : NaN;
          return (
            <form onSubmit={handleSaveRestock} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="r-prod" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Pilih produk terdaftar
                </label>
                <CustomSelect
                  id="r-prod"
                  value={rProductId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setRProductId(nextId);
                    const found = findProduct(rows, nextId);
                    const foundUom = found ? parseProductUom(found) : null;
                    setRUseBulkUnit(Boolean(foundUom && foundUom.conversionRatio > 1));
                    setRNewSell(moneyInput(found?.sell || 0));
                  }}
                  className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                >
                  {products
                    .slice()
                    .sort((a, b) => a.name.localeCompare(b.name, 'id'))
                    .map((p) => (
                      <option key={p.ref_id} value={p.ref_id}>
                        {p.name}
                      </option>
                    ))}
                </CustomSelect>
              </div>
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Stok saat ini
                </span>
                <strong className="inline-flex min-h-[40px] items-center font-mono-num text-sm text-[#0f172a]">
                  {selectedRestockProduct
                    ? `${units(stockLeft(rows, selectedRestockProduct))} ${rBaseUnit}`
                    : '—'}
                </strong>
              </div>

              {rUom && rUom.conversionRatio > 1 && (
                <div className="sm:col-span-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3">
                  <label
                    htmlFor="r-unit-mode"
                    className="mb-1.5 block text-xs font-semibold text-[#334155]"
                  >
                    Satuan input restok (Konversi 1 {rUom.stockUnit} = {units(rUom.conversionRatio)}{' '}
                    {rBaseUnit})
                  </label>
                  <CustomSelect
                    id="r-unit-mode"
                    value={rUseBulkUnit ? 'bulk' : 'base'}
                    onChange={(e) => setRUseBulkUnit(e.target.value === 'bulk')}
                    className="w-full min-h-[38px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-sm font-semibold text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                  >
                    <option value="bulk">
                      Satuan Beli / Grosir ({rUom.stockUnit} · otomatis ×{' '}
                      {units(rUom.conversionRatio)})
                    </option>
                    <option value="base">Satuan Dasar ({rBaseUnit})</option>
                  </CustomSelect>
                </div>
              )}

              <div>
                <label htmlFor="r-qty" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Jumlah stok masuk ({rUom && rUseBulkUnit ? rUom.stockUnit : rBaseUnit})
                </label>
                <input
                  id="r-qty"
                  type="number"
                  min={0.01}
                  step="any"
                  required
                  value={rQty}
                  onChange={(e) => setRQty(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm font-mono-num text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                />
                {rRatio > 1 && (
                  <span className="mt-1 block text-[11px] font-semibold text-[#2563eb]">
                    Otomatis masuk: {units(rConvertedTotal)} {rBaseUnit}
                  </span>
                )}
              </div>
              <div>
                <label htmlFor="r-price" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Harga beli per {rUom && rUseBulkUnit ? rUom.stockUnit : rBaseUnit} (opsional)
                </label>
                <MoneyInput
                  id="r-price"
                  value={rPrice}
                  onValueChange={setRPrice}
                  placeholder="Kosong = modal lama"
                />
                {rRatio > 1 && Number.isFinite(rEnteredPriceNum) && rEnteredPriceNum > 0 && (
                  <span className="mt-1 block text-[11px] font-semibold text-[#2563eb]">
                    Modal per {rBaseUnit}: {money(rEnteredPriceNum / rRatio)}
                  </span>
                )}
              </div>
              <div>
                <label className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-[#334155]">
                  <input
                    type="checkbox"
                    checked={rUpdateSell}
                    onChange={(e) => setRUpdateSell(e.target.checked)}
                  />
                  Perbarui harga jual
                </label>
                <MoneyInput
                  value={rNewSell}
                  onValueChange={setRNewSell}
                  disabled={!rUpdateSell}
                  className="disabled:bg-[#f8fafc] disabled:text-[#94a3b8]"
                />
              </div>
              <div>
                <label htmlFor="r-method" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Metode pembelian
                </label>
                <CustomSelect
                  id="r-method"
                  value={rMethod}
                  onChange={(e) => setRMethod(e.target.value as 'tunai' | 'tempo')}
                  className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                >
                  <option value="tunai">Tunai — potong kas</option>
                  <option value="tempo">Tempo — catat hutang</option>
                </CustomSelect>
              </div>
              <div>
                <label htmlFor="r-sup" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Pemasok (opsional, wajib jika tempo)
                </label>
                <input
                  id="r-sup"
                  value={rSupplier}
                  onChange={(e) => setRSupplier(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="r-due" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Jatuh tempo (wajib jika tempo)
                </label>
                <input
                  id="r-due"
                  type="date"
                  value={rDue}
                  onChange={(e) => setRDue(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="r-note" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Catatan (opsional)
                </label>
                <textarea
                  id="r-note"
                  rows={2}
                  value={rNote}
                  onChange={(e) => setRNote(e.target.value)}
                  className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2 mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRestockModalOpen(false)}
                  className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-[#2563eb] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                >
                  {busy ? 'Menyimpan...' : 'Simpan Restok'}
                </button>
              </div>
            </form>
          );
        })()}
      </Modal>

      {/* Modal Catat / Edit Produksi / Batch */}
      <Modal
        open={batchModalOpen}
        title={editingBatch ? 'Edit Produksi / Batch' : 'Catat Produksi / Batch'}
        onClose={() => {
          setEditingBatch(null);
          setBatchModalOpen(false);
        }}
      >
        <form onSubmit={handleSaveBatch} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="b-num" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Nomor batch
            </label>
            <input
              id="b-num"
              required
              value={bNumber}
              onChange={(e) => setBNumber(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="b-date" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Tanggal produksi
            </label>
            <input
              id="b-date"
              type="date"
              required
              value={bDate}
              onChange={(e) => setBDate(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="b-cost" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Total biaya bahan baku (Rp)
            </label>
            <MoneyInput id="b-cost" value={bCost} onValueChange={setBCost} required />
          </div>
          <div>
            <label htmlFor="b-method" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Pembayaran bahan baku
            </label>
            <CustomSelect
              id="b-method"
              value={bMethod}
              onChange={(e) => setBMethod(e.target.value as 'tunai' | 'tempo')}
              className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
            >
              <option value="tunai">Tunai</option>
              <option value="tempo">Tempo / hutang supplier</option>
            </CustomSelect>
          </div>
          <div>
            <label htmlFor="b-sup" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Pemasok (wajib jika tempo)
            </label>
            <input
              id="b-sup"
              value={bSupplier}
              onChange={(e) => setBSupplier(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="b-due" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Jatuh tempo (wajib jika tempo)
            </label>
            <input
              id="b-due"
              type="date"
              value={bDue}
              onChange={(e) => setBDue(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Hasil produksi dan alokasi biaya
            </span>
            <div className="space-y-2">
              {bLines.map((line) => (
                <div
                  key={line.key}
                  className="grid grid-cols-[2fr_1fr_1.5fr_auto] items-center gap-2"
                >
                  <CustomSelect
                    aria-label="Produk hasil"
                    value={line.id}
                    onChange={(e) =>
                      setBLines((prev) =>
                        prev.map((x) =>
                          x.key === line.key ? { ...x, id: e.target.value } : x
                        )
                      )
                    }
                    className="min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-2.5 py-2 text-sm text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                  >
                    {line.id && !findProduct(rows, line.id) && (
                      <option value={line.id}>
                        {(editingBatch
                          ? parseBatchOutputs(editingBatch).find((o) => o.id === line.id)?.name
                          : undefined) || 'Produk telah dihapus'}{' '}
                        (Produk dihapus)
                      </option>
                    )}
                    {products.map((p) => (
                      <option key={p.ref_id} value={p.ref_id}>
                        {p.name}
                      </option>
                    ))}
                  </CustomSelect>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    aria-label="Jumlah output"
                    value={line.qty}
                    onChange={(e) =>
                      setBLines((prev) =>
                        prev.map((x) =>
                          x.key === line.key ? { ...x, qty: e.target.value } : x
                        )
                      )
                    }
                    className="min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-2.5 py-2 text-sm font-mono-num text-[#0f172a] focus:border-[#2563eb] focus:outline-none"
                  />
                  <MoneyInput
                    aria-label="Biaya dialokasikan dalam Rupiah"
                    value={line.cost}
                    onValueChange={(val) =>
                      setBLines((prev) =>
                        prev.map((x) => (x.key === line.key ? { ...x, cost: val } : x))
                      )
                    }
                  />
                  <button
                    type="button"
                    aria-label="Hapus hasil"
                    onClick={() =>
                      setBLines((prev) => prev.filter((x) => x.key !== line.key))
                    }
                    className="h-9 w-9 rounded-xl border border-[#e2e8f0] bg-white font-bold text-[#64748b] hover:bg-[#fdf2f8] hover:text-[#db2777]"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              disabled={!products.length}
              onClick={() => {
                if (!products.length) return;
                setBLines((prev) => [
                  ...prev,
                  {
                    key: crypto.randomUUID(),
                    id: products[0].ref_id,
                    qty: '1',
                    cost: 'Rp 0',
                  },
                ]);
              }}
              className="mt-2 rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0f172a] hover:border-[#bfdbfe] hover:bg-[#eff6ff] disabled:opacity-50"
            >
              + Tambah produk hasil
            </button>
            <p
              aria-live="polite"
              className={`mt-2 text-xs ${
                batchAllocated > batchTotalCost ? 'font-bold text-[#dc2626]' : 'text-[#64748b]'
              }`}
            >
              Dialokasikan {money(batchAllocated)} dari {money(batchTotalCost)} · Selisih{' '}
              {money(batchTotalCost - batchAllocated)}
              {batchAllocated > batchTotalCost ? ' — melebihi biaya batch!' : ''}
            </p>
          </div>
          <div className="sm:col-span-2 mt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingBatch(null);
                setBatchModalOpen(false);
              }}
              className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#ec4899] px-4 py-2 text-xs font-semibold text-white hover:bg-[#db2777] disabled:opacity-50"
            >
              {busy
                ? 'Menyimpan...'
                : editingBatch
                ? 'Simpan Perubahan Batch'
                : 'Simpan Batch'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Hapus Produk */}
      <Modal
        open={Boolean(deleteTarget)}
        title="Hapus produk?"
        disableClose={busy || verifyingDelete}
        onClose={() => {
          setDeleteReason('');
          setDeletePassword('');
          setDeleteGoogleVerified(false);
          setDeleteAuthError('');
          setDeleteTarget(null);
        }}
      >
        {deleteTarget && (() => {
          const stats = getProductDeleteSummary(deleteTarget);
          const baseUnit =
            stats.uom.deductionPerSale !== 1 ? stats.uom.stockUnit : stats.uom.sellUnit;
          return (
            <div className="space-y-3.5 text-sm text-[#0f172a]">
              <p className="text-sm text-[#334155]">
                Hapus <strong className="text-[#0f172a]">{deleteTarget.name}</strong> dari daftar
                produk aktif &amp; kasir?
              </p>

              <div className="space-y-1.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748b]">Stok Awal</span>
                  <strong className="font-mono-num text-[#0f172a]">
                    {units(deleteTarget.stock)} {baseUnit}
                  </strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748b]">Riwayat Restok</span>
                  <strong className="font-mono-num text-[#0f172a]">
                    {stats.restockCount > 0
                      ? `${stats.restockCount}× (+${units(stats.restockQty)} ${baseUnit} · ${money(
                          stats.restockAmount
                        )})`
                      : 'Belum pernah restok'}
                  </strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748b]">Total Terjual</span>
                  <strong className="font-mono-num text-[#0f172a]">
                    {units(stats.soldQty)} {stats.uom.sellUnit}
                  </strong>
                </div>
                <div className="flex justify-between gap-2 border-t border-[#e2e8f0] pt-1.5">
                  <span className="text-[#64748b]">Sisa Stok Saat Ini</span>
                  <strong className="font-mono-num text-[#b45309]">
                    {units(stats.remainingStock)} {baseUnit}
                  </strong>
                </div>
              </div>

              <div className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] p-3 text-xs leading-relaxed text-[#1e3a8a]">
                Produk tetap bisa dihapus meski sudah pernah direstok atau terjual. Saldo kas,
                hutang supplier, riwayat restok, dan laporan penjualan lama tetap aman &amp; akurat,
                serta produk ini akan otomatis tercatat di{' '}
                <strong>Catatan Produk Dihapus</strong>.
              </div>

              <div>
                <label
                  htmlFor="delete-product-reason"
                  className="mb-1.5 block text-xs font-semibold text-[#334155]"
                >
                  Alasan / catatan penghapusan (opsional)
                </label>
                <input
                  id="delete-product-reason"
                  maxLength={190}
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  disabled={busy || verifyingDelete}
                  placeholder="Contoh: Produk sudah tidak dijual / ganti kemasan baru"
                  className="w-full min-h-[40px] rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] placeholder:text-[#94a3b8] focus:border-[#2563eb] focus:outline-none"
                />
              </div>

              <DeleteAuthSection
                requiresPassword={productDeleteRequiresPassword}
                accountEmail={accountEmail}
                hasPasswordProvider={hasPasswordProvider}
                password={deletePassword}
                onPasswordChange={(val) => {
                  setDeletePassword(val);
                  setDeleteAuthError('');
                }}
                googleVerified={deleteGoogleVerified}
                onVerifyGoogleClick={handleVerifyProductDeleteGoogle}
                verifying={verifyingDelete}
                disabled={busy}
                authError={deleteAuthError}
                itemLabel="produk"
              />

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={busy || verifyingDelete}
                  onClick={() => {
                    setDeleteReason('');
                    setDeletePassword('');
                    setDeleteGoogleVerified(false);
                    setDeleteAuthError('');
                    setDeleteTarget(null);
                  }}
                  className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={
                    busy ||
                    verifyingDelete ||
                    (productDeleteRequiresPassword &&
                      (hasPasswordProvider ? !deletePassword : !deleteGoogleVerified))
                  }
                  onClick={confirmProductDelete}
                  className="rounded-xl bg-[#dc2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#b91c1c] disabled:opacity-50"
                >
                  {verifyingDelete ? 'Memverifikasi...' : busy ? 'Menghapus...' : 'Ya, Hapus & Catat'}
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Modal Hapus Catatan Produk Dihapus */}
      <Modal
        open={Boolean(deletedLogTarget)}
        title="Hapus Catatan Produk Dihapus?"
        disableClose={busy || verifyingDeletedLog}
        onClose={() => {
          setDeletedLogPassword('');
          setDeletedLogGoogleVerified(false);
          setDeletedLogAuthError('');
          setDeletedLogTarget(null);
        }}
      >
        {deletedLogTarget && (
          <div className="space-y-3.5 text-sm text-[#0f172a]">
            <p className="text-sm text-[#334155]">
              Hapus arsip catatan penghapusan untuk{' '}
              <strong className="text-[#0f172a]">{deletedLogTarget.name}</strong>?
            </p>
            <div className="rounded-xl border border-[#fef3c7] bg-[#fffbeb] p-3 text-xs leading-relaxed text-[#92400e]">
              Menghapus arsip ini hanya menghilangkan log tampilan dari daftar Catatan Produk
              Dihapus. Jika produk sebelumnya memiliki stok awal bernilai kas, pastikan Anda tidak
              membutuhkan catatan stok awal produk ini di pembukuan.
            </div>

            <DeleteAuthSection
              requiresPassword={deletedLogRequiresPassword}
              accountEmail={accountEmail}
              hasPasswordProvider={hasPasswordProvider}
              password={deletedLogPassword}
              onPasswordChange={(val) => {
                setDeletedLogPassword(val);
                setDeletedLogAuthError('');
              }}
              googleVerified={deletedLogGoogleVerified}
              onVerifyGoogleClick={handleVerifyDeletedLogGoogle}
              verifying={verifyingDeletedLog}
              disabled={busy}
              authError={deletedLogAuthError}
              itemLabel="catatan produk dihapus"
            />

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={busy || verifyingDeletedLog}
                onClick={() => {
                  setDeletedLogPassword('');
                  setDeletedLogGoogleVerified(false);
                  setDeletedLogAuthError('');
                  setDeletedLogTarget(null);
                }}
                className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={
                  busy ||
                  verifyingDeletedLog ||
                  (deletedLogRequiresPassword &&
                    (hasPasswordProvider ? !deletedLogPassword : !deletedLogGoogleVerified))
                }
                onClick={confirmDeletedLogDelete}
                className="rounded-xl bg-[#dc2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#b91c1c] disabled:opacity-50"
              >
                {verifyingDeletedLog ? 'Memverifikasi...' : busy ? 'Menghapus...' : 'Ya, Hapus Catatan'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Hapus Riwayat Produksi / Batch */}
      <Modal
        open={Boolean(batchDeleteTarget)}
        title="Hapus Riwayat Produksi / Batch?"
        disableClose={deletingBatch || verifyingBatchDelete}
        onClose={() => {
          setBatchDeletePassword('');
          setBatchDeleteGoogleVerified(false);
          setBatchDeleteAuthError('');
          setBatchDeleteTarget(null);
        }}
      >
        {batchDeleteTarget && (() => {
          const outputs = parseBatchOutputs(batchDeleteTarget);
          const hasSoldImpact = outputs.some((out) => {
            const prod = findProduct(rows, out.id);
            return prod ? stockLeft(rows, prod) < Number(out.qty) : false;
          });
          return (
            <div className="space-y-3.5 text-sm text-[#0f172a]">
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3.5 text-[#991b1b]"
              >
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#dc2626]" />
                <div className="space-y-1 text-xs leading-relaxed">
                  <p className="font-extrabold text-[#b91c1c]">
                    Yakin ingin menghapus produksi batch {batchDeleteTarget.name}?
                  </p>
                  <p>
                    Catatan produksi, biaya bahan baku, stok output produk hasil batch, serta
                    catatan hutang tempo terkait (jika ada) akan dihapus/dikoreksi secara permanen.
                  </p>
                  {hasSoldImpact && (
                    <p className="font-bold text-[#dc2626]">
                      Perhatian: Sebagian stok hasil batch ini sudah berkurang karena penjualan.
                      Menghapus batch akan mengurangi total stok produk terkait.
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748b]">Tanggal Produksi</span>
                  <strong className="text-[#0f172a]">{fmtDate(batchDeleteTarget.date)}</strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748b]">Total Biaya Bahan Baku</span>
                  <strong className="font-mono-num text-[#dc2626]">
                    {money(batchDeleteTarget.amount)}
                  </strong>
                </div>
                <div className="border-t border-[#e2e8f0] pt-1.5 text-[#334155]">
                  <span className="text-[#64748b]">Output: </span>
                  {outputs
                    .map(
                      (x) =>
                        `${findProduct(rows, x.id)?.name || x.name} (${units(x.qty)} unit)`
                    )
                    .join(', ')}
                </div>
              </div>

              <DeleteAuthSection
                requiresPassword={batchDeleteRequiresPassword}
                accountEmail={accountEmail}
                hasPasswordProvider={hasPasswordProvider}
                password={batchDeletePassword}
                onPasswordChange={(val) => {
                  setBatchDeletePassword(val);
                  setBatchDeleteAuthError('');
                }}
                googleVerified={batchDeleteGoogleVerified}
                onVerifyGoogleClick={handleVerifyBatchDeleteGoogle}
                verifying={verifyingBatchDelete}
                disabled={deletingBatch}
                authError={batchDeleteAuthError}
                itemLabel="riwayat produksi / batch"
              />

              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={deletingBatch || verifyingBatchDelete}
                  onClick={() => {
                    setBatchDeletePassword('');
                    setBatchDeleteGoogleVerified(false);
                    setBatchDeleteAuthError('');
                    setBatchDeleteTarget(null);
                  }}
                  className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={
                    deletingBatch ||
                    verifyingBatchDelete ||
                    busy ||
                    (batchDeleteRequiresPassword &&
                      (hasPasswordProvider
                        ? !batchDeletePassword
                        : !batchDeleteGoogleVerified))
                  }
                  onClick={confirmBatchDelete}
                  className="rounded-xl bg-[#dc2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#b91c1c] disabled:opacity-50"
                >
                  {verifyingBatchDelete
                    ? 'Memverifikasi...'
                    : deletingBatch
                    ? 'Menghapus...'
                    : 'Ya, Hapus Batch'}
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>
    </section>
  );
}
