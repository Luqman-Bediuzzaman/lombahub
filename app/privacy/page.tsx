import Link from 'next/link';
import { PageHeading } from '@/components/ui';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  '/privacy',
  'Kebijakan Privasi — Jejakarsa',
  'Ketahui cara Jejakarsa menggunakan dan menyimpan data serta pilihan privasi Anda.',
);

export default function PrivacyPage() {
  const controller = process.env.JEJAKARSA_PRIVACY_CONTROLLER?.trim();
  const email = process.env.JEJAKARSA_PRIVACY_EMAIL?.trim();
  const contact = email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;

  return (
    <div className="page-stack page-compact jk-privacy-page">
      <PageHeading
        title="Kebijakan Privasi"
        description="Cara Jejakarsa menggunakan dan melindungi data Anda."
      />
      <article className="panel jk-privacy-document">
        <p className="jk-privacy-lead">
          Jejakarsa menggunakan data untuk menyediakan layanan informasi lomba, ruang persiapan, Kisah Juara, dan pengajuan prestasi.
          {controller && <> Pengelola data: {controller}.</>}
          {' '}Anda dapat menggunakan fitur utama tanpa mengaktifkan analitik.
        </p>

        <section>
          <h2>1. Data pada browser</h2>
          <p>Profil, lomba tersimpan, perbandingan, catatan persiapan, dan pengaturan navigasi disimpan di browser Anda. Data tersebut tidak disinkronkan ke perangkat lain.</p>
          <p>Cookie diperlukan untuk keamanan sesi admin, akses mitra, dan pengiriman prestasi. Menghapus data situs dari browser dapat menghilangkan pilihan, progres, dan akses yang tersimpan.</p>
        </section>

        <section>
          <h2>2. Analitik dan survei</h2>
          <p>Dengan izin Anda, Monitoring mencatat halaman yang dikunjungi, penggunaan fitur, jenis perangkat, perkiraan sumber kunjungan, dan waktu aktif. Aktivitas dikaitkan dengan kode acak yang disamarkan di server menggunakan hash, bukan identitas langsung Anda. Isi profil, kata pencarian, dan jawaban survei tidak dikirim ke Monitoring.</p>
          <p>Izin undangan survei otomatis diatur secara terpisah. Jika Anda membuka fitur Beri masukan secara manual, kode acak digunakan untuk membatasi pengisian ganda. Jawaban survei digunakan untuk evaluasi layanan. Hindari mencantumkan informasi pribadi yang tidak diperlukan.</p>
          <p>Anda dapat mengubah kedua izin melalui <strong>Preferensi Privasi</strong> di bagian bawah halaman. Penarikan izin menghentikan pencatatan atau undangan berikutnya, tetapi tidak otomatis menghapus data yang telah diterima.</p>
        </section>

        <section>
          <h2>3. Pengajuan prestasi dan kemitraan</h2>
          <p>Saat Anda mengirimkan prestasi, Jejakarsa menerima jawaban, kontak, lampiran, waktu pengiriman, informasi browser, dan alamat IP jika tersedia. Data digunakan untuk pemeriksaan, keamanan, pencegahan penyalahgunaan, serta tindak lanjut pengajuan. Akses mitra dikaitkan dengan organisasi dan sesi akses yang sah.</p>
          <p>Pengajuan dan dokumen tidak langsung dipublikasikan. Informasi yang akan diterbitkan dalam Kisah Juara harus diperiksa dan memperoleh persetujuan yang diperlukan.</p>
          <p>Jika Anda mengajukan prestasi orang lain, pastikan Anda berwenang membagikan datanya. Hindari mengirimkan dokumen yang tidak berkaitan dengan prestasi. Pengajuan yang memuat data anak memerlukan persetujuan orang tua atau wali.</p>
        </section>

        <section>
          <h2>4. Penyimpanan dan akses data</h2>
          <p>Data server menggunakan Vercel dan Supabase. Kedua layanan tersebut dapat memproses data di luar Indonesia. Jejakarsa juga dapat menggunakan Google Fonts. Saat browser terhubung ke penyedia layanan tersebut, informasi koneksi dapat ikut terkirim.</p>
          <p>Akses admin dan lampiran pengajuan dibatasi. Tautan pendaftaran, panduan, dan WhatsApp dapat mengarahkan Anda ke layanan lain dengan kebijakan privasi masing-masing.</p>
          <p>Laporan Monitoring mencakup 30 hari terakhir. Data yang melewati batas tersebut dihapus melalui proses pemeliharaan atau saat data baru diterima. Penghapusan dapat tertunda jika proses gagal.</p>
          <p>Jawaban survei, pengajuan, dan lampiran disimpan untuk evaluasi dan pemeriksaan. Saat ini, penghapusan otomatis berdasarkan masa simpan belum berlaku untuk seluruh data tersebut. Anda dapat mengajukan permintaan penghapusan kepada pengelola Jejakarsa.</p>
        </section>

        <section>
          <h2>5. Hak dan pilihan Anda</h2>
          <p>Anda dapat meminta informasi mengenai data pribadi Anda, mengajukan koreksi atau penghapusan, serta menarik persetujuan sesuai ketentuan yang berlaku. Untuk melindungi data Anda, kami dapat meminta informasi secukupnya guna memastikan bahwa permintaan diajukan oleh pihak yang berhak.</p>
          <p>{contact ? <><strong>Kontak privasi:</strong> <a href={`mailto:${contact}`}>{contact}</a>.</> : <>Untuk pertanyaan atau permintaan terkait privasi, hubungi tim Jejakarsa melalui <Link href="/bagikan-prestasi">Bagikan Prestasi</Link>.</>}</p>
        </section>

        <section>
          <h2>6. Perubahan kebijakan</h2>
          <p>Kebijakan ini dapat diperbarui apabila penggunaan data berubah. Kami akan meminta persetujuan kembali jika perubahan tersebut memerlukan izin baru dari Anda.</p>
        </section>
      </article>
      <Link href="/about" className="button button-secondary">Tentang Jejakarsa</Link>
    </div>
  );
}
