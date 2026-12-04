# Jejakarsa V5.1 — Editorial & Partnership System

Patch bersifat tambahan di atas V5.0.2. Dibuat dari ZIP utama dan patch yang tersedia, bukan checkout terbaru Anda. Tidak berisi database lokal, kredensial, `node_modules`, atau `.next`. Jangan menimpa file yang telah Anda ubah sendiri tanpa membandingkan diff. Buat commit/cadangan terlebih dahulu.

## Pemasangan bertahap

1. `git status`; commit pekerjaan lokal dan buat `git branch backup-before-v51`.
2. Ekstrak ZIP ke root proyek (direktori yang mempunyai `package.json`). Jangan mengekstrak ke folder `app`.
3. Jalankan isi `achievement/supabase.sql` di Supabase SQL Editor (database staging terlebih dahulu bila tersedia). Migrasi menambah tabel/RPC/bucket privat, tidak menghapus tabel lama. Gunakan `JEJAKARSA_DB_URL`, `JEJAKARSA_DB_KEY` (service role, server saja) serta `JEJAKARSA_OWNER_KEY` yang sudah digunakan admin. Jangan menambahkan `NEXT_PUBLIC_` pada service role. Fitur prestasi tidak menggunakan fallback SQLite; tanpa Supabase, formulir menampilkan keadaan tidak tersedia.
4. Hentikan server, hapus `.next` jika diperlukan, lalu `npm run dev`. Jalankan `npm run verify`, `node scripts/audit-detail-presentation.cjs` dan `node achievement/audit.cjs`. Jangan deploy sebelum typecheck/build dan pengujian Supabase benar-benar lulus.
5. Buka `/admin/review/bagikan-prestasi`. Pada Individu dan Mitra, klik Edit formulir, periksa pertanyaan, simpan draf bila perlu, lalu Terbitkan versi baru. Formulir belum terbuka sampai versi pertama diterbitkan. Atur nomor WhatsApp (kode negara tanpa +) dan batas penyimpanan di Pengaturan.
6. Tambah mitra uji, buat undangan, buka pada browser lain, aktifkan, kirim data uji dan unduh lampiran sebagai admin. Uji pencabutan undangan/sesi, masa berlaku, dan akses silang. Jangan menggunakan data mahasiswa asli sebelum lulus uji staging dan kebijakan privasi disiapkan.
7. Ganti Prompt Master Cari Lomba mengikuti dokumen/snippet V5.1. Impor hanya draf. Periksa sumber asli sebelum menekan Setujui usulan pemeriksaan. Status AI tidak otomatis menjadi terverifikasi.

## Keputusan implementasi

- Identitas mitra berdasarkan UUID dan cookie sesi HttpOnly, bukan IP. Token undangan acak, hash disimpan server-side. Link berisi fragment, bukan parameter/path server. Undangan dapat sekali/berulang, berjangka atau permanen. Sesi dapat 1/7/30/90/180/360 hari, kustom atau tanpa kedaluwarsa server. Cookie diperbarui dengan maksimum 360 hari setiap kunjungan yang memeriksa sesi. Hapus cookie/perangkat baru tetap memerlukan aktivasi. Nonaktifkan mitra mencabut seluruh sesi dan undangan; aktivasi ulang memerlukan undangan baru. Pengubahan durasi mitra berlaku untuk sesi baru.
- Draf tersimpan terpisah dari versi aktif. Mitra dapat melihat maksimum 50 pengiriman terakhir dari sesi browser sendiri (tanggal dan status saja). Pengajuan menyimpan snapshot pertanyaan, persetujuan, nama dan ID mitra, waktu, browser, IP jika tersedia dari header proxy Vercel terpercaya. IP tidak dipakai sebagai identitas. Admin dapat menghapus IP lama dan pengajuan. Atur pemberitahuan privasi dan retensi sebelum rilis.
- Upload langsung dengan signed upload URL Supabase. Kuota internal dan rate limit, batas tipe/ukuran, pemeriksaan signature, bucket privat dan signed download URL hanya bagi admin. Pemeriksaan signature bukan antivirus. Jangan membuka file tidak tepercaya tanpa pemeriksaan tambahan. Bersihkan unggahan tertunda lewat Pengaturan (lebih dari 24 jam), rutin. Kuota default 300 MB adalah batas internal, bukan jaminan penggunaan gratis. Tidak ada background cleanup otomatis.
- UI formulir menggunakan modal native, step transition, reduced motion, progress, konfirmasi keluar, pengiriman idempotent. Tidak ada auto-publish Kisah Juara. Admin dapat meninjau pengajuan dan meneruskan proses editorial secara manual.
- Filter Mahasiswa merupakan cakupan penemuan; syarat umum tidak otomatis menyatakan D3/D4/S1/S2 memenuhi. Nilai lama dipertahankan; perbarui draf jika sumber menyebut mahasiswa umum.
- Rollback: kembalikan source yang berubah melalui git. Jangan hapus tabel/bucket bila sudah ada data. File baru harus dihapus jika rollback manual. Nonaktifkan formulir sebelum rollback bila sudah dipakai.

## Batas pengujian

Lingkungan pembuatan tidak mempunyai dependency React/Next/Supabase yang terpasang. Tidak ada akses ke Supabase produksi. Audit lokal adalah pemeriksaan kode/validasi dan simulasi, bukan bukti migrasi atau end-to-end produksi berhasil. Jalankan checklist staging sebelum rilis.
