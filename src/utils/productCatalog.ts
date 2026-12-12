export interface CategoryUomPreset {
  value: string;
  label: string;
  group:
    | 'Makanan & Minuman (F&B)'
    | 'Retail & Kebutuhan Harian'
    | 'Digital, Kemasan & Jasa';
  examples: string;
  sellUnits: string[];
  stockUnits: string[];
  defaultSellUnit: string;
  defaultStockUnit: string;
  defaultConversionRatio: number;
  defaultDeductionPerSale: number;
  conversionHint?: string;
}

export const CATEGORY_UOM_PRESETS: CategoryUomPreset[] = [
  // 1. Makanan & Minuman (F&B)
  {
    value: 'Makanan',
    label: 'Makanan',
    group: 'Makanan & Minuman (F&B)',
    examples: 'Nasi goreng, ayam bakar, mie, menu utama',
    sellUnits: ['Porsi', 'Box', 'Pax', 'Piring', 'Pcs'],
    stockUnits: ['Porsi', 'Box', 'Gram (gr)', 'Kg', 'Potong'],
    defaultSellUnit: 'Porsi',
    defaultStockUnit: 'Porsi',
    defaultConversionRatio: 1,
    defaultDeductionPerSale: 1,
  },
  {
    value: 'Minuman',
    label: 'Minuman',
    group: 'Makanan & Minuman (F&B)',
    examples: 'Kopi, teh, jus, minuman dingin/panas',
    sellUnits: ['Cup', 'Gelas', 'Botol', 'Kaleng', 'Pitcher'],
    stockUnits: ['Cup', 'Botol', 'Dus', 'Gram (gr)', 'Liter (L)', 'Mililiter (ml)'],
    defaultSellUnit: 'Cup',
    defaultStockUnit: 'Cup',
    defaultConversionRatio: 1,
    defaultDeductionPerSale: 1,
    conversionHint: 'Opsional: 1 Kg bahan = 1.000 gr, lalu atur takaran per Cup (misal 18 gr).',
  },
  {
    value: 'Snack & Kue',
    label: 'Snack & Kue',
    group: 'Makanan & Minuman (F&B)',
    examples: 'Kentang goreng, dimsum, roti, gorengan',
    sellUnits: ['Pcs', 'Porsi', 'Biji', 'Pack', 'Box'],
    stockUnits: ['Pcs', 'Pack', 'Bungkus', 'Loyang', 'Box'],
    defaultSellUnit: 'Pcs',
    defaultStockUnit: 'Pcs',
    defaultConversionRatio: 1,
    defaultDeductionPerSale: 1,
  },
  {
    value: 'Dessert & Es Krim',
    label: 'Dessert & Es Krim',
    group: 'Makanan & Minuman (F&B)',
    examples: 'Gelato, puding, kue potong',
    sellUnits: ['Cup', 'Scoop', 'Slice', 'Jar'],
    stockUnits: ['Cup', 'Tub', 'Loyang', 'Box'],
    defaultSellUnit: 'Cup',
    defaultStockUnit: 'Cup',
    defaultConversionRatio: 1,
    defaultDeductionPerSale: 1,
  },
  {
    value: 'Topping & Tambahan',
    label: 'Topping & Tambahan',
    group: 'Makanan & Minuman (F&B)',
    examples: 'Ekstra keju, boba, telur, sambal',
    sellUnits: ['Porsi', 'Sendok', 'Slice', 'Butir'],
    stockUnits: ['Porsi', 'Pack', 'Papan/Tray', 'Gram (gr)'],
    defaultSellUnit: 'Porsi',
    defaultStockUnit: 'Porsi',
    defaultConversionRatio: 1,
    defaultDeductionPerSale: 1,
  },
  {
    value: 'Paket & Combo',
    label: 'Paket & Combo',
    group: 'Makanan & Minuman (F&B)',
    examples: 'Paket berdua, paket keluarga, promo combo',
    sellUnits: ['Paket', 'Set', 'Bundle'],
    stockUnits: ['Paket', 'Set', 'Bundle'],
    defaultSellUnit: 'Paket',
    defaultStockUnit: 'Paket',
    defaultConversionRatio: 1,
    defaultDeductionPerSale: 1,
  },

  // 2. Retail & Kebutuhan Harian
  {
    value: 'Sembako & Bahan Pokok',
    label: 'Sembako & Bahan Pokok',
    group: 'Retail & Kebutuhan Harian',
    examples: 'Beras, gula, minyak goreng, telur',
    sellUnits: ['Kg', 'Liter', 'Butir', 'Ons', 'Pcs'],
    stockUnits: ['Kg', 'Karung', 'Jerigen', 'Ikat/Tray', 'Dus'],
    defaultSellUnit: 'Kg',
    defaultStockUnit: 'Kg',
    defaultConversionRatio: 1,
    defaultDeductionPerSale: 1,
    conversionHint: 'Contoh grosir: 1 Karung = 25 Kg atau 50 Kg.',
  },
  {
    value: 'Makanan & Minuman Kemasan',
    label: 'Makanan & Minuman Kemasan',
    group: 'Retail & Kebutuhan Harian',
    examples: 'Mie instan, air mineral, susu UHT, kopi sachet, keripik',
    sellUnits: ['Pcs', 'Bungkus', 'Botol', 'Kaleng', 'Sachet', 'Kotak'],
    stockUnits: ['Pcs', 'Dus', 'Karton', 'Renceng', 'Bal', 'Lusin'],
    defaultSellUnit: 'Pcs',
    defaultStockUnit: 'Pcs',
    defaultConversionRatio: 1,
    defaultDeductionPerSale: 1,
    conversionHint: 'Contoh grosir: 1 Dus Mie = 40 Pcs, 1 Renceng Kopi = 10 Sachet.',
  },
  {
    value: 'Bumbu & Bahan Masak',
    label: 'Bumbu & Bahan Masak',
    group: 'Retail & Kebutuhan Harian',
    examples: 'Kecap, saus, garam, tepung, kaldu bubuk',
    sellUnits: ['Pcs', 'Botol', 'Pouch', 'Sachet'],
    stockUnits: ['Pcs', 'Dus', 'Renteng', 'Pack'],
    defaultSellUnit: 'Pcs',
    defaultStockUnit: 'Pcs',
    defaultConversionRatio: 1,
    defaultDeductionPerSale: 1,
  },
  {
    value: 'Kebutuhan Rumah Tangga',
    label: 'Kebutuhan Rumah Tangga',
    group: 'Retail & Kebutuhan Harian',
    examples: 'Deterjen, sabun cuci, tisu, gas LPG, obat nyamuk',
    sellUnits: ['Pcs', 'Pouch', 'Tabung', 'Kotak', 'Pack'],
    stockUnits: ['Pcs', 'Karton', 'Lusin', 'Bal'],
    defaultSellUnit: 'Pcs',
    defaultStockUnit: 'Pcs',
    defaultConversionRatio: 1,
    defaultDeductionPerSale: 1,
  },
  {
    value: 'Perawatan Diri & Kesehatan',
    label: 'Perawatan Diri & Kesehatan',
    group: 'Retail & Kebutuhan Harian',
    examples: 'Sabun, sampo, pasta gigi, popok, P3K',
    sellUnits: ['Pcs', 'Botol', 'Tube', 'Pack', 'Box'],
    stockUnits: ['Pcs', 'Lusin', 'Karton', 'Bal'],
    defaultSellUnit: 'Pcs',
    defaultStockUnit: 'Pcs',
    defaultConversionRatio: 1,
    defaultDeductionPerSale: 1,
  },
  {
    value: 'Fashion & Aksesoris',
    label: 'Fashion & Aksesoris',
    group: 'Retail & Kebutuhan Harian',
    examples: 'Pakaian, hijab, tas, sepatu, aksesoris',
    sellUnits: ['Pcs', 'Pasang', 'Set'],
    stockUnits: ['Pcs', 'Lusin', 'Kodi', 'Pack'],
    defaultSellUnit: 'Pcs',
    defaultStockUnit: 'Pcs',
    defaultConversionRatio: 1,
    defaultDeductionPerSale: 1,
  },
  {
    value: 'Elektronik & Aksesoris',
    label: 'Elektronik & Aksesoris',
    group: 'Retail & Kebutuhan Harian',
    examples: 'Charger, kabel data, baterai, lampu LED',
    sellUnits: ['Pcs', 'Unit', 'Set'],
    stockUnits: ['Pcs', 'Box', 'Karton'],
    defaultSellUnit: 'Pcs',
    defaultStockUnit: 'Pcs',
    defaultConversionRatio: 1,
    defaultDeductionPerSale: 1,
  },
  {
    value: 'Alat Tulis & Kantor (ATK)',
    label: 'Alat Tulis & Kantor (ATK)',
    group: 'Retail & Kebutuhan Harian',
    examples: 'Buku, pulpen, kertas A4, map, lakban',
    sellUnits: ['Pcs', 'Pack', 'Rim', 'Roll', 'Box'],
    stockUnits: ['Pcs', 'Pack', 'Lusin', 'Dus'],
    defaultSellUnit: 'Pcs',
    defaultStockUnit: 'Pcs',
    defaultConversionRatio: 1,
    defaultDeductionPerSale: 1,
  },

  // 3. Digital, Kemasan & Jasa
  {
    value: 'Produk Digital / PPOB',
    label: 'Produk Digital / PPOB',
    group: 'Digital, Kemasan & Jasa',
    examples: 'Pulsa, paket data, token listrik, top-up',
    sellUnits: ['Transaksi', 'Unit', 'Nominal'],
    stockUnits: ['Transaksi', 'Saldo Deposit (Rp)'],
    defaultSellUnit: 'Transaksi',
    defaultStockUnit: 'Transaksi',
    defaultConversionRatio: 1,
    defaultDeductionPerSale: 1,
  },
  {
    value: 'Kemasan (Packaging)',
    label: 'Kemasan (Packaging)',
    group: 'Digital, Kemasan & Jasa',
    examples: 'Plastik, cup, box kemasan, kertas bungkus',
    sellUnits: ['Pcs', 'Lembar', 'Roll', 'Pack'],
    stockUnits: ['Pcs', 'Pack', 'Roll', 'Dus'],
    defaultSellUnit: 'Pcs',
    defaultStockUnit: 'Pcs',
    defaultConversionRatio: 1,
    defaultDeductionPerSale: 1,
  },
  {
    value: 'Jasa & Layanan',
    label: 'Jasa & Layanan',
    group: 'Digital, Kemasan & Jasa',
    examples: 'Ongkir, jasa laundry, servis, sewa tempat',
    sellUnits: ['Kali', 'Kg', 'Jam', 'Trip'],
    stockUnits: ['Kali', 'Kg', 'Jam', 'Trip'],
    defaultSellUnit: 'Kali',
    defaultStockUnit: 'Kali',
    defaultConversionRatio: 1,
    defaultDeductionPerSale: 1,
  },
];

