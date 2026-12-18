# Product Requirements Document (PRD) — Ruang Usaha

**Nama Produk:** Ruang Usaha — POS, Manajemen Persediaan & Pembukuan Usaha  
**Versi Dokumen:** 2.1 (Supabase Postgres + Offline-First PWA Architecture)  
**Mata Uang & Lokalisasi:** Rupiah Indonesia (`IDR` / `id-ID`)  
**Platform:** Progressive Web Application (PWA) — Desktop, Tablet Kasir & Mobile  

---

## 1. Ringkasan Eksekutif & Visi Produk

**Ruang Usaha** adalah aplikasi kasir (*Point of Sale*), manajemen stok multi-satuan (UOM) & produksi *batch*, pencatatan hutang-piutang, serta pembukuan keuangan berbasis kas (*cash-basis accounting*) yang dirancang khusus untuk pelaku UMKM di Indonesia.

Sistem menggunakan **Supabase (`@supabase/supabase-js`)** untuk autentikasi multi-pengguna, database PostgreSQL dengan **Row Level Security (RLS)** ketat per pemilik usaha, dan **Supabase Realtime** untuk sinkronisasi lintas perangkat, dipadukan dengan lapisan **Offline-First Cache (`localStorage` + `IndexedDB`)** serta antrean sinkronisasi otomatis (`OfflinePendingOp`) agar kasir tetap berjalan tanpa hambatan saat koneksi internet terputus.

### 1.1 Target Pengguna (Personas)
1. **Usaha Kuliner / F&B (Warung Makan, Kedai Kopi, Bakery, Katering):** Membutuhkan produksi *batch* bahan baku menjadi beberapa menu jadi, takaran pengurangan stok per porsi/cup, dan kasir cepat dengan cetak struk thermal 58mm/80mm.
2. **Retail & Warung Sembako / Kelontong:** Membutuhkan konversi satuan beli grosir ke satuan jual eceran (mis. beli `1 Dus = 40 Pcs` atau `1 Karung = 25 Kg`), pembelian stok *tempo* ke pemasok, dan pencatatan kasbon (*Hutang*) pelanggan beserta cicilannya.
3. **Usaha Jasa, Kemasan & Produk Digital (PPOB, Laundry, Servis):** Membutuhkan pencatatan transaksi jasa/deposit, biaya operasional harian, arus kas modal, dan rekapitulasi laba-rugi harian otomatis ke WhatsApp pemilik usaha setiap pukul **22:00**.
4. **Pengelola / Pembina UMKM (Super Admin):** Membutuhkan tampilan direktori lintas akun usaha untuk pembinaan, audit transaksi, dan rekapitulasi agregat.

---

## 2. Arsitektur Database Supabase & Ketahanan Offline-First

| Lapisan | Teknologi | Tabel / Kunci | Fungsi Bisnis |
| :--- | :--- | :--- | :--- |
| **Autentikasi & Sesi** | Supabase Auth (`src/lib/supabaseClient.js`) | `auth.users` (PKCE Flow) | Login Email/Password, verifikasi email, Google OAuth, dan JWT untuk RLS. |
| **Database Utama & RLS** | Supabase PostgreSQL | `public.profiles`, `public.records`, `public.wa_logs`, `public.admins` | Penyimpanan utama lintas perangkat dengan isolasi per `auth.uid()` dan trigger immutabilitas. |
| **Sinkronisasi Lintas Perangkat** | Supabase Realtime (`postgres_changes`) | Publikasi `supabase_realtime` (`records`, `wa_logs`) | Memperbarui layar Kasir, Stok, dan Laporan secara *live* di seluruh perangkat akun yang sama. |
| **Cache Offline & Antrean Sinkron** | `localStorage` + `IndexedDB` (`ruang_usaha_offline_db`) | `ru_offline_profile_<uid>`, `ru_offline_records_<uid>`, `ru_offline_queue_<uid>` | Hidrasi instan saat aplikasi dibuka offline dan sinkronisasi otomatis (`flushOfflineQueue`) ketika kembali online. |
| **Portabilitas & Arsip** | Ekspor / Impor JSON | Skema `ruang-usaha-v1` | Pencadangan mandiri dan pemulihan data sebelum reset buku. |

### 2.1 Batasan & Invarian Penyimpanan
- **Isolasi Multi-Akun (*Strict Local Tenant Isolation*):** Seluruh catatan bisnis dipartisi berdasarkan `uid` akun aktif. Akun A tidak pernah membaca atau memodifikasi catatan Akun B.
- **Kapasitas Buku Aktif:** Maksimal **999 catatan (`BusinessRecord`)** per ruang usaha untuk menjamin performa kalkulasi *real-time* yang instan di perangkat spesifikasi rendah.
- **Deduplikasi Pemulihan (Restore):** Impor JSON memeriksa kunci komposit `${ref_id}|${kind}`. Catatan yang sudah ada dilewati (*idempotent*), dan pemulihan ditolak jika `existingCount + newValidCount > 999`.
- **Sanitasi Media:** Logo usaha (maks. `240px`, target `<= 150 KB`) dan foto produk (maks. `200px`, target `<= 120 KB`) otomatis dikompresi di klien menggunakan HTML5 Canvas (`image/webp` dengan *fallback* `image/jpeg` / `image/png`) dan divalidasi terhadap pola `data:image/(png|jpeg|jpg|webp|gif);base64,...` atau `https://...` (maks. `200.000` karakter).

---

## 3. Autentikasi Lokal, Peran & Proteksi Tindakan Destruktif

### 3.1 Mode Masuk & Pendaftaran Akun Lokal
1. **Akun Email & Kata Sandi Lokal (`provider: 'password'`):**
   - Pendaftaran mewajibkan: **Nama Pemilik** (`<= 120` karakter), **Nama Usaha / Toko** (`<= 120` karakter), **Email** valid (unik di perangkat), **Kata Sandi** (`>= 6` karakter), dan **Nomor WhatsApp** opsional (`8–18` digit setelah normalisasi).
   - Kata sandi tidak pernah disimpan dalam teks polos: sistem membangkitkan `salt = crypto.randomUUID()` dan menyimpan `SHA-256(salt + ":" + password)`.
   - Jika nomor WhatsApp diisi valid saat pendaftaran (`>= 8` digit), fitur **Laporan Harian Otomatis 22:00** langsung aktif secara bawaan (`waDailyReportEnabled = true`).
