import {pageMetadata,guidePath,breadcrumbs,canonical} from "@/lib/seo";
import {JsonLd} from "@/components/json-ld";
import { notFound } from "next/navigation";
import { JourneyLink as Link } from "@/motion/JourneyLink";
import { playbooks } from "@/lib/demo-data";
import { BackLink, Badge } from "@/components/ui";

const articles: Partial<Record<string, { lead: string; sections: { title: string; text: string }[] }>> = {
  "membangun-tim-lintas-disiplin": {
    lead: "Sebelum mengajak teman bergabung, baca dulu ketentuan tim dari panitia. Beberapa lomba membolehkan peserta dari kampus berbeda, sementara yang lain mewajibkan seluruh anggota berasal dari kampus yang sama.",
    sections: [
      {title: "Siapa yang dibutuhkan?", text: "Lihat pekerjaan yang harus diselesaikan. Jika lombanya membuat alat, misalnya, tim mungkin membutuhkan orang yang memahami rangkaian, pemrograman, dan penyusunan laporan. Tidak semua anggota harus menguasai semua bidang."},
      {title: "Pembagian pekerjaan", text: "Sepakati tugas sejak awal, termasuk siapa yang bertanggung jawab menggabungkan hasil pekerjaan. Pertimbangkan jadwal kuliah dan kegiatan setiap anggota sebelum menentukan target."},
      {title: "Waktu untuk latihan", text: "Jangan menunggu naskah selesai untuk mulai membahas presentasi. Luangkan waktu untuk membaca hasil kerja anggota lain, berlatih menjawab pertanyaan, dan memeriksa kelengkapan berkas sebelum tenggat."},
    ]
  },
  "proposal-ke-prototype": {
    lead: "Proposal menjelaskan gagasan yang ingin dikembangkan. Prototipe membantu memperlihatkan apakah gagasan itu dapat bekerja. Bentuknya bergantung pada jenis lomba dan ketentuan karya dari panitia.",
    sections: [
      {title: "Mulai dari masalah yang jelas", text: "Tentukan masalah yang ingin diselesaikan dan siapa yang mengalaminya. Setelah itu, pilih fungsi utama yang perlu diuji. Tidak semua fitur harus dibuat sekaligus."},
      {title: "Rancangan dan percobaan", text: "Prototipe dapat berupa simulasi, model fisik, atau rancangan antarmuka. Tentukan ukuran keberhasilan yang dapat diamati. Misalnya, waktu respons alat atau ketepatan hasil pengukuran."},
      {title: "Catatan hasil uji", text: "Simpan kondisi percobaan, hasil pengukuran, dan kendala yang ditemukan. Jika hasilnya berbeda dari perkiraan, jelaskan penyebab yang sudah diketahui dan bagian yang masih perlu diuji."},
      {title: "Menyiapkan laporan", text: "Masukkan hasil percobaan yang relevan ke dalam laporan atau salindia. Bedakan fungsi yang sudah berhasil diuji dari fungsi yang masih berupa rencana pengembangan."},
    ]
  },
  "menggunakan-jejakarsa": {
    lead: "Kamu bisa mencari lomba di Jejakarsa tanpa mengisi profil terlebih dahulu. Profil membantu ketika kamu ingin menyaring pilihan atau memeriksa kecocokan persyaratan.",
    sections: [
      {title: "Mencari lomba", text: "Buka Cari Lomba. Masukkan nama lomba, bidang, atau penyelenggara, lalu gunakan filter bila diperlukan. Tampilan grid memuat poster, sedangkan tampilan daftar lebih ringkas."},
      {title: "Memeriksa persyaratan", text: "Buka kartu lomba untuk melihat biaya, jadwal, dan ketentuan peserta. Isi jenjang dan program studi di Profil untuk memeriksa syarat yang dapat dibandingkan. Status sesuai profil bukan jaminan diterima; keputusan tetap berada pada penyelenggara. Periksa sumber resmi sebelum mendaftar, terutama jika ada informasi biaya atau syarat yang belum jelas."},
      {title: "Membandingkan pilihan", text: "Pilih ikon timbangan pada kartu lomba. Di menu Bandingkan, kamu dapat melihat hingga tiga lomba sekaligus, termasuk tenggat, biaya, dan jumlah anggota tim."},
      {title: "Mencatat persiapan", text: "Gunakan ikon simpan untuk memasukkan lomba ke Tersimpan. Kamu bisa mencentang persiapan, mengubah status, dan menulis catatan pribadi. Data profil, pilihan, dan catatan tersimpan di browser yang digunakan; data tersebut tidak otomatis berpindah ke perangkat lain."},
      {title: "Pengalaman peserta lain", text: "Kisah Juara memuat pengalaman mahasiswa selama mengikuti lomba. Jika ingin mengusulkan prestasi sendiri atau teman, buka Bagikan Prestasi. Cerita diterbitkan setelah pemeriksaan pencapaian dan persetujuan narasumber."},
    ]
  },
};