export const CATEGORY_GROUPS = [
  'Makanan & Minuman (F&B)',
  'Retail & Kebutuhan Harian',
  'Digital, Kemasan & Jasa',
] as const;

export const ALL_COMMON_UNITS = [
  'Pcs',
  'Unit',
  'Porsi',
  'Cup',
  'Gelas',
  'Botol',
  'Kaleng',
  'Bungkus',
  'Sachet',
  'Pack',
  'Box',
  'Kotak',
  'Paket',
  'Set',
  'Pasang',
  'Kg',
  'Gram (gr)',
  'Ons',
  'Liter',
  'Mililiter (ml)',
  'Dus',
  'Karton',
  'Renceng',
  'Renteng',
  'Lusin',
  'Kodi',
  'Bal',
  'Karung',
  'Jerigen',
  'Ikat/Tray',
  'Papan/Tray',
  'Tub',
  'Loyang',
  'Lembar',
  'Roll',
  'Rim',
  'Tabung',
  'Pouch',
  'Tube',
  'Transaksi',
  'Saldo Deposit (Rp)',
  'Kali',
  'Jam',
  'Trip',
];

const LEGACY_CATEGORY_MAP: Record<string, string> = {
  'makanan berat': 'Makanan',
  'makanan ringan (snack)': 'Snack & Kue',
  'minuman kopi & non-kopi': 'Minuman',
  'minuman kemasan': 'Makanan & Minuman Kemasan',
  'minuman kemasan (f&b)': 'Makanan & Minuman Kemasan',
  'minuman kemasan (retail)': 'Makanan & Minuman Kemasan',
  'add-on / topping': 'Topping & Tambahan',
  'paket hemat / promo': 'Paket & Combo',
  'bahan pokok (sembako)': 'Sembako & Bahan Pokok',
  'makanan kemasan & snack': 'Makanan & Minuman Kemasan',
  'bumbu dapur': 'Bumbu & Bahan Masak',
  'perawatan tubuh': 'Perawatan Diri & Kesehatan',
  'ibu & bayi': 'Perawatan Diri & Kesehatan',
  'jasa / layanan': 'Jasa & Layanan',
};

export function findCategoryPreset(category: string): CategoryUomPreset | undefined {
  const norm = category.trim().toLowerCase();
  if (!norm) return undefined;
  const direct = CATEGORY_UOM_PRESETS.find((c) => c.value.toLowerCase() === norm);
  if (direct) return direct;
  const mapped = LEGACY_CATEGORY_MAP[norm];
  if (mapped) {
    return CATEGORY_UOM_PRESETS.find((c) => c.value === mapped);
  }
  return undefined;
}