2. **Masuk Cepat Ruang Kerja Lokal (`provider: 'local_quick'`):**
   - Tombol satu klik yang menyiapkan/membuka akun lokal bawaan (`uid: 'local-workspace-default'`, `email: 'lokal@ruangusaha.local'`) bagi pemilik usaha tunggal yang ingin langsung menggunakan kasir tanpa registrasi form.

### 3.2 Aturan Proteksi Hapus & Void Berdasarkan Waktu (*Temporal Destruction Guard*)
Untuk mencegah kecurangan kasir atau penghapusan riwayat buku hari-hari sebelumnya tanpa sepengetahuan pemilik:
- **Catatan Hari Ini (`isSameDayRecord(record.date) === true`):** Perbandingan menggunakan tanggal kalender lokal (`YYYY-MM-DD`). Catatan atau transaksi yang dibuat pada **hari yang sama** dapat langsung dihapus atau di-*void* tanpa meminta kata sandi akun.
- **Catatan Hari Sebelumnya (`isSameDayRecord(record.date) === false`):** Wajib melalui verifikasi ulang akun aktif (`DeleteAuthSection`):
  - Untuk akun `password`: wajib memasukkan kata sandi akun yang cocok dengan hash SHA-256 akun aktif.
  - Untuk akun `local_quick`: wajib menekan tombol konfirmasi persetujuan eksplisit akun lokal.
- **Reset Seluruh Data ke Nol (`DataPage`):** Selalu melalui alur **2 Langkah** + opsi salin cadangan JSON + centang persetujuan eksplisit + verifikasi kata sandi/akun aktif.

### 3.3 Peran Super Admin
- Akun dengan email `infodikbudsultra@gmail.com` secara otomatis berstatus **Super Admin**, dan dapat memberikan (`grantSuperAdminApi`) atau mencabut (`revokeSuperAdminApi`) hak `super_admin` kepada akun lokal lain.
- Super Admin memiliki akses halaman **Super Admin** untuk memantau direktori seluruh usaha di perangkat, metrik agregat lintas usaha, rincian semua jenis transaksi (kecuali catatan internal `sale_sequence`), serta ekspor laporan pengawasan.

---

## 4. Model Data Kanonik (*Unified Event-Ledger Schema*)

Seluruh transaksi, master produk, pergerakan stok, hutang, piutang, dan arus kas direpresentasikan sebagai entitas tunggal **`BusinessRecord`** dengan pembeda `kind` (*discriminator*). Pendekatan *event-ledger* ini memastikan saldo stok, HPP, nilai aset, hutang, piutang, dan kas selalu diturunkan secara deterministik dari riwayat catatan.

### 4.1 Struktur `BusinessRecord`
| Field | Tipe | Batas / Default | Deskripsi Penggunaan Lintas `kind` |
| :--- | :--- | :--- | :--- |
| `__backendId` | `string` | UUID / ID (`1–128` char) | ID unik penyimpanan catatan. |
| `kind` | `RecordKind` | Wajib (12 nilai valid) | Kategori entitas catatan (lihat Tabel 4.2). |
| `ref_id` | `string` | UUID (`1–128` char) | ID bisnis produk/transaksi, atau *foreign key* ke `product.ref_id`, `sale.ref_id`, atau `debt.ref_id`. |
| `name` | `string` | Maks. `200` karakter | Nama produk, nomor struk (`Transaksi - 01 - 12 - 2026`), kode batch, nama pelanggan/supplier, atau label biaya/modal. |
| `category` | `string` | Maks. `100` karakter | Kategori produk, metode bayar kasir (`Tunai`/`Transfer`/`QRIS`/`Hutang`), metode beli stok (`tunai`/`tempo`), atau arah koreksi (`tambah`/`kurang`). |
| `buy` | `number` | `>= 0` (IDR) | Harga beli / HPP per satuan dasar. |
| `sell` | `number` | `>= 0` (IDR) | Harga jual per satuan jual (`sellUnit`). |
| `stock` | `number` | Angka (`double`) | Stok awal (`product`), jumlah masuk (`restock`), atau delta bertanda `+/-` (`stock_adjustment`). |
| `amount` | `number` | `>= 0` (IDR / counter) | Nilai nominal Rupiah transaksi/biaya/modal/hutang, atau angka penghitung urut pada `sale_sequence`. |
| `paid` | `number` | `>= 0` (IDR) | Uang diterima saat checkout kasir (`Tunai` = nominal uang tunai pelanggan; `Hutang` = `0`; `Transfer`/`QRIS` = `total`). |
| `date` | `string` | ISO-8601 (`<= 64` char) | Waktu kejadian transaksi. |
| `due` | `string` | `YYYY-MM-DD` / kosong | Tanggal jatuh tempo piutang pelanggan (`sale` Hutang) atau hutang pemasok (`debt`, `restock`/`batch` tempo). |
| `detail` | `string` | Maks. `500` karakter | Nama pelanggan berhutang, nama supplier, catatan cicilan, atau alasan penghapusan/penyesuaian. |
| `payload` | `string` | JSON string | Metadata terstruktur spesifik per `kind` (lihat Tabel 4.2). |
| `voided` | `boolean` | `false` | Status pembatalan transaksi. **Invarian terminal:** jika `voided === true`, catatan terkunci permanen (tidak dapat di-*unvoid* atau diedit lagi). |

### 4.2 Matriks 12 Jenis Catatan (`RecordKind`)
| `kind` | Fungsi Bisnis | Relasi `ref_id` | Skema JSON `payload` |
| :--- | :--- | :--- | :--- |
| `product` | Master produk & stok awal | ID unik produk sendiri | `ProductUom & { imageUrl?: string }` |
| `restock` | Pembelian tambahan stok produk | `product.ref_id` | `RestockPayload` (`reference`, `before`, `after`, `oldBuy`, `newBuy`, `oldSell`, `newSell`, `stockUnit`, `inputQty`, `conversionRatio`, `note`) |
| `batch` | Produksi bahan baku ke `1..N` produk jadi | ID batch sendiri | `BatchOutput[]` (`[{ id: productRefId, name, qty, cost }]`) |
| `sale` | Transaksi penjualan kasir (POS) | ID transaksi sendiri | `SaleLine[]` (`[{ id: productRefId, name, qty, buy, sell, unit, deduction? }]`) |
| `sale_sequence` | Penghitung nomor struk bulanan (`YYYY-MM`) | ID counter sendiri | `""` (`name` = `YYYY-MM`, `amount` = nomor urut terakhir) |
| `customer_payment` | Pembayaran/cicilan piutang pelanggan | `sale.ref_id` | `""` (`name` = nama pelanggan, `category` = metode bayar, `amount` = nominal cicilan) |
| `payment` | Pembayaran/cicilan hutang ke supplier | `debt.ref_id` atau `__backendId` dari `restock`/`batch` tempo | `""` (`name` = nama supplier, `amount` = nominal bayar) |
| `debt` | Pencatatan hutang supplier manual | ID hutang sendiri | `""` (`name` = nama supplier, `amount` = pokok hutang, `due` = jatuh tempo) |
| `expense` | Pengeluaran biaya operasional usaha | ID pengeluaran sendiri | `""` (`name` = keterangan biaya, `category` = jenis biaya, `amount` = nominal) |
| `capital` | Suntikan modal masuk / kas awal | ID modal sendiri | `""` (`name` = sumber modal, `amount` = nominal) |
| `stock_adjustment` | Koreksi tambah/kurang stok (opname/rusak) | `product.ref_id` | `{ reference, before, after, note, stockUnit, mode: 'add' \| 'reduce' }` |
| `deleted_product` | Jejak audit & pengunci modal stok awal produk yang dihapus | `product.ref_id` yang dihapus | `DeletedProductMeta` (`initialStock`, `openingValue`, `restockCount`, `restockQty`, `restockAmount`, `adjustCount`, `adjustDelta`, `batchQty`, `soldQty`, `remainingStock`, `remainingValue`, `sellUnit`, `stockUnit`, `reason`, `imageUrl`) |

