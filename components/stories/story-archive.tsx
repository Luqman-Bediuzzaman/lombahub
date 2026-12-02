"use client";

import {filterLabel,type FilterLabels} from "@/lib/editorial/fields";
import { resultChange, resultClick } from "@/motion/cues";
import { useMemo } from "react";
import { useSessionValue } from "@/components/use-session-value";
import { Icon } from "@/components/icons";
import { StoryCard } from "./story-card";
import type { WinnerStory } from "@/lib/stories";
import { getStoryCardTitle } from "@/lib/stories";

export function StoryArchive({ stories, filterLabels }: { stories: WinnerStory[];filterLabels?:FilterLabels }) {
  const key = "/kisah-juara";
  const [query, setQuery] = useSessionValue<string>(key, "query", "");
  const [category, setCategory] = useSessionValue<string>(key, "category", "Semua");
  const [order, setOrder] = useSessionValue<string>(key, "order", "newest", ["newest", "oldest", "title"]);
  const [participant, setParticipant] = useSessionValue<string>(key, "participant", "Semua", ["Semua", "Individu", "Tim"]);
  const [showFilters, setShowFilters] = useSessionValue<boolean>(key, "showFilters", false);
  const activeFilters = category !== "Semua" || participant !== "Semua";
  const categories = useMemo(() => ["Semua", ...Array.from(new Set(stories.map((s) => s.category)))], [stories]);
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("id-ID");
    const selected = stories.filter((s) =>
      (category === "Semua" || s.category === category) &&
      (participant === "Semua" || s.participantType === participant) &&
      (!q || [s.title, getStoryCardTitle(s), s.excerpt, s.category, s.competition, s.participants, s.campus, s.achievement].join(" ").toLocaleLowerCase("id-ID").includes(q))
    );
    if (order === "oldest") selected.sort((a, b) => a.publishedAt.localeCompare(b.publishedAt));
    else if (order === "title") selected.sort((a, b) => getStoryCardTitle(a).localeCompare(getStoryCardTitle(b), "id-ID"));
    else selected.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    return selected;
  }, [stories, query, category, participant, order]);
  const clear = () => { setQuery(""); setCategory("Semua"); setParticipant("Semua"); setOrder("newest"); };
  return (
    <section className="kj-archive" aria-labelledby="kj-archive-title" onChangeCapture={e=>resultChange(e.currentTarget,e.target)} onClickCapture={e=>resultClick(e.currentTarget,e.target)}>
      <div className="kj-archive-heading"><div><h2 id="kj-archive-title">Semua kisah</h2><p>Cari cerita berdasarkan bidang, tim, atau kompetisi yang pernah diikuti.</p></div></div>
      <div className="kj-archive-search">
        <section className="explore-search-panel" aria-label="Pencarian kisah">
          <div className="explore-search-icon"><Icon name="search" size={20}/></div>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari judul, tim, atau bidang" aria-label="Cari Kisah Juara"/>
          <button type="button" className={`button button-secondary button-md filter-toggle ${showFilters || activeFilters ? "selected" : ""}`} aria-expanded={showFilters} aria-controls="kj-filter-panel" onClick={() => setShowFilters(!showFilters)}><Icon name="sliders" size={15}/> Filter{activeFilters ? ` (${Number(category !== "Semua") + Number(participant !== "Semua")})` : ""}</button>
        </section>
        <section id="kj-filter-panel" className="filter-drawer panel" hidden={!showFilters} aria-label="Filter Kisah Juara">
          <div className="filter-grid kj-filter-grid">
            <label>Bidang<select value={category} onChange={(e) => setCategory(e.target.value)}>{categories.map(name => <option key={name}>{name}</option>)}</select></label>
            <label>Jenis peserta<select value={participant} onChange={(e) => setParticipant(e.target.value)}><option value="Semua">Semua peserta</option><option value="Individu">{filterLabel(filterLabels,"participation","Individu")}</option><option value="Tim">{filterLabel(filterLabels,"participation","Tim")}</option></select></label>
          </div>
          <div className="filter-drawer-footer"><button type="button" className="text-button" data-motion-results onClick={() => {setCategory("Semua"); setParticipant("Semua");}}>Hapus filter <Icon name="close" size={13}/></button></div>
        </section>
        <div className="explore-toolbar">
          <div className="result-count" role="status"><strong>{filtered.length}</strong> cerita ditampilkan {(query || activeFilters || order !== "newest") && <button type="button" className="text-button" data-motion-results onClick={clear}>Reset pencarian <Icon name="close" size={12}/></button>}</div>
          <label className="sort-control">Urutkan <select value={order} onChange={(e) => setOrder(e.target.value)}><option value="newest">Terbaru</option><option value="oldest">Terlama</option><option value="title">Judul A–Z</option></select></label>
        </div>
      </div>
      {filtered.length ? <div className="kj-story-grid">{filtered.map((story) => <StoryCard story={story} key={story.slug} archive/>)}</div>
        : <div className="kj-empty panel"><Icon name="search" size={24}/><h3>Belum ada kisah yang sesuai</h3><p>Coba kata kunci atau kategori lain.</p><button data-motion-results onClick={clear} className="button button-secondary button-sm">Lihat seluruh kisah</button></div>}
    </section>
  );
}
