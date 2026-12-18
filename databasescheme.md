# Ruang Usaha v3.0 — Enterprise PostgreSQL & Supabase Schema (`databasescheme.md`)

Dokumen ini berisi **skema database PostgreSQL lengkap dan ternormalisasi (Enterprise v3.0)** untuk **Ruang Usaha — POS, Multi-Outlet, Manajemen Persediaan Dual-UOM, Produksi Batch, Hutang-Piutang & Pembukuan Akuntansi UMKM**, sekaligus menjaga kompatibilitas penuh (`profiles`, `records`, `wa_logs`, `admins`) dengan mesin sinkronisasi *offline-first* aplikasi saat ini.

---

## Ringkasan Arsitektur Database (25 Tabel + 3 View Analitik + 5 Fungsi RPC ACID)

| Modul Domain | Objek Database (`public.*` & `private.*`) | Tujuan Bisnis |
| :--- | :--- | :--- |
| **1. Identitas, Multi-Usaha, Cabang & RBAC** | `profiles`, `businesses`, `outlets`, `business_members`, `admins`, trigger `on_auth_user_created` | Auto-provisioning profil & toko utama saat registrasi, dukungan banyak cabang (*outlet*), peran staf (`owner`, `manager`, `cashier`, `inventory`, `accountant`), dan pengawasan `super_admin`. |
| **2. Katalog Produk, Dual-UOM & Mitra** | `product_categories`, `products`, `customers`, `suppliers` | Master 17+ kategori industri, SKU/barcode, konversi satuan beli grosir ke satuan jual eceran (`conversion_ratio` & `deduction_per_sale`), direktori pelanggan kasbon (*limit kredit*), dan pemasok (*termin tempo*). |
| **3. Persediaan, Restok, Produksi Batch & Opname** | `restock_orders`, `production_batches`, `production_batch_outputs`, `stock_movements`, `deleted_products_archive` | Pembelian stok `tunai`/`tempo`, produksi bahan baku ke `1..N` produk jadi beserta *residual cost*, kartu stok *double-entry* (`stock_movements`), dan pelestarian nilai modal stok awal saat produk dihapus. |
| **4. Shift Kasir, POS, Struk & Piutang** | `cashier_shifts`, `sale_sequences`, `sales`, `sale_items`, `customer_payments` | Buka/tutup laci kasir (*cash drawer reconciliation*), nomor struk bulanan anti-bentrok (`Transaksi - NN - MM - YYYY`), penguncian HPP saat checkout, 4 metode bayar (`Tunai`, `Transfer`, `QRIS`, `Hutang`), dan cicilan piutang pelanggan. |
| **5. Hutang Supplier & Jurnal Arus Kas** | `supplier_debts`, `supplier_debt_payments`, `cash_ledger_entries` | Konsolidasi hutang manual + restok/batch `tempo`, cicilan pembayaran pemasok, serta jurnal modal masuk (`capital`), biaya operasional (`expense`), dan arus kas bersih (`numeric(18,2)`). |
| **6. Sinkronisasi Offline, Audit & WhatsApp 22:00** | `records`, `wa_logs`, `audit_logs` | Kompatibilitas *event-ledger* `BusinessRecord` (PWA offline queue & backup JSON `ruang-usaha-v1`), log laporan harian WhatsApp pukul `22:00`, dan jejak audit tindakan sensitif (`void`, hapus, reset). |
| **7. View Analitik & Prosedur RPC Transaksional** | `v_business_financial_summary`, `v_low_stock_alerts`, `v_overdue_payables_receivables`, `rpc_next_invoice_number`, `rpc_checkout_pos_sale`, `rpc_record_customer_payment`, `rpc_record_supplier_payment`, `rpc_void_pos_sale` | Kalkulasi KPI laba-rugi & neraca secara *real-time* dengan `security_invoker = true`, serta transaksi POS & pelunasan atomik bebas *race-condition* (`FOR UPDATE`). |

### Standar Praktik Terbaik PostgreSQL & Supabase yang Diterapkan
- **Presisi Uang & Stok Akurat:** Seluruh nilai mata uang Rupiah memakai `numeric(18,2)` dan kuantitas/rasio memakai `numeric(18,4)` (bukan *floating-point* `float`/`double` yang rawan selisih pembulatan).
- **Indeks pada Seluruh Foreign Key:** Setiap kolom `REFERENCES` memiliki indeks eksplisit agar `JOIN` dan `ON DELETE CASCADE` tidak pernah memicu *full table scan*.
- **Keamanan `SECURITY DEFINER` Terisolasi:** Seluruh fungsi pengecekan hak akses ditempatkan di schema `private` (tidak terekspos ke PostgREST Data API), memakai `set search_path = ''`, dan dicabut aksesnya dari `PUBLIC` serta `anon`.
- **RLS Cepat dengan Subquery InitPlan Caching:** Semua policy menggunakan `TO authenticated` dan membungkus `(select auth.uid())` agar dievaluasi cukup sekali per query, bukan per baris.
- **Idempotent 100%:** Aman dijalankan pada database kosong maupun database yang sudah memiliki versi tabel sebelumnya.

---

## Cara Menjalankan Skema Ini

1. Buka **Supabase Dashboard → SQL Editor → New Query**:  
   https://supabase.com/dashboard/project/alargbozjaeljdhaxkhi/sql/new
2. Salin (**Copy**) seluruh isi blok SQL pada **Bagian 1** di bawah ini.
3. Tempel (**Paste**) ke SQL Editor, lalu klik **Run** (`Cmd + Enter` / `Ctrl + Enter`).
4. *(Opsional)* Jalankan query pemeriksaan pada **Bagian 2** untuk memastikan ke-25 tabel dan RLS aktif sempurna.

---

## 1. Master SQL Script — Ruang Usaha Enterprise Schema v3.0

