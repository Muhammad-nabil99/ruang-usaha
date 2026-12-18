export interface CashflowMonth {
  month: string;
  inflow: number; // in millions IDR
  outflow: number; // in millions IDR
}

export interface BranchDataset {
  id: 'all' | 'retail' | 'agency';
  label: string;
  baseBalance: number; // in IDR
  monthlyGrowth: string;
  projectionNote: string;
  sixMonths: CashflowMonth[];
  quarter: CashflowMonth[];
  recentEntries: {
    id: string;
    title: string;
    category: string;
    amount: number;
    type: 'in' | 'out';
    date: string;
  }[];
}

export const DASHBOARD_DATASETS: Record<BranchDataset['id'], BranchDataset> = {
  all: {
    id: 'all',
    label: 'Semua Cabang',
    baseBalance: 248650000,
    monthlyGrowth: '+14,2%',
    projectionNote: 'Proyeksi surplus +Rp 46,8 jt bulan depan',
    sixMonths: [
      { month: 'Jul', inflow: 112, outflow: 78 },
      { month: 'Agu', inflow: 126, outflow: 84 },
      { month: 'Sep', inflow: 118, outflow: 89 },
      { month: 'Okt', inflow: 142, outflow: 93 },
      { month: 'Nov', inflow: 158, outflow: 102 },
      { month: 'Des', inflow: 174, outflow: 116 },
    ],
    quarter: [
      { month: 'Okt', inflow: 142, outflow: 93 },
      { month: 'Nov', inflow: 158, outflow: 102 },
      { month: 'Des', inflow: 174, outflow: 116 },
    ],
    recentEntries: [
      {
        id: 'tx-1',
        title: 'Pelunasan Invoice #SF-208',
        category: 'Penjualan B2B',
        amount: 24500000,
        type: 'in',
        date: 'Hari ini, 10:15',
      },
      {
        id: 'tx-2',
        title: 'Restok Bahan Baku Gudang',
        category: 'HPP & Inventori',
        amount: 9200000,
        type: 'out',
        date: 'Hari ini, 09:02',
      },
    ],
  },
  retail: {
    id: 'retail',
    label: 'Kopi & Ritel',
    baseBalance: 132400000,
    monthlyGrowth: '+11,8%',
    projectionNote: 'Stok bahan aman, arus kas ritel sehat',
    sixMonths: [
      { month: 'Jul', inflow: 68, outflow: 49 },
      { month: 'Agu', inflow: 74, outflow: 51 },
      { month: 'Sep', inflow: 71, outflow: 54 },
      { month: 'Okt', inflow: 82, outflow: 57 },
      { month: 'Nov', inflow: 91, outflow: 61 },
      { month: 'Des', inflow: 102, outflow: 68 },
    ],
    quarter: [
      { month: 'Okt', inflow: 82, outflow: 57 },
      { month: 'Nov', inflow: 91, outflow: 61 },
      { month: 'Des', inflow: 102, outflow: 68 },
    ],
    recentEntries: [
      {
        id: 'tx-r1',
        title: 'Rekap QRIS & Tunai Outlet Pusat',
        category: 'Penjualan Harian',
        amount: 8750000,
        type: 'in',
        date: 'Hari ini, 11:20',
      },
      {
        id: 'tx-r2',
        title: 'Tagihan Listrik & Sewa Mesin',
        category: 'Operasional Outlet',
        amount: 3400000,
        type: 'out',
        date: 'Kemarin, 16:40',
      },
    ],
  },
  agency: {
    id: 'agency',
    label: 'Agensi Digital',
    baseBalance: 116250000,
    monthlyGrowth: '+17,6%',
    projectionNote: '3 retainer aktif jatuh tempo pekan depan',
    sixMonths: [
      { month: 'Jul', inflow: 44, outflow: 29 },
      { month: 'Agu', inflow: 52, outflow: 33 },
      { month: 'Sep', inflow: 47, outflow: 35 },
      { month: 'Okt', inflow: 60, outflow: 36 },
      { month: 'Nov', inflow: 67, outflow: 41 },
      { month: 'Des', inflow: 72, outflow: 48 },
    ],
    quarter: [
      { month: 'Okt', inflow: 60, outflow: 36 },
      { month: 'Nov', inflow: 67, outflow: 41 },
      { month: 'Des', inflow: 72, outflow: 48 },
    ],
    recentEntries: [
      {
        id: 'tx-a1',
        title: 'Retainer Kampanye Q4 — PT Loka',
        category: 'Jasa Kreatif',
        amount: 32000000,
        type: 'in',
        date: 'Hari ini, 09:45',
      },
      {
        id: 'tx-a2',
        title: 'Langganan Software & Cloud Tim',
        category: 'Software & Lisensi',
        amount: 4150000,
        type: 'out',
        date: 'Kemarin, 14:10',
      },
    ],
  },
};

