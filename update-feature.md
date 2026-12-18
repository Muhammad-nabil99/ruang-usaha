DASHBOARD

- make the dashboard can not scroll in X and Y axis make them fit to the screen and auto adjust;
- make the dashboard card responsive; 
- on the top left dashboard there is sidebar and on the bottom left there is as well when show the default avatar if the user have not set the profile image yet, but if it does then change them both


LANDING PAGE

on the landing page there is section called : 
Fitur Unggulan

Semua Alat Kontrol Cashflow dalam Satu Ruang Kerja

- Real-Time Cashflow Tracker 
- Smart Budgeting & Alert
- Laporan Keuangan Otomatis
- Multi-User & Hak Akses


can you please see the feature on the dashboard is those list features already exist on the dashboard, if it is not then adjust the section on landing page with the feature on the dashboard that available. but if it does exist then leave it as it is.



write you report here : 

## Laporan Audit Fitur Landing Page vs Dashboard (`Fitur Unggulan`)

Audit dilakukan terhadap section **Fitur Unggulan — "Semua Alat Kontrol Cashflow dalam Satu Ruang Kerja"** pada `src/landing/components/AboutFeaturesSection.tsx` dibandingkan dengan fitur yang benar-benar sudah berjalan di aplikasi Dashboard saat ini:

| No | Fitur di Landing Page | Status di Dashboard | Temuan & Bukti di Dashboard | Rekomendasi Penyesuaian |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Real-Time Cashflow Tracker** | **Sudah Ada (Perlu Penyesuaian Minor)** | **Sudah ada** di `DashboardPage`, `SalesChart`, dan `FinancePage`: Saldo Kas Bersih, Modal Usaha, Arus Kas per Bulan, Masuk vs Keluar Bulanan, serta sinkronisasi *real-time* Supabase + *offline-first*.<br>⚠️ **Ketidaksesuaian minor:** Teks landing page menyebut *"per rekening atau cabang"* (*Kas Operasional / Rekening QRIS / Kas Cadangan*), padahal di dashboard saat ini menggunakan **satu saldo kas terpadu** dengan pemisahan metode bayar (`Tunai / Transfer / QRIS / Hutang`). | **Pertahankan judulnya.** Saat implementasi nanti, sesuaikan sub-teks dan 3 angka mini-card menjadi metrik nyata di dashboard: **Saldo Kas Bersih**, **Pemasukan Tunai/QRIS**, dan **Nilai Aset Stok & Piutang**. |
| 2 | **Smart Budgeting & Alert** | **Sebagian Ada (Budgeting Belum Ada)** | **Alert sudah ada:** Panel **Perlu perhatian** & badge Sidebar untuk **Stok Menipis (`< 5 unit`/habis)** dan **Hutang Supplier Jatuh Tempo (`<= 7 hari` / lewat tempo)**, serta persentase breakdown pos biaya (`HPP`, `Operasional`, `Restok`, `Hutang`).<br>❌ **Belum ada:** Pengaturan batas pagu anggaran bulanan (*budget cap*) per kategori seperti *"Pos Pemasaran & Iklan 78% terpakai, peringatan otomatis di 85%"*. | **Perlu disesuaikan.** Ubah menjadi **"Smart Alert: Stok, Hutang & Rasio Biaya"** yang menonjolkan fitur nyata di dashboard (peringatan stok menipis, jatuh tempo hutang supplier, pelacakan piutang kasbon pelanggan, dan rasio biaya terhadap omzet). |
| 3 | **Laporan Keuangan Otomatis** | **Sudah Ada (Perlu Penyesuaian Minor)** | **Sudah ada** di `ReportsPage` & `WhatsappReportPanel`: laporan Harian/Mingguan/Bulanan/Tahunan, Laba Rugi, Arus Kas, Mutasi Stok, ekspor **1-klik Excel (`.xls`) / CSV / Cetak PDF**, plus **Laporan Harian Otomatis ke WhatsApp pukul 22.00**.<br>⚠️ **Ketidaksesuaian minor:** Laporan **Neraca** formal belum ada sebagai menu/dokumen tersendiri (baru ringkasan posisi saldo/aset/hutang/piutang). | **Pertahankan judulnya.** Saat implementasi nanti, ganti label *"Laba Rugi · Arus Kas · Neraca"* menjadi **"Laba Rugi · Arus Kas · Mutasi Stok · Auto-WA 22.00"** (`PDF / Excel / WA`). |
| 4 | **Multi-User & Hak Akses** | **Belum Ada (RBAC Staf Toko Belum Ada di UI)** | **Yang ada saat ini:** Isolasi data multi-akun per pemilik usaha via Supabase RLS, panel **Super Admin** lintas usaha (`SuperAdminPage`), dan **proteksi password hapus transaksi lintas hari** (`DeleteAuthSection`).<br>❌ **Belum ada di UI Dashboard:** Manajemen undang staf per toko (*Owner / Direktur*, *Admin Keuangan*, *Staf Kasir Cabang* yang tidak bisa melihat saldo/laba). | **Perlu diganti/disesuaikan.** Ganti kartu ke-4 ini dengan fitur unggulan utama yang sudah 100% aktif di Dashboard, yaitu **"Kasir (POS), Multi-Satuan & Produksi Batch"** (kasir Tunai/Transfer/QRIS/Hutang, cetak struk thermal 58mm/80mm & Bluetooth, konversi satuan grosir–eceran Dual-UOM, produksi batch bahan baku, serta **Mode Offline PWA** + proteksi keamanan per akun). |

### Ringkasan Aksi yang Direkomendasikan Saat Anda Siap Implementasi Landing Page
1. **Card 1 (`Real-Time Cashflow Tracker`):** Tetap dipertahankan — rapikan 3 metrik kartu bawah agar sesuai data nyata dashboard.
2. **Card 2 (`Smart Budgeting & Alert`):** Ubah menjadi **Smart Alert: Stok, Hutang & Piutang** agar jujur dengan fitur alert yang sudah berfungsi di dashboard.
3. **Card 3 (`Laporan Keuangan Otomatis`):** Tetap dipertahankan — tonjolkan juga fitur **Auto-Laporan WhatsApp 22.00** dan hapus klaim *Neraca* formal sampai menunya tersedia.
4. **Card 4 (`Multi-User & Hak Akses`):** Ganti dengan **Kasir (POS), Stok Dual-UOM & Produksi Batch (Siap Offline)** yang merupakan kekuatan utama aplikasi saat ini, atau baru kembalikan *Multi-User RBAC* setelah UI manajemen staf cabang dibangun di dashboard.


