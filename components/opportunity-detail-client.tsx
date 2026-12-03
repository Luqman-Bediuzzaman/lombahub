"use client";

import {hasUnrepresentedD4,isPlaceholderSource} from "@/lib/opportunity-evidence";
import { OpportunityAboutSheet } from "./opportunity-about-sheet";
import { OpportunitySchedule, opportunitySourceLinks, additionalParticipantFacts } from "./opportunity-detail-information";
import { formatTeam } from "@/lib/team-size";
import { JourneyLink as Link } from "@/motion/JourneyLink";
import { useState } from "react";
import type { Competition } from "@/lib/types";
import { useApp } from "@/components/app-provider";
import { EligibilityPanel } from "@/components/eligibility-panel";
import { HomeOpportunityCarousel } from "@/components/home-opportunity-carousel";
import { Badge, Button } from "@/components/ui";
import { Icon } from "@/components/icons";
import { formatCompetitionFee, formatDate } from "@/lib/eligibility";

export function OpportunityDetailClient({ competition, related }: { competition: Competition; related: Competition[] }) {
  const { isSaved, toggleSaved, compareIds, toggleCompare, profile, hydrated, catalogMode } = useApp();
  const [copied, setCopied] = useState(false);
  const sourceIssue=isPlaceholderSource(competition.sourceUrl)||competition.requirements.some(r=>isPlaceholderSource(r.evidence.sourceUrl));
  const levelIssue=competition.requirements.some(r=>r.field==="educationLevel"&&r.rule==="levels"&&hasUnrepresentedD4(competition.level,r.evidence.excerpt||""));
  const verified=competition.verificationStatus==="verified"&&!sourceIssue&&!levelIssue;
  const saved = isSaved(competition.id);
  const sourceLinks=opportunitySourceLinks(competition);
  const checkedAt=[...(competition.sources??[])].filter(s=>s.checkedAt).sort((a,b)=>b.checkedAt.localeCompare(a.checkedAt))[0]?.checkedAt;
  const participantFacts=additionalParticipantFacts(competition);
  const tasks=competition.checklistItems ?? competition.checklist.map(title=>({id:title,title,detail:"",mandatory:false}));
  const allMandatory=tasks.length>0&&tasks.every(task=>task.mandatory);
  const compared = compareIds.includes(competition.id);
  const unavailable = !hydrated || catalogMode === "unavailable";
  const limitReached = !compared && compareIds.length >= 3;
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); }
  };

  return <>
    <section className="detail-hero panel-dark">
      <div className="detail-hero-top"><div className="detail-category-label"><span className="detail-category-mark">{competition.discipline.slice(0, 1)}</span><span>{competition.category}</span><span>·</span><span>{competition.mode}</span>{competition.scope&&<><span>·</span><span>{competition.scope}</span></>}</div><Badge tone={competition.verificationStatus === "sample" ? "amber" : verified ? "green" : "amber"}>{competition.verificationStatus === "sample" ? "Data contoh" : verified ? "Sumber diperiksa" : "Perlu pemeriksaan"}</Badge></div>
      <div className="detail-hero-content"><div><div className="eyebrow light-eyebrow">{competition.organizer}</div><h1>{competition.title}</h1><p>{competition.summary}</p></div></div>
      <div className="detail-quickfacts"><div><span>Batas pendaftaran</span><strong>{formatDate(competition.deadline)}</strong>{competition.deadlineTime&&<small>{competition.deadlineTime} {competition.deadlineTimezone||""}</small>}</div><div><span>Biaya pendaftaran</span><strong>{formatCompetitionFee(competition)}</strong></div><div><span>Jenis peserta</span><strong>{formatTeam(competition)}</strong></div><div><span>Jenjang pendidikan</span><strong>{levelIssue?"Perlu koreksi redaksi":competition.level.join(", ")||"Belum diketahui"}</strong></div></div>
      {competition.feeNote?.trim()&&<p className="detail-fee-note"><strong>Catatan biaya: </strong>{competition.feeNote}</p>}
      {(competition.location?.trim()||competition.submissionDeadline)&&<div className="detail-key-notes">
        {competition.location?.trim()&&<div><Icon name="map" size={16}/><span><strong>Lokasi:</strong> {competition.location}</span></div>}
        {competition.submissionDeadline&&<div><Icon name="calendar" size={16}/><span><strong>Pengumpulan karya:</strong> {formatDate(competition.submissionDeadline)}</span></div>}
      </div>}
      <div className="detail-actions"><Button data-motion-confirm="save" aria-pressed={saved} disabled={unavailable} variant={saved ? "secondary" : "primary"} data-jk-monitor={saved?undefined:"saved_add"} onClick={() => toggleSaved(competition.id)}><Icon name="bookmark" size={15} fill={saved?"currentColor":"none"}/>{saved ? "Tersimpan" : "Simpan lomba"}</Button><Button data-motion-confirm="compare" aria-pressed={compared} disabled={unavailable || limitReached} title={limitReached ? "Hapus salah satu pilihan di Bandingkan terlebih dahulu." : undefined} variant={compared ? "secondary" : "ghost"} data-jk-monitor={compared?undefined:"compare_add"} onClick={() => toggleCompare(competition.id)}><Icon name="scale" size={15}/>{compared ? "Dibandingkan" : limitReached ? "Maks. 3 lomba" : "Bandingkan"}</Button><button className="detail-share-button" onClick={copyLink}><Icon name="copy" size={15}/>{copied ? "Tersalin" : "Salin tautan"}</button></div>
    </section>

    <OpportunityAboutSheet key={competition.id} competition={competition}/>
    <div className="detail-content-grid">
      <div className="detail-main-column">
        <EligibilityPanel competition={competition} profile={profile} additionalFacts={participantFacts}/>
        {!!competition.eventStages?.length&&<section className="panel detail-section"><h2>Jadwal lomba</h2><OpportunitySchedule competition={competition}/></section>}
        <section className="panel detail-section detail-preparation"><h2>Persiapan lomba</h2>
          {allMandatory&&<p className="detail-muted">Wajib menurut panduan.</p>}
          {tasks.length ? <div className="detail-task-list">{tasks.map((task,index)=><div className="detail-task" key={task.id}>
            <span className="detail-task-number">{index+1}.</span><div><strong>{task.title}</strong>{task.detail&&(task.detail.length>100?<details className="detail-task-extra"><summary>Rincian persiapan <Icon name="chevron" size={13}/></summary><p>{task.detail}</p></details>:<p>{task.detail}</p>)}{!allMandatory&&<small>{task.mandatory?"Wajib menurut panduan":"Persiapan tambahan"}</small>}</div>
          </div>)}</div> : <p className="detail-muted">Belum ada langkah persiapan yang tercatat.</p>}
          <div className="detail-preparation-note">{saved?<Link href="/workspace">Lanjutkan persiapan di Tersimpan <Icon name="chevronRight" size={14}/></Link>:<span>Simpan lomba untuk mencatat progres persiapan.</span>}</div>
        </section>
      </div>
      <aside className="detail-side-column detail-information-column">
        <section className="panel detail-section detail-sources"><h2>Sumber informasi</h2>
          <div className="detail-source-status"><Badge tone={verified?"green":"amber"}>{competition.verificationStatus==="sample"?"Data contoh · belum diverifikasi":verified?"Sumber diperiksa":"Sebagian ketentuan perlu pemeriksaan"}</Badge>
            {checkedAt?<span>Diperiksa {formatDate(checkedAt)}</span>:<span>Belum ada tanggal pemeriksaan</span>}
            {(competition.updatedAt||competition.publishedAt)&&<span>Data diperbarui {formatDate((competition.updatedAt||competition.publishedAt).slice(0,10))}</span>}
          </div>
          {competition.verificationNote?.trim()&&<p className="detail-muted">{competition.verificationNote}</p>}
          {(isPlaceholderSource(competition.sourceUrl)||competition.sources?.some(s=>isPlaceholderSource(s.url)))&&<p className="detail-muted">Sebagian tautan sumber asli belum tersedia.</p>}
          <div className="detail-source-links">{sourceLinks.map(source=><div key={source.key} className="detail-source-row">
            {source.url?<a data-jk-monitor={source.monitor} href={source.url} target="_blank" rel="noopener noreferrer">{source.title} <Icon name="arrowUpRight" size={14}/></a>:<span>{source.title}</span>}
            {source.kind&&<small>{source.kind}</small>}{source.references.length>0&&<details className="detail-source-references"><summary>Nama sumber</summary>{source.references.map(name=><small key={name}>{name}</small>)}</details>}
          </div>)}</div>
          {!sourceLinks.length&&<p className="detail-muted">{competition.sourceName||"Sumber belum tercatat"}</p>}
        </section>
      </aside>
    </div>
    {related.length > 0 && <section className="content-section detail-related"><div className="section-title"><div><h2>Lomba serupa</h2></div><Link href="/explore" className="section-link">Lihat semua <Icon name="chevronRight" size={14}/></Link></div><HomeOpportunityCarousel items={related} label="Lomba serupa"/></section>}
  </>;
}
