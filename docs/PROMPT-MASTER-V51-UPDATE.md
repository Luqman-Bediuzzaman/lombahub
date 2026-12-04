# Sinkronisasi Prompt Master Cari Lomba — V5.1

Gunakan Prompt Master V5.0.2 Editorial Revision 2 sebagai dasar. Ganti ketentuan berikut (jangan menambahkan aturan baru di samping aturan lama yang bertentangan). Kisah Juara tidak berubah.

## 4. Peserta

Pertahankan cakupan asli sumber. Jika hanya disebut mahasiswa aktif tanpa jenjang rinci, gunakan `level: ["Mahasiswa"]` dan `educationLevel/manual` dengan nilai ketentuan asli. Jika pelajar SMA dan mahasiswa, gunakan `level: ["SMA","Mahasiswa"]`. Jika jenjang disebut eksplisit, isi hanya jenjang tersebut. Jangan mengartikan Mahasiswa sebagai otomatis D3, D4, S1 atau S2. Filter penemuan dapat mencakup mahasiswa umum, tetapi pemeriksaan profil tetap manual jika cakupan tidak pasti. `level: []` hanya bila jenjang tidak diketahui. `Umum` hanya bila sumber menyebut terbuka umum. Pertahankan aturan biaya dan jadwal sebelumnya.

## 5. Sumber dan usulan pemeriksaan

Isi tautan pendaftaran, panduan, poster dan jenis sumber berdasarkan fungsi nyata. Gunakan URL yang benar-benar sesuai edisi/cabang. Jika ada satu sumber Pendaftaran atau Panduan yang jelas, isi juga `registrationUrl` atau `guideUrl`. Jika ada beberapa sumber, pilih yang berlaku; jangan menebak. Jangan mengisi tautan dari lomba lain. Saat memperbarui, pertahankan bukti dan URL lama yang masih valid.

Setiap ketentuan penting merujuk pada ID sumber, kutipan asli dan lokasi kutipan. Isi `sources.checkedAt` dengan tanggal YYYY-MM-DD saat AI benar-benar membuka dan memeriksa sumber; kosongkan jika tidak dapat diperiksa. Isi `requirements.review` dengan `verified` apabila ketentuan jelas, sumber resmi berhasil dibaca, dan kutipan serta lokasi mendukungnya; `ambiguous` apabila konflik atau perlu klarifikasi; `unverified` apabila sumber belum dibaca, tidak cukup mendukung, atau data belum diketahui. Ini usulan AI untuk redaksi, bukan verifikasi publik otomatis. Program menyimpan usulan secara terpisah dan menunggu persetujuan admin. Jangan mengarang kutipan, tanggal, lokasi atau status demi kelengkapan. Untuk konflik, tulis kedua nilai beserta sumber/letaknya di catatan dan berikan review ambiguous. Jangan memindahkan hadiah antarcabang. Jangan menandai sumber yang hanya tercantum di rekap sebagai telah diperiksa.

## 6. Skema impor (perubahan)

- `level`: SMA, D3, D4, S1, S2, Mahasiswa, Umum.
- `sources`: `{id, title, url, kind, note, checkedAt}`. `checkedAt` merupakan usulan, bukan status resmi.
- `requirements`: `{label, field, rule, value, sourceId, quote, location, note, review}`; `allowedPrograms` bila relevan. `review`: verified, ambiguous, unverified. Jangan mengubah format preparation dan stages.

Contoh format (data fiktif, bukan fakta lomba):

```json
{
  "level": ["Mahasiswa"],
  "sources": [{"id":"s1","title":"Panduan resmi","url":"https://example.org/panduan.pdf","kind":"Panduan","note":"","checkedAt":"2026-12-04"}],
  "guideUrl":"https://example.org/panduan.pdf",
  "requirements":[{"label":"Jenjang peserta","field":"educationLevel","rule":"manual","value":"Mahasiswa aktif","sourceId":"s1","quote":"Peserta merupakan mahasiswa aktif.","location":"Bagian Persyaratan","note":"Jenjang rinci tidak disebutkan.","review":"verified"}]
}
```

Contoh adalah potongan draf, bukan objek lengkap publikasi. Jangan menyalin data contoh. Kelola Filter tetap hanya menerima jenis `feeStatus`, `participation`, `mode` dan bidang; jenjang Mahasiswa dikelola pada skema draf Cari Lomba, bukan alias. Kunci lain pada Prompt Master Kelola Filter tidak berubah.