**Invarian Immutabilitas Update:** Operasi `updateRecordApi` melarang perubahan pada `kind` dan `ref_id`, serta menolak segala perubahan pada catatan yang sudah berstatus `voided: true`.

---

## 5. Logika Bisnis Katalog, Multi-Satuan (Dual-UOM) & Persediaan

### 5.1 Katalog Kategori & Preset Satuan (17 Kategori dalam 3 Kelompok Industri)
Sistem menyediakan 17 preset kategori beserta rekomendasi satuan jual (`sellUnits`), satuan stok/beli (`stockUnits`), dan pemetaan kompatibilitas nama kategori lama (`LEGACY_CATEGORY_MAP`):
1. **Makanan & Minuman (F&B):** `Makanan` (*Porsi*), `Minuman` (*Cup*), `Snack & Kue` (*Pcs*), `Dessert & Es Krim` (*Cup*), `Topping & Tambahan` (*Porsi*), `Paket & Combo` (*Paket*).
2. **Retail & Kebutuhan Harian:** `Sembako & Bahan Pokok` (*Kg*), `Makanan & Minuman Kemasan` (*Pcs*), `Bumbu & Bahan Masak` (*Pcs*), `Kebutuhan Rumah Tangga` (*Pcs*), `Perawatan Diri & Kesehatan` (*Pcs*), `Fashion & Aksesoris` (*Pcs*), `Elektronik & Aksesoris` (*Pcs*), `Alat Tulis & Kantor (ATK)` (*Pcs*).
3. **Digital, Kemasan & Jasa:** `Produk Digital / PPOB` (*Transaksi*), `Kemasan (Packaging)` (*Pcs*), `Jasa & Layanan` (*Kali*).
- Pengguna juga dapat memilih kategori kustom (`__custom__`) dengan satuan bebas.

### 5.2 Model Konversi Dual-UOM (`ProductUom`)
Setiap produk menyimpan konfigurasi satuan di `payload`:
- `sellUnit`: Satuan saat dijual di kasir (mis. `Pcs` atau `Cup`).
- `stockUnit`: Satuan penyimpanan dasar atau satuan beli grosir (mis. `Dus`, `Karung`, atau `Gram (gr)`).
- `conversionRatio` ($R > 0$, default `1`): Faktor konversi saat restok menggunakan satuan grosir (`1 stockUnit = R satuan dasar`). Contoh: `1 Dus = 40 Pcs` ($R = 40$).
- `deductionPerSale` ($D > 0$, default `1`): Jumlah satuan stok dasar yang berkurang setiap `1 sellUnit` terjual. Contoh: menjual `1 Cup` kopi mengurangi `18 Gram (gr)` biji kopi ($D = 18$).
- **Aturan Label Satuan Dasar (`baseUnit`):** Jika `deductionPerSale !== 1`, maka stok dihitung dalam `stockUnit`; jika `deductionPerSale === 1`, stok dihitung dalam `sellUnit`.

### 5.3 Rumus Perhitungan Stok Real-Time
Untuk setiap produk aktif $p$ dengan `productId = p.ref_id` (mengabaikan seluruh catatan yang `voided === true`):

1. **Unit dari Produksi Batch (`batchUnitsForProduct`):**
   $$\text{BatchQty}(p) = \sum_{b \in \text{Batch aktif}} \sum_{\substack{o \in \text{outputs}(b) \\ o.\text{id} = p.\text{ref\_id}}} o.\text{qty}$$

2. **Total Tambahan Stok Masuk (`restocksForProduct`):**
   $$\text{RestockQty}(p) = \sum_{\substack{r \in \text{Restock aktif} \\ r.\text{ref\_id} = p.\text{ref\_id}}} r.\text{stock} + \text{BatchQty}(p)$$

3. **Total Koreksi Stok (`stockAdjustmentsForProduct`):**
   $$\text{AdjustQty}(p) = \sum_{\substack{a \in \text{Adjustment aktif} \\ a.\text{ref\_id} = p.\text{ref\_id}}} a.\text{stock}$$
   *(Catatan: `a.stock` bernilai positif untuk penambahan dan negatif untuk pengurangan; sistem menolak pengurangan jika melebihi sisa stok saat ini).*

4. **Pengurangan Stok akibat Penjualan (`stockDeductedForProduct`):**
   Untuk setiap baris item penjualan $l$, $\text{deduct}(l) = l.\text{deduction}$ jika tersedia ($\ge 0$), atau $l.\text{qty}$ jika tidak ada konversi takaran:
   $$\text{DeductedQty}(p) = \sum_{s \in \text{Sale aktif}} \sum_{\substack{l \in \text{lines}(s) \\ l.\text{id} = p.\text{ref\_id}}} \text{deduct}(l)$$

5. **Sisa Stok Saat Ini (`stockLeft`):**
   $$\text{StockLeft}(p) = p.\text{stock} + \text{RestockQty}(p) + \text{AdjustQty}(p) - \text{DeductedQty}(p)$$
   - **Ambang Peringatan Stok Menipis (*Low Stock Alert*):** Produk ditandai menipis di Sidebar, Dashboard, dan Laporan WhatsApp apabila $\text{StockLeft}(p) < 5$.

