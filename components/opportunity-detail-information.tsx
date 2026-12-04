import type { Competition } from "@/lib/types";
import { formatDate } from "@/lib/eligibility";
import { OpportunityDescription } from "./opportunity-description";
import { Icon } from "./icons";
import { isCoverageGap, isPlaceholderSource } from "@/lib/opportunity-evidence";

const normalized = (value?: string) => (value ?? "").trim().replace(/\s+/g, " ").toLowerCase();
const hasText = (value?: string) => Boolean(value?.trim());
const usableUrl = (url?: string): url is string => Boolean(url && /^https?:\/\//i.test(url.trim()) && !isPlaceholderSource(url));

/** Display-only: do not rewrite a published record or infer missing facts. */
export function OpportunityAboutContent({ competition: c, compact=false }: { competition: Competition; compact?:boolean }) {
  const description = hasText(c.description) && normalized(c.description) !== normalized(c.summary) ? c.description : "";
  const long=compact && (description||c.summary||"").trim().length>650;
  const shortSummary=hasText(c.summary)&&c.summary.trim().length<=300&&normalized(c.summary)!==normalized(description);
  return <div className="detail-about-content">
    {long ? <>{shortSummary&&<p className="detail-long-copy">{c.summary}</p>}<details className="jk-brief-about-more"><summary>Baca penjelasan lengkap <Icon name="chevron" size={15}/></summary><OpportunityDescription text={description||c.summary}/></details></> : description ? <OpportunityDescription text={description}/> : c.summary ? <p className="detail-long-copy">{c.summary}</p> : null}
    {hasText(c.theme)&&<div className="theme-callout"><span>Tema lomba</span><strong>{c.theme}</strong></div>}
    {hasText(c.prize)&&<div className="detail-about-fact"><h3>Hadiah</h3><p>{c.prize}</p></div>}
  </div>;
}

/** Institution and region conditions remain visible, unless an identical rule already displays them. */
export function additionalParticipantFacts(c: Competition) {
  const result: {label:string;value:string}[] = [];
  const represented = (value: string, forCampus: boolean) => c.requirements.some(r=>
    !isCoverageGap(r) && (r.field==="region" || (forCampus && r.field==="teamSize" && r.rule==="manual")) && normalized(r.value)===normalized(value));
  const append = (label:string,value?:string,forCampus=false) => {
    if (!value?.trim() || represented(value,forCampus) || result.some(f=>normalized(f.value)===normalized(value))) return;
    result.push({label,value});
  };
  append("Asal kampus", c.institutionRules, true);
  append("Wilayah atau kewarganegaraan", c.regionRules);
  // Hide the redundant affirmative answer for national competitions only.
  // Explicit negative and uncertain answers are never inferred from a different field.
  if(c.eligibilityIndonesia && (c.eligibilityIndonesia!=="Ya" || c.scope!=="Nasional")) {
    result.push({label:"Peserta Indonesia",value:c.eligibilityIndonesia==="Ya"?"Dapat mengikuti":c.eligibilityIndonesia==="Tidak"?"Tidak dapat mengikuti":"Belum dipastikan"});
  }
  return result;
}

function StageList({ stages }: { stages: NonNullable<Competition["eventStages"]> }) {
  return <ol className="detail-stage-list">{stages.map(stage=><li key={stage.id}>
    <span className="detail-stage-date">{stage.date?formatDate(stage.date):"Belum diumumkan"}</span>
    <div><strong>{stage.title}</strong><small>{[stage.mode, stage.location?.trim()].filter(Boolean).join(" · ")}</small></div>
  </li>)}</ol>;
}

/** Order and IDs are kept as entered by the editor; do not parse wave names into new deadlines. */
export function OpportunitySchedule({ competition, preview=false }: { competition: Competition; preview?:boolean }) {
  const stages=competition.eventStages??[];
  if(!stages.length) return null;
  const initial = preview ? stages : stages.slice(0,3);
  return <div className="detail-schedule">
    <StageList stages={initial}/>
    {stages.length>initial.length&&<details className="detail-more-stages"><summary>Lihat {stages.length-initial.length} tahap lainnya <Icon name="chevron" size={15}/></summary><StageList stages={stages.slice(initial.length)}/></details>}
  </div>;
}

/** Merge identical destinations, without losing distinct registration/guide actions.
 * Source notes are editorial data and are deliberately not newly exposed here. */
export function opportunitySourceLinks(c: Competition) {
  const rows: {key:string;title:string;url?:string;kind?:string;monitor?:"registration"|"guidebook";references:string[]}[]=[];
  const destinations=new Map<string,typeof rows[number]>();
  const add=(key:string,title:string,url?:string,kind?:string,monitor?:"registration"|"guidebook")=>{
    const clean=usableUrl(url)?url.trim():undefined;
    const previous=clean?destinations.get(clean):undefined;
    if(previous&&!monitor) {
      if(title&&normalized(title)!==normalized(previous.title)&&!previous.references.includes(title)) previous.references.push(title);
      return;
    }
    const entry={key,title,url:clean,kind,monitor,references:[] as string[]};
    if(clean&&!previous) destinations.set(clean,entry);
    rows.push(entry);
  };
  if(usableUrl(c.registrationUrl)) add("registration","Tautan pendaftaran",c.registrationUrl,undefined,"registration");
  if(usableUrl(c.guideUrl)) add("guidebook","Panduan lomba",c.guideUrl,undefined,"guidebook");
  for(const s of c.sources??[]) add(`source-${s.id}`,s.title,s.url,s.kind);
  if(usableUrl(c.sourceUrl)) add("official",c.sourceName?.trim()||"Pengumuman penyelenggara",c.sourceUrl);
  else if(c.sourceName?.trim()&&!rows.some(row=>normalized(row.title)===normalized(c.sourceName)||row.references.some(name=>normalized(name)===normalized(c.sourceName)))) add("official-name",c.sourceName);
  return rows;
}
