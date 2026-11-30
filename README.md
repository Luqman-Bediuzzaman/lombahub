# Jejakarsa

Direktori lomba mahasiswa dan Kisah Juara. Pengguna dapat mencari, memeriksa persyaratan, membandingkan sampai tiga lomba, menyimpan pilihan serta mengatur persiapan. Redaksi mengelola draf dan versi terbit secara terpisah.

## Menjalankan

Gunakan Node.js 24 (disarankan; minimum 22.13 untuk SQLite lokal), npm dan konfigurasi dari `.env.example`.

```bash
npm ci
npm run dev
```

Buka `http://localhost:3000`. Ruang redaksi: `/admin/review`. Development memakai Webpack untuk menghindari looping yang teramati pada Turbopack lokal. `npm run dev:turbo` tetap tersedia untuk diagnosis. Build produksi tetap memakai `next build` (Turbopack). Jangan salin `.next` atau `node_modules` dari proyek berbeda jika melakukan instalasi bersih.

```bash
npm run verify
```

`verify` menjalankan `audit`, `typecheck` (termasuk `next typegen`) dan `build` secara berurutan. Tes audit menguji sumber TypeScript, aturan, SQLite, dan aksi admin dengan stub untuk API framework; bukan pengganti pengujian browser atau Supabase.

Jika SQLite lokal masih memicu file watcher, lihat prosedur opsional salin database ke luar proyek di [audit stabilitas V3](docs/AUDIT-STABILITAS-V3.txt). Tidak ada pemindahan otomatis dan database lama tetap menjadi default.

## Struktur aktif

- `app/` — rute publik, admin, API dan stylesheet yang aktif. Tidak ada `app/app/`.
- `components/` — komponen UI, provider browser, komponen artikel dan editor.
- `lib/` — model, data contoh, kelayakan, rekomendasi, penyimpanan redaksi dan validasi.
- `editorial/` — SQL asli pemasangan database Supabase.
- `public/` — aset publik.
- `scripts/` — persiapan redaksi dan tes.
- `docs/` — dokumentasi operasional, rancangan lama (referensi), audit dan panduan migrasi.
- `.jejakarsa-local/` — database SQLite lokal yang dibuat saat diperlukan; privat, tidak masuk Git.
- `.env.local` — konfigurasi privat milik pengguna; tidak masuk Git.

## Operasional redaksi

Lihat [panduan redaksi](docs/operasional/MULAI-REDAKSI.md), [impor naskah](docs/operasional/PANDUAN-IMPOR-NASKAH.md), [tenggat](docs/operasional/PANDUAN-TENGGAT-TERLEWATI.md), [form prestasi](docs/operasional/PETUNJUK_BAGIKAN_PRESTASI.md) dan [audit stabilitas terbaru](docs/AUDIT-STABILITAS-V3.txt).

Mode lokal bisa memakai SQLite; deployment produksi memerlukan Supabase untuk redaksi. Publikasi lokal tidak otomatis masuk ke database produksi. `JEJAKARSA_KATALOG_LIVE=1` menghubungkan katalog publik ke redaksi; sebelum publikasi pertama, fallback contoh adalah perilaku asli. Katalog yang telah diluncurkan tetap kosong setelah seluruh lomba ditarik atau kedaluwarsa, tidak kembali ke demo. Kisah Juara mempunyai alur publikasi sendiri. Form pengajuan prestasi menggunakan URL Google Forms yang dikonfigurasi terpisah.

Profil, catatan, daftar persiapan dan pilihan pengguna masih di localStorage browser; tidak ada akun publik atau sinkronisasi antarperangkat. Akses admin berupa kunci pemilik di server. Jangan unggah `.env.local`, SQLite, cadangan ZIP atau riwayat Git ke layanan publik.

Rancangan lama ada di `docs/referensi/` dan bukan sumber kebenaran implementasi saat ini. Jangan menggunakan installer visual lama untuk mengubah source aktif.
