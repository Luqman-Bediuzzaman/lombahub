# Jejakarsa V5.2 — Search & Discoverability

Patch terhadap ZIP pengguna `Terbaru ihir Gooogle search.zip` (source lengkap terakhir). Ekstrak ke root yang berisi `package.json`, bukan `app/`. Tidak ada perubahan SQL, library SDK, data publikasi, format JSON, token mitra, domain, konfigurasi region hnd1 atau jadwal cron. File Google verification yang sudah terpasang tidak ditimpa.

## Sebelum memasang

1. `git status --short`; simpan perubahan lokal yang sah terlebih dahulu. Pastikan `.env.local` dan `.jejakarsa-local/` tidak terlacak, jangan commit secret. Buat cabang cadangan: `git branch backup-before-v52`.
2. Ekstrak patch dengan mengizinkan overwrite file yang sama. Jangan menghapus folder aplikasi lain. Alternatif: gunakan Git patch terpisah dengan `git apply --check <file>` lalu `git apply <file>`; jangan terapkan kedua metode sekaligus.
3. Tambahkan di `.env.local` dan Environment Variables Vercel (Production) jika tersedia:
   - `JEJAKARSA_PRIVACY_CONTROLLER` = nama pengelola data yang benar dan layak dipublikasikan.
   - `JEJAKARSA_PRIVACY_EMAIL` = alamat email resmi yang benar dan dipantau untuk permintaan privasi.
   - `JEJAKARSA_SITE_URL` opsional; default `https://jejakarsa.vercel.app`. Tidak perlu diatur selama domain itu tetap utama.
   Jangan gunakan data contoh sebagai informasi kontak nyata. Tanpa email, halaman privasi menunjuk ke kontak kemitraan yang sudah ada pada Bagikan Prestasi. Konfigurasi identitas pengelola dan kontak perlu dilengkapi sebelum early MVP; telaah kebijakan data anak, transfer internasional, dasar pemrosesan, dan jadwal retensi bersama pengelola. Halaman kebijakan adalah pemberitahuan teknis awal, bukan sertifikasi kepatuhan hukum.
4. Tidak perlu migrasi SQL. Cron yang sudah ada akan mencoba `jk_monitor_purge` yang sudah tersedia pada migrasi Monitoring. Jika purge gagal, penarikan tenggat tetap diproses dan respons cron memuat `monitoringPurged:false`; periksa log atau jalankan pembersihan manual. Tidak ada penghapusan massal pengajuan, survei, IP, dan sertifikat baru dalam patch ini.

## Verifikasi lokal (jangan push bila build gagal)

```powershell
npm run typecheck
npm run build
node scripts/audit-search-privacy.cjs
npm run audit
node achievement/audit.cjs
node scripts/audit-detail-presentation.cjs
npm run start
```

Gunakan browser biasa dan incognito. Ingat `.env.local` Anda mungkin mengarah ke database produksi, jadi jangan membuat pengajuan sungguhan untuk testing tanpa persetujuan.

- `http://localhost:3000/robots.txt` harus 200, menyertakan sitemap produksi.
- `http://localhost:3000/sitemap.xml` harus 200 dan XML valid saat data tersedia; 503 bila sumber katalog/artikel gagal. Tidak menyertakan admin, profil, Tersimpan, Bandingkan, aktivasi, detail contoh dan draf.
- Buka Beranda, Detail Lomba, Kisah Juara, Panduan, About, Bagikan Prestasi, dan `/privacy`; periksa title, meta description, canonical, Open Graph. Verifikasi canonical adalah URL produksi per halaman, bukan localhost atau URL Vercel preview. Data contoh dapat dilihat untuk pengembangan, tetapi detailnya noindex. Katalog demo dan koleksi Kisah Juara yang hanya berisi contoh juga noindex.
- Cek profil dan workspace noindex; admin serta lampiran tetap dilindungi mekanisme akses lama. Vercel preview diberi X-Robots-Tag noindex.
- Incognito: sebelum izin, tidak ada pengiriman analitik atau clock undangan survei; tolak opsional lalu tetap cari, simpan, bandingkan, dan buka Beri masukan secara manual. Uji izin analitik saja, undangan saja, keduanya, dan pencabutan dari tab lain. Pilihan disimpan lokal; data yang sudah diterima server tidak otomatis dihapus.
- Uji tampilan banner 329/412 px, buka pengaturan, tombol penolakan setara, serta pop-up Bagikan Prestasi tidak bertabrakan dengan banner.
- Perpindahan menu: J bergerak dari atas ke bawah dan berakhir pada geometri yang sama dengan favicon; orbit, kertas, progress dan timing lama tetap. Reduced motion tidak menjalankan loading animasi.
- Buka halaman Bagikan Prestasi tanpa submit: cookie visitor baru tidak dibuat. Uji submit dan reserve dalam lingkungan test: cookie baru dibuat saat operasi tersebut diperlukan. Jalur sesi mitra tidak berubah.

