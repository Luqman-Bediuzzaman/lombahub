# Survey Studio — impor JSON pertanyaan (V4.8.3)
Patch kumulatif di atas Survey Studio R3 / V4.8 atau V4.8.1: mencakup seluruh Trigger Fix V4.8.2. Tidak perlu memasang ZIP Trigger Fix secara terpisah. Tidak ada perubahan pada monitoring, motion, package.json, database atau SQL. Jika migrasi form builder R3 belum dijalankan, tetap jalankan questionnaire/supabase-form-builder.sql dari R3.

## Penggunaan
1. Buka /admin/review/feedback. Jika periode aktif, nonaktifkan dahulu. Formulir yang pernah aktif terkunci; editor akan membuat periode baru dari salinan. Draf belum pernah aktif dapat diedit.
2. Editor formulir > Impor / ekspor JSON pertanyaan. Tempel satu objek JSON dari AI. Contoh: questionnaire/contoh-pertanyaan.json. Prompt AI: questionnaire/PROMPT-MASTER-QUESTIONNAIRE.txt.
3. Tekan Validasi & pratinjau. Periksa jenis, label, pilihan, eksklusivitas, wajib/opsional dan skala. JSON salah tidak mengubah draf. Jika draf atau JSON berubah, validasi ulang.
4. Tekan Ganti pertanyaan draf: seluruh daftar pertanyaan diganti pada editor lokal, belum disimpan. Pengaturan nama periode, deskripsi dan waktu undangan tetap. Edit biasa dan pratinjau pengguna masih tersedia.
5. Simpan perubahan / Simpan periode baru. Server memakai validasi formulir, otorisasi admin, pemeriksaan revisi, dan proteksi periode terkunci yang sudah ada. Aktifkan survei secara eksplisit setelah memeriksa draf.
6. Ambil JSON draf menampilkan JSON pertanyaan saat ini (bukan data respons). Pilih semua JSON lalu salin menggunakan Ctrl+C atau menu salin browser. JSON ekspor dapat diimpor lagi jika memenuhi kontrak yang sama. Draf invalid harus diperbaiki dahulu; opsi yang hanya berbeda kapitalisasi dianggap duplikat oleh format impor.

## Batas format
schemaVersion=1 adalah versi FORMAT PERTUKARAN, bukan question_version periode di database. Root hanya schemaVersion dan questions; field tambahan ditolak, termasuk settings, answers, visitorId, dll. 1–20 pertanyaan, enam jenis; JSON maks. 64 KiB UTF-8. Semua pertanyaan wajib memiliki key, label, kind, required. Pilihan dan skala harus sesuai jenis. Key unik dan bukan properti bawaan Object. Tidak menerima Markdown fenced JSON, komentar, atau trailing comma. Tidak mengimpor jawaban pengguna. Tidak ada pemanggilan AI, layanan eksternal atau dependensi baru.

## Timer dan pengujian
Lihat HOTFIX-UNDANGAN.md untuk aturan Trigger Fix. Default baru 5 menit tab terlihat; periode lama tidak ditimpa. Pilih mode Tab terlihat dan waktu awal 1 menit untuk tes internal, lalu kembalikan 5 menit. Submit dan penolakan permanen tetap dihormati; Mungkin nanti menggunakan jeda admin, maksimum 1–2 undangan.

Backup, stop dev, ekstrak patch di root, npm run verify. Target 54 utama, 22 feedback, 13 monitoring, 13 motion pada baseline lengkap. Pengujian di lingkungan pengerjaan: 22 feedback lulus (termasuk roundtrip semua jenis, penolakan JSON invalid dan penyimpanan draft/lock/prior responses); 13 monitoring, 13 motion lulus; strict TypeScript helper impor lulus. Audit utama pada baseline rekonstruksi tidak selesai karena import sumber lama yang hilang. Belum menjalankan full Next build, React browser maupun Supabase produksi. Uji UI editor (paste, invalid, preview, cancel, apply, save, reload, active lock), pengiriman form dan timer pada HP. Tidak ada perubahan pada DB maupun skema, sehingga rollback kode cukup dilakukan setelah pause bila diperlukan; simpan data respons lama.
