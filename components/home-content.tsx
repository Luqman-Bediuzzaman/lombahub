"use client";
import { BrandMark } from "@/brand/BrandMark";

import { JourneyLink as Link } from "@/motion/JourneyLink";
import { HeroTrace } from "@/motion/hero-trace";
import { useEffect, useMemo, useState } from "react";
import { playbooks } from "@/lib/demo-data";
import { useApp } from "@/components/app-provider";
import { HomeOpportunityCarousel } from "@/components/home-opportunity-carousel";
import { LinkButton, SectionTitle } from "@/components/ui";
import { Icon } from "@/components/icons";
import { getHomeDiscovery } from "@/lib/home-discovery";
import { hasPrimaryProfile } from "@/lib/profile-context";
import { StoryHome } from "@/components/stories/story-home";
import { ParticipationSteps } from "@/components/participation-steps";
import styles from "@/app/home.module.css";
import type { WinnerStory } from "@/lib/stories";

const discoveryTitles: Record<string, string> = {
  "Jelajahi Lomba": "Pilihan lomba",
  "Lomba untukmu": "Rekomendasi lomba",
  "Pilihan di Bidang Minatmu": "Lomba sesuai minatmu",
  "Pilihan Sesuai Jenjangmu": "Lomba sesuai jenjangmu",
  "Pilihan Sesuai Formatmu": "Lomba sesuai format pilihanmu",
};

export default function HomeContent({stories, storiesUnavailable = false}: {stories: WinnerStory[]; storiesUnavailable?: boolean}) {
  const { profile, hydrated, competitions, catalogMode } = useApp();
  const profileReady = hasPrimaryProfile(profile);
  const [today, setToday] = useState<Date | null>(null);
  useEffect(() => { setToday(new Date()); }, [competitions]);
  const discovery = useMemo(() => today ? getHomeDiscovery(competitions, profile, today, 9) : null, [today, profile, competitions]);

  return (
    <div data-jk-journey-ready={hydrated && (discovery || catalogMode === "unavailable") ? "/" : undefined} className="dashboard-page">
      {storiesUnavailable ? (
        <p role="status" className="small-muted">Kisah Juara sementara belum dapat dimuat. <Link href="/kisah-juara">Buka arsip kisah</Link></p>
      ) : <StoryHome stories={stories}/>}

      <section className="hero-panel home-hero">
        <div className="hero-copy">
          <h1>Informasi lomba<br/><em>mahasiswa</em></h1>
          <div className="hero-actions"><LinkButton href="/explore" size="lg">Cari Lomba</LinkButton><Link href="/playbook" className="hero-text-link">Baca Panduan <Icon name="chevronRight" size={14}/></Link></div>
        </div>
        <span className="hero-watermark" aria-hidden="true"><BrandMark/></span>
        <HeroTrace/>
      </section>

      {hydrated && !profileReady && (
        <section className="profile-nudge home-profile-nudge panel" aria-label="Lengkapi profil peserta">
          <div className="profile-nudge-symbol"><Icon name="target" size={19}/></div>
          <div className="profile-nudge-copy">
            <h2>Isi profil untuk memeriksa persyaratan lomba.</h2>
          </div>
          <LinkButton href="/profile" variant="secondary" size="sm" className="home-profile-link">Isi profil</LinkButton>
        </section>
      )}

      <section className="content-section">
        <SectionTitle
          title={discovery ? (discoveryTitles[discovery.title] ?? discovery.title) : "Pilihan lomba"}
          action={hydrated && !!discovery?.items.length && (
            <Link href="/explore" className="section-link">Lihat semua lomba <Icon name="chevronRight" size={14}/></Link>
          )}
        />
        {catalogMode === "unavailable" ? (
          <p role="status" className="small-muted">Katalog lomba sementara belum dapat dimuat. <Link href="/explore">Buka Cari Lomba</Link></p>
        ) : !hydrated || !discovery ? (
          <p className="small-muted" role="status">Memuat lomba...</p>
        ) : discovery.items.length > 0 ? (
          <HomeOpportunityCarousel items={discovery.items}/>
        ) : (
          <div className={styles.recommendationEmpty}>
            <p>{profileReady ? "Belum ada rekomendasi untuk profilmu saat ini." : "Belum ada rekomendasi lomba saat ini."}</p>
            <LinkButton href="/explore" variant="secondary">Lihat semua lomba</LinkButton>
          </div>
        )}
      </section>

      <Link href={`/playbook/${playbooks[0].slug}`} className="home-guide-panel">
        <div className="home-guide-art" aria-hidden="true">
          <div className="home-guide-book">
            <div className="home-guide-book-head"><span><BrandMark/></span></div>
            <div className="home-guide-book-content"><strong>PANDUAN<br/>LOMBA</strong></div>
            <div className="home-guide-book-foot">Jejakarsa</div>
          </div>
        </div>
        <div className="home-guide-content">
          <div className="home-guide-kicker">Panduan</div>
          <h2>{playbooks[0].title}</h2>
        </div>
      </Link>

      <section className={`content-section pathway-section ${styles.steps}`}>
        <div className="section-heading-inline"><div><h2>Langkah mengikuti lomba</h2></div></div>
        <ParticipationSteps/>
      </section>

      <div className={styles.closingCards}>
        <section className={`${styles.closingCard} home-closing-card`} aria-labelledby="home-saved-title">
          <div>
            <h2 id="home-saved-title">Lomba tersimpan</h2>
            <p>Lihat daftar lomba dan catatan persiapanmu.</p>
          </div>
          <LinkButton href="/workspace" variant="dark">Buka Tersimpan</LinkButton>
        </section>

        <section className={`${styles.closingCard} ${styles.prestasiCard} home-closing-card`} aria-labelledby="home-prestasi-title">
          <div>
            <h2 id="home-prestasi-title">Bagikan prestasi</h2>
            <p>Kirim prestasi sendiri atau usulkan prestasi teman untuk Kisah Juara.</p>
          </div>
          <LinkButton href="/bagikan-prestasi" variant="secondary">Bagikan Prestasi</LinkButton>
        </section>
      </div>
    </div>
  );
}