export const NAV_LINKS = [
  { label: 'Tentang', href: '#tentang' },
  { label: 'Fitur Utama', href: '#fitur' },
  { label: 'Paket Harga', href: '#harga' },
  { label: 'Testimoni', href: '#testimoni' },
  { label: 'FAQ', href: '#faq' },
];

export const PARTNER_BRANDS = [
  'Kopi Karsa',
  'RuangRitel ID',
  'BinaKarya Studio',
  'Nusantara Boga',
  'Loka Distribusi',
  'Arsa Craft',
];

export const SOCIAL_METRICS = [
  { value: 'Rp50M+', label: 'Arus Kas Tercatat' },
  { value: '99.9%', label: 'Uptime Sistem' },
  { value: '4.9/5', label: 'Rating Pengguna' },
];

export const OLD_WAY_POINTS = [
  {
    title: 'Catatan tercecer di nota & chat',
    detail: 'Bukti transfer ada di grup WhatsApp, struk belanja menumpuk di laci kasir.',
  },
  {
    title: 'Sering salah hitung selisih kas',
    detail: 'Rumus spreadsheet mudah tergeser saat diedit lebih dari satu orang.',
  },
  {
    title: 'Baru sadar rugi di akhir bulan',
    detail: 'Tanpa pantauan harian, kebocoran biaya operasional terlambat terdeteksi.',
  },
  {
    title: 'Rekap laporan makan waktu berhari-hari',
    detail: 'Pemilik usaha terpaksa lembur mencocokkan mutasi bank secara manual.',
  },
];

export const SCRIPTAFLOW_POINTS = [
  {
    title: 'Pencatatan terpusat dalam satu sistem',
    detail: 'Seluruh arus masuk dan keluar dari tunai, QRIS, hingga bank terekam rapi.',
  },
  {
    title: 'Kategorisasi pos pengeluaran otomatis',
    detail: 'Setiap transaksi langsung masuk ke pos HPP, operasional, atau pajak.',
  },
  {
    title: 'Laporan arus kas & neraca siap unduh kapan saja',
    detail: 'Laba rugi dan proyeksi saldo bersih selalu diperbarui secara real-time.',
  },
  {
    title: 'Kontrol anggaran & pengingat jatuh tempo',
    detail: 'Notifikasi otomatis sebelum tagihan supplier atau pos biaya melewati batas.',
  },
];

export interface PricingTier {
  id: 'plan' | 'pro' | 'premium';
  name: string;
  subtitle: string;
  badge?: string;
  target: string;
  monthlyPrice: number;
  yearlyPrice: number;
  workspaces: string;
  users: string;
  features: string[];
  ctaLabel: string;
  variant: 'starter' | 'popular' | 'enterprise';
}

export const PRICING_TIERS: PricingTier[] = [
  {
    id: 'plan',
    name: 'Plan',
    subtitle: 'Starter',
    target: 'Usaha rintisan & solo founder',
    monthlyPrice: 99000,
    yearlyPrice: 79000,
    workspaces: '1 Unit Bisnis',
    users: '1 Pengguna (Owner)',
    features: [
      'Pencatatan arus kas harian',
      'Laporan bulanan dasar',
      'Ekspor laporan ke PDF',
      'Kategorisasi transaksi standar',
    ],
    ctaLabel: 'Pilih Plan',
    variant: 'starter',
  },
  {
    id: 'pro',
    name: 'Pro',
    subtitle: 'Paling Populer',
    badge: 'Paling Populer',
    target: 'Bisnis berkembang & ritel/F&B',
    monthlyPrice: 249000,
    yearlyPrice: 199000,
    workspaces: 'Hingga 3 Unit Bisnis',
    users: 'Hingga 5 Pengguna (Role-based)',
    features: [
      'Semua fitur Plan',
      'Proyeksi cashflow otomatis',
      'Pengingat tagihan jatuh tempo',
      'Ekspor Excel & PDF 1-klik',
      'Multi-dompet & rekonsiliasi bank',
    ],
    ctaLabel: 'Coba Pro Gratis',
    variant: 'popular',
  },
  {
    id: 'premium',
    name: 'Premium',
    subtitle: 'Enterprise',
    target: 'Multi-cabang & perusahaan',
    monthlyPrice: 599000,
    yearlyPrice: 479000,
    workspaces: 'Tanpa Batas (Unlimited)',
    users: 'Tanpa Batas + Custom Role',
    features: [
      'Semua fitur Pro',
      'Konsolidasi laporan antar cabang',
      'Integrasi API & webhook akuntansi',
      'Prioritas support & onboarding khusus',
    ],
    ctaLabel: 'Hubungi Tim Kami',
    variant: 'enterprise',
  },
];