### 5.4 Rumus Valuasi Persediaan & HPP Rata-Rata Tertimbang (*Moving Weighted Cost*)
1. **Akumulasi Biaya Perolehan Stok (`inventoryCost`):**
   $$\text{InvCost}(p) = (p.\text{stock} \times p.\text{buy}) + \sum_{r \in \text{Restock}(p)} r.\text{amount} + \sum_{a \in \text{Adjust}(p)} \text{adjCost}(a) + \sum_{b \in \text{Batch}} \sum_{o \in \text{outputs}(b, p)} o.\text{cost}$$
   di mana $\text{adjCost}(a) = a.\text{amount}$ jika diisi ($\neq 0$), atau $a.\text{stock} \times a.\text{buy}$.

2. **Nilai Sisa Persediaan Produk (`inventoryValue`):**
   $$\text{InvValue}(p) = \max\left(0,\; \text{InvCost}(p) - \sum_{s \in \text{Sale aktif}} \sum_{l \in \text{lines}(s, p)} (l.\text{qty} \times l.\text{buy})\right)$$

3. **HPP Aktual per Satuan Dasar (`currentUnitCost`):**
   $$\text{UnitCost}(p) = \begin{cases} \dfrac{\text{InvValue}(p)}{\text{StockLeft}(p)} & \text{jika } \text{StockLeft}(p) > 0 \\ p.\text{buy} & \text{jika } \text{StockLeft}(p) \le 0 \end{cases}$$

### 5.5 Penghapusan Produk & Pelestarian Jejak Modal Awal (`deleted_product`)
Saat produk dihapus oleh pengguna:
- Sistem tidak sekadar menghapus baris `product`, melainkan lebih dulu menulis catatan `deleted_product` yang membekukan `openingValue = p.stock * p.buy`, ringkasan total restok, penyesuaian, batch, jumlah terjual, dan nilai stok tersisa beserta alasan penghapusan.
- **Tujuan Akuntansi:** Karena pembelian stok awal (`p.stock * p.buy`) mengurangi Saldo Kas, catatan `deleted_product` menjaga agar pengeluaran kas historis tidak hilang (kas tidak melonjak palsu) setelah produk lama dihapus dari katalog kasir.

---

## 6. Logika Bisnis Restok & Produksi Batch

### 6.1 Restok Barang (`restock`)
- **Konversi Satuan Grosir:** Jika opsi satuan beli grosir aktif (`useBulkUnit && conversionRatio > 1`), maka:
  - `multiplier = conversionRatio`
  - `qtyDasar = inputQty * multiplier`
  - `hargaBeliPerDasar = hargaInputPerGrosir / multiplier` (jika kolom harga dikosongkan, memakai `p.buy` lama).
  - `amount = qtyDasar * hargaBeliPerDasar`.
- **Pembaruan Master Harga:** Jika pengguna mengisi harga beli baru atau mencentang pembaruan harga jual, master `product` otomatis diperbarui (`buy` dan/atau `sell`).
- **Metode Pembelian:**
  - `tunai`: Langsung mengurangi **Saldo Kas** (`cashStock`) dan tercatat di jurnal arus kas sebagai *Belanja stok*.
  - `tempo`: Wajib mengisi **Nama Pemasok** dan **Tanggal Jatuh Tempo (`due`)**. Tidak mengurangi kas saat restok, melainkan otomatis muncul sebagai **Hutang Supplier** di modul `Hutang Belanja` sampai dibayar menggunakan catatan `payment`.

### 6.2 Produksi Batch (`batch`)
Digunakan ketika satu pembelian bahan baku/produksi menghasilkan satu atau beberapa produk jadi sekaligus:
- **Validasi Input:**
  - Nomor batch (`BAT-<timestamp>` atau input manual) wajib unik di antara seluruh catatan `batch`.
  - Biaya bahan baku total (`cost > 0`) wajib positif.
  - Daftar output (`BatchOutput[]`) tidak boleh memuat produk duplikat dalam satu batch, setiap `qty` harus bilangan bulat positif ($\ge 1$), dan total alokasi biaya ke produk tidak boleh melebihi biaya batch:
    $$\sum_{o \in \text{outputs}} o.\text{cost} \le \text{batch.amount}$$
- **Sisa Biaya Bahan Baku Belum Teralokasi (`batchResidual`):**
  $$\text{BatchResidual}(b) = \max\left(0,\; b.\text{amount} - \sum_{o \in \text{outputs}(b)} o.\text{cost}\right)$$
  Nilai residu ini tetap diakui sebagai bagian dari **Nilai Persediaan / Aset (`asset`)** agar neraca tidak kehilangan selisih biaya bahan baku.
- **Aturan Proteksi Edit Batch:**
  1. Output suatu produk dalam batch **tidak boleh dikurangi** apabila pengurangan tersebut membuat `stockLeft` produk menjadi negatif (sebagian hasil batch sudah terjual).
  2. Jika batch `tempo` sudah memiliki cicilan pembayaran hutang supplier (`debtPaid > 0`), metode pembelian **tidak boleh diubah** ke `tunai`, dan biaya total batch tidak boleh diturunkan di bawah nominal cicilan yang sudah dibayarkan.

---

## 7. Logika Bisnis Kasir (POS), Penomoran Struk & Piutang Pelanggan

### 7.1 Penomoran Struk Bulanan Otomatis (`saleNumber` & `sale_sequence`)
- Setiap transaksi memiliki format nomor baku:
  $$\texttt{Transaksi - NN - MM - YYYY}$$
  Contoh: `Transaksi - 01 - 12 - 2026`.
- Saat checkout, `reserveSaleNumber` membaca catatan `sale_sequence` untuk bulan `YYYY-MM` serta nomor tertinggi transaksi pada bulan tersebut, mengambil `next = max(sequence.amount, highestSaleIdx) + 1`, lalu menyimpan pembaruan `sale_sequence`. Penomoran otomatis mulai kembali dari `01` setiap pergantian bulan.

### 7.2 Validasi Keranjang & Penguncian HPP Saat Checkout
- Setiap item di keranjang divalidasi ulang terhadap stok terkini tepat sebelum disimpan:
  $$\text{qty} \times \text{deductionPerSale} \le \text{StockLeft}(p)$$
- Setiap baris `SaleLine` membekukan HPP pada detik transaksi terjadi:
  $$\text{line.buy} = \text{currentUnitCost}(p) \times \text{deductionPerSale}$$
  Sehingga perubahan harga beli produk di masa depan tidak merusak perhitungan HPP dan laba kotor transaksi masa lalu.

