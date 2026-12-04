# V5.0.2 — Mobile actions & disclosure motion

Basis: ZIP sumber yang tersedia, patch V5.0 dan V5.0.1. Patch ini hanya mengubah interaksi publik dan preview terkait. Jika app-frame atau motion telah Anda edit sendiri, gunakan file .patch dan `git apply --check` sebelum memasang; jangan menimpa revisi lokal yang berbeda.

- Hero: pada container <=640px, pendaftaran satu baris penuh, Simpan/Bandingkan/Salin satu baris tiga kolom, panduan satu baris tersendiri. Label sekunder disembunyikan pada container <=420px tetapi nama aksesibel tetap tersedia. Desktop mempertahankan flex sebelumnya.
- Motion: tindakan yang benar-benar mengubah aria-pressed menggunakan destinasi sidebar yang terlihat; pada mobile, fallback adalah tombol hamburger. Notifikasi oranye muncul setelah durasi transfer 580ms. Notifikasi per jenis dan ID bersifat sementara, hilang ketika menu dibuka atau seluruh pilihan yang belum dilihat dibatalkan. Penghitung sidebar dan localStorage tidak diubah. Reduced motion mempertahankan indikator tanpa animasi.
- Jadwal: tiga tahap awal tetap terlihat; tombol ekspansi selalu berada setelah daftar tambahan dan berubah menjadi Tutup ketika terbuka. Transisi grid 420ms, tanpa pengubahan urutan/ID tahap. Konten tertutup inert.
- Tentang lomba, sumber persyaratan, rincian wilayah, dan catatan pemeriksaan: transisi tinggi native details 420ms pada browser yang mendukung details-content/interpolate-size; fallback tetap dapat dibuka dan ditutup.

## Pasang dan uji

Simpan perubahan lokal terlebih dahulu. Ekstrak file ke root proyek, atau gunakan patch terpisah setelah `git apply --check`. Jangan ekstrak ke app/app. Restart dev server; jika hasil kompilasi lama masih muncul, hapus .next setelah server dihentikan.

`node scripts/audit-detail-presentation.cjs`, `node motion/audit.cjs`, `npm run verify`.

Hasil pada lingkungan pembuat patch: 54 regresi utama, 22 feedback, 13 monitoring, 20 motion, 12 presentasi detail lulus dengan framework stub. Chromium fixture: 280,329,412,439,768,1440 px untuk layout/jadwal/sumber; transfer mobile 329/412 dan desktop 1440 dengan kode motion aktual dan binding event simulasi; uraian panjang buka/tutup. Tidak ada pengujian React/Next penuh, Supabase produksi, atau perangkat fisik. Tidak ada dependensi baru.

Rollback berisi versi asal file yang diganti, bukan snapshot lengkap proyek Anda; dua file komponen/helper baru tidak digunakan lagi setelah rollback. Lebih aman memakai Git untuk membatalkan commit yang bersangkutan.
