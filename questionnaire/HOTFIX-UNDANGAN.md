# Survey Studio R3 — hotfix undangan otomatis (V4.8.2)

Pasang di atas Survey Studio R3 (V4.8). Hentikan server, backup, ekstrak ke root
lombahub v3. Tidak ada SQL, env, package.json, database atau kode monitoring yang diubah.
Jika migrasi supabase-form-builder.sql R3 belum dijalankan, tetap selesaikan migrasi R3.

Perubahan:
- Default formulir baru: 5 menit tab terlihat, termasuk ketika membaca tanpa interaksi.
- Pengaturan periode yang sudah ada tidak ditimpa. Untuk periode kustom aktif, buka
  Pengaturan > Ubah waktu dan teks undangan, centang Undangan otomatis, pilih Tab terlihat,
  isi Waktu awal 5 menit, simpan. Periode legacy v1 tidak dapat mengubah timing; buat periode
  kustom baru jika diperlukan. Jangan mengganti periode hanya untuk mengatur timer v2.
- Timer lokal dipertahankan selama navigasi/refresh tab yang sama, tidak menghitung saat
  tab tersembunyi. Sesi berakhir setelah 30 menit idle. Tick tertunda dibatasi 15 detik agar
  tidur perangkat tidak dihitung sebagai waktu melihat. Bukan jaminan detik presisi.
- Hapus pengunci attempted sebagai syarat undangan. Gagal jaringan dicoba ulang paling cepat
  60 detik; server tetap berwenang mengalokasikan undangan. Jika server mengatakan wait,
  tunggu setidaknya jeda konfigurasi (min. 5 menit). Status terminal tetap dihormati.
- Konfigurasi dibaca saat mount dan diperbarui dengan throttle 120 detik, atau 300 detik
  ketika nonaktif/terminal. Tidak ada reload/polling setiap detik ke server.
- Fokus input yang sudah ditinggalkan tidak memblokir selamanya: grace 20 detik sejak
  interaksi, tetap tunda ketika keyboard/dialog terbuka, sidebar mobile terbuka, atau
  halaman Profil/Bagikan Prestasi. Detail publik kini bisa menerima undangan kecil.
- Jika alokasi server berhasil tetapi tampilan terhalang, antrekan undangan selama maksimal
  5 menit di komponen yang sama; tidak meminta alokasi kedua. Antrean bukan persisten:
  reload penuh/unmount atau kedaluwarsa bisa menghabiskannya. Jika balasan alokasi hilang,
  server masih bisa mencatat alokasi, dan percobaan berikutnya tunduk pada cooldown/limit.
- Submit dan Tidak, terima kasih: tidak ditawarkan ulang pada periode yang sama. Mungkin
  nanti/X: jeda sesuai admin (pilih 5 menit untuk pengujian), maksimal 2 alokasi per periode.
  Reset Profil/refresh tidak mengganti ID; hapus data situs/incognito baru dapat mengganti ID.
  Akses manual tetap tersedia, termasuk untuk pengguna yang pernah menolak tetapi belum submit.

Uji: npm run verify (54 utama, 20 feedback, 13 monitoring, 13 motion untuk baseline pengguna).
Audit feedback lokal 20/20 lulus dengan SQLite dan stub framework; belum diuji React browser,
HP fisik, full Next build atau Supabase produksi. Tidak mengklaim penyebab pasti di HP pengguna.
Uji dengan periode internal aktif, tab incognito baru, mode Tab terlihat 1 menit sementara,
beranda, layar menyala; pastikan izin otomatis. Submit, refresh, tunggu lagi (tidak muncul).
Uji Mungkin nanti dengan browser baru, cooldown 5 menit, max 2; uji tab tersembunyi dan
perpindahan halaman. Kembalikan waktu awal menjadi 5 menit setelah tes. Jangan menghapus
jawaban lama atau tabel. Jika masih gagal: catat status periode, konfigurasi, URL halaman,
status GET /api/feedback dan POST offer pada Network DevTools (jangan bagikan ID mentah).