### 7.3 Metode Pembayaran Kasir
1. **`Tunai`:** Wajib memasukkan uang diterima (`paid >= total`). Struk menampilkan `Kembalian = max(0, paid - total)`. Kas bertambah sebesar `total` penjualan (bukan nominal uang sebelum kembalian).
2. **`Transfer`:** Pembayaran lunas non-tunai (`paid = total`), langsung diakui sebagai kas/omzet masuk.
3. **`QRIS`:** Pembayaran lunas digital (`paid = total`), langsung diakui sebagai kas/omzet masuk.
4. **`Hutang` (Kasbon Pelanggan):**
   - Wajib mengisi **Nama Pelanggan (`detail`)** dan opsional **Jatuh Tempo (`due`)**.
   - Saat checkout, `paid = 0` dan **belum menambah Omzet Kas maupun Saldo Kas** sampai pelanggan membayar cicilan (`customer_payment`), namun **stok produk dan HPP tetap langsung tercatat**.

### 7.4 Siklus Piutang Pelanggan (`customer_payment`)
- **Total Terbayar (`customerPaid`):** $\min\left(\text{saleTotal}(s),\; \sum_{cp \in \text{Pay}(s)} cp.\text{amount}\right)$
- **Sisa Piutang (`customerRemaining`):** $\max\left(0,\; \text{saleTotal}(s) - \text{customerPaid}(s)\right)$
- **Status Transaksi (`customerStatus`):**
  - `VOID` jika `s.voided === true`.
  - `Lunas` jika metode bukan `Hutang`, atau metode `Hutang` dengan `customerRemaining < 0.005`.
  - `Sebagian` jika metode `Hutang`, belum lunas, dan `customerPaid > 0`.
  - `Belum Lunas` jika metode `Hutang` dan `customerPaid === 0`.
- **Validasi Input Cicilan:** Nominal pembayaran harus $> 0$ dan $\le \text{customerRemaining}$. Setiap cicilan menghasilkan **Bukti Pembayaran Hutang** yang dapat dicetak terpisah dan langsung menambah Omzet Kas & Saldo Kas pada tanggal pembayaran cicilan diterima.
- **Rekap Per Pelanggan (`customerGroupRows`):** Mengelompokkan seluruh piutang aktif berdasarkan nama pelanggan (`case-insensitive` lokal `id-ID`) beserta total nota, total hutang, total dibayar, sisa tagihan, dan kronologi cicilan.

### 7.5 Pembatalan Transaksi (*Void*)
- Menandai `sale.voided = true` secara otomatis:
  - Mengembalikan seluruh potongan stok produk ke `stockLeft`.
  - Mengeluarkan transaksi dari perhitungan Omzet, HPP, Laba, dan Piutang.
  - Tetap menampilkan baris transaksi berlabel `VOID` di Riwayat Transaksi demi transparansi audit.

---

## 8. Akuntansi Keuangan, Arus Kas & Hutang Supplier

### 8.1 Persamaan Akuntansi Utama (`calcMetrics`)
Ruang Usaha menerapkan **basis kas terintegrasi persediaan**:

1. **Omzet / Pendapatan Kas Terealisasi (`revenue`):**
   $$\text{Revenue} = \sum_{s \in \text{Sale aktif}} \begin{cases} \text{customerPaid}(s) & \text{jika } s.\text{category} = \text{'Hutang'} \\ \text{saleTotal}(s) & \text{selain itu} \end{cases}$$

2. **Harga Pokok Penjualan (`hpp`):**
   $$\text{HPP} = \sum_{s \in \text{Sale aktif}} \sum_{l \in \text{lines}(s)} (l.\text{qty} \times l.\text{buy})$$

3. **Biaya Operasional (`expense`):** $\sum_{e \in \text{Expense aktif}} e.\text{amount}$

4. **Laba Bersih (`profit`):**
   $$\text{Laba Kotor} = \text{Revenue} - \text{HPP}, \qquad \text{Laba Bersih} = \text{Revenue} - \text{HPP} - \text{Expense}$$

5. **Belanja Stok Awal (`openingStock`):**
   $$\text{OpeningStock} = \sum_{p \in \text{Product aktif}} (p.\text{stock} \times p.\text{buy}) + \sum_{\substack{d \in \text{DeletedProduct aktif} \\ d.\text{ref\_id} \notin \text{Product aktif}}} d.\text{openingValue}$$

6. **Belanja Restok & Batch Tunai (`cashStock`):**
   $$\text{CashStock} = \sum_{\substack{r \in \text{Restock aktif} \\ r.\text{category} = \text{'tunai'}}} r.\text{amount} + \sum_{\substack{b \in \text{Batch aktif} \\ b.\text{category} = \text{'tunai'}}} b.\text{amount}$$

7. **Pembayaran Hutang Supplier (`payments`):** $\sum_{pm \in \text{Payment aktif}} pm.\text{amount}$

8. **Modal Masuk (`capital`):** $\sum_{c \in \text{Capital aktif}} c.\text{amount}$

9. **Saldo Kas Aktual (`cash`):**
   $$\text{Cash} = \text{Capital} + \text{Revenue} - \text{Expense} - \text{CashStock} - \text{Payments} - \text{OpeningStock}$$

10. **Nilai Aset Persediaan (`asset`):**
    $$\text{Asset} = \sum_{p \in \text{Product aktif}} \text{InvValue}(p) + \sum_{b \in \text{Batch aktif}} \text{BatchResidual}(b)$$

11. **Total Sisa Piutang Pelanggan (`customerReceivable`):** $\sum_{s \in \text{Sale Hutang aktif}} \text{customerRemaining}(s)$

12. **Total Sisa Hutang Supplier (`debt`):** $\sum_{d \in \text{AllDebts}} \text{debtRemaining}(d)$

### 8.2 Hutang Belanja / Kewajiban Pemasok Terpadu (`allDebts`)
Daftar kewajiban hutang menggabungkan dua sumber secara otomatis:
1. **Hutang Manual (`kind === 'debt'`):** Dicatat langsung pada halaman Hutang Belanja.
2. **Pembelian Tempo (`kind === 'restock' | 'batch'` dengan `category === 'tempo'`):** Otomatis dikonversi menjadi item hutang dengan nama supplier dari `detail` dan referensi ID `r.__backendId || r.ref_id`.
- Pembayaran cicilan (`kind === 'payment'`, `ref_id = debt.ref_id`) mengurangi `debtRemaining = max(0, d.amount - debtPaid)` dan mengurangi **Saldo Kas**.
- Indikator pengingat jatuh tempo (`dueSoonCount`) di Sidebar menyala untuk hutang yang belum lunas dan melewati/mendekati tanggal jatuh tempo.

