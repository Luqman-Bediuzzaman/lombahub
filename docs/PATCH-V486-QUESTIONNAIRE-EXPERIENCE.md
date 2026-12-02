# V4.8.6 — Questionnaire experience

Basis: V4.8.4 Adaptive Loading + V4.8.5 Questionnaire Copy. Patch ini menyertakan perbaikan copy V4.8.5; tidak perlu memasang V4.8.5 terpisah. Tidak berisi ulang file V4.8.4 dan tidak mengubah fitur di luar Questionnaire.

## Pemasangan
1. Backup source, hentikan dev server. Pastikan V4.8.4 sudah terpasang. Ekstrak ZIP ke root `lombahub`, ganti file yang sama.
2. Supabase SQL Editor: jalankan **questionnaire/supabase-thank-you.sql** (R3 `supabase-form-builder.sql` harus sudah terpasang). Jalankan sebelum deploy agar pengaturan undangan/penutup versi baru dapat disimpan. Jangan jalankan ulang SQL R3 setelahnya tanpa menjalankan kembali migrasi ini. Untuk SQLite lokal tidak diperlukan SQL.
3. `npm run verify`, kemudian `npm run dev`. Uji manual, baru commit/push. Tidak perlu mengganti env atau mengaktifkan periode baru.
4. Admin > Feedback Pengguna > Pengaturan survei > Ubah waktu, teks undangan dan ucapan terima kasih. Atur judul (maks. 100 karakter) dan isi (maks. 350 karakter). Simpan pengaturan. Draf baru juga mempunyai bagian Ucapan setelah mengirim. Teks lama yang belum memiliki dua field ini memakai default. Untuk periode legacy v1 teks default berlaku; hanya v2 memiliki konfigurasi edit seperti R3.

## Perilaku
- Seluruh skala linear lama maupun baru ditampilkan sebagai native range, angka satu baris, termasuk N/A jika tersedia. Nilai tengah hanya posisi awal, tidak otomatis menjadi jawaban. Tap/geser, keyboard atau tombol pilih nilai tengah. Snapshot `scaleStyle: buttons` lama tidak diubah; JSON lama masih diterima, preview dan tampilan pengguna sama-sama memakai slider. Default baru slider.
- Selanjutnya: konten lama keluar ke kanan, konten baru masuk dari kiri; Kembali sebaliknya. Transisi keluar 130 ms, masuk 280 ms. Tombol navigasi tetap; progres bergerak saat step berubah, jawaban sebelumnya dipertahankan. Tidak ada gesture swipe global agar tidak konflik dengan slider dan scroll. Untuk v1 progres dihitung dari seluruh 11 langkah (termasuk 3 opsional), label lama dipertahankan.
- Setelah server mengembalikan `submitted`, penutup menampilkan centang, bintang, konfeti sekali. Pesan error, survei tidak aktif, atau sudah mengisi saat membuka ulang tidak menampilkan konfeti. Reduced motion mengikuti preferensi sistem.
- V4.8.5: teks undangan per-browser dihapus, jumlah dan tanpa nama tetap.
- SQL hanya memperluas allowlist RPC pengaturan yang sudah ada; tidak menambah tabel/kolom, tidak menghapus data atau mengubah snapshot pertanyaan. Pengaturan tetap di JSONB `form_config`. Revisi, otorisasi, dan lock tetap berlaku.

## Uji yang dilakukan / perlu dilakukan
- Audit Questionnaire 25/25 (22 lama + 3 baru), SQLite terisolasi, API dan mock remote; Monitoring 13/13, Motion 18/18. Strict TS helper konfigurasi/pertanyaan/JSON lulus. Fixture CSS Chromium pada lebar 280/320/375/430/768 px, 5 dan 11 angka satu baris tanpa overflow dialog dan keyboard range lulus. Fixture bukan aplikasi React.
- Audit utama berjalan sebagian, berhenti pada import react-dom yang tidak tersedia di lingkungan. Full Next typecheck/build, browser React dan migrasi Supabase produksi belum dijalankan. Uji di HP: slider 1–5/0–10, N/A, kembali (jawaban tetap), required/opsional, animasi dua arah, pengiriman sukses/gagal, buka ulang setelah submit, edit judul/isi pada periode aktif, refresh, dan reduced motion.
- Gunakan profil browser baru/incognito untuk pengujian sukses jika browser sebelumnya sudah submit; jangan reset respons atau periode produksi hanya untuk mengulang animasi.

## Rollback
ZIP rollback mengembalikan file yang ditimpa ke V4.8.4 (sebelum V4.8.5). SQL baru kompatibel dengan aplikasi lama dan boleh dibiarkan; tidak perlu menghapus data. File baru `questionnaire/supabase-thank-you.sql` dan dokumen ini dapat dihapus dari source setelah rollback bila ingin bersih. Jangan hapus data JSONB/response; aplikasi lama mengabaikan teks penutup tambahan.