export async function generateMetadata({params}:{params:Promise<{slug:string}>}){const {slug}=await params;const item=playbooks.find(p=>p.slug===slug);return item?pageMetadata(guidePath(item.slug),`${item.title} — Jejakarsa`,item.excerpt,{article:true}):{title:"Panduan tidak ditemukan — Jejakarsa",robots:{index:false,follow:true}};}
export function generateStaticParams() { return playbooks.map((item) => ({ slug: item.slug })); }

export default async function PlaybookDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = playbooks.find((entry) => entry.slug === slug);
  if (!item) notFound();
  const article = articles[item.slug];
  if (!article && item.slug !== "membaca-brief-kompetisi") notFound();
  return <div className="page-stack page-compact playbook-detail-page">
    <JsonLd data={breadcrumbs([{name:"Beranda",path:"/"},{name:"Panduan",path:"/playbook"},{name:item.title,path:guidePath(item.slug)}])}/><JsonLd data={{"@context":"https://schema.org","@type":"Article",headline:item.title,description:item.excerpt,mainEntityOfPage:canonical(guidePath(item.slug)),author:{"@type":"Organization",name:"Redaksi Jejakarsa"},publisher:{"@type":"Organization",name:"Jejakarsa",url:canonical("/")}}}/>
    <BackLink href="/playbook" destination="Panduan"/>
    <article className="article-layout">
      <header className="article-header"><Badge tone="blue">{item.category}</Badge><h1>{item.title}</h1><div className="article-meta"><span>Redaksi Jejakarsa</span><span>·</span><span>{item.readTime} baca</span></div></header>
      <div className={`article-cover article-cover-${item.accent}`} aria-hidden="true"><div className="article-cover-title">{item.coverLabel?.trim() || "Panduan lomba"}</div></div>
      <div className="article-body">{article ? <><p className="article-lead">{article.lead}</p>{article.sections.map(section => <section key={section.title}><h2>{section.title}</h2><p>{section.text}</p></section>)}</> : <>
        <p className="article-lead">Sebelum mendaftar, luangkan waktu untuk membaca panduan resmi lomba. Perhatikan bukan hanya tema karya, tetapi juga syarat peserta, cara pengumpulan, dan jadwal setiap tahap.</p>
        <h2>Syarat peserta</h2><p>Periksa jenjang pendidikan, asal kampus, jumlah anggota, dan pembatasan lain yang disebutkan panitia. Bedakan syarat wajib dari saran atau penjelasan tema lomba.</p>
        <h2>Informasi yang perlu dicatat</h2><p>Catat ketentuan penting beserta halaman atau bagian dokumen tempat kamu menemukannya. Empat kelompok informasi ini biasanya membantu ketika menyiapkan pendaftaran.</p>
        <div className="article-table"><div><span>Peserta</span><strong>Siapa yang boleh ikut?</strong><small>Jenjang, program studi, wilayah, dan status peserta</small></div><div><span>Karya</span><strong>Apa yang harus dibuat?</strong><small>Proposal, prototipe, esai, atau presentasi</small></div><div><span>Pengumpulan</span><strong>Bagaimana karya dikirim?</strong><small>Format, ukuran berkas, platform, dan dokumen</small></div><div><span>Jadwal</span><strong>Kapan setiap tahap berlangsung?</strong><small>Pendaftaran, pengumpulan, seleksi, dan pengumuman</small></div></div>
        <h2>Persiapan pendaftaran</h2><p>Susun pekerjaan berdasarkan tenggat. Jika mengikuti lomba secara tim, bagi tugas dan sisakan waktu untuk memeriksa berkas bersama sebelum dikirim.</p>
        <h2>Jika informasi belum jelas</h2><p>Jangan menebak biaya, batas peserta, atau tenggat yang tidak tercantum. Periksa bagian tanya jawab atau hubungi panitia. Simpan jawaban beserta tanggal konfirmasi. Jika ada perbedaan informasi, gunakan ketentuan resmi terbaru dari penyelenggara.</p>
        </>}
      </div>
      <div className="article-next"><Link href="/explore" className="button button-primary">Cari Lomba</Link></div>
    </article>
  </div>;
}