### 8.3 Jurnal Arus Kas (`financeEvents`)
Menggabungkan 8 aliran kas kronologis (terbaru di atas):
- **Arus Masuk (`+`):** `Modal masuk` (`capital`), `Penjualan` non-hutang (`sale`), `Pemasukan piutang` (`customer_payment`).
- **Arus Keluar (`-`):** `Operasional` (`expense`), `Belanja stok` stok awal (`product` & `deleted_product`), `Belanja stok` restok tunai (`restock`), `Belanja bahan baku` batch tunai (`batch`), `Bayar hutang` (`payment`).

---

## 9. Pelaporan, Ekspor Dokumen, Pencetakan Struk & WhatsApp Otomatis 22:00

### 9.1 Agregasi Periode (`inPeriod` & `periodStats`)
- Mendukung 4 mode periode laporan utama: **Harian (`day`)**, **Mingguan (`week`, Senin s/d Minggu ISO)**, **Bulanan (`month`, `YYYY-MM`)**, dan **Tahunan (`year`, `YYYY`)**, ditambah rentang tanggal bebas (`custom`) pada Riwayat Transaksi.
- Omzet periode (`periodStats.revenue`) menghitung penjualan non-hutang pada periode tersebut **ditambah** pembayaran cicilan piutang (`customer_payment`) yang diterima pada periode tersebut (walaupun nota penjualannya berasal dari periode sebelumnya).
- Mutasi stok per periode (`stockSnapshot`) menghitung secara presisi `{ initial, added, sales, current }` berdasarkan pergerakan sebelum `from` dan di dalam `[from, to]`.

### 9.2 Ekspor & Pencetakan Multi-Ukuran Kertas
1. **Spreadsheet Excel XML (`.xls`):** Menghasilkan workbook multi-sheet (`Ringkasan`, `Transaksi`, `Stok Produk`, `Informasi`) yang langsung dapat dibuka di Microsoft Excel / LibreOffice / Google Sheets.
2. **CSV / Salin Papan Klip & Cetak Dokumen HTML/PDF:** Tabel ringkasan keuangan, rincian transaksi, dan mutasi stok dengan pemformatan Rupiah otomatis.
3. **Mesin Cetak Struk Kasir (`posPrinter.ts`):**
   - Mendukung skala kertas: **`auto`**, **`58mm` (Thermal Bluetooth/Kasir Kecil)**, **`80mm` (Thermal Kasir Standar)**, dan **`a4` (Dokumen Standar)**.
   - Mendukung mode warna cetak: **Hitam Putih Monokrom (`bw`)** untuk ketajaman printer thermal, dan **Berwarna (`color`)** untuk menampilkan logo toko penuh warna.
   - Jika toko belum mengunggah logo, tajuk struk menampilkan monogram inisial nama usaha secara otomatis.

### 9.3 Laporan Keuangan Harian WhatsApp Pukul 22:00
- **Format Nomor:** Input nomor `08...` otomatis dinormalisasi ke format internasional `628...` (`8–18` digit angka).
- **Penjadwal Otomatis (`App.tsx`):** Memeriksa waktu perangkat secara periodik; ketika waktu lokal melewati `waReportTime` (bawaan `22:00`), fitur aktif (`waDailyReportEnabled === true`), dan `waLastSentDate !== todayKey`, sistem menyusun ringkasan harian (`buildDailyWhatsappReportText`, maks. `1.950` karakter) berisi:
  - Transaksi aktif, unit terjual, omzet kas, HPP, laba kotor, biaya operasional, **laba bersih**, dan belanja stok hari ini;
  - Posisi saldo saat ini (Saldo Kas, Nilai Persediaan, Piutang Customer, Hutang Supplier);
  - Top 3 produk terlaris hari ini;
  - Maksimal 5 peringatan produk dengan sisa stok `< 5` unit.
- **Jalur Pengiriman:**
  1. **Otomatis via Gateway Lokal (`server.ts`):** Jika `.env` mengonfigurasi **Fonnte** (`FONNTE_TOKEN`), **Meta WhatsApp Cloud API** (`WHATSAPP_CLOUD_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID`), atau **Custom Webhook** (`WHATSAPP_WEBHOOK_URL`), pesan dikirim langsung tanpa interaksi dan dicatat sebagai `status: 'sent'`.
  2. **Tanpa Gateway (`pending_gateway`) & Kirim Langsung (`wa.me`):** Jika belum ada gateway, percobaan dicatat ke `wa_logs` sebagai `pending_gateway` dan pengguna dapat mengirim laporan satu klik via tautan langsung `https://wa.me/<nomor>?text=<laporan>`.

---

## 10. Spesifikasi Modul Antarmuka (10 Halaman Fungsional)

| ID Halaman | Nama Menu | Kebutuhan Fungsional Utama |
| :--- | :--- | :--- |
| `dashboard` | **Ringkasan Pembukuan** | Kartu KPI utama (Saldo Kas, Laba Bersih, Omzet, Nilai Aset, Piutang, Hutang), grafik tren penjualan (`SalesChart`), peringatan stok menipis & hutang jatuh tempo, serta pintasan aksi cepat. |
| `pos` | **Kasir / POS** | Katalog produk dengan foto & filter kategori, keranjang belanja *real-time*, validasi stok & konversi UOM, 4 metode bayar (`Tunai`/`Transfer`/`QRIS`/`Hutang`), kalkulator kembalian, tab pelunasan piutang pelanggan cepat, dan modal cetak struk instan. |
| `products` | **Produk & Stok** | CRUD produk beserta foto & konfigurasi Dual-UOM, penyesuaian stok tambah/kurang (`stock_adjustment`), pencatatan restok grosir/eceran (`tunai`/`tempo`), pencatatan & edit produksi `batch` multi-output, serta arsip log produk dihapus (`deleted_product`). |
| `history` | **Riwayat Transaksi** | Filter periode (`all`/`day`/`week`/`month`/`year`/`custom`), metode bayar, status aktif/void, & status piutang; cetak ulang struk; input cicilan piutang pelanggan; rekap grup per pelanggan; aksi *Void* & hapus transaksi dengan proteksi password lintas hari. |
| `finance` | **Keuangan** | Form pencatatan `Modal masuk` (`capital`) dan `Biaya operasional` (`expense`), ringkasan posisi kas, serta tabel jurnal arus kas lengkap (`financeEvents`). |
| `reports` | **Laporan** | Laporan laba-rugi & mutasi stok per `Hari`/`Minggu`/`Bulan`/`Tahun`, ekspor Excel `.xls` / CSV / PDF-Print, serta panel pengaturan & uji kirim **Laporan Harian WhatsApp 22:00** (`WhatsappReportPanel`). |
| `debts` | **Hutang Belanja** | Daftar hutang supplier manual + pembelian stok/batch `tempo`, indikator status lunas/jatuh tempo, pencatatan cicilan pembayaran supplier (`payment`), dan riwayat pembayaran per hutang. |
| `data` | **Data & Cadangan** | Ringkasan jumlah catatan per kategori, salin/unduh cadangan JSON (`ruang-usaha-v1`), pemulihan berkas JSON dengan pratinjau deduplikasi, serta wizard **Reset Semua Data ke Nol** 2-langkah berproteksi password. |
| `profile` | **Profil User** | Pengaturan identitas usaha (Nama Pemilik, Nama Toko, Nomor Telepon, Alamat, Media Sosial, unggah/kompresi Logo Toko untuk tajuk struk, dan pengaturan WhatsApp). |
| `superadmin` | **Super Admin** | Khusus akun `super_admin`: direktori seluruh usaha lokal di perangkat, KPI gabungan lintas usaha, tabel audit seluruh transaksi lintas akun, ekspor laporan pengawasan, dan manajemen hak akses Super Admin. |

