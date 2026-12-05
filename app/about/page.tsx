import { JourneyLink as Link } from "@/motion/JourneyLink";
import { PageHeading, Badge } from "@/components/ui";
import { ParticipationSteps } from "@/components/participation-steps";
import {pageMetadata} from '@/lib/seo';

export const metadata=pageMetadata('/about','Tentang Jejakarsa','Mengenal Jejakarsa, platform informasi kompetisi mahasiswa, sumber informasi dan cara menggunakan fitur.');
export default function AboutPage() {
  return <div data-jk-journey-ready="/about" className="page-stack page-compact about-page"><PageHeading title="Tentang Jejakarsa"/>
    <section className="about-manifesto panel-dark"><h2>Direktori lomba<br/><em>untuk mahasiswa</em></h2><p>Jejakarsa membantu kamu menemukan kompetisi, memahami persyaratan, dan mempersiapkan keikutsertaan.</p></section>
    <ParticipationSteps/>
    <section className="panel about-boundaries"><h2>Informasi dan batasan layanan</h2><div className="boundaries-grid"><div><Badge tone="green">Informasi lomba</Badge><ul><li>Informasi dirangkum dari sumber penyelenggara. Rujukan dan status pemeriksaan ditampilkan pada detail lomba.</li><li>Ketentuan yang belum pasti perlu dikonfirmasi kepada penyelenggara.</li><li>Kisah Juara diterbitkan setelah pemeriksaan dan persetujuan publikasi.</li></ul></div><div><Badge tone="amber">Perlu diketahui</Badge><ul><li>Jejakarsa bukan penyelenggara lomba. Pendaftaran dan keputusan seleksi tetap melalui panitia.</li><li>Profil, pilihan dan catatan tersimpan pada browser; belum ada sinkronisasi antarperangkat.</li><li>Konten simulasi, bila tersedia, ditandai sebagai contoh.</li></ul></div></div></section>
    <section className="panel about-boundaries"><h2>Privasi dan kontribusi</h2><p>Analitik dan undangan survei bersifat opsional. Kamu bisa membagikan informasi prestasi kepada tim Jejakarsa melalui Bagikan Prestasi.</p><div className="jk-about-links"><Link href="/privacy" className="button button-secondary">Kebijakan Privasi</Link><Link href="/bagikan-prestasi" className="button button-secondary">Bagikan Prestasi</Link></div></section>
    <section className="about-next-step"><h2>Cari lomba</h2><Link href="/explore" className="button button-primary">Lihat katalog lomba</Link></section>
  </div>;
}