export interface TestimonialItem {
  id: string;
  quote: string;
  name: string;
  role: string;
  company: string;
  avatar: string;
  initials: string;
  resultTag: string;
}

export const TESTIMONIALS: TestimonialItem[] = [
  {
    id: 'testi-1',
    quote:
      'Dulu tiap akhir bulan pusing mencocokkan mutasi bank dan uang tunai. Sejak pakai Kura Flow-In, selisih kas langsung ketahuan di hari yang sama.',
    name: 'Budi Santoso',
    role: 'Pemilik & Founder',
    company: 'Kopi Karsa Roastery',
    avatar: '/src/assets/images/avatar_budi_santoso_1797412080546.jpg',
    initials: 'BS',
    resultTag: 'Rekap kas 4x lebih cepat',
  },
  {
    id: 'testi-2',
    quote:
      'Sebagai agensi dengan belasan proyek berjalan bersamaan, fitur proyeksi cashflow dan pengingat invoice membantu kami menjaga arus kas tetap positif setiap kuartal.',
    name: 'Nadia Kusuma',
    role: 'Managing Director',
    company: 'BinaKarya Creative Studio',
    avatar: '/src/assets/images/avatar_nadia_kusuma_1797412081466.jpg',
    initials: 'NK',
    resultTag: 'Piutang telat turun 62%',
  },
  {
    id: 'testi-3',
    quote:
      'Kami mengelola 4 gerai ritel sekaligus. Dengan hak akses berbasis peran, admin cabang hanya input harian sementara saya bisa memantau laporan konsolidasi dari mana saja.',
    name: 'Hendra Wijaya',
    role: 'Direktur Operasional',
    company: 'Studio Kencana Retail',
    avatar: '/src/assets/images/avatar_hendra_wijaya_1797412084672.jpg',
    initials: 'HW',
    resultTag: '4 cabang terpantau real-time',
  },
];

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-1',
    question: 'Apakah data keuangan bisnis saya aman?',
    answer:
      'Keamanan data adalah prioritas utama kami. Seluruh transaksi dan laporan dienkripsi menggunakan standar AES-256 saat tersimpan serta TLS 1.3 saat transit. Pencadangan otomatis dilakukan setiap hari di server terisolasi dengan kontrol akses ketat sehingga hanya akun berwenang di tim Anda yang dapat melihat data keuangan.',
  },
  {
    id: 'faq-2',
    question: 'Apakah saya harus paham akuntansi untuk memakai Kura Flow-In?',
    answer:
      'Tidak perlu. Kura Flow-In dirancang khusus untuk pemilik bisnis dan staf operasional tanpa latar belakang akuntansi. Anda cukup memilih kategori pemasukan atau pengeluaran dalam bahasa sehari-hari, lalu sistem otomatis menyusun jurnal, laporan Laba Rugi, Arus Kas, dan Neraca secara rapi.',
  },
  {
    id: 'faq-3',
    question: 'Bisakah saya upgrade atau downgrade paket kapan saja?',
    answer:
      'Bisa. Anda bebas menaikkan atau menurunkan paket langsung dari pengaturan akun Kura Flow-In tanpa penalti atau kehilangan riwayat data. Penyesuaian biaya akan dihitung secara prorata mengikuti sisa masa aktif langganan Anda.',
  },
  {
    id: 'faq-4',
    question: 'Apakah laporan bisa diunduh untuk keperluan pajak atau pengajuan modal?',
    answer:
      'Ya. Laporan Laba Rugi, Arus Kas, dan Neraca dapat diekspor ke format PDF siap cetak maupun Excel (.xlsx) yang terstruktur sesuai standar pelaporan keuangan UMKM dan perbankan di Indonesia, sehingga siap dilampirkan untuk pelaporan pajak maupun pengajuan pendanaan.',
  },
];

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}
