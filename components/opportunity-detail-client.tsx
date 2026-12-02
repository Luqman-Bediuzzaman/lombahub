"use client";

import {hasUnrepresentedD4,isPlaceholderSource} from "@/lib/opportunity-evidence";
import {OpportunityDescription} from "./opportunity-description";
import { JourneyLink as Link } from "@/motion/JourneyLink";
import { useState } from "react";
import type { Competition } from "@/lib/types";
import { useApp } from "@/components/app-provider";
import { EligibilityPanel } from "@/components/eligibility-panel";
import { HomeOpportunityCarousel } from "@/components/home-opportunity-carousel";
import { BackLink, Badge, Button } from "@/components/ui";
import { Icon } from "@/components/icons";
import { formatCompetitionFee, formatDate } from "@/lib/eligibility";

export function OpportunityDetailClient({ competition, related }: { competition: Competition; related: Competition[] }) {
  const { isSaved, toggleSaved, compareIds, toggleCompare, profile, hydrated, catalogMode } = useApp();
  const [copied, setCopied] = useState(false);
  const sourceIssue=isPlaceholderSource(competition.sourceUrl)||competition.requirements.some(r=>isPlaceholderSource(r.evidence.sourceUrl));
  const levelIssue=competition.requirements.some(r=>r.field==="educationLevel"&&r.rule==="levels"&&hasUnrepresentedD4(competition.level,r.evidence.excerpt||""));
  const verified=competition.verificationStatus==="verified"&&!sourceIssue&&!levelIssue;
  const saved = isSaved(competition.id);
  const compared = compareIds.includes(competition.id);
  const unavailable = !hydrated || catalogMode === "unavailable";
  const limitReached = !compared && compareIds.length >= 3;
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); }
  };

  return <>
    <section className="detail-hero panel-dark">
      <div className="detail-hero-top"><div className="detail-category-label"><span className="detail-category-mark">{competition.discipline.slice(0, 1)}</span><span>{competition.category}</span><span>·</span><span>{competition.mode}</span></div><Badge tone={competition.verificationStatus === "sample" ? "amber" : verified ? "green" : "amber"}>{competition.verificationStatus === "sample" ? "Data contoh" : verified ? "Sumber diperiksa" : "Perlu pemeriksaan"}</Badge></div>
      <div className="detail-hero-content"><div><div className="eyebrow light-eyebrow">{competition.organizer}</div><h1>{competition.title}</h1><p>{competition.summary}</p></div></div>
      <div className="detail-quickfacts"><div><span>Batas pendaftaran</span><strong>{formatDate(competition.deadline)}</strong></div><div><span>Biaya pendaftaran</span><strong>{formatCompetitionFee(competition)}</strong></div><div><span>Jenis peserta</span><strong>{competition.participation}</strong></div><div><span>Jenjang pendidikan</span><strong>{levelIssue?"Perlu koreksi redaksi":competition.level.join(", ")||"Belum diketahui"}</strong></div></div>
      {competition.feeNote?.trim()&&<p className="detail-fee-note" style={{fontSize:".875rem",lineHeight:1.5,margin:"0 0 12px"}}><strong>Catatan biaya: </strong>{competition.feeNote}</p>}
      <div className="detail-actions"><Button data-motion-confirm="save" aria-pressed={saved} disabled={unavailable} variant={saved ? "secondary" : "primary"} data-jk-monitor={saved?undefined:"saved_add"} onClick={() => toggleSaved(competition.id)}><Icon name="bookmark" size={15} fill={saved?"currentColor":"none"}/>{saved ? "Tersimpan" : "Simpan lomba"}</Button><Button data-motion-confirm="compare" aria-pressed={compared} disabled={unavailable || limitReached} title={limitReached ? "Hapus salah satu pilihan di Bandingkan terlebih dahulu." : undefined} variant={compared ? "secondary" : "ghost"} data-jk-monitor={compared?undefined:"compare_add"} onClick={() => toggleCompare(competition.id)}><Icon name="scale" size={15}/>{compared ? "Dibandingkan" : limitReached ? "Maks. 3 lomba" : "Bandingkan"}</Button><button className="detail-share-button" onClick={copyLink}><Icon name="copy" size={15}/>{copied ? "Tersalin" : "Salin tautan"}</button></div>
    </section>

    <div className="detail-content-grid">
      <div className="detail-main-column">
        <section className="panel detail-section"><h2>Tentang lomba</h2><OpportunityDescription text={competition.description}/>{competition.theme&&<div className="theme-callout"><span>Tema lomba</span><strong>{competition.theme}</strong></div>}<div className="detail-info-grid"><div><span>Penyelenggara</span><strong>{competition.organizer}</strong></div><div><span>Lokasi</span><strong>{competition.location}</strong></div><div><span>Hadiah</span><strong>{competition.prize}</strong></div><div><span>Terakhir diperbarui</span><strong>{formatDate((competition.updatedAt||competition.publishedAt).slice(0,10))}</strong></div>{competition.scope&&<div><span>Lingkup</span><strong>{competition.scope}</strong></div>}{competition.submissionDeadline&&<div><span>Tenggat pengumpulan</span><strong>{formatDate(competition.submissionDeadline)}</strong></div>}{competition.deadlineTime&&<div><span>Jam tenggat pendaftaran</span><strong>{competition.deadlineTime} {competition.deadlineTimezone||""}</strong></div>}{competition.eligibilityIndonesia&&<div><span>Mahasiswa Indonesia boleh ikut?</span><strong>{competition.eligibilityIndonesia}</strong></div>}{competition.institutionRules&&<div><span>Ketentuan asal kampus</span><strong>{competition.institutionRules}</strong></div>}{competition.regionRules&&<div><span>Ketentuan wilayah</span><strong>{competition.regionRules}</strong></div>}</div>{!!competition.eventStages?.length&&<div style={{marginTop:"1rem"}}><h3>Tahap pelaksanaan</h3><div className="requirements-list">{competition.eventStages.map(stage=><div className="requirement-row" key={stage.id}><span>•</span><p>{stage.title} {stage.date&&`· ${formatDate(stage.date)}`}{stage.location&&` · ${stage.location}`}</p><Badge>{stage.mode}</Badge></div>)}</div></div>}</section>
        <EligibilityPanel competition={competition} profile={profile}/>
        <section className="panel detail-section"><h2>Persiapan lomba</h2><div className="requirements-list">{(competition.checklistItems ?? competition.checklist.map(title=>({id:title,title,detail:"",mandatory:false}))).map((task,index) => <div key={task.id} className="requirement-row"><span>{index + 1}.</span><p>{task.title}{task.detail&&<small style={{display:"block",marginTop:4}}>{task.detail}</small>}</p><Badge>{task.mandatory?"Wajib menurut panduan":"Persiapan tambahan"}</Badge></div>)}</div></section>
        <section className="panel detail-section"><h2>Sumber informasi</h2><div className="source-record"><div className="source-record-icon"><Icon name="file" size={19}/></div><div><strong>{competition.sourceName}</strong><p>{competition.verificationNote}</p>{competition.sources?.some(s=>isPlaceholderSource(s.url))&&<p>Tautan sumber asli belum tersedia.</p>}<div className="source-meta"><Badge tone={verified?"green":"amber"}>{competition.verificationStatus==="sample"?"Data contoh · belum diverifikasi":verified?"Sumber diperiksa":"Sebagian ketentuan perlu pemeriksaan"}</Badge>{competition.sources?.some(s=>s.checkedAt) ? <span>Terakhir diperiksa {formatDate([...competition.sources].filter(s=>s.checkedAt).sort((a,b)=>b.checkedAt.localeCompare(a.checkedAt))[0].checkedAt)}</span> : <span>Belum ada tanggal pemeriksaan sumber</span>}</div>{competition.sources?.map(source=><div key={source.id} className="source-meta">{source.url&&!isPlaceholderSource(source.url)?<a href={source.url} target="_blank" rel="noopener noreferrer">{source.title} ↗</a>:<span>{source.title}</span>} <span>{source.kind}</span></div>)}{competition.registrationUrl&&!isPlaceholderSource(competition.registrationUrl)&&<div className="source-meta"><a data-jk-monitor="registration" href={competition.registrationUrl} target="_blank" rel="noopener noreferrer">Tautan pendaftaran ↗</a></div>}{competition.guideUrl&&!isPlaceholderSource(competition.guideUrl)&&<div className="source-meta"><a data-jk-monitor="guidebook" href={competition.guideUrl} target="_blank" rel="noopener noreferrer">Panduan lomba ↗</a></div>}</div></div></section>
      </div>
      <aside className="detail-side-column">
        <section className="panel sticky-panel"><h3>Persiapan pribadi</h3><p>Simpan lomba untuk mencatat persiapan dan status pendaftaran.</p><Button data-motion-confirm="save" aria-pressed={saved} disabled={unavailable} className="full-button" data-jk-monitor={saved?undefined:"saved_add"} onClick={() => toggleSaved(competition.id)}>{saved ? "Hapus dari daftar tersimpan" : "Simpan lomba"}</Button><div className="side-divider"/><div className="side-data-row"><span><Icon name="clock" size={15}/> Batas pendaftaran</span><strong>{formatDate(competition.deadline)}</strong></div><div className="side-data-row"><span><Icon name="wallet" size={15}/> Biaya</span><strong>{formatCompetitionFee(competition)}</strong></div><div className="side-data-row"><span><Icon name="map" size={15}/> Format</span><strong>{competition.mode}</strong></div><Link href="/profile" className="side-profile-link">Ubah profil <Icon name="chevronRight" size={13}/></Link></section>
      </aside>
    </div>
    <BackLink href="/explore" destination="Cari Lomba"/>
    {related.length > 0 && <section className="content-section detail-related"><div className="section-title"><div><h2>Lomba serupa</h2></div><Link href="/explore" className="section-link">Lihat semua <Icon name="chevronRight" size={14}/></Link></div><HomeOpportunityCarousel items={related} label="Lomba serupa"/></section>}
  </>;
}
