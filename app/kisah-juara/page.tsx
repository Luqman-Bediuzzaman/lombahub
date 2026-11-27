import {publicFieldRegistry} from "@/lib/editorial/field-store";
import { publicStories } from "@/lib/editorial/store";
import Link from "next/link";
import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { StoryCover } from "@/components/stories/story-cover";
import { StoryArchive } from "@/components/stories/story-archive";
import { getFeaturedStory, getStoryCardTitle, isSampleCollection } from "@/lib/stories";
import styles from "./kisah-juara.module.css";

export const metadata: Metadata = {
  title: "Kisah Juara — Jejakarsa",
  description: "Cerita pengalaman mahasiswa mengikuti lomba.",
};

export const dynamic="force-dynamic";
export default async function KisahJuaraPage() {
  const stories = await publicStories().catch(() => null);
  if (!stories) return <div className="page-stack page-compact kj-page"><header className="kj-page-heading"><h1>Kisah Juara</h1></header><div className="kj-empty panel" role="status"><Icon name="info" size={25}/><h3>Kisah belum dapat dimuat</h3><p>Coba muat ulang halaman ini.</p></div></div>;
  const featured = getFeaturedStory(stories);
  return <div className="page-stack page-compact kj-page">
    <header className="kj-page-heading">
      <h1>Kisah Juara</h1>
    </header>
    {isSampleCollection(stories) && <div className="kj-notice"><Icon name="info" size={17}/><div><strong>Cerita simulasi</strong><span>Tokoh dan pencapaian fiktif, belum berdasarkan wawancara.</span></div></div>}
    {featured ? (
      <section className="kj-feature" aria-labelledby="kj-feature-title">
        <Link className="kj-feature-image" href={`/kisah-juara/${featured.slug}`} aria-label={`Baca ${featured.title}`}><StoryCover story={featured} size="feature"/></Link>
        <div className="kj-feature-copy"><span className="eyebrow">{featured.featured ? "Pilihan redaksi" : "Kisah terbaru"} · {featured.category}</span><h2 id="kj-feature-title"><Link href={`/kisah-juara/${featured.slug}`}>{getStoryCardTitle(featured)}</Link></h2><div className="kj-feature-facts"><span>{featured.participants}</span><span>·</span><span>{featured.achievement}</span></div><Link href={`/kisah-juara/${featured.slug}`} className="button button-primary button-sm">Baca kisah <Icon name="arrow" size={14}/></Link></div>
      </section>
    ) : <div className="kj-empty panel"><Icon name="book" size={25}/><h3>Belum ada kisah yang diterbitkan</h3><p>Cerita akan terbit setelah pencapaian diperiksa dan narasumber memberi izin.</p></div>}
    <p className={styles.contribution}>
      <span>Punya pengalaman dari lomba yang pernah kamu ikuti?</span>
      <Link href="/bagikan-prestasi">Bagikan prestasi <Icon name="arrow" size={14}/></Link>
    </p>
    {featured && stories.length > 1 && <StoryArchive stories={stories} featuredSlug={featured.slug} filterLabels={(await publicFieldRegistry()).labels}/>}
    <aside className="kj-editorial-note panel" aria-label="Catatan redaksi"><Icon name="shield" size={17}/><p>Kisah nyata diterbitkan setelah pemeriksaan pencapaian dan persetujuan narasumber.</p></aside>
  </div>;
}