---

## 11. Personalisasi UI, Aksesibilitas & PWA
- **10 Palet Tema Warna (`appTheme.ts`):** `Biru`, `Pink`, `Hijau Zamrud`, `Ungu Indigo`, `Oranye`, `Toska`, `Merah`, `Kuning Amber`, `Sian`, dan `Abu Slate`, masing-masing dapat dijalankan dalam mode **Gradasi (`gradient`)** maupun **Satu Warna (`solid`)**.
- **Pencarian Cepat Global (`App.tsx`):** Kotak pencarian di bilah atas untuk melompat cepat ke halaman menu, mencari produk beserta sisa stoknya, atau melacak nomor struk transaksi.
- **PWA Offline-Ready (`vite-plugin-pwa`):** Dilengkapi *Service Worker* Workbox dan tombol instalasi aplikasi (`PWAInstallButton`) sehingga aplikasi dapat diinstal ke layar utama perangkat dan beroperasi penuh 100% tanpa koneksi internet.



database current scheme : 
# SQL Query — Pembuatan Tabel & Keamanan Supabase (Ruang Usaha)

File ini berisi seluruh perintah SQL PostgreSQL untuk membuat tabel, indeks, *trigger*, *Row Level Security (RLS)*, izin Data API, dan langganan *Realtime* sesuai spesifikasi logika bisnis di `PRD.md`.

> **Catatan:** Seluruh skrip di bawah bersifat **idempotent** (`IF NOT EXISTS` / `CREATE OR REPLACE` / `DROP ... IF EXISTS`), sehingga aman dijalankan satu kali maupun dijalankan ulang tanpa merusak data yang sudah ada.

---

## Cara Menjalankan Perintah SQL

### Opsi A — Lewat Supabase Dashboard (Paling Mudah)
1. Buka SQL Editor proyek Anda:  
   https://supabase.com/dashboard/project/alargbozjaeljdhaxkhi/sql/new
2. Salin (**Copy**) seluruh isi blok SQL pada bagian **1. Skrip Lengkap Pembuatan Tabel & RLS** di bawah ini.
3. Tempel (**Paste**) ke editor lalu klik tombol **Run** (atau tekan `Cmd + Enter`).

### Opsi B — Lewat Terminal (Supabase CLI / `psql`)
Jika Anda memiliki Supabase CLI (`v2.79.0+`) atau `psql` dengan *Connection String* database proyek Anda:

```bash
# Menggunakan psql (ganti <DATABASE_URL> dengan URI dari Supabase Dashboard -> Connect -> Transaction/Session pooler)
psql "<DATABASE_URL>" -f sqlquery.sql
```

---

## 1. Skrip Lengkap Pembuatan Tabel & RLS (Copy & Run)

