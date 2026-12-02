# Jejakarsa — Survey Studio (Questionnaire R3)

Patch untuk V4.7 / Motion III yang telah memiliki Questionnaire R2 dan Monitoring.
Hanya questionnaire dan satu pembungkus route admin yang berubah. Tidak ada perubahan
pada package.json, globals.css, editorial, monitoring, motion, atau kredensial.

## Instalasi
1. Backup database dan source. Hentikan dev server. Ekstrak ZIP ke root lombahub v3.
2. Jalankan `npm run verify` (target feedback 17 groups; audit lainnya tetap target versi lama).
3. `npm run dev` untuk SQLite. Kolom form_config dan locked ditambah otomatis pada database
   feedback lokal; tidak ada tabel editorial yang diubah. Jangan hapus feedback.sqlite.
4. Untuk Supabase produksi yang sudah memiliki tiga tabel feedback R2, buka SQL Editor,
   jalankan **questionnaire/supabase-form-builder.sql**. Tidak perlu mengulang SQL monitoring
   atau SQL feedback lama. Migrasi SQL bersifat aditif, dapat diulang, dan mempertahankan data.
   Jika proyek benar-benar baru: jalankan questionnaire/supabase.sql lalu migrasi form builder.
   Jangan menjalankan SQL dasar R2 sesudah migrasi baru karena fungsi manage lama bisa tertimpa.
5. Pastikan query berhasil sebelum deploy. Git add hanya berkas patch, commit dan push.
   Tidak perlu env baru. Verifikasi Vercel production (bukan Preview) dan admin feedback.

## Penggunaan
- Survei lama tetap dapat dilihat, dijalankan, dihentikan dan diekspor dengan pertanyaan v1 asli.
- Untuk editor, nonaktifkan survei yang aktif. Buat periode baru dari template awal atau salinan
  periode kustom terakhir. Draf yang belum pernah aktif bisa diedit langsung; klik Simpan.
- Tambah/hapus/geser pertanyaan. Jenis: pilihan tunggal, multi, dropdown, skala, pendek, paragraf.
  Skala mulai 0 atau 1, akhir sampai 10; label tiap nilai, tombol atau slider, opsi tidak tahu.
  Slider tidak otomatis mengirim nilai tengah; pengguna memilih/mengonfirmasi secara sadar.
- Maks. 20 pertanyaan, 20 opsi pilihan, label 300 karakter, pilihan 120 karakter,
  jawaban pendek 200 karakter dan paragraf 800 karakter. Total jawaban JSON dibatasi 14.000 byte
  untuk tetap aman dengan batas penyimpanan dan API sebelumnya. Ringkas jawaban jika melebihi.
- Setelah aktif, skema pertanyaan dikunci. Untuk perubahan isi pertanyaan: pause, simpan periode
  baru, aktifkan. Jawaban lama tidak ikut berubah atau terhapus. Untuk mengubah waktu/judul/teks
  undangan pada periode kustom yang sudah terkunci, gunakan panel pengaturan undangan; respons,
  penolakan dan status jeda yang sudah dicatat tidak direset. Periode lama v1 memakai aturan lama.
- Mode tab terlihat menghitung waktu meski pengguna diam (tab harus terlihat); mode aktif
  mengecualikan idle >2 menit; mode engaged memakai navigasi atau ambang alternatif.
  Pilih tab terlihat, 2 menit, untuk kasus HP yang dibiarkan menyala. Batas 1–15 menit untuk
  awal; jeda 5–10080 menit; maksimum 1 atau 2 undangan. Popup tetap ditunda ketika pengguna
  sedang mengisi input, membuka dialog, halaman detail atau halaman lain yang tidak aman.
  Notifikasi berupa undangan dalam website, bukan push notification Android.
- Pengambilan konfigurasi pada mount dan navigasi/visibility dengan throttling 60 detik,
  pemeriksaan ulang sebelum alokasi. Tidak ada polling server setiap detik. Perubahan admin
  tidak dikirim real-time ke tab lama tanpa aktivitas; refresh/navigasi/tab focus membantu.
  Timer hanya lokal. Penghitung sesi idle 30 menit. Penolakan permanen dan submit dihormati.
- Hasil: pilih periode, grafik batang jumlah/persentase, mean sesuai rentang skala, komentar,
  cari ID respons, pagination 50 respons, detail masing-masing. JSON seluruh jawaban dan
  definisi formulir, PDF (cetak browser A4, TNR 12) statistik dan semua ID respons.
  ID respons pseudonim bukan nama, UUID perangkat, atau ID monitoring; tidak menghubungkan
  kedua modul. ID mentah browser/hash tetap tidak diekspor.
- Saklar darurat lama JEJAKARSA_FEEDBACK_DISABLED=1 tetap berlaku.

## Verifikasi wajib
- Jalankan audit, typecheck, build; coba Chrome/HP, dropdown, pilihan eksklusif, slider,
  pertanyaan wajib, submit dua tab, refresh setelah submit, mode tab terlihat 2 menit,
  menolak/menunda, edit timing saat aktif, pause, periode baru, pembacaan v1, ekspor A4.
- Test dengan periode internal sebelum publik. Setelah uji, pause dan buat periode nyata.
- Audit lokal 17 kelompok lulus menggunakan SQLite dan stub framework; strict TS modul
  pertanyaan, policy, config, browser dan report lulus. Monitoring 13, motion 13 lulus pada
  salinan baseline. Audit sistem utama pada rekonstruksi sumber belum tuntas karena baseline
  lama tidak lengkap; tidak ada perubahan logika utama dalam patch. Build Next.js, UI React,
  PostgreSQL Supabase dan layout PDF cetak browser belum diuji langsung.
- Untuk rollback, pause survei dulu. Jika mengembalikan kode R2, periode v2 tidak dapat
  ditampilkan oleh R2; pertahankan data dan migrasi. Gunakan periode v1 yang masih dapat dibaca
  atau buat periode legacy baru setelah pause. Jangan drop kolom atau tabel berisi respons.