```sql
-- ============================================================================
-- RUANG USAHA v3.0 — ENTERPRISE POSTGRESQL & SUPABASE SCHEMA
-- Idempotent Migration: Safe to run on fresh or existing Supabase projects.
-- ============================================================================

begin;

-- ============================================================================
-- BAGIAN 0: EKSTENSI & SCHEMA PRIVAT
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

-- Fungsi trigger standar untuk memperbarui kolom updated_at
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ============================================================================
-- BAGIAN 1: IDENTITAS PENGGUNA, USAHA, CABANG (OUTLET), STAF & SUPER ADMIN
-- ============================================================================

-- 1.1 Tabel Profil Pemilik Akun (1:1 dengan auth.users)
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
  paper_scale_mode        text not null default 'auto' check (paper_scale_mode in ('auto', '58mm', '80mm', 'a4')),
  print_color_mode        text not null default 'color' check (print_color_mode in ('bw', 'color')),
  theme_color             text not null default 'blue' check (theme_color in ('blue', 'pink', 'emerald', 'indigo', 'orange', 'teal', 'red', 'amber', 'cyan', 'slate')),
  theme_mode              text not null default 'gradient' check (theme_mode in ('gradient', 'solid')),
  timezone                text not null default 'Asia/Makassar' check (char_length(timezone) <= 64),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

-- Pastikan kolom tambahan v3.0 beserta CHECK constraint tersedia jika tabel profiles sudah dibuat sebelumnya
alter table public.profiles
  add column if not exists paper_scale_mode text not null default 'auto'
    check (paper_scale_mode in ('auto', '58mm', '80mm', 'a4'));
alter table public.profiles
  add column if not exists print_color_mode text not null default 'color'
    check (print_color_mode in ('bw', 'color'));
alter table public.profiles
  add column if not exists theme_color text not null default 'blue'
    check (theme_color in ('blue', 'pink', 'emerald', 'indigo', 'orange', 'teal', 'red', 'amber', 'cyan', 'slate'));
alter table public.profiles
  add column if not exists theme_mode text not null default 'gradient'
    check (theme_mode in ('gradient', 'solid'));
alter table public.profiles
  add column if not exists timezone text not null default 'Asia/Makassar'
    check (char_length(timezone) <= 64);

-- 1.2 Tabel Master Usaha / Entitas Bisnis (mendukung pemilik dengan >1 unit usaha)
create table if not exists public.businesses (
  id                  uuid primary key default gen_random_uuid(),
  owner_id            uuid not null references auth.users (id) on delete cascade default auth.uid(),
  name                text not null check (char_length(trim(name)) between 1 and 120),
  business_type       text not null default 'hybrid' check (business_type in ('fnb', 'retail', 'service', 'manufacturing', 'hybrid')),
  currency_code       text not null default 'IDR' check (char_length(currency_code) = 3),
  phone               text not null default '' check (char_length(phone) <= 24),
  whatsapp_number     text not null default '' check (whatsapp_number ~ '^[0-9+]*$' and char_length(whatsapp_number) <= 24),
  email               text not null default '' check (char_length(email) <= 200),
  address             text not null default '' check (char_length(address) <= 300),
  social_media        text not null default '' check (char_length(social_media) <= 200),
  logo_url            text not null default '' check (char_length(logo_url) <= 200000),
  receipt_footer      text not null default 'Terima kasih telah berbelanja!' check (char_length(receipt_footer) <= 300),
  tax_rate_pct        numeric(5,2) not null default 0 check (tax_rate_pct between 0 and 100),
  service_charge_pct  numeric(5,2) not null default 0 check (service_charge_pct between 0 and 100),
  is_primary          boolean not null default true,
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists businesses_owner_id_idx on public.businesses (owner_id);

-- 1.3 Tabel Cabang / Outlet Toko
create table if not exists public.outlets (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references public.businesses (id) on delete cascade,
  owner_id      uuid not null references auth.users (id) on delete cascade default auth.uid(),
  code          text not null default 'PUSAT' check (char_length(code) between 1 and 24),
  name          text not null default 'Outlet Utama' check (char_length(name) between 1 and 120),
  address       text not null default '' check (char_length(address) <= 300),
  phone         text not null default '' check (char_length(phone) <= 24),
  is_main       boolean not null default true,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (business_id, code)
);

create index if not exists outlets_business_id_idx on public.outlets (business_id);
create index if not exists outlets_owner_id_idx on public.outlets (owner_id);

-- 1.4 Tabel Keanggotaan Staf & Peran per Usaha (Multi-Kasir / Akuntan / Gudang)
create table if not exists public.business_members (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references public.businesses (id) on delete cascade,
  outlet_id     uuid references public.outlets (id) on delete set null,
  user_id       uuid not null references auth.users (id) on delete cascade,
  role          text not null default 'cashier' check (role in ('owner', 'manager', 'cashier', 'inventory', 'accountant')),
  is_active     boolean not null default true,
  invited_by    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (business_id, user_id)
);

create index if not exists business_members_business_id_idx on public.business_members (business_id);
create index if not exists business_members_outlet_id_idx on public.business_members (outlet_id);
create index if not exists business_members_user_id_idx on public.business_members (user_id);
create index if not exists business_members_invited_by_idx on public.business_members (invited_by);

-- 1.5 Tabel Super Admin Lintas Usaha (Pembina / Pengawas)
create table if not exists public.admins (
  uid         uuid primary key references auth.users (id) on delete cascade,
  email       text not null default '' check (char_length(email) <= 200),
  role        text not null default 'super_admin' check (role = 'super_admin'),
  granted_by  uuid references auth.users (id) on delete set null,
  notes       text not null default '' check (char_length(notes) <= 300),
  created_at  timestamptz not null default now()
);

alter table public.admins add column if not exists notes text not null default '';
create index if not exists admins_granted_by_idx on public.admins (granted_by);

-- ============================================================================
-- BAGIAN 2: KATALOG PRODUK, KATEGORI, DUAL-UOM, PELANGGAN & PEMASOK
-- ============================================================================

-- 2.1 Tabel Kategori Produk
create table if not exists public.product_categories (
  id                  uuid primary key default gen_random_uuid(),
  owner_id            uuid not null references auth.users (id) on delete cascade default auth.uid(),
  business_id         uuid references public.businesses (id) on delete cascade,
  name                text not null check (char_length(trim(name)) between 1 and 100),
  industry_group      text not null default 'custom' check (industry_group in (
                        'Makanan & Minuman (F&B)',
                        'Retail & Kebutuhan Harian',
                        'Digital, Kemasan & Jasa',
                        'custom'
                      )),
  default_sell_unit   text not null default 'Pcs' check (char_length(default_sell_unit) <= 40),
  default_stock_unit  text not null default 'Pcs' check (char_length(default_stock_unit) <= 40),
  sort_order          integer not null default 0,
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (owner_id, name)
);

create index if not exists product_categories_owner_id_idx on public.product_categories (owner_id);
create index if not exists product_categories_business_id_idx on public.product_categories (business_id);

-- 2.2 Tabel Master Produk & Konfigurasi Dual-UOM
create table if not exists public.products (
  id                  uuid primary key default gen_random_uuid(),
  owner_id            uuid not null references auth.users (id) on delete cascade default auth.uid(),
  business_id         uuid references public.businesses (id) on delete cascade,
  category_id         uuid references public.product_categories (id) on delete set null,
  ref_id              text not null default (gen_random_uuid())::text check (ref_id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  sku                 text not null default '' check (char_length(sku) <= 64),
  barcode             text not null default '' check (char_length(barcode) <= 64),
  name                text not null check (char_length(trim(name)) between 1 and 200),
  category_name       text not null default 'Umum' check (char_length(category_name) <= 100),
  description         text not null default '' check (char_length(description) <= 500),
  image_url           text not null default '' check (char_length(image_url) <= 200000),
  -- Dual-UOM (Satuan Jual vs Satuan Stok/Beli Grosir)
  sell_unit           text not null default 'Unit' check (char_length(sell_unit) <= 40),
  stock_unit          text not null default 'Unit' check (char_length(stock_unit) <= 40),
  conversion_ratio    numeric(18,4) not null default 1 check (conversion_ratio > 0),
  deduction_per_sale  numeric(18,4) not null default 1 check (deduction_per_sale > 0),
  -- Harga & Valuasi Persediaan (IDR)
  buy_price           numeric(18,2) not null default 0 check (buy_price >= 0),
  sell_price          numeric(18,2) not null default 0 check (sell_price >= 0),
  opening_stock       numeric(18,4) not null default 0 check (opening_stock >= 0),
  opening_value       numeric(18,2) generated always as (round(opening_stock * buy_price, 2)) stored,
  current_stock       numeric(18,4) not null default 0,
  inventory_value     numeric(18,2) not null default 0 check (inventory_value >= 0),
  avg_unit_cost       numeric(18,4) not null default 0 check (avg_unit_cost >= 0),
  min_stock_alert     numeric(18,4) not null default 5 check (min_stock_alert >= 0),
  track_inventory     boolean not null default true,
  is_active           boolean not null default true,
  deleted_at          timestamptz,
  deleted_reason      text not null default '' check (char_length(deleted_reason) <= 300),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (owner_id, ref_id)
);

create index if not exists products_owner_active_idx on public.products (owner_id, is_active, name);
create index if not exists products_business_id_idx on public.products (business_id);
create index if not exists products_category_id_idx on public.products (category_id);
create index if not exists products_barcode_idx on public.products (owner_id, barcode) where barcode <> '';

-- 2.3 Tabel Direktori Pelanggan (CRM & Kasbon / Piutang)
create table if not exists public.customers (
  id                      uuid primary key default gen_random_uuid(),
  owner_id                uuid not null references auth.users (id) on delete cascade default auth.uid(),
  business_id             uuid references public.businesses (id) on delete cascade,
  name                    text not null check (char_length(trim(name)) between 1 and 150),
  phone                   text not null default '' check (char_length(phone) <= 24),
  whatsapp_number         text not null default '' check (whatsapp_number ~ '^[0-9+]*$' and char_length(whatsapp_number) <= 24),
  email                   text not null default '' check (char_length(email) <= 200),
  address                 text not null default '' check (char_length(address) <= 300),
  credit_limit            numeric(18,2) not null default 0 check (credit_limit >= 0),
  total_transactions      integer not null default 0 check (total_transactions >= 0),
  total_spent             numeric(18,2) not null default 0 check (total_spent >= 0),
  outstanding_receivable  numeric(18,2) not null default 0 check (outstanding_receivable >= 0),
  notes                   text not null default '' check (char_length(notes) <= 500),
  is_active               boolean not null default true,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

create index if not exists customers_owner_name_idx on public.customers (owner_id, lower(name));
create index if not exists customers_business_id_idx on public.customers (business_id);

-- 2.4 Tabel Direktori Pemasok (Supplier / Vendor)
create table if not exists public.suppliers (
  id                    uuid primary key default gen_random_uuid(),
  owner_id              uuid not null references auth.users (id) on delete cascade default auth.uid(),
  business_id           uuid references public.businesses (id) on delete cascade,
  name                  text not null check (char_length(trim(name)) between 1 and 150),
  contact_person        text not null default '' check (char_length(contact_person) <= 120),
  phone                 text not null default '' check (char_length(phone) <= 24),
  whatsapp_number       text not null default '' check (whatsapp_number ~ '^[0-9+]*$' and char_length(whatsapp_number) <= 24),
  address               text not null default '' check (char_length(address) <= 300),
  payment_terms_days    integer not null default 0 check (payment_terms_days >= 0),
  outstanding_payable   numeric(18,2) not null default 0 check (outstanding_payable >= 0),
  notes                 text not null default '' check (char_length(notes) <= 500),
  is_active             boolean not null default true,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index if not exists suppliers_owner_name_idx on public.suppliers (owner_id, lower(name));
create index if not exists suppliers_business_id_idx on public.suppliers (business_id);

-- ============================================================================
-- BAGIAN 3: PERSEDIAAN, RESTOK, PRODUKSI BATCH, KARTU STOK & ARSIP PRODUK
-- ============================================================================

-- 3.1 Tabel Transaksi Restok Produk
create table if not exists public.restock_orders (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references auth.users (id) on delete cascade default auth.uid(),
  business_id       uuid references public.businesses (id) on delete cascade,
  outlet_id         uuid references public.outlets (id) on delete set null,
  product_id        uuid not null references public.products (id) on delete restrict,
  supplier_id       uuid references public.suppliers (id) on delete set null,
  reference_no      text not null check (char_length(reference_no) between 1 and 64),
  payment_type      text not null default 'tunai' check (payment_type in ('tunai', 'tempo')),
  input_qty         numeric(18,4) not null check (input_qty > 0),
  input_unit        text not null default 'Unit' check (char_length(input_unit) <= 40),
  conversion_ratio  numeric(18,4) not null default 1 check (conversion_ratio > 0),
  base_qty_added    numeric(18,4) not null check (base_qty_added > 0),
  unit_buy_price    numeric(18,4) not null check (unit_buy_price >= 0),
  total_amount      numeric(18,2) not null check (total_amount >= 0),
  stock_before      numeric(18,4) not null default 0,
  stock_after       numeric(18,4) not null default 0,
  old_buy_price     numeric(18,2),
  new_buy_price     numeric(18,2),
  old_sell_price    numeric(18,2),
  new_sell_price    numeric(18,2),
  supplier_name     text not null default '' check (char_length(supplier_name) <= 150),
  due_date          date,
  notes             text not null default '' check (char_length(notes) <= 500),
  voided            boolean not null default false,
  restocked_at      timestamptz not null default now(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (payment_type <> 'tempo' or (char_length(trim(supplier_name)) > 0 and due_date is not null))
);

create index if not exists restock_orders_owner_date_idx on public.restock_orders (owner_id, restocked_at desc);
create index if not exists restock_orders_business_id_idx on public.restock_orders (business_id);
create index if not exists restock_orders_outlet_id_idx on public.restock_orders (outlet_id);
create index if not exists restock_orders_product_id_idx on public.restock_orders (product_id);
create index if not exists restock_orders_supplier_id_idx on public.restock_orders (supplier_id);

-- 3.2 Tabel Header Produksi Batch (Bahan Baku -> Multi-Produk Jadi)
create table if not exists public.production_batches (
  id                  uuid primary key default gen_random_uuid(),
  owner_id            uuid not null references auth.users (id) on delete cascade default auth.uid(),
  business_id         uuid references public.businesses (id) on delete cascade,
  outlet_id           uuid references public.outlets (id) on delete set null,
  supplier_id         uuid references public.suppliers (id) on delete set null,
  batch_number        text not null check (char_length(trim(batch_number)) between 1 and 80),
  payment_type        text not null default 'tunai' check (payment_type in ('tunai', 'tempo')),
  raw_material_cost   numeric(18,2) not null check (raw_material_cost > 0),
  allocated_cost      numeric(18,2) not null default 0 check (allocated_cost >= 0 and allocated_cost <= raw_material_cost),
  residual_cost       numeric(18,2) generated always as (greatest(0::numeric, raw_material_cost - allocated_cost)) stored,
  supplier_name       text not null default '' check (char_length(supplier_name) <= 150),
  due_date            date,
  notes               text not null default '' check (char_length(notes) <= 500),
  voided              boolean not null default false,
  produced_at         timestamptz not null default now(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (owner_id, batch_number),
  check (payment_type <> 'tempo' or (char_length(trim(supplier_name)) > 0 and due_date is not null))
);

create index if not exists production_batches_owner_date_idx on public.production_batches (owner_id, produced_at desc);
create index if not exists production_batches_business_id_idx on public.production_batches (business_id);
create index if not exists production_batches_outlet_id_idx on public.production_batches (outlet_id);
create index if not exists production_batches_supplier_id_idx on public.production_batches (supplier_id);

-- 3.3 Tabel Rincian Output Produksi Batch (1..N Produk per Batch)
create table if not exists public.production_batch_outputs (
  id              uuid primary key default gen_random_uuid(),
  batch_id        uuid not null references public.production_batches (id) on delete cascade,
  owner_id        uuid not null references auth.users (id) on delete cascade default auth.uid(),
  product_id      uuid not null references public.products (id) on delete restrict,
  product_name    text not null check (char_length(product_name) <= 200),
  qty_produced    numeric(18,4) not null check (qty_produced > 0),
  allocated_cost  numeric(18,2) not null default 0 check (allocated_cost >= 0),
  unit_cost       numeric(18,4) generated always as (
                    case when qty_produced > 0 then round(allocated_cost / qty_produced, 4) else 0 end
                  ) stored,
  created_at      timestamptz not null default now(),
  unique (batch_id, product_id)
);

create index if not exists production_batch_outputs_batch_id_idx on public.production_batch_outputs (batch_id);
create index if not exists production_batch_outputs_owner_id_idx on public.production_batch_outputs (owner_id);
create index if not exists production_batch_outputs_product_id_idx on public.production_batch_outputs (product_id);

-- 3.4 Tabel Kartu Stok / Buku Besar Pergerakan Inventori (Immutable Stock Ledger)
create table if not exists public.stock_movements (
  id              bigint generated always as identity primary key,
  owner_id        uuid not null references auth.users (id) on delete cascade default auth.uid(),
  business_id     uuid references public.businesses (id) on delete cascade,
  outlet_id       uuid references public.outlets (id) on delete set null,
  product_id      uuid not null references public.products (id) on delete cascade,
  movement_type   text not null check (movement_type in (
                    'opening',
                    'restock',
                    'batch_output',
                    'sale',
                    'void_reversal',
                    'adjustment_add',
                    'adjustment_reduce',
                    'product_deleted'
                  )),
  source_table    text not null default '' check (char_length(source_table) <= 64),
  source_id       text not null default '' check (char_length(source_id) <= 128),
  reference_no    text not null default '' check (char_length(reference_no) <= 80),
  qty_delta       numeric(18,4) not null check (qty_delta <> 0),
  stock_before    numeric(18,4) not null,
  stock_after     numeric(18,4) not null,
  unit_cost       numeric(18,4) not null default 0 check (unit_cost >= 0),
  total_cost      numeric(18,2) not null default 0,
  reason          text not null default '' check (char_length(reason) <= 500),
  occurred_at     timestamptz not null default now(),
  created_at      timestamptz not null default now()
);

create index if not exists stock_movements_owner_date_idx on public.stock_movements (owner_id, occurred_at desc);
create index if not exists stock_movements_product_date_idx on public.stock_movements (product_id, occurred_at desc);
create index if not exists stock_movements_business_id_idx on public.stock_movements (business_id);
create index if not exists stock_movements_outlet_id_idx on public.stock_movements (outlet_id);

-- 3.5 Tabel Arsip Produk Dihapus (Menjaga Pengeluaran Modal Stok Awal di Arus Kas)
create table if not exists public.deleted_products_archive (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references auth.users (id) on delete cascade default auth.uid(),
  business_id       uuid references public.businesses (id) on delete cascade,
  original_ref_id   text not null check (char_length(original_ref_id) <= 128),
  product_name      text not null check (char_length(product_name) <= 200),
  category_name     text not null default '' check (char_length(category_name) <= 100),
  sell_unit         text not null default 'Unit' check (char_length(sell_unit) <= 40),
  stock_unit        text not null default 'Unit' check (char_length(stock_unit) <= 40),
  buy_price         numeric(18,2) not null default 0,
  sell_price        numeric(18,2) not null default 0,
  initial_stock     numeric(18,4) not null default 0,
  opening_value     numeric(18,2) not null default 0,
  restock_count     integer not null default 0,
  restock_qty       numeric(18,4) not null default 0,
  restock_amount    numeric(18,2) not null default 0,
  adjust_count      integer not null default 0,
  adjust_delta      numeric(18,4) not null default 0,
  batch_qty         numeric(18,4) not null default 0,
  sold_qty          numeric(18,4) not null default 0,
  remaining_stock   numeric(18,4) not null default 0,
  remaining_value   numeric(18,2) not null default 0,
  image_url         text not null default '' check (char_length(image_url) <= 200000),
  reason            text not null default '' check (char_length(reason) <= 500),
  product_created_at timestamptz,
  deleted_at        timestamptz not null default now()
);

create index if not exists deleted_products_archive_owner_idx on public.deleted_products_archive (owner_id, deleted_at desc);
create index if not exists deleted_products_archive_business_id_idx on public.deleted_products_archive (business_id);

-- ============================================================================
-- BAGIAN 4: SHIFT KASIR, PENOMORAN STRUK, POS SALES & PIUTANG PELANGGAN
-- ============================================================================

-- 4.1 Tabel Shift Kasir & Rekonsiliasi Laci Uang (Cash Drawer)
create table if not exists public.cashier_shifts (
  id                      uuid primary key default gen_random_uuid(),
  owner_id                uuid not null references auth.users (id) on delete cascade default auth.uid(),
  business_id             uuid references public.businesses (id) on delete cascade,
  outlet_id               uuid references public.outlets (id) on delete set null,
  opened_by               uuid not null references auth.users (id) on delete restrict default auth.uid(),
  closed_by               uuid references auth.users (id) on delete set null,
  opening_cash            numeric(18,2) not null default 0 check (opening_cash >= 0),
  expected_closing_cash   numeric(18,2) not null default 0,
  actual_closing_cash     numeric(18,2),
  cash_difference         numeric(18,2) generated always as (
                            case
                              when actual_closing_cash is null then null
                              else actual_closing_cash - expected_closing_cash
                            end
                          ) stored,
  status                  text not null default 'open' check (status in ('open', 'closed')),
  notes                   text not null default '' check (char_length(notes) <= 500),
  opened_at               timestamptz not null default now(),
  closed_at               timestamptz,
  created_at              timestamptz not null default now()
);

create index if not exists cashier_shifts_owner_status_idx on public.cashier_shifts (owner_id, status, opened_at desc);
create index if not exists cashier_shifts_business_id_idx on public.cashier_shifts (business_id);
create index if not exists cashier_shifts_outlet_id_idx on public.cashier_shifts (outlet_id);
create index if not exists cashier_shifts_opened_by_idx on public.cashier_shifts (opened_by);
create index if not exists cashier_shifts_closed_by_idx on public.cashier_shifts (closed_by);

-- 4.2 Tabel Urutan Nomor Struk Bulanan (Concurrency-Safe Sequence)
create table if not exists public.sale_sequences (
  owner_id      uuid not null references auth.users (id) on delete cascade,
  period_ym     text not null check (period_ym ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  last_number   bigint not null default 0 check (last_number >= 0),
  updated_at    timestamptz not null default now(),
  primary key (owner_id, period_ym)
);

-- 4.3 Tabel Header Transaksi Penjualan Kasir (POS Sales)
create table if not exists public.sales (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references auth.users (id) on delete cascade default auth.uid(),
  business_id       uuid references public.businesses (id) on delete cascade,
  outlet_id         uuid references public.outlets (id) on delete set null,
  shift_id          uuid references public.cashier_shifts (id) on delete set null,
  customer_id       uuid references public.customers (id) on delete set null,
  cashier_id        uuid references auth.users (id) on delete set null default auth.uid(),
  invoice_number    text not null check (char_length(trim(invoice_number)) between 1 and 80),
  period_ym         text not null check (period_ym ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  payment_method    text not null default 'Tunai' check (payment_method in ('Tunai', 'Transfer', 'QRIS', 'Hutang')),
  subtotal_amount   numeric(18,2) not null default 0 check (subtotal_amount >= 0),
  discount_amount   numeric(18,2) not null default 0 check (discount_amount >= 0 and discount_amount <= subtotal_amount),
  tax_amount        numeric(18,2) not null default 0 check (tax_amount >= 0),
  total_amount      numeric(18,2) not null check (total_amount >= 0),
  cogs_amount       numeric(18,2) not null default 0 check (cogs_amount >= 0),
  gross_profit      numeric(18,2) generated always as (total_amount - cogs_amount) stored,
  cash_tendered     numeric(18,2) not null default 0 check (cash_tendered >= 0),
  change_amount     numeric(18,2) not null default 0 check (change_amount >= 0),
  paid_amount       numeric(18,2) not null default 0 check (paid_amount >= 0 and paid_amount <= total_amount),
  remaining_amount  numeric(18,2) generated always as (greatest(0::numeric, total_amount - paid_amount)) stored,
  payment_status    text not null default 'Lunas' check (payment_status in ('Lunas', 'Sebagian', 'Belum Lunas', 'VOID')),
  customer_name     text not null default '' check (char_length(customer_name) <= 150),
  due_date          date,
  notes             text not null default '' check (char_length(notes) <= 500),
  voided            boolean not null default false,
  voided_at         timestamptz,
  voided_by         uuid references auth.users (id) on delete set null,
  void_reason       text not null default '' check (char_length(void_reason) <= 300),
  sold_at           timestamptz not null default now(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (owner_id, invoice_number),
  check (payment_method <> 'Hutang' or char_length(trim(customer_name)) > 0)
);

create index if not exists sales_owner_sold_at_idx on public.sales (owner_id, sold_at desc);
create index if not exists sales_owner_receivable_idx on public.sales (owner_id, payment_status, due_date)
  where voided = false and payment_method = 'Hutang';
create index if not exists sales_business_id_idx on public.sales (business_id);
create index if not exists sales_outlet_id_idx on public.sales (outlet_id);
create index if not exists sales_shift_id_idx on public.sales (shift_id);
create index if not exists sales_customer_id_idx on public.sales (customer_id);
create index if not exists sales_cashier_id_idx on public.sales (cashier_id);
create index if not exists sales_voided_by_idx on public.sales (voided_by);

-- 4.4 Tabel Baris Item Penjualan (POS Line Items — HPP dibekukan saat transaksi)
create table if not exists public.sale_items (
  id                uuid primary key default gen_random_uuid(),
  sale_id           uuid not null references public.sales (id) on delete cascade,
  owner_id          uuid not null references auth.users (id) on delete cascade default auth.uid(),
  product_id        uuid references public.products (id) on delete set null,
  product_ref_id    text not null default '' check (char_length(product_ref_id) <= 128),
  product_name      text not null check (char_length(product_name) <= 200),
  sell_unit         text not null default 'Unit' check (char_length(sell_unit) <= 40),
  qty               numeric(18,4) not null check (qty > 0),
  stock_deduction   numeric(18,4) not null check (stock_deduction >= 0),
  unit_buy_cost     numeric(18,4) not null default 0 check (unit_buy_cost >= 0),
  unit_sell_price   numeric(18,2) not null check (unit_sell_price >= 0),
  discount_amount   numeric(18,2) not null default 0 check (discount_amount >= 0),
  line_total        numeric(18,2) generated always as (greatest(0::numeric, round(qty * unit_sell_price, 2) - discount_amount)) stored,
  line_cogs         numeric(18,2) generated always as (round(qty * unit_buy_cost, 2)) stored,
  created_at        timestamptz not null default now()
);

create index if not exists sale_items_sale_id_idx on public.sale_items (sale_id);
create index if not exists sale_items_owner_id_idx on public.sale_items (owner_id);
create index if not exists sale_items_product_id_idx on public.sale_items (product_id);

-- 4.5 Tabel Pembayaran / Cicilan Piutang Pelanggan
create table if not exists public.customer_payments (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null references auth.users (id) on delete cascade default auth.uid(),
  business_id     uuid references public.businesses (id) on delete cascade,
  sale_id         uuid not null references public.sales (id) on delete cascade,
  customer_id     uuid references public.customers (id) on delete set null,
  received_by     uuid references auth.users (id) on delete set null default auth.uid(),
  customer_name   text not null check (char_length(customer_name) <= 150),
  payment_method  text not null default 'Tunai' check (payment_method in ('Tunai', 'Transfer', 'QRIS')),
  amount          numeric(18,2) not null check (amount > 0),
  notes           text not null default '' check (char_length(notes) <= 500),
  voided          boolean not null default false,
  paid_at         timestamptz not null default now(),
  created_at      timestamptz not null default now()
);

create index if not exists customer_payments_owner_paid_at_idx on public.customer_payments (owner_id, paid_at desc);
create index if not exists customer_payments_sale_id_idx on public.customer_payments (sale_id);
create index if not exists customer_payments_business_id_idx on public.customer_payments (business_id);
create index if not exists customer_payments_customer_id_idx on public.customer_payments (customer_id);
create index if not exists customer_payments_received_by_idx on public.customer_payments (received_by);

-- ============================================================================
-- BAGIAN 5: HUTANG BELANJA PEMASOK & BUKU BESAR ARUS KAS (KEUANGAN)
-- ============================================================================

-- 5.1 Tabel Hutang Supplier (Manual + Restok Tempo + Produksi Batch Tempo)
create table if not exists public.supplier_debts (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references auth.users (id) on delete cascade default auth.uid(),
  business_id       uuid references public.businesses (id) on delete cascade,
  supplier_id       uuid references public.suppliers (id) on delete set null,
  source_type       text not null default 'manual' check (source_type in ('manual', 'restock_tempo', 'batch_tempo')),
  source_id         uuid,
  supplier_name     text not null check (char_length(trim(supplier_name)) between 1 and 150),
  description       text not null default '' check (char_length(description) <= 500),
  principal_amount  numeric(18,2) not null check (principal_amount > 0),
  paid_amount       numeric(18,2) not null default 0 check (paid_amount >= 0 and paid_amount <= principal_amount),
  remaining_amount  numeric(18,2) generated always as (greatest(0::numeric, principal_amount - paid_amount)) stored,
  status            text not null default 'Belum Lunas' check (status in ('Belum Lunas', 'Sebagian', 'Lunas', 'VOID')),
  due_date          date,
  voided            boolean not null default false,
  incurred_at       timestamptz not null default now(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists supplier_debts_owner_incurred_idx on public.supplier_debts (owner_id, incurred_at desc);
create index if not exists supplier_debts_owner_due_idx on public.supplier_debts (owner_id, status, due_date)
  where voided = false;
create index if not exists supplier_debts_business_id_idx on public.supplier_debts (business_id);
create index if not exists supplier_debts_supplier_id_idx on public.supplier_debts (supplier_id);

-- 5.2 Tabel Cicilan Pembayaran Hutang Supplier
create table if not exists public.supplier_debt_payments (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null references auth.users (id) on delete cascade default auth.uid(),
  business_id     uuid references public.businesses (id) on delete cascade,
  debt_id         uuid not null references public.supplier_debts (id) on delete cascade,
  supplier_id     uuid references public.suppliers (id) on delete set null,
  paid_by         uuid references auth.users (id) on delete set null default auth.uid(),
  supplier_name   text not null check (char_length(supplier_name) <= 150),
  payment_method  text not null default 'Tunai' check (payment_method in ('Tunai', 'Transfer', 'QRIS')),
  amount          numeric(18,2) not null check (amount > 0),
  notes           text not null default '' check (char_length(notes) <= 500),
  voided          boolean not null default false,
  paid_at         timestamptz not null default now(),
  created_at      timestamptz not null default now()
);

create index if not exists supplier_debt_payments_owner_paid_at_idx on public.supplier_debt_payments (owner_id, paid_at desc);
create index if not exists supplier_debt_payments_debt_id_idx on public.supplier_debt_payments (debt_id);
create index if not exists supplier_debt_payments_business_id_idx on public.supplier_debt_payments (business_id);
create index if not exists supplier_debt_payments_supplier_id_idx on public.supplier_debt_payments (supplier_id);
create index if not exists supplier_debt_payments_paid_by_idx on public.supplier_debt_payments (paid_by);

-- 5.3 Tabel Jurnal Arus Kas, Modal Masuk & Biaya Operasional
create table if not exists public.cash_ledger_entries (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null references auth.users (id) on delete cascade default auth.uid(),
  business_id     uuid references public.businesses (id) on delete cascade,
  outlet_id       uuid references public.outlets (id) on delete set null,
  created_by      uuid references auth.users (id) on delete set null default auth.uid(),
  entry_type      text not null check (entry_type in (
                    'capital_in',
                    'sale_cash_in',
                    'receivable_payment_in',
                    'operational_expense_out',
                    'opening_stock_out',
                    'restock_cash_out',
                    'batch_cash_out',
                    'supplier_payment_out',
                    'cash_adjustment'
                  )),
  direction       text not null check (direction in ('in', 'out')),
  category        text not null default 'Umum' check (char_length(category) <= 100),
  title           text not null check (char_length(trim(title)) between 1 and 200),
  amount          numeric(18,2) not null check (amount >= 0),
  signed_amount   numeric(18,2) generated always as (
                    case when direction = 'in' then amount else -amount end
                  ) stored,
  payment_method  text not null default 'Tunai' check (char_length(payment_method) <= 40),
  reference_table text not null default '' check (char_length(reference_table) <= 64),
  reference_id    text not null default '' check (char_length(reference_id) <= 128),
  notes           text not null default '' check (char_length(notes) <= 500),
  voided          boolean not null default false,
  occurred_at     timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists cash_ledger_entries_owner_date_idx on public.cash_ledger_entries (owner_id, occurred_at desc);
create index if not exists cash_ledger_entries_owner_type_idx on public.cash_ledger_entries (owner_id, entry_type)
  where voided = false;
create index if not exists cash_ledger_entries_business_id_idx on public.cash_ledger_entries (business_id);
create index if not exists cash_ledger_entries_outlet_id_idx on public.cash_ledger_entries (outlet_id);
create index if not exists cash_ledger_entries_created_by_idx on public.cash_ledger_entries (created_by);

-- ============================================================================
-- BAGIAN 6: UNIFIED EVENT-LEDGER (OFFLINE SYNC), LOG WHATSAPP & AUDIT TRAIL
-- ============================================================================

-- 6.1 Tabel Event-Ledger Terpadu (Kompatibilitas penuh dengan PWA Offline Sync & Backup JSON v1)
create table if not exists public.records (
  id          text primary key check (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  owner_id    uuid not null references auth.users (id) on delete cascade default auth.uid(),
  business_id uuid references public.businesses (id) on delete set null,
  outlet_id   uuid references public.outlets (id) on delete set null,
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
  buy         numeric(18,4) not null default 0,
  sell        numeric(18,4) not null default 0,
  stock       numeric(18,4) not null default 0,
  amount      numeric(18,2) not null default 0,
  paid        numeric(18,2) not null default 0,
  date        text not null default '' check (char_length(date) <= 64),
  due         text not null default '' check (char_length(due) <= 64),
  detail      text not null default '' check (char_length(detail) <= 500),
  voided      boolean not null default false,
  items       jsonb,
  meta        jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Upgrade presisi kolom ke numeric jika tabel records versi lama sudah terlanjur dibuat
alter table public.records add column if not exists business_id uuid references public.businesses (id) on delete set null;
alter table public.records add column if not exists outlet_id uuid references public.outlets (id) on delete set null;
alter table public.records alter column buy type numeric(18,4) using round(buy::numeric, 4);
alter table public.records alter column sell type numeric(18,4) using round(sell::numeric, 4);
alter table public.records alter column stock type numeric(18,4) using round(stock::numeric, 4);
alter table public.records alter column amount type numeric(18,2) using round(amount::numeric, 2);
alter table public.records alter column paid type numeric(18,2) using round(paid::numeric, 2);

create index if not exists records_owner_idx on public.records (owner_id, created_at);
create index if not exists records_owner_kind_ref_idx on public.records (owner_id, kind, ref_id);
create index if not exists records_business_id_idx on public.records (business_id);
create index if not exists records_outlet_id_idx on public.records (outlet_id);

-- 6.2 Tabel Log Pengiriman Laporan Keuangan WhatsApp (Otomatis 22:00 & Manual)
create table if not exists public.wa_logs (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null references auth.users (id) on delete cascade default auth.uid(),
  business_id    uuid references public.businesses (id) on delete set null,
  report_date    text not null default '' check (char_length(report_date) <= 16),
  phone          text not null default '' check (char_length(phone) <= 24),
  status         text not null check (status in ('sent', 'pending_gateway', 'failed')),
  provider       text not null default 'none' check (char_length(provider) <= 40),
  trigger_mode   text not null check (trigger_mode in ('auto_2200', 'manual_test')),
  summary_text   text not null default '' check (char_length(summary_text) <= 2000),
  error_message  text not null default '' check (char_length(error_message) <= 300),
  created_at     timestamptz not null default now()
);

alter table public.wa_logs add column if not exists business_id uuid references public.businesses (id) on delete set null;
create index if not exists wa_logs_owner_idx on public.wa_logs (owner_id, created_at desc);
create index if not exists wa_logs_business_id_idx on public.wa_logs (business_id);

-- 6.3 Tabel Audit Keamanan & Tindakan Destruktif (Void, Delete Lintas Hari, Reset Buku, Grant Admin)
create table if not exists public.audit_logs (
  id            bigint generated always as identity primary key,
  owner_id      uuid not null references auth.users (id) on delete cascade,
  actor_uid     uuid references auth.users (id) on delete set null,
  action        text not null check (char_length(action) between 1 and 80),
  entity_table  text not null check (char_length(entity_table) between 1 and 64),
  entity_id     text not null default '' check (char_length(entity_id) <= 128),
  old_data      jsonb,
  new_data      jsonb,
  created_at    timestamptz not null default now()
);

create index if not exists audit_logs_owner_created_idx on public.audit_logs (owner_id, created_at desc);
create index if not exists audit_logs_actor_uid_idx on public.audit_logs (actor_uid);

-- ============================================================================
-- BAGIAN 7: TRIGGER INTEGRITAS BISNIS & AUTO-ONBOARDING PENGGUNA BARU
-- ============================================================================

-- 7.1 Pasang trigger updated_at pada seluruh tabel yang memiliki updated_at
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles',
    'businesses',
    'outlets',
    'business_members',
    'product_categories',
    'products',
    'customers',
    'suppliers',
    'restock_orders',
    'production_batches',
    'sales',
    'supplier_debts',
    'cash_ledger_entries',
    'records'
  ] loop
    execute format('drop trigger if exists %I_touch on public.%I;', t, t);
    execute format(
      'create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at();',
      t, t
    );
  end loop;
end $$;

-- 7.2 Kunci Immutabilitas & Terminal Void pada public.records + Audit Otomatis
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

  if new.voided and not old.voided then
    insert into public.audit_logs (owner_id, actor_uid, action, entity_table, entity_id, old_data, new_data)
    values (
      old.owner_id,
      (select auth.uid()),
      'VOID_RECORD',
      'records',
      old.id,
      to_jsonb(old),
      to_jsonb(new)
    );
  end if;

  return new;
end;
$$;

drop trigger if exists records_guard on public.records;
create trigger records_guard
  before update on public.records
  for each row execute function public.records_guard_immutable();

-- 7.3 Kunci Terminal Void pada public.sales
create or replace function public.sales_guard_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.owner_id <> old.owner_id or new.invoice_number <> old.invoice_number then
    raise exception 'owner_id dan invoice_number transaksi tidak boleh diubah';
  end if;
  if old.voided and (not new.voided or new.total_amount <> old.total_amount) then
    raise exception 'Transaksi penjualan yang sudah VOID bersifat final';
  end if;
  return new;
end;
$$;

drop trigger if exists sales_guard on public.sales;
create trigger sales_guard
  before update on public.sales
  for each row execute function public.sales_guard_immutable();

-- 7.4 Auto-Provisioning Profil, Bisnis Utama & Outlet Pusat saat User Mendaftar di Supabase Auth
create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_display text;
  v_business text;
  v_wa text;
  v_biz_id uuid;
  v_outlet_id uuid;
begin
  v_email := left(coalesce(new.email, ''), 200);
  v_display := left(
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(v_email, '@', 1), ''),
      'Pemilik Usaha'
    ),
    120
  );
  v_business := left(
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'business_name'), ''),
      'Usaha ' || v_display
    ),
    120
  );
  v_wa := left(regexp_replace(coalesce(new.raw_user_meta_data ->> 'whatsapp_number', ''), '[^0-9]', '', 'g'), 24);
  if v_wa like '0%' then
    v_wa := '62' || substr(v_wa, 2);
  end if;

  insert into public.profiles (
    uid, email, display_name, business_name, phone_number, whatsapp_number, wa_daily_report_enabled
  )
  values (
    new.id, v_email, v_display, v_business, v_wa, v_wa, (char_length(v_wa) >= 8)
  )
  on conflict (uid) do nothing;

  insert into public.businesses (owner_id, name, phone, whatsapp_number, email, is_primary)
  values (new.id, v_business, v_wa, v_wa, v_email, true)
  returning id into v_biz_id;

  insert into public.outlets (business_id, owner_id, code, name, phone, is_main)
  values (v_biz_id, new.id, 'PUSAT', 'Outlet Utama', v_wa, true)
  returning id into v_outlet_id;

  insert into public.business_members (business_id, outlet_id, user_id, role, is_active)
  values (v_biz_id, v_outlet_id, new.id, 'owner', true)
  on conflict (business_id, user_id) do nothing;

  return new;
exception
  when others then
    -- Jangan pernah menggagalkan transaksi auth.users jika terjadi konflik metadata
    return new;
end;
$$;

revoke execute on function private.handle_new_auth_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();

-- Backfill otomatis bisnis utama & outlet pusat untuk akun lama yang sudah ada sebelum migrasi v3.0
do $$
declare
  rec record;
  v_biz_id uuid;
  v_outlet_id uuid;
begin
  for rec in
    select p.*
    from public.profiles p
    where not exists (
      select 1 from public.businesses b where b.owner_id = p.uid and b.is_primary = true
    )
  loop
    insert into public.businesses (
      owner_id, name, phone, whatsapp_number, email, address, social_media, logo_url, is_primary
    )
    values (
      rec.uid,
      coalesce(nullif(trim(rec.business_name), ''), 'Usaha Saya'),
      rec.phone_number,
      rec.whatsapp_number,
      rec.email,
      rec.address,
      rec.social_media,
      rec.logo_url,
      true
    )
    returning id into v_biz_id;

    insert into public.outlets (business_id, owner_id, code, name, address, phone, is_main)
    values (v_biz_id, rec.uid, 'PUSAT', 'Outlet Utama', rec.address, rec.phone_number, true)
    returning id into v_outlet_id;

    insert into public.business_members (business_id, outlet_id, user_id, role, is_active)
    values (v_biz_id, v_outlet_id, rec.uid, 'owner', true)
    on conflict (business_id, user_id) do nothing;
  end loop;
end $$;

-- ============================================================================
-- BAGIAN 8: FUNGSI HELPER OTORISASI DI SCHEMA PRIVAT (SECURITY DEFINER)
-- ============================================================================

create or replace function private.is_email_verified()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    where u.id = (select auth.uid())
      and u.email_confirmed_at is not null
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
      select 1
      from public.admins a
      where a.uid = (select auth.uid())
        and a.role = 'super_admin'
    )
  );
$$;

create or replace function private.is_business_member(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_business_id is not null
    and private.is_email_verified()
    and exists (
      select 1
      from public.business_members bm
      where bm.business_id = p_business_id
        and bm.user_id = (select auth.uid())
        and bm.is_active = true
    );
$$;

revoke execute on function private.is_email_verified() from public, anon;
revoke execute on function private.is_super_admin() from public, anon;
revoke execute on function private.is_business_member(uuid) from public, anon;

grant execute on function private.is_email_verified() to authenticated, service_role;
grant execute on function private.is_super_admin() to authenticated, service_role;
grant execute on function private.is_business_member(uuid) to authenticated, service_role;

-- ============================================================================
-- BAGIAN 9: FUNGSI RPC TRANSAKSIONAL ACID (ATOMIC POS, PIUTANG & HUTANG)
-- ============================================================================

-- 9.1 Generator Nomor Struk Bulanan Atomik (Format: Transaksi - NN - MM - YYYY)
create or replace function public.rpc_next_invoice_number(p_sold_at timestamptz default now())
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_ym text := to_char(p_sold_at at time zone 'Asia/Makassar', 'YYYY-MM');
  v_next bigint;
begin
  if v_uid is null then
    raise exception 'Pengguna belum terautentikasi';
  end if;

  insert into public.sale_sequences (owner_id, period_ym, last_number, updated_at)
  values (v_uid, v_ym, 1, now())
  on conflict (owner_id, period_ym)
  do update set
    last_number = public.sale_sequences.last_number + 1,
    updated_at = now()
  returning last_number into v_next;

  return format(
    'Transaksi - %s - %s - %s',
    lpad(v_next::text, 2, '0'),
    substr(v_ym, 6, 2),
    substr(v_ym, 1, 4)
  );
end;
$$;

-- 9.2 Checkout Kasir (POS) Atomik: Kunci Stok FOR UPDATE, Catat Sale, Item, Kartu Stok & Jurnal Kas
create or replace function public.rpc_checkout_pos_sale(
  p_payment_method text,
  p_items jsonb,
  p_cash_tendered numeric default 0,
  p_discount_amount numeric default 0,
  p_customer_name text default '',
  p_due_date date default null,
  p_notes text default '',
  p_business_id uuid default null,
  p_outlet_id uuid default null,
  p_shift_id uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_sale_id uuid := gen_random_uuid();
  v_invoice text;
  v_ym text := to_char(now() at time zone 'Asia/Makassar', 'YYYY-MM');
  v_item jsonb;
  v_prod public.products%rowtype;
  v_qty numeric(18,4);
  v_deduct numeric(18,4);
  v_unit_cost numeric(18,4);
  v_subtotal numeric(18,2) := 0;
  v_total numeric(18,2);
  v_cogs numeric(18,2) := 0;
  v_paid numeric(18,2);
  v_change numeric(18,2) := 0;
  v_status text;
begin
  if v_uid is null then
    raise exception 'Pengguna belum terautentikasi';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Keranjang belanja tidak boleh kosong';
  end if;

  if p_payment_method = 'Hutang' and char_length(trim(coalesce(p_customer_name, ''))) = 0 then
    raise exception 'Nama pelanggan wajib diisi untuk transaksi Hutang';
  end if;

  v_invoice := public.rpc_next_invoice_number(now());

  -- Buat baris header sementara sebelum menghitung agregat baris item
  insert into public.sales (
    id, owner_id, business_id, outlet_id, shift_id, cashier_id,
    invoice_number, period_ym, payment_method, total_amount,
    customer_name, due_date, notes
  )
  values (
    v_sale_id, v_uid, p_business_id, p_outlet_id, p_shift_id, v_uid,
    v_invoice, v_ym, p_payment_method, 0,
     coalesce(trim(p_customer_name), ''), p_due_date, coalesce(trim(p_notes), '')
  );

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := coalesce((v_item ->> 'qty')::numeric, 0);
    if v_qty <= 0 then
      raise exception 'Jumlah pembelian produk harus lebih dari 0';
    end if;

    -- Kunci baris produk (FOR UPDATE) agar tidak terjadi overselling
    select * into v_prod
    from public.products
    where id = (v_item ->> 'product_id')::uuid
      and owner_id = v_uid
      and is_active = true
    for update;

    if not found then
      raise exception 'Produk tidak ditemukan atau sudah dinonaktifkan';
    end if;

    v_deduct := round(v_qty * v_prod.deduction_per_sale, 4);
    if v_prod.track_inventory and v_prod.current_stock < v_deduct then
      raise exception 'Stok % tidak mencukupi (sisa %, dibutuhkan %)',
        v_prod.name, v_prod.current_stock, v_deduct;
    end if;

    v_unit_cost := round(
      (case when v_prod.avg_unit_cost > 0 then v_prod.avg_unit_cost else v_prod.buy_price end)
      * v_prod.deduction_per_sale,
      4
    );

    insert into public.sale_items (
      sale_id, owner_id, product_id, product_ref_id, product_name, sell_unit,
      qty, stock_deduction, unit_buy_cost, unit_sell_price
    )
    values (
      v_sale_id, v_uid, v_prod.id, v_prod.ref_id, v_prod.name, v_prod.sell_unit,
      v_qty, v_deduct, v_unit_cost, v_prod.sell_price
    );

    if v_prod.track_inventory then
      update public.products
      set
        current_stock = current_stock - v_deduct,
        inventory_value = greatest(0, inventory_value - round(v_qty * v_unit_cost, 2))
      where id = v_prod.id;

      insert into public.stock_movements (
        owner_id, business_id, outlet_id, product_id, movement_type,
        source_table, source_id, reference_no, qty_delta,
        stock_before, stock_after, unit_cost, total_cost, reason
      )
      values (
        v_uid, p_business_id, p_outlet_id, v_prod.id, 'sale',
        'sales', v_sale_id::text, v_invoice, -v_deduct,
        v_prod.current_stock, v_prod.current_stock - v_deduct,
        v_unit_cost, -round(v_qty * v_unit_cost, 2), 'Penjualan POS'
      );
    end if;

    v_subtotal := v_subtotal + round(v_qty * v_prod.sell_price, 2);
    v_cogs := v_cogs + round(v_qty * v_unit_cost, 2);
  end loop;

  v_total := greatest(0, v_subtotal - coalesce(p_discount_amount, 0));

  if p_payment_method = 'Tunai' then
    if coalesce(p_cash_tendered, 0) < v_total then
      raise exception 'Uang tunai diterima (%) kurang dari total belanja (%)', p_cash_tendered, v_total;
    end if;
    v_paid := v_total;
    v_change := coalesce(p_cash_tendered, 0) - v_total;
    v_status := 'Lunas';
  elsif p_payment_method = 'Hutang' then
    v_paid := 0;
    v_change := 0;
    v_status := 'Belum Lunas';
  else
    v_paid := v_total;
    v_change := 0;
    v_status := 'Lunas';
  end if;

  update public.sales
  set
    subtotal_amount = v_subtotal,
    discount_amount = coalesce(p_discount_amount, 0),
    total_amount = v_total,
    cogs_amount = v_cogs,
    cash_tendered = case when p_payment_method = 'Tunai' then p_cash_tendered else v_paid end,
    change_amount = v_change,
    paid_amount = v_paid,
    payment_status = v_status
  where id = v_sale_id;

  if p_payment_method <> 'Hutang' and v_total > 0 then
    insert into public.cash_ledger_entries (
      owner_id, business_id, outlet_id, created_by, entry_type, direction,
      category, title, amount, payment_method, reference_table, reference_id
    )
    values (
      v_uid, p_business_id, p_outlet_id, v_uid, 'sale_cash_in', 'in',
      'Penjualan', 'Penjualan · ' || v_invoice, v_total, p_payment_method, 'sales', v_sale_id::text
    );
  end if;

  return v_sale_id;
end;
$$;

-- 9.3 Pencatatan Cicilan Piutang Pelanggan Atomik
create or replace function public.rpc_record_customer_payment(
  p_sale_id uuid,
  p_amount numeric,
  p_payment_method text default 'Tunai',
  p_notes text default ''
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_sale public.sales%rowtype;
  v_pay_id uuid := gen_random_uuid();
  v_new_paid numeric(18,2);
  v_status text;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal pembayaran piutang harus lebih dari Rp 0';
  end if;

  select * into v_sale
  from public.sales
  where id = p_sale_id and owner_id = v_uid and voided = false
  for update;

  if not found then
    raise exception 'Transaksi piutang tidak ditemukan atau sudah dibatalkan';
  end if;

  if p_amount > v_sale.remaining_amount then
    raise exception 'Nominal pembayaran (%) melebihi sisa piutang (%)', p_amount, v_sale.remaining_amount;
  end if;

  insert into public.customer_payments (
    id, owner_id, business_id, sale_id, customer_id, received_by,
    customer_name, payment_method, amount, notes
  )
  values (
    v_pay_id, v_uid, v_sale.business_id, v_sale.id, v_sale.customer_id, v_uid,
    v_sale.customer_name, p_payment_method, p_amount, coalesce(trim(p_notes), '')
  );

  v_new_paid := v_sale.paid_amount + p_amount;
  v_status := case when (v_sale.total_amount - v_new_paid) < 0.01 then 'Lunas' else 'Sebagian' end;

  update public.sales
  set paid_amount = v_new_paid, payment_status = v_status
  where id = v_sale.id;

  insert into public.cash_ledger_entries (
    owner_id, business_id, outlet_id, created_by, entry_type, direction,
    category, title, amount, payment_method, reference_table, reference_id, notes
  )
  values (
    v_uid, v_sale.business_id, v_sale.outlet_id, v_uid, 'receivable_payment_in', 'in',
    'Pemasukan piutang', 'Cicilan customer · ' || v_sale.customer_name || ' · ' || v_sale.invoice_number,
    p_amount, p_payment_method, 'customer_payments', v_pay_id::text, coalesce(trim(p_notes), '')
  );

  return v_pay_id;
end;
$$;

-- 9.4 Pencatatan Cicilan Hutang Supplier Atomik
create or replace function public.rpc_record_supplier_payment(
  p_debt_id uuid,
  p_amount numeric,
  p_payment_method text default 'Tunai',
  p_notes text default ''
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_debt public.supplier_debts%rowtype;
  v_pay_id uuid := gen_random_uuid();
  v_new_paid numeric(18,2);
  v_status text;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal pembayaran hutang harus lebih dari Rp 0';
  end if;

  select * into v_debt
  from public.supplier_debts
  where id = p_debt_id and owner_id = v_uid and voided = false
  for update;

  if not found then
    raise exception 'Catatan hutang supplier tidak ditemukan';
  end if;

  if p_amount > v_debt.remaining_amount then
    raise exception 'Nominal pembayaran (%) melebihi sisa hutang (%)', p_amount, v_debt.remaining_amount;
  end if;

  insert into public.supplier_debt_payments (
    id, owner_id, business_id, debt_id, supplier_id, paid_by,
    supplier_name, payment_method, amount, notes
  )
  values (
    v_pay_id, v_uid, v_debt.business_id, v_debt.id, v_debt.supplier_id, v_uid,
    v_debt.supplier_name, p_payment_method, p_amount, coalesce(trim(p_notes), '')
  );

  v_new_paid := v_debt.paid_amount + p_amount;
  v_status := case when (v_debt.principal_amount - v_new_paid) < 0.01 then 'Lunas' else 'Sebagian' end;

  update public.supplier_debts
  set paid_amount = v_new_paid, status = v_status
  where id = v_debt.id;

  insert into public.cash_ledger_entries (
    owner_id, business_id, outlet_id, created_by, entry_type, direction,
    category, title, amount, payment_method, reference_table, reference_id, notes
  )
  values (
    v_uid, v_debt.business_id, null, v_uid, 'supplier_payment_out', 'out',
    'Bayar hutang', 'Cicilan supplier · ' || v_debt.supplier_name,
    p_amount, p_payment_method, 'supplier_debt_payments', v_pay_id::text, coalesce(trim(p_notes), '')
  );

  return v_pay_id;
end;
$$;

-- 9.5 Pembatalan (VOID) Transaksi Penjualan Atomik: Kembalikan Stok, Batalkan Kas & Catat Audit
create or replace function public.rpc_void_pos_sale(
  p_sale_id uuid,
  p_reason text default 'Dibatalkan oleh pemilik usaha'
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_sale public.sales%rowtype;
  v_line public.sale_items%rowtype;
  v_prod public.products%rowtype;
begin
  select * into v_sale
  from public.sales
  where id = p_sale_id and owner_id = v_uid
  for update;

  if not found then
    raise exception 'Transaksi tidak ditemukan';
  end if;

  if v_sale.voided then
    raise exception 'Transaksi ini sudah berstatus VOID';
  end if;

  for v_line in select * from public.sale_items where sale_id = v_sale.id loop
    if v_line.product_id is not null and v_line.stock_deduction > 0 then
      select * into v_prod
      from public.products
      where id = v_line.product_id and owner_id = v_uid
      for update;

      if found and v_prod.track_inventory then
        update public.products
        set
          current_stock = current_stock + v_line.stock_deduction,
          inventory_value = inventory_value + v_line.line_cogs
        where id = v_prod.id;

        insert into public.stock_movements (
          owner_id, business_id, outlet_id, product_id, movement_type,
          source_table, source_id, reference_no, qty_delta,
          stock_before, stock_after, unit_cost, total_cost, reason
        )
        values (
          v_uid, v_sale.business_id, v_sale.outlet_id, v_prod.id, 'void_reversal',
          'sales', v_sale.id::text, v_sale.invoice_number, v_line.stock_deduction,
          v_prod.current_stock, v_prod.current_stock + v_line.stock_deduction,
          v_line.unit_buy_cost, v_line.line_cogs, 'VOID: ' || coalesce(p_reason, '')
        );
      end if;
    end if;
  end loop;

  update public.sales
  set
    voided = true,
    voided_at = now(),
    voided_by = v_uid,
    void_reason = left(coalesce(trim(p_reason), ''), 300),
    payment_status = 'VOID'
  where id = v_sale.id;

  update public.customer_payments
  set voided = true
  where sale_id = v_sale.id;

  update public.cash_ledger_entries
  set voided = true
  where owner_id = v_uid
    and (
      (reference_table = 'sales' and reference_id = v_sale.id::text)
      or (
        reference_table = 'customer_payments'
        and reference_id in (select id::text from public.customer_payments where sale_id = v_sale.id)
      )
    );

  insert into public.audit_logs (owner_id, actor_uid, action, entity_table, entity_id, old_data, new_data)
  values (
    v_uid, v_uid, 'VOID_POS_SALE', 'sales', v_sale.id::text,
    to_jsonb(v_sale), jsonb_build_object('voided', true, 'reason', p_reason)
  );
end;
$$;

-- ============================================================================
-- BAGIAN 10: VIEW ANALITIK REAL-TIME (SECURITY INVOKER = TRUE)
-- ============================================================================

-- 10.1 Ringkasan Eksekutif Laba-Rugi, Kas, Aset Persediaan, Piutang & Hutang per Akun
create or replace view public.v_business_financial_summary
with (security_invoker = true)
as
select
  p.uid as owner_id,
  p.business_name,
  coalesce(s_agg.active_sales_count, 0) as active_sales_count,
  coalesce(s_agg.realized_revenue, 0)::numeric(18,2) as realized_revenue,
  coalesce(s_agg.total_cogs, 0)::numeric(18,2) as total_cogs,
  (coalesce(s_agg.realized_revenue, 0) - coalesce(s_agg.total_cogs, 0))::numeric(18,2) as gross_profit,
  coalesce(c_agg.operational_expense, 0)::numeric(18,2) as operational_expense,
  (
    coalesce(s_agg.realized_revenue, 0)
    - coalesce(s_agg.total_cogs, 0)
    - coalesce(c_agg.operational_expense, 0)
  )::numeric(18,2) as net_profit,
  coalesce(c_agg.net_cash_balance, 0)::numeric(18,2) as cash_balance,
  (coalesce(pr_agg.product_asset_value, 0) + coalesce(b_agg.batch_residual_value, 0))::numeric(18,2) as inventory_asset_value,
  coalesce(s_agg.outstanding_receivables, 0)::numeric(18,2) as customer_receivables,
  coalesce(d_agg.outstanding_payables, 0)::numeric(18,2) as supplier_payables
from public.profiles p
left join lateral (
  select
    count(*) as active_sales_count,
    sum(case when s.payment_method = 'Hutang' then s.paid_amount else s.total_amount end) as realized_revenue,
    sum(s.cogs_amount) as total_cogs,
    sum(case when s.payment_method = 'Hutang' then s.remaining_amount else 0 end) as outstanding_receivables
  from public.sales s
  where s.owner_id = p.uid and s.voided = false
) s_agg on true
left join lateral (
  select
    sum(case when cle.entry_type = 'operational_expense_out' then cle.amount else 0 end) as operational_expense,
    sum(cle.signed_amount) as net_cash_balance
  from public.cash_ledger_entries cle
  where cle.owner_id = p.uid and cle.voided = false
) c_agg on true
left join lateral (
  select sum(pr.inventory_value) as product_asset_value
  from public.products pr
  where pr.owner_id = p.uid and pr.is_active = true
) pr_agg on true
left join lateral (
  select sum(pb.residual_cost) as batch_residual_value
  from public.production_batches pb
  where pb.owner_id = p.uid and pb.voided = false
) b_agg on true
left join lateral (
  select sum(sd.remaining_amount) as outstanding_payables
  from public.supplier_debts sd
  where sd.owner_id = p.uid and sd.voided = false
) d_agg on true;

-- 10.2 View Peringatan Stok Menipis (< min_stock_alert)
create or replace view public.v_low_stock_alerts
with (security_invoker = true)
as
select
  pr.id as product_id,
  pr.owner_id,
  pr.business_id,
  pr.ref_id,
  pr.sku,
  pr.name as product_name,
  pr.category_name,
  pr.current_stock,
  pr.min_stock_alert,
  case when pr.deduction_per_sale <> 1 then pr.stock_unit else pr.sell_unit end as base_unit,
  pr.buy_price,
  pr.sell_price
from public.products pr
where pr.is_active = true
  and pr.track_inventory = true
  and pr.current_stock < pr.min_stock_alert;

-- 10.3 View Pengingat Jatuh Tempo Piutang Pelanggan & Hutang Supplier
create or replace view public.v_overdue_payables_receivables
with (security_invoker = true)
as
select
  'receivable'::text as obligation_kind,
  s.id as record_id,
  s.owner_id,
  s.customer_name as party_name,
  s.invoice_number as reference_label,
  s.total_amount as principal_amount,
  s.paid_amount,
  s.remaining_amount,
  s.due_date,
  (s.due_date is not null and s.due_date < current_date) as is_overdue
from public.sales s
where s.voided = false
  and s.payment_method = 'Hutang'
  and s.remaining_amount > 0
union all
select
  'payable'::text as obligation_kind,
  sd.id as record_id,
  sd.owner_id,
  sd.supplier_name as party_name,
  sd.description as reference_label,
  sd.principal_amount,
  sd.paid_amount,
  sd.remaining_amount,
  sd.due_date,
  (sd.due_date is not null and sd.due_date < current_date) as is_overdue
from public.supplier_debts sd
where sd.voided = false
  and sd.remaining_amount > 0;

-- ============================================================================
-- BAGIAN 11: GRANTS DATA API (PRINCIPLE OF LEAST PRIVILEGE)
-- ============================================================================

grant usage on schema public to authenticated, service_role;

-- Cabut seluruh akses dari pengunjung tanpa login (anon)
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

-- Berikan hak akses tabel sesuai kebutuhan aplikasi ke role authenticated
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on
  public.businesses,
  public.outlets,
  public.business_members,
  public.product_categories,
  public.products,
  public.customers,
  public.suppliers,
  public.restock_orders,
  public.production_batches,
  public.production_batch_outputs,
  public.cashier_shifts,
  public.sale_sequences,
  public.sales,
  public.sale_items,
  public.customer_payments,
  public.supplier_debts,
  public.supplier_debt_payments,
  public.cash_ledger_entries,
  public.records,
  public.deleted_products_archive
to authenticated;

grant select, insert on
  public.stock_movements,
  public.wa_logs,
  public.audit_logs
to authenticated;

grant select, insert, delete on public.admins to authenticated;

grant usage, select on all sequences in schema public to authenticated, service_role;
grant select on
  public.v_business_financial_summary,
  public.v_low_stock_alerts,
  public.v_overdue_payables_receivables
to authenticated, service_role;

grant execute on function
  public.rpc_next_invoice_number(timestamptz),
  public.rpc_checkout_pos_sale(text, jsonb, numeric, numeric, text, date, text, uuid, uuid, uuid),
  public.rpc_record_customer_payment(uuid, numeric, text, text),
  public.rpc_record_supplier_payment(uuid, numeric, text, text),
  public.rpc_void_pos_sale(uuid, text)
to authenticated, service_role;

grant all on all tables in schema public to service_role;

-- ============================================================================
-- BAGIAN 12: ROW LEVEL SECURITY (RLS) PADA SELURUH 25 TABEL
-- ============================================================================

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles',
    'businesses',
    'outlets',
    'business_members',
    'admins',
    'product_categories',
    'products',
    'customers',
    'suppliers',
    'restock_orders',
    'production_batches',
    'production_batch_outputs',
    'stock_movements',
    'deleted_products_archive',
    'cashier_shifts',
    'sale_sequences',
    'sales',
    'sale_items',
    'customer_payments',
    'supplier_debts',
    'supplier_debt_payments',
    'cash_ledger_entries',
    'records',
    'wa_logs',
    'audit_logs'
  ] loop
    execute format('alter table public.%I enable row level security;', t);
  end loop;
end $$;

-- 12.1 Policies khusus public.profiles (kolom pemilik bernama uid)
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
  with check (uid = (select auth.uid()) and (select private.is_email_verified()));

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update to authenticated
  using (uid = (select auth.uid()) and (select private.is_email_verified()))
  with check (uid = (select auth.uid()));

-- 12.2 Policies khusus public.admins
drop policy if exists admins_select on public.admins;
create policy admins_select on public.admins
  for select to authenticated
  using (uid = (select auth.uid()) or (select private.is_super_admin()));

drop policy if exists admins_insert on public.admins;
create policy admins_insert on public.admins
  for insert to authenticated
  with check ((select private.is_super_admin()) and granted_by = (select auth.uid()));

drop policy if exists admins_delete on public.admins;
create policy admins_delete on public.admins
  for delete to authenticated
  using ((select private.is_super_admin()));

-- 12.3 Policies khusus public.businesses & public.business_members (mendukung kolaborasi staf)
drop policy if exists businesses_select on public.businesses;
create policy businesses_select on public.businesses
  for select to authenticated
  using (
    (owner_id = (select auth.uid()) and (select private.is_email_verified()))
    or (select private.is_business_member(id))
    or (select private.is_super_admin())
  );

drop policy if exists businesses_insert on public.businesses;
create policy businesses_insert on public.businesses
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select private.is_email_verified()));

drop policy if exists businesses_update on public.businesses;
create policy businesses_update on public.businesses
  for update to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_email_verified()))
  with check (owner_id = (select auth.uid()));

drop policy if exists businesses_delete on public.businesses;
create policy businesses_delete on public.businesses
  for delete to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_email_verified()));

drop policy if exists business_members_select on public.business_members;
create policy business_members_select on public.business_members
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.is_business_member(business_id))
    or exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_id = (select auth.uid())
    )
    or (select private.is_super_admin())
  );

drop policy if exists business_members_manage on public.business_members;
drop policy if exists business_members_insert on public.business_members;
create policy business_members_insert on public.business_members
  for insert to authenticated
  with check (
    exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_id = (select auth.uid())
    )
    and (select private.is_email_verified())
  );

drop policy if exists business_members_update on public.business_members;
create policy business_members_update on public.business_members
  for update to authenticated
  using (
    exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_id = (select auth.uid())
    )
    and (select private.is_email_verified())
  )
  with check (
    exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_id = (select auth.uid())
    )
    and (select private.is_email_verified())
  );

drop policy if exists business_members_delete on public.business_members;
create policy business_members_delete on public.business_members
  for delete to authenticated
  using (
    exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_id = (select auth.uid())
    )
    and (select private.is_email_verified())
  );

-- 12.4 Policies standar berbasis owner_id untuk seluruh tabel operasional CRUD
do $$
declare
  t text;
begin
  foreach t in array array[
    'outlets',
    'product_categories',
    'products',
    'customers',
    'suppliers',
    'restock_orders',
    'production_batches',
    'production_batch_outputs',
    'deleted_products_archive',
    'cashier_shifts',
    'sale_sequences',
    'sales',
    'sale_items',
    'customer_payments',
    'supplier_debts',
    'supplier_debt_payments',
    'cash_ledger_entries'
  ] loop
    execute format('drop policy if exists %I_select on public.%I;', t, t);
    execute format($sql$
      create policy %I_select on public.%I
        for select to authenticated
        using (
          (owner_id = (select auth.uid()) and (select private.is_email_verified()))
          or (select private.is_super_admin())
        );
    $sql$, t, t);

    execute format('drop policy if exists %I_insert on public.%I;', t, t);
    execute format($sql$
      create policy %I_insert on public.%I
        for insert to authenticated
        with check (
          owner_id = (select auth.uid()) and (select private.is_email_verified())
        );
    $sql$, t, t);

    execute format('drop policy if exists %I_update on public.%I;', t, t);
    execute format($sql$
      create policy %I_update on public.%I
        for update to authenticated
        using (
          owner_id = (select auth.uid()) and (select private.is_email_verified())
        )
        with check (
          owner_id = (select auth.uid())
        );
    $sql$, t, t);

    execute format('drop policy if exists %I_delete on public.%I;', t, t);
    execute format($sql$
      create policy %I_delete on public.%I
        for delete to authenticated
        using (
          owner_id = (select auth.uid()) and (select private.is_email_verified())
        );
    $sql$, t, t);
  end loop;
end $$;

-- 12.5 Policies khusus public.records (mensyaratkan profil pemilik sudah ada)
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

-- 12.6 Policies Append-Only (Tidak Boleh UPDATE/DELETE oleh User) untuk Ledger & Log Audit
do $$
declare
  t text;
begin
  foreach t in array array['stock_movements', 'wa_logs', 'audit_logs'] loop
    execute format('drop policy if exists %I_select on public.%I;', t, t);
    execute format($sql$
      create policy %I_select on public.%I
        for select to authenticated
        using (
          (owner_id = (select auth.uid()) and (select private.is_email_verified()))
          or (select private.is_super_admin())
        );
    $sql$, t, t);

    execute format('drop policy if exists %I_insert on public.%I;', t, t);
    execute format($sql$
      create policy %I_insert on public.%I
        for insert to authenticated
        with check (
          owner_id = (select auth.uid()) and (select private.is_email_verified())
        );
    $sql$, t, t);
  end loop;
end $$;

-- ============================================================================
-- BAGIAN 13: KONFIGURASI SUPABASE REALTIME
-- ============================================================================

alter table public.records replica identity full;
alter table public.wa_logs replica identity full;
alter table public.products replica identity full;
alter table public.sales replica identity full;
alter table public.customer_payments replica identity full;
alter table public.supplier_debts replica identity full;
alter table public.cash_ledger_entries replica identity full;

do $$
declare
  t text;
begin
  foreach t in array array[
    'records',
    'wa_logs',
    'products',
    'sales',
    'customer_payments',
    'supplier_debts',
    'cash_ledger_entries'
  ] loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I;', t);
    end if;
  end loop;
end $$;

commit;
```