```sql
-- =====================================================================
-- RUANG USAHA — SUPABASE DATABASE SCHEMA (PRD v2.1)
-- Mencakup: profiles, records, wa_logs, admins, triggers, RLS, Realtime
-- =====================================================================

-- ---------------------------------------------------------------------
-- A. PEMBUATAN TABEL & INDEKS
-- ---------------------------------------------------------------------

-- 1. Tabel Profil Usaha (1 baris per pengguna auth.users)
create table if not exists public.profiles (
  uid                     uuid primary key references auth.users (id) on delete cascade,
  email                   text not null default '' check (char_length(email) <= 200),
  display_name            text not null default 'Pemilik Usaha' check (char_length(display_name) <= 120),
  business_name           text not null default 'Usaha Saya' check (char_length(business_name) <= 120),
  phone_number            text not null default '' check (char_length(phone_number) <= 24),
  address                 text not null default '' check (char_length(address) <= 300),
  social_media            text not null default '' check (char_length(social_media) <= 200),
  logo_url                text not null default '' check (char_length(logo_url) <= 200000),
  whatsapp_number         text not null default '' check (whatsapp_number ~ '^[0-9+]*$' and char_length(whatsapp_number) <= 24),
  wa_daily_report_enabled boolean not null default false,
  wa_report_time          text not null default '22:00' check (wa_report_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  wa_last_sent_date       text not null default '' check (char_length(wa_last_sent_date) <= 10),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

-- 2. Tabel Catatan Bisnis Terpadu (12 RecordKind sesuai PRD.md)
create table if not exists public.records (
  id          text primary key check (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  owner_id    uuid not null references auth.users (id) on delete cascade default auth.uid(),
  kind        text not null check (kind in (
                'product',
                'restock',
                'batch',
                'sale',
                'sale_sequence',
                'customer_payment',
                'payment',
                'debt',
                'expense',
                'capital',
                'stock_adjustment',
                'deleted_product'
              )),
  ref_id      text not null check (ref_id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  name        text not null default '' check (char_length(name) <= 200),
  category    text not null default '' check (char_length(category) <= 100),
  buy         double precision not null default 0,
  sell        double precision not null default 0,
  stock       double precision not null default 0,
  amount      double precision not null default 0,
  paid        double precision not null default 0,
  date        text not null default '' check (char_length(date) <= 64),
  due         text not null default '' check (char_length(due) <= 64),
  detail      text not null default '' check (char_length(detail) <= 500),
  voided      boolean not null default false,
  items       jsonb,
  meta        jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists records_owner_idx
  on public.records (owner_id, created_at);

-- 3. Tabel Log Pengiriman Laporan Harian WhatsApp (22:00 & Manual Test)
create table if not exists public.wa_logs (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null references auth.users (id) on delete cascade default auth.uid(),
  report_date    text not null default '' check (char_length(report_date) <= 16),
  phone          text not null default '' check (char_length(phone) <= 24),
  status         text not null check (status in ('sent', 'pending_gateway', 'failed')),
  provider       text not null default 'none' check (char_length(provider) <= 40),
  trigger_mode   text not null check (trigger_mode in ('auto_2200', 'manual_test')),
  summary_text   text not null default '' check (char_length(summary_text) <= 2000),
  error_message  text not null default '' check (char_length(error_message) <= 300),
  created_at     timestamptz not null default now()
);

create index if not exists wa_logs_owner_idx
  on public.wa_logs (owner_id, created_at desc);

-- 4. Tabel Peran Super Admin
create table if not exists public.admins (
  uid         uuid primary key references auth.users (id) on delete cascade,
  email       text not null default '' check (char_length(email) <= 200),
  role        text not null default 'super_admin' check (role = 'super_admin'),
  granted_by  uuid,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- B. TRIGGER UPDATED_AT & KUNCI IMMUTABILITAS CATATAN / VOID
-- ---------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch
  before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists records_touch on public.records;
create trigger records_touch
  before update on public.records
  for each row execute function public.touch_updated_at();

create or replace function public.records_guard_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.owner_id <> old.owner_id
     or new.kind <> old.kind
     or new.ref_id <> old.ref_id
     or new.created_at <> old.created_at then
    raise exception 'owner_id, kind, ref_id, dan created_at tidak boleh diubah';
  end if;

  if old.voided then
    raise exception 'Catatan yang sudah dibatalkan (void) bersifat final dan tidak dapat diubah lagi';
  end if;

  return new;
end $$;

drop trigger if exists records_guard on public.records;
create trigger records_guard
  before update on public.records
  for each row execute function public.records_guard_immutable();

-- ---------------------------------------------------------------------
-- C. SCHEMA PRIVAT UNTUK HELPER VERIFIKASI & SUPER ADMIN
-- ---------------------------------------------------------------------

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

create or replace function private.is_email_verified()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null
  );
$$;

create or replace function private.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_email_verified() and (
    lower(coalesce((select auth.jwt()) ->> 'email', '')) = 'infodikbudsultra@gmail.com'
    or exists (
      select 1 from public.admins a
      where a.uid = (select auth.uid()) and a.role = 'super_admin'
    )
  );
$$;

revoke execute on function private.is_email_verified() from public, anon;
revoke execute on function private.is_super_admin() from public, anon;
grant execute on function private.is_email_verified() to authenticated, service_role;
grant execute on function private.is_super_admin() to authenticated, service_role;

-- ---------------------------------------------------------------------
-- D. GRANTS DATA API (LEAST PRIVILEGE)
-- ---------------------------------------------------------------------

grant usage on schema public to authenticated, service_role;
revoke all on public.profiles, public.records, public.wa_logs, public.admins from anon;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.records to authenticated;
grant select, insert on public.wa_logs to authenticated;
grant select, insert, delete on public.admins to authenticated;

grant all on public.profiles, public.records, public.wa_logs, public.admins to service_role;

-- ---------------------------------------------------------------------
-- E. ROW LEVEL SECURITY (RLS) DENGAN SUBQUERY INITPLAN CACHING
-- ---------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.records  enable row level security;
alter table public.wa_logs  enable row level security;
alter table public.admins   enable row level security;

-- Policies: public.profiles
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    (uid = (select auth.uid()) and (select private.is_email_verified()))
    or (select private.is_super_admin())
  );

drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles
  for insert to authenticated
  with check (
    uid = (select auth.uid()) and (select private.is_email_verified())
  );

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update to authenticated
  using (uid = (select auth.uid()) and (select private.is_email_verified()))
  with check (uid = (select auth.uid()));

-- Policies: public.records
drop policy if exists records_select on public.records;
create policy records_select on public.records
  for select to authenticated
  using (
    (owner_id = (select auth.uid()) and (select private.is_email_verified()))
    or (select private.is_super_admin())
  );

drop policy if exists records_insert on public.records;
create policy records_insert on public.records
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (select private.is_email_verified())
    and exists (select 1 from public.profiles p where p.uid = (select auth.uid()))
  );

drop policy if exists records_update on public.records;
create policy records_update on public.records
  for update to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_email_verified()))
  with check (owner_id = (select auth.uid()));

drop policy if exists records_delete on public.records;
create policy records_delete on public.records
  for delete to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_email_verified()));

-- Policies: public.wa_logs
drop policy if exists wa_logs_select on public.wa_logs;
create policy wa_logs_select on public.wa_logs
  for select to authenticated
  using (
    (owner_id = (select auth.uid()) and (select private.is_email_verified()))
    or (select private.is_super_admin())
  );

drop policy if exists wa_logs_insert on public.wa_logs;
create policy wa_logs_insert on public.wa_logs
  for insert to authenticated
  with check (
    owner_id = (select auth.uid()) and (select private.is_email_verified())
  );

-- Policies: public.admins
drop policy if exists admins_select on public.admins;
create policy admins_select on public.admins
  for select to authenticated
  using (uid = (select auth.uid()) or (select private.is_super_admin()));

drop policy if exists admins_insert on public.admins;
create policy admins_insert on public.admins
  for insert to authenticated
  with check (
    (select private.is_super_admin()) and granted_by = (select auth.uid())
  );

drop policy if exists admins_delete on public.admins;
create policy admins_delete on public.admins
  for delete to authenticated
  using ((select private.is_super_admin()));

-- ---------------------------------------------------------------------
-- F. SUPABASE REALTIME SUBSCRIPTION
-- ---------------------------------------------------------------------

alter table public.records replica identity full;
alter table public.wa_logs replica identity full;

do $$
begin
  begin
    alter publication supabase_realtime add table public.records;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.wa_logs;
  exception when duplicate_object then null;
  end;
end $$;
```

---

## 2. Query Verifikasi Tabel & RLS (Opsional)

Jalankan query ini di SQL Editor setelah skrip utama selesai untuk memastikan keempat tabel sudah terbuat dan `rowsecurity` bernilai `true`:

```sql
select
  schemaname,
  tablename,
  rowsecurity as rls_enabled
from pg_tables
where schemaname = 'public'
  and tablename in ('profiles', 'records', 'wa_logs', 'admins')
order by tablename;
```
