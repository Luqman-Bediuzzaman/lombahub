"use client";

import Link from "next/link";
import { LinkPendingCue } from "@/motion/PendingCue";
import { Suspense, useEffect, useMemo } from "react";
import { resultChange, resultClick } from "@/motion/cues";
import { useSearchParams } from "next/navigation";
import { useSessionValue } from "@/components/use-session-value";
import { routeKey } from "@/lib/navigation-session";
import {fieldLabel,filterLabel} from "@/lib/editorial/fields";
import { useApp } from "@/components/app-provider";
import { matchesEducationFilter, educationFilterOptions } from "@/lib/education-filter";
import { catalogSearch } from "@/lib/catalog-search";
import { rankByFit } from "@/lib/recommendations";
import { OpportunityCard, OpportunityCardActions } from "@/components/opportunity-card";
import { OpportunityGridPoster } from "./opportunity-grid-poster";
import { PageHeading, Badge, EmptyState } from "@/components/ui";
import { Icon } from "@/components/icons";

export default function ExplorePage() {
  return <Suspense fallback={<div className="jk-motion-loading" role="status"><span>Memuat katalog...</span><div className="jk-motion-loading-rail" aria-hidden="true"><i/></div></div>}><ExploreContent/></Suspense>;
}

function ExploreContent() {
  const searchParams = useSearchParams();
  const urlQuery = searchParams.get("q") ?? "";
  const key = routeKey("/explore", searchParams.toString());
  const { profile, competitions, catalogMode, filterLabels, fields, availableCategories } = useApp();
  const categories = useMemo(() => ["Semua", ...availableCategories], [availableCategories]);
  const [query, setQuery] = useSessionValue<string>(key, "query", urlQuery);
  const [savedCategory, setCategory] = useSessionValue<string>(key, "category", "Semua");
  const resolvedCategory = fieldLabel(fields, savedCategory);
  const category = categories.includes(resolvedCategory) ? resolvedCategory : "Semua";
  useEffect(() => {
    if (catalogMode !== "unavailable" && savedCategory !== category) setCategory(category);
  }, [catalogMode, savedCategory, category, setCategory]);
  const [education, setEducation] = useSessionValue<string>(key, "education", "Semua jenjang", educationFilterOptions);
  const [fee, setFee] = useSessionValue<string>(key, "fee", "Semua biaya", ["Semua biaya", "Gratis", "Berbayar", "Belum diketahui"]);
  const [participation, setParticipation] = useSessionValue<string>(key, "participation", "Semua peserta", ["Semua peserta", "Individu", "Tim"]);
  const [mode, setMode] = useSessionValue<string>(key, "mode", "Semua format", ["Semua format", "Online", "Offline", "Hybrid"]);
  const [sort, setSort] = useSessionValue<string>(key, "sort", "relevance", ["relevance", "fit", "deadline", "newest", "title"]);
  const [showFilters, setShowFilters] = useSessionValue<boolean>(key, "showFilters", false);
  const [view, setView] = useSessionValue<"grid" | "list">(key, "view", "grid", ["grid", "list"]);


  const results = useMemo(() => {
    const filtered = catalogSearch(competitions, query, sort === "relevance").filter((item) => {
      const matchesCategory = category === "Semua" || item.category === category;
      const matchesFee = fee === "Semua biaya" || item.feeStatus === fee;
      const matchesParticipation = participation === "Semua peserta" || (participation === "Individu" ? item.participation !== "Tim" : item.participation !== "Individu");
      const matchesMode = mode === "Semua format" || item.mode === mode;
      return matchesCategory && matchesFee && matchesParticipation && matchesMode && matchesEducationFilter(item.level,education);
    });
    if (sort === "deadline") filtered.sort((a, b) => a.deadline.localeCompare(b.deadline));
    if (sort === "newest") filtered.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    if (sort === "title") filtered.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "fit") return rankByFit(filtered, profile);
    return filtered;
  }, [query, category, fee, participation, mode, sort, profile, competitions, education]);

  const resetFilters = () => { setCategory("Semua"); setFee("Semua biaya"); setParticipation("Semua peserta"); setMode("Semua format"); setEducation("Semua jenjang"); setQuery(""); };

  return (
    <div data-jk-journey-ready="/explore" className="page-stack page-compact explore-page" onChangeCapture={e=>resultChange(e.currentTarget,e.target)} onClickCapture={e=>resultClick(e.currentTarget,e.target)}>
      <PageHeading title="Cari Lomba" description="Cari berdasarkan bidang, biaya, format, atau peserta." action={<Badge tone={catalogMode==="unavailable"?"amber":"blue"}>{catalogMode==="unavailable"?"Katalog belum tersedia":`${competitions.length} lomba ${catalogMode==="live"?"terbit":"contoh"}`}</Badge>}/>
      <section className="explore-search-panel">
        <div className="explore-search-icon"><Icon name="search" size={20}/></div>
        <input data-jk-search="1" data-jk-results={catalogMode==="unavailable"?undefined:results.length} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nama lomba, penyelenggara, atau tema" aria-label="Cari lomba"/>
        <button className={`button button-secondary button-md filter-toggle ${showFilters ? "selected" : ""}`} type="button" aria-expanded={showFilters} aria-controls="explore-filters" onClick={() => setShowFilters(!showFilters)}><Icon name="sliders" size={15}/> Filter</button>
      </section>
      {showFilters && <section id="explore-filters" className="filter-drawer panel"><div className="filter-grid">
        <label>Bidang<select data-jk-monitor="filter" value={category} onChange={(event) => setCategory(event.target.value)}>{categories.map((item, index) => <option key={`${item}-${index}`} value={item}>{item}</option>)}</select></label>
        <label>Jenjang peserta<select data-jk-monitor="filter" value={education} onChange={e=>setEducation(e.target.value)}>{educationFilterOptions.map(x=><option key={x}>{x}</option>)}</select><small>Mahasiswa tanpa rincian jenjang tetap ditemukan; periksa ketentuannya.</small></label>
        <label>Biaya pendaftaran<select data-jk-monitor="filter" value={fee} onChange={(event) => setFee(event.target.value)}><option>Semua biaya</option><option value="Gratis">{filterLabel(filterLabels,"feeStatus","Gratis")}</option><option value="Berbayar">{filterLabel(filterLabels,"feeStatus","Berbayar")}</option><option value="Belum diketahui">{filterLabel(filterLabels,"feeStatus","Belum diketahui")}</option></select></label>
        <label>Jenis peserta<select data-jk-monitor="filter" value={participation} onChange={(event) => setParticipation(event.target.value)}><option>Semua peserta</option><option value="Individu">{filterLabel(filterLabels,"participation","Individu")}</option><option value="Tim">{filterLabel(filterLabels,"participation","Tim")}</option></select></label>
        <label>Format pelaksanaan<select data-jk-monitor="filter" value={mode} onChange={(event) => setMode(event.target.value)}><option>Semua format</option><option value="Online">{filterLabel(filterLabels,"mode","Online")}</option><option value="Offline">{filterLabel(filterLabels,"mode","Offline")}</option><option value="Hybrid">{filterLabel(filterLabels,"mode","Hybrid")}</option></select></label>
      </div><div className="filter-drawer-footer"><button className="text-button" data-motion-results onClick={resetFilters}>Hapus filter <Icon name="close" size={13}/></button></div></section>}
      {catalogMode === "unavailable" ? <EmptyState icon="search" title="Katalog belum dapat dimuat" description="Data lomba sementara tidak tersedia. Coba muat ulang halaman." action={<button type="button" className="button button-secondary button-sm" onClick={()=>window.location.reload()}>Muat ulang</button>}/> : <>
      <div className="explore-toolbar"><div className="result-count" role="status"><strong>{results.length}</strong> lomba ditemukan <span>·</span> <span>{query ? `untuk “${query}”` : category === "Semua" ? "di semua bidang" : `di bidang ${category}`}</span></div><div className="toolbar-controls"><label className="sort-control">Urutkan <select value={sort} onChange={(event) => setSort(event.target.value)}><option value="relevance">Paling relevan</option><option value="fit">Kecocokan profil</option><option value="deadline">Tenggat terdekat</option><option value="newest">Terbaru</option><option value="title">Nama A–Z</option></select></label><div className="view-switch"><button className={view === "grid" ? "active" : ""} data-motion-results onClick={() => setView("grid")} aria-label="Tampilan kisi"><Icon name="grid" size={16}/></button><button className={view === "list" ? "active" : ""} data-motion-results onClick={() => setView("list")} aria-label="Tampilan daftar"><Icon name="list" size={16}/></button></div></div></div>
      {results.length > 0 ? <div className={view === "grid" ? "opportunity-grid explore-grid-with-posters" : "opportunity-list"}>{results.map((item) => view === "grid"
        ? <div className="explore-grid-tile" key={item.id}><Link href={`/opportunities/${item.slug}`} className="opportunity-hit-link" aria-label={`Buka detail ${item.title}`} draggable={false}><LinkPendingCue/></Link><div className="explore-grid-media"><OpportunityGridPoster competition={item}/><div className="explore-grid-actions"><OpportunityCardActions competitionId={item.id}/></div></div><OpportunityCard competition={item} compact posterGrid/></div>
        : <OpportunityCard key={item.id} competition={item} compact listStyle/>)}</div> : <EmptyState icon="search" title="Lomba tidak ditemukan" description="Coba kata kunci lain atau ubah filter." action={<button className="button button-secondary button-sm" data-motion-results onClick={resetFilters}>Hapus filter</button>}/>}
      </>}
    </div>
  );
}
