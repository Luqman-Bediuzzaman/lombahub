# Jejakarsa V5.0 — Competition Brief & Editorial Flow

## Cakupan
Detail lomba disusun ulang sebagai halaman pengambilan keputusan. Poster asli memakai URL/upload yang telah dimiliki katalog, ditampilkan tanpa pemotongan, dengan dialog pembesaran. Jika poster tidak tersedia atau gagal dimuat, area poster tidak ditampilkan. Ringkasan kartu tidak diulang di hero; Tentang lomba tampil langsung, dan deskripsi lama yang sangat panjang dapat dibuka sepenuhnya. Tema/hadiah tampil jika tersedia. Pendaftaran dan panduan ditempatkan dekat informasi utama. Jadwal tetap mengikuti urutan admin dan tidak kehilangan tahap.

Rincian pemeriksaan syarat berada di dialog desktop atau bottom sheet mobile. Hasil tidak sesuai dan kendala kesiapan yang dapat diketahui tetap tampak pada halaman; data asal institusi/wilayah yang belum terwakili disediakan dalam panel, tanpa menyalin kembali nilai audit-region buatan program. Duplikasi literal disaring, tetapi dua pernyataan yang berbeda tidak otomatis dianggap sama karena bisa berisi pengecualian penting. Status verifikasi sumber tidak dipakai sebagai hasil kecocokan profil.

Tersimpan menjadi satu-satunya tempat tampilan daftar persiapan peserta. Rincian dan sumber dari data yang sama kini dapat dibuka per langkah, tanpa mengganti ID, logika checkbox, progres, milestone, catatan, atau status. Kebijakan lama tentang lomba keluar katalog/ruang kerja tidak diubah.

Admin mempunyai pratinjau Detail Lomba yang menggunakan komponen publik yang sama (tanpa tombol mutasi pengguna), pratinjau persiapan Tersimpan, petunjuk singkat pada data jenjang, kampus, wilayah, tenggat karya, dan peringatan penyajian non-blocking (termasuk potensi salah pemetaan tanggal penyisihan). Aturan penyimpanan/publikasi, format JSON, validasi server, sumber dan ID tetap kompatibel. Kewajiban bersyarat harus dijelaskan pada judul/rincian, dengan sumber yang diperiksa. Catatan biaya dan ketentuan yang mengubah keputusan tidak boleh dipotong.

## Dasar patch dan pemasangan
Patch dibuat dari ZIP utama yang tersedia ditambah V4.8.3–V4.8.7 serta V4.8.9; V4.8.8 tidak dipasang karena sebelumnya ditunda. File pada komputer Anda yang disebut V4.9.2 belum tersedia sebagai satu snapshot utuh. Karena itu, buat commit/branch cadangan dan periksa diff apabila ada perubahan lokal pada file yang sama. Jangan menimpa versi baru yang belum dibandingkan. Tidak ada `.env.local`, database lokal, paket dependensi, atau `vercel.json` di arsip. Tidak ada SQL atau migrasi database baru.

1. Pastikan working tree bersih (`git status`), dan buat branch cadangan, misalnya `git branch backup-before-v5`.
2. Ekstrak patch ke root proyek (sejajar package.json), bukan ke app/app.
3. Periksa `git status` dan `git --no-pager diff --stat`.
4. Jalankan `node scripts/audit-detail-presentation.cjs`, kemudian `npm run verify` dengan dependensi yang telah terpasang.
5. Uji lokal memakai `npm run dev`: buka lomba berposter/tanpa poster, jadwal panjang, profil kosong/terisi; simpan lomba, buka rincian checklist, periksa centang dan catatan; masuk ke admin dan cek pratinjau, impor draf, simpan draf. Jangan publikasikan perubahan data yang belum diperiksa.
6. Setelah uji lokal berhasil, commit file yang relevan dan push. Region Tokyo tidak terpengaruh.

## Data lama dan prompt
Data yang sudah terbit langsung mengikuti tata letak baru, tetapi fakta yang salah pada data lama tetap perlu diperiksa dan diterbitkan ulang. Tidak perlu memasukkan ulang seluruh lomba. Untuk redaksi, summary menjelaskan inti bagi kartu, description menjelaskan kompetisi (bukan daftar prosedur), requirements memuat syarat penentu keputusan, preparation adalah tindakan untuk Tersimpan, stages memuat tanggal yang dinyatakan. Jika sumber hanya menyatakan mahasiswa aktif tanpa jenjang, jangan mengarang daftar jenjang: gunakan aturan manual dan nilai jenjang yang betul-betul didukung. submissionDeadline hanya batas pengumpulan karya yang nyata, bukan tanggal penyisihan. Gunakan mandatory true untuk langkah wajib (termasuk bersyarat, dengan kondisi eksplisit); pastikan rujukan diperiksa, jangan mengubah kewajiban menjadi saran demi lolos validasi. Pertahankan ID persiapan lama selama tugasnya tetap sama. Jangan mengisi enum atau membuat atribut baru.

## Pengujian pada lingkungan pembuatan
- Audit utama 54 kelompok, Questionnaire 25, Monitoring 13, Motion 18, dan audit Detail 12: lulus. Audit menggunakan framework stub/SQLite terisolasi; React DOM createPortal juga distub karena dependensi tidak tersedia. Tidak mengakses database produksi.
- Fixture JSX/CSS pada Chromium: lebar 280, 320, 375, 439, 768, 1440 px; tanpa overflow horizontal; poster dan panel syarat bisa dibuka/ditutup; Escape dan pengembalian fokus; perluasan jadwal 3 ke 8 tahap. Interaksi fixture dihubungkan dengan JS simulasi, bukan runtime React. Screenshot memakai data dan poster simulasi, bukan lomba produksi.
- Full typecheck dan build dicoba tetapi Next.js tidak tersedia pada lingkungan ini (next: not found). Uji produksi, Android fisik, dan preview admin runtime belum dilakukan. Tidak ada klaim benchmark kecepatan baru.

## Rollback
Cara utama: pulihkan commit/branch cadangan Anda sendiri agar perubahan V4.9.2 lokal tidak hilang. ZIP rollback terpisah hanya memulihkan file lama dari baseline yang tersedia. Setelah ekstraksi rollback, file baru berikut boleh dihapus (tidak lagi dipakai): components/competition-brief.tsx, components/competition-brief.css, lib/competition-brief.ts, app/workspace/workspace-preparation.css, docs/PATCH-V5-COMPETITION-BRIEF.md. Tidak ada tindakan pada database.
