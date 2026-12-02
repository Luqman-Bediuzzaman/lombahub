import {publicFieldRegistry} from "@/lib/editorial/field-store";
import { publicStories } from "@/lib/editorial/store";
import { JourneyLink as Link } from "@/motion/JourneyLink";
import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { StoryHome } from "@/components/stories/story-home";
import { StoryArchive } from "@/components/stories/story-archive";
import { getFeaturedStory, isSampleCollection } from "@/lib/stories";
import styles from "./kisah-juara.module.css";

export const metadata: Metadata = {
  title: "Kisah Juara — Jejakarsa",
  description: "Cerita pengalaman mahasiswa mengikuti lomba.",
};

export const dynamic="force-dynamic";
export default async function KisahJuaraPage() {
  const stories = await publicStories().catch(() => null);
  if (!stories) return <div data-jk-journey-ready="/kisah-juara" className="page-stack page-compact kj-page"><header className="kj-page-heading"><h1>Kisah Juara</h1></header><div className="kj-empty panel" role="status"><Icon name="info" size={25}/><h3>Kisah belum dapat dimuat</h3><p>Coba muat ulang halaman ini.</p></div></div>;
  const featured = getFeaturedStory(stories);
  return <div data-jk-journey-ready="/kisah-juara" className="page-stack page-compact kj-page">
    <header className="kj-page-heading">
      <h1>Kisah Juara</h1>
    </header>
    {isSampleCollection(stories) && <div className="kj-notice"><Icon name="info" size={17}/><div><strong>Cerita simulasi</strong><span>Tokoh dan pencapaian fiktif, belum berdasarkan wawancara.</span></div></div>}
    {featured ? (
      <StoryHome archive stories={[featured, ...stories.filter(story => story.slug !== featured.slug)].slice(0, 5)}/>
    ) : <div className="kj-empty panel"><Icon name="book" size={25}/><h3>Belum ada kisah yang diterbitkan</h3><p>Cerita akan terbit setelah pencapaian diperiksa dan narasumber memberi izin.</p></div>}
    <p className={styles.contribution}>
      <span>Punya pengalaman dari lomba yang pernah kamu ikuti?</span>
      <Link href="/bagikan-prestasi">Bagikan prestasi <Icon name="chevronRight" size={14}/></Link>
    </p>
    {stories.length > 0 && <StoryArchive stories={stories} filterLabels={(await publicFieldRegistry()).labels}/>}
    <aside className="kj-editorial-note panel" aria-label="Catatan redaksi"><Icon name="shield" size={17}/><p>Kisah nyata diterbitkan setelah pemeriksaan pencapaian dan persetujuan narasumber.</p></aside>
  </div>;
}
