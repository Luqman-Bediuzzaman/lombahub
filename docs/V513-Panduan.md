# Jejakarsa V5.1.3 — Interaction & Visual Refinement

Basis: rekonstruksi source V5.1.2 (ZIP utama dan patch sebelumnya), bukan snapshot lokal terbaru.

1. Cadangkan perubahan lokal. Ekstrak patch ke root proyek. Jangan timpa perubahan lokal pada file yang sama tanpa memeriksa diff.
2. Jalankan `achievement/supabase-v513-reference.sql` melalui Supabase SQL Editor (uji staging jika tersedia). Migrasi hanya menambahkan nomor referensi, indeks unik, constraint, fungsi dan default. Memerlukan skema V5.1 yang sudah terpasang. Jalankan sebelum mengaktifkan kode baru. Migrasi mengunci tabel pengajuan selama backfill; pilih waktu sepi. UUID dan pengajuan/lampiran lama dipertahankan. SQL dibungkus transaksi dan dapat dijalankan ulang.
3. Verifikasi di SQL Editor:
```sql
select count(*) as total, count(reference_code) as berkode, count(distinct reference_code) as unik
from public.jk_achievement_submissions;
```
Ketiga angka harus sama.
4. Jalankan `node achievement/audit.cjs`, `npm run typecheck`, lalu `npm run build`. Jangan deploy jika ada kegagalan. `npm run start` untuk pengujian production lokal.
5. Uji Individu, Mitra aktif, dialog kemitraan, pilihan tunggal/ganda, buka-tutup dropdown, navigasi, unggah, submit, salin referensi, dan pencarian JP pada Kotak Masuk. Pengaturan wajib disimpan. Uji data lama, pengiriman ulang, serta akses tanpa izin. Pengujian dengan database produksi dapat membuat data sungguhan; gunakan data uji dan hapus melalui admin.

## Rollback
Ekstrak rollback source ke root proyek. File baru ChoiceField.tsx dan SubmissionSuccess.tsx boleh dihapus setelah rollback; tidak diimpor lagi. Pertahankan migrasi SQL: kode V5.1.2 tidak menggunakan kolom tambahan dan default database tetap membuat referensi. Jangan menghapus nomor referensi yang sudah diberikan ke pengguna.

## Pengujian dan batasan
Audit Achievement/Editorial 23, Questionnaire 25, Monitoring 13, Motion 20, Detail 12 lulus (validator asli, simulasi API/framework, SQLite untuk audit yang terkait). Fixture JSX/CSS Chromium diuji pada 280/329/412/768/1440 px; layout, ukuran kontrol, native radio dan reduced-motion diperiksa. Bukan React runtime atau pengujian database nyata. Registry npm tidak dapat diakses (EAI_AGAIN), sehingga typecheck/build Next.js dengan SDK asli belum dijalankan. SQL diperiksa statis, belum dijalankan pada PostgreSQL/Supabase. Jangan menganggap patch siap produksi sebelum pengujian lokal.

Tidak ada perubahan Prompt Master, konfigurasi mitra, token, sesi, izin publikasi, atau WhatsApp.