---

## 2. Query Verifikasi & Audit Kesehatan Skema (Opsional)

Jalankan query ini di **Supabase SQL Editor** setelah skrip utama di atas selesai untuk memastikan ke-25 tabel sudah aktif dengan `rls_enabled = true` dan **0** *foreign key* tanpa indeks:

```sql
-- A. Cek seluruh 25 tabel & status Row Level Security
select
  schemaname,
  tablename,
  rowsecurity as rls_enabled
from pg_tables
where schemaname = 'public'
order by tablename;

-- B. Pastikan TIDAK ADA Foreign Key yang belum memiliki Index (hasil harus 0 baris)
select
  c.conrelid::regclass as table_name,
  c.conname as constraint_name,
  a.attname as unindexed_fk_column
from pg_constraint c
join pg_attribute a
  on a.attrelid = c.conrelid
  and a.attnum = any(c.conkey)
where c.contype = 'f'
  and c.connamespace = 'public'::regnamespace
  and not exists (
    select 1
    from pg_index i
    where i.indrelid = c.conrelid
      and i.indpred is null
      and i.indkey[0] = a.attnum
  );

-- C. Cek View Analitik & Fungsi RPC Transaksional
select table_name as view_name
from information_schema.views
where table_schema = 'public'
order by table_name;
```