## Deploy dan Search Console

Jika seluruh pemeriksaan lokal berhasil, review `git status` dan commit file patch saja; pastikan file rahasia tidak ikut. Push seperti biasa. Di Vercel, tunggu Ready, cek status HTTP dan HTML publik. Pertahankan file HTML verifikasi Google di `public/`.

1. Buka `https://jejakarsa.vercel.app/robots.txt` dan `https://jejakarsa.vercel.app/sitemap.xml`. Sitemap dinamis memiliki cache CDN maksimal 300 detik. Jika error, periksa konfigurasi/DB; jangan kirim sitemap error ke Google.
2. Google Search Console > Peta Situs > Tambahkan peta situs baru > `sitemap.xml` > Kirim. Periksa status berhasil dan jumlah URL yang ditemukan; jumlah itu bukan jumlah terindeks.
3. Inspeksi URL Beranda > Uji URL Aktif. Bila kuota manual sudah pulih dan URL layak, klik Minta Pengindeksan sekali. Tidak perlu mengirim setiap detail lomba.
4. Periksa inspeksi URL setelah beberapa hari hingga beberapa minggu. Pantau Pengindeksan Halaman, lalu Performa dengan kueri `Jejakarsa`. Google menentukan judul/snippet/favicon/sitelinks dan peringkat; sitemap tidak menjamin pengindeksan.

## Catatan keputusan dan batas pengujian

- Sitemap dibuat dengan route handler `/sitemap.xml` agar dapat mengembalikan 503 pada gangguan upstream; `/robots.txt` tetap crawlable agar noindex dapat dibaca. Noindex bukan kontrol autentikasi.
- `lastmod` hanya dari tanggal perubahan/publikasi lomba yang tersedia dan valid; kisah tanpa tanggal modifikasi tidak diberi lastmod. Tidak ada Event JSON-LD otomatis: tenggat pendaftaran bukan tanggal acara.
- Root layout ditandai dynamic karena memang membaca data publik uncached. Gangguan detail lomba/artikel masuk error boundary, bukan notFound palsu atau halaman sukses kosong. HTTP status detail dapat berbeda jika streaming sudah dimulai; verifikasi dengan Next runtime. Sitemap 503 diuji pada handler langsung, bukan jaringan produksi.
- Tidak membuat sistem arsip kedaluwarsa, tidak merombak Prompt Master, tidak mengubah ketentuan lomba, tidak memindahkan sistem Monitoring ke Google Analytics.
- Analitik dan undangan survei diatur terpisah. Izin analitik lama yang eksplisit dihormati; tidak diterjemahkan otomatis menjadi izin survei. Google Fonts yang sudah digunakan tetap ada dan dijelaskan dalam kebijakan. Tidak ada pelacakan baru untuk menghitung pengguna yang menolak. Data mentah analitik menggunakan jendela 30 hari dan purge yang sudah ada. Tidak menetapkan retensi otomatis baru untuk data lain tanpa keputusan pengelola.
- `brand/geometry.ts` adalah definisi mark; `node scripts/generate-brand.cjs` memperbarui SVG, favicon PNG dan gambar OG. Sharp merupakan dependency opsional Next; aset siap pakai sudah disertakan sehingga tidak perlu menjalankan generator saat pemasangan. Font raster OG menggunakan font lokal yang tersedia, mark tetap identik. Jika kelak mengganti domain, sesuaikan teks domain di generator.
- 165 kelompok audit lulus (lihat `docs/QA-V52.txt`). JSX/CSS diperiksa melalui fixture Chromium, bukan React/Next runtime. 186 file TS/TSX diparse tanpa error sintaks. Registry npm tidak dapat diakses dari lingkungan penyusunan; typecheck Next/Supabase SDK asli dan production build harus dilakukan pada komputer pengguna. Tidak ada akses ke DB produksi.

## Rollback

Gunakan cadangan Git atau revert commit V5.2 jika sudah di-commit. Jangan hanya menimpa file lama karena terdapat file baru (`app/privacy`, sitemap, robots, layout per route, dan brand). Jika menggunakan Git patch terpisah, `git apply -R --check <file>` lalu `git apply -R <file>` pada kondisi yang cocok. Tidak ada migrasi baru yang perlu dikembalikan. Preferensi lokal baru mungkin masih tersimpan; kunci analitik lama tetap kompatibel.

## Rujukan
- https://developers.google.com/search/docs/essentials/technical
- https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
- https://developers.google.com/search/docs/crawling-indexing/block-indexing
- https://nextjs.org/docs/app/api-reference/functions/generate-metadata
- https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots
