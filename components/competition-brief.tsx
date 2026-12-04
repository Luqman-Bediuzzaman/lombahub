"use client";
import { useId, useRef, useState, type ReactNode } from "react";
import type { Competition, UserProfile } from "@/lib/types";
import { assessEligibility, formatCompetitionFee, formatDate } from "@/lib/eligibility";
import { briefPoster, briefReview, briefUrl, participantSupplement } from "@/lib/competition-brief";
import { formatTeam } from "@/lib/team-size";
import { EMPTY_PROFILE, hasPrimaryProfile } from "@/lib/profile-context";
import { Icon } from "./icons";
import { OpportunityAboutContent, OpportunitySchedule, opportunitySourceLinks } from "./opportunity-detail-information";
import { EligibilityPanel } from "./eligibility-panel";
import { posterSources } from "@/app/explore/poster-sources";

function BriefDialog({title,trigger,children,poster=false}:{title:string;trigger:ReactNode;children:ReactNode;poster?:boolean}){
  const dialog=useRef<HTMLDialogElement>(null), button=useRef<HTMLButtonElement>(null), id=useId();
  return <><button ref={button} type="button" className={poster?"jk-brief-poster-trigger":"jk-brief-check-trigger"} aria-haspopup="dialog" aria-controls={`${id}-dialog`} onClick={()=>dialog.current?.showModal()}>{trigger}</button>
    <dialog ref={dialog} id={`${id}-dialog`} className={`jk-brief-dialog${poster?" jk-brief-image-dialog":""}`} aria-labelledby={`${id}-title`} onClose={()=>button.current?.focus({preventScroll:true})} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}>
      <div className="jk-brief-dialog-surface"><header><h2 id={`${id}-title`}>{title}</h2><button type="button" aria-label="Tutup panel" onClick={()=>dialog.current?.close()}><Icon name="close" size={22}/></button></header><div className="jk-brief-dialog-scroll" tabIndex={0}>{children}</div></div>
    </dialog></>;
}
function Poster({c,override}:{c:Competition;override?:string}){
  const src=override?.startsWith("data:image/")?override:briefPoster(override||c.posterUrl||posterSources[c.slug]);
  const [failed,setFailed]=useState("");
  if(!src||src===failed)return null;
  return <figure className="jk-brief-poster"><BriefDialog poster title="Poster lomba" trigger={<><img src={src} alt={`Poster ${c.title}`} loading="lazy" decoding="async" onError={()=>setFailed(src)}/><span><Icon name="search" size={14}/> Perbesar poster</span></>}><img src={src} alt={`Poster ${c.title}`} loading="lazy" decoding="async"/></BriefDialog></figure>;
}
function EligibilityAccess({c,profile,preview}:{c:Competition;profile?:UserProfile;preview?:boolean}){
  const result=assessEligibility(c,profile??EMPTY_PROFILE);
  const blockers=result.checks.filter(check=>check.state==="mismatch"||check.state==="preference-conflict");
  const label=result.state==="not-eligible"?"Ada syarat yang belum sesuai":!profile||!hasPrimaryProfile(profile)||profile.educationLevel==="Umum"?"Profil belum lengkap":result.state==="eligible"?"Sesuai pada ketentuan yang diperiksa":"Sebagian syarat perlu diperiksa";
  const supplements=participantSupplement(c);
  return <section className="jk-brief-eligibility" aria-label="Pemeriksaan persyaratan">
    <BriefDialog title="Persyaratan peserta" trigger={<><Icon name="clipboard" size={23}/><span><strong>Pemeriksaan persyaratan</strong><small>{preview?"Pratinjau tanpa profil":label}</small></span><span className="jk-brief-check-action">Lihat syarat <Icon name="chevronRight" size={16}/></span></>}>
      <EligibilityPanel competition={c} profile={profile??EMPTY_PROFILE} additionalFacts={supplements} compact preview={preview}/>
    </BriefDialog>
    {c.eligibilityIndonesia==="Tidak"&&<p className="jk-brief-warning">Peserta Indonesia tidak dapat mengikuti menurut data yang tercatat.</p>}
    {blockers.map(b=><p key={b.requirement.id} className="jk-brief-warning"><strong>{b.requirement.label}:</strong> {b.requirement.value}{b.explanation?` · ${b.explanation}`:""}</p>)}
    {!!(c.institutionRules?.trim()||c.regionRules?.trim())&&!blockers.some(b=>b.requirement.field==="region")&&<p className="jk-brief-hint">Ada ketentuan asal institusi atau wilayah. Periksa sebelum mendaftar.</p>}
  </section>;
}
/** The same read-only layout is used for public detail and editorial preview. */
export function CompetitionBrief({competition:c,profile,actions,preview=false,posterOverride}:{competition:Competition;profile?:UserProfile;actions?:ReactNode;preview?:boolean;posterOverride?:string}){
  const review=briefReview(c), registration=briefUrl(c.registrationUrl), guide=briefUrl(c.guideUrl);
  const sourceLinks=opportunitySourceLinks(c).filter(s=>!s.url||s.url!==registration&&s.url!==guide);
  const hasAbout=Boolean(c.description?.trim()||c.summary?.trim()||c.theme?.trim()||c.prize?.trim());
  const knownLevels=review.levelIssue?"Perlu konfirmasi":c.level.join(", ")||"Belum dirinci";
  const updated=(c.updatedAt||c.publishedAt||"").slice(0,10);
  const checkedAt=(c.sources??[]).map(s=>s.checkedAt).filter(Boolean).sort().at(-1);
  return <div className="jk-brief">
    <section className="jk-brief-top"><div className="jk-brief-intro">
      <div className="jk-brief-meta">{[c.category,c.scope!=="Belum disebutkan"?c.scope:"",c.mode].filter(Boolean).join(" · ")}</div>
      {preview?<h2 className="jk-brief-title">{c.title||"Nama lomba belum diisi"}</h2>:<h1 className="jk-brief-title">{c.title||"Nama lomba belum diisi"}</h1>}<div className="jk-brief-byline"><p className="jk-brief-organizer">{c.organizer}</p>
      <span className={`jk-brief-review${review.verified?" is-checked":""}`}><Icon name={review.verified?"checkCircle":"info"} size={15}/>{review.label}</span></div>
      <dl className="jk-brief-facts"><div><dt>Pendaftaran hingga</dt><dd>{formatDate(c.deadline)}{c.deadlineTime&&<small>{c.deadlineTime} {c.deadlineTimezone||""}</small>}</dd></div><div><dt>Biaya pendaftaran</dt><dd>{formatCompetitionFee(c)}</dd></div><div><dt>Peserta</dt><dd>{knownLevels}</dd></div><div><dt>Keikutsertaan</dt><dd>{formatTeam(c)}</dd></div></dl>
      {(c.feeNote?.trim()||c.location?.trim()||c.submissionDeadline)&&<div className="jk-brief-notes">{c.feeNote?.trim()&&<p><Icon name="wallet" size={16}/><span className="jk-brief-fees">{c.feeNote}</span></p>}{c.location?.trim()&&<p><Icon name="map" size={16}/><span>{c.location}</span></p>}{c.submissionDeadline&&<p><Icon name="calendar" size={16}/><span>Pengumpulan karya: {formatDate(c.submissionDeadline)}</span></p>}</div>}
      <div className="jk-brief-actions">{registration&&(preview?<span className="button button-primary button-md jk-brief-register">Daftar lomba</span>:<a className="button button-primary button-md jk-brief-register" data-jk-monitor="registration" href={registration} target="_blank" rel="noopener noreferrer">Daftar lomba <Icon name="arrowUpRight" size={15}/></a>)}{preview?<><span className="button button-secondary button-md"><Icon name="bookmark" size={16}/><span className="jk-brief-action-label">Simpan</span></span><span className="button button-secondary button-md"><Icon name="scale" size={16}/><span className="jk-brief-action-label">Bandingkan</span></span><span className="jk-brief-copy" aria-hidden="true"><Icon name="copy" size={18}/></span></>:actions}
      {guide&&(preview?<span className="jk-brief-guide">Panduan lomba</span>:<a className="jk-brief-guide" data-jk-monitor="guidebook" href={guide} target="_blank" rel="noopener noreferrer"><Icon name="file" size={16}/> Panduan lomba <Icon name="arrowUpRight" size={13}/></a>)}</div>
      {preview&&!registration&&<p className="jk-brief-hint">Tautan pendaftaran belum tersedia.</p>}
    </div><Poster c={c} override={posterOverride}/></section>
    <div className="jk-brief-body">
      <div className="jk-brief-reading">
        {hasAbout&&<section className="jk-brief-section"><h2>Tentang lomba</h2><OpportunityAboutContent competition={c} compact/></section>}
        <EligibilityAccess c={c} profile={profile} preview={preview}/>
        {!!c.eventStages?.length&&<section className="jk-brief-section"><h2>Jadwal lomba</h2><OpportunitySchedule competition={c}/></section>}
      </div>
      <aside className="jk-brief-sources jk-brief-section"><h2>Sumber informasi</h2>
        <div className="jk-brief-source-list">{sourceLinks.map(s=><div key={s.key}>{s.url?<a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}<Icon name="arrowUpRight" size={14}/></a>:<span>{s.title}</span>}</div>)}</div>
        {!sourceLinks.length&&!registration&&!guide&&<p>Sumber belum tersedia.</p>}
        {(checkedAt||updated)&&<p className="jk-brief-hint">{checkedAt&&<>Diperiksa {formatDate(checkedAt)}{updated&&<br/>}</>}{updated&&<>Diperbarui {formatDate(updated)}</>}</p>}
        {(!review.verified||c.verificationNote?.trim())&&<details className="jk-brief-review-note"><summary>Catatan pemeriksaan</summary><p>{c.verificationNote?.trim()||"Sebagian informasi perlu dikonfirmasi melalui sumber resmi."}</p></details>}
      </aside>
    </div>
  </div>;
}
