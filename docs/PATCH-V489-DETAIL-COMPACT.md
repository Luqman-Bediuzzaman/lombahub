# V4.8.9 — Detail Lomba: Compact Information

## Pemasangan

Patch mandiri untuk Detail Lomba dan editornya. Dapat dipasang pada V4.8.7 atau V4.8.8; tidak memasang atau menggantikan V4.8.8. Konfigurasi `vercel.json` (region Tokyo dan cron) tidak disertakan. Ekstrak dari root proyek; ganti file sesuai path. Tidak perlu SQL, perubahan environment variable atau dependency baru.

Jalankan `npm run verify`, `node scripts/audit-detail-presentation.cjs`, kemudian `npm run dev`. Uji Detail Lomba yang punya banyak syarat, tahapan, gelombang, dan deskripsi panjang pada lebar mobile serta desktop. Uji membuka/menutup Tentang lomba, sumber bukti tiap syarat, jadwal, rincian persiapan, Simpan, Bandingkan, Salin tautan, serta tautan pendaftaran dan panduan. Uji editor: tambah, ubah dan urutkan tahap, simpan draf, periksa pratinjau; terbitkan hanya jika siap.

## Perubahan

- Header Kembali dan Pengumuman resmi berada dalam satu baris; tautan tidak dibuat jika tidak tersedia.
- Hero memakai ringkasan, biaya, jam/tanggal, tim/jenjang, lokasi dan tenggat pengumpulan. Catatan biaya lengkap tetap terlihat; newline didukung. Warna dan fungsi tombol tetap.
- Tentang lomba membuka dialog native: bottom sheet di mobile, modal di desktop. Deskripsi, tema, hadiah (jika tersedia) saja; tidak mengulang organizer sebagai metadata. Tidak mengubah naskah dalam database. Escape, klik luar, dan tombol tutup didukung; fokus kembali ke pemicu. Animasi masuk menghormati reduced motion.
- Aturan eligibility dan bukti tidak diubah. Status dan tombol Sumber berdampingan. Ketentuan kampus/wilayah tambahan tetap ditampilkan jika belum terwakili secara tekstual; jawaban Indonesia negatif/tidak pasti tidak disembunyikan. Jawaban Ya pada lingkup Nasional tidak diulang.
- Jadwal menggunakan ID, tanggal, format, lokasi dan urutan existing. Tiga tahap pertama langsung terlihat; tahap lain dapat dibuka. Tulis tiap batas gelombang sebagai satu tahap. Ini bukan model rentang tanggal atau biaya gelombang baru; `deadline` tetap satu tanggal utama dan aturan tenggat WIB tetap sama.
- Persiapan: judul setiap langkah langsung terbaca; rincian >100 karakter tersedia melalui disclosure. Label wajib seragam dirangkum bila semua langkah wajib. Tidak ada perubahan ID checklist. CTA Simpan tidak diulang; link Tersimpan muncul bila lomba telah disimpan.
- Sumber: penggabungan hanya untuk URL persis sama, kecuali fungsi pendaftaran/panduan yang berbeda tetap dipertahankan. Nama dokumen tambahan dapat dibuka; catatan internal sumber tidak baru dipublikasikan. Status dan tanggal pemeriksaan dipertahankan.
- Admin: textarea biaya (batas validasi lama 500 karakter), panduan mengisi ringkasan dan deskripsi, jadwal dapat dilipat dan diurutkan, pratinjau memakai komponen isi Tentang Lomba dan jadwal yang sama. Import JSON, publikasi dan validator tidak diubah.

## Verifikasi

Audit utama 54 kelompok (framework stub bawaan + stub sementara react-dom karena dependensi tidak disertakan), Questionnaire 25, Monitoring 13, Motion 18 pada baseline V4.8.7. Audit detail baru 5 kelompok memakai mock JSX. Chromium fixture memakai JSX hasil renderer sederhana, CSS produksi dan binding event simulasi: layout/dialog/disclosure lulus pada 280, 320, 375, 439, 768, 1440 px. Tidak ada overflow horizontal di fixture. Full typecheck dan build dicoba, terhenti `next: not found`. Belum diuji React runtime, Android fisik, Windows fisik, Vercel atau Supabase produksi. Jangan menganggap fixture sebagai uji end-to-end.

## Rollback

Ekstrak ZIP rollback ke root proyek. Hapus tiga file baru bila ingin kembali persis ke baseline: `components/opportunity-about-sheet.tsx`, `components/opportunity-detail-information.tsx`, `scripts/audit-detail-presentation.cjs`, serta dokumen ini. File baru yang tidak direferensikan tidak mengubah tampilan setelah rollback. Tidak ada migrasi data yang perlu dibatalkan. Jangan reset seluruh repo: region, Questionnaire, Motion, dan pekerjaan lain harus tetap dipertahankan.
