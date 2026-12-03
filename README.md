# Kasir POS · Warung Mama Imah

Aplikasi kasir (POS) untuk warung seblak: katalog dengan varian (level pedas, tipe, topping), keranjang,
pembayaran tunai/QRIS/transfer/ojol, struk thermal 58/80 mm, stok bahan baku berbasis resep,
pengeluaran, laporan harian/mingguan/bulanan, dan scan barcode (kamera atau scanner USB/Bluetooth).

Dibangun dengan **Next.js (App Router)** dan **Tailwind CSS v4**.

## Menjalankan

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start   # mode produksi
```

## Mode demo vs online

Tanpa konfigurasi, aplikasi berjalan dalam **mode demo**: semua data tersimpan di `localStorage` browser.

Untuk menyinkronkan tablet kasir dan HP owner, salin `.env.example` menjadi `.env.local`, lalu isi
`NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Skema yang diharapkan backend online
tercatat di bagian atas `lib/data/supabase-backend.js`.

## Struktur

```
app/                    route Next.js (/kasir, /transaksi, /laporan, /menu, /stok, /biaya, /setelan)
components/             komponen React + Tailwind (AppShell, Receipt, ui.jsx, screens/*)
lib/core/               store (useSyncExternalStore), pembungkus aksi, format angka/tanggal
lib/domain/             logika bisnis murni: keranjang, stok, laporan, barcode, data contoh
lib/data/               backend demo (localStorage) & Supabase
lib/actions/            aksi per layar (mengubah state)
lib/features/           cetak, scanner, unduh, gambar, data demo
```
