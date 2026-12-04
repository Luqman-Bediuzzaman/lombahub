import {briefMissingFields,briefUrl} from "@/lib/competition-brief";
import {isCoverageGap,isPlaceholderSource} from "@/lib/opportunity-evidence";
import {hasBudgetAnswer,hasTeamAnswer} from "@/lib/profile-context";
import {teamBounds} from "@/lib/team-size";
import { JourneyLink as Link } from "@/motion/JourneyLink";
import { assessEligibility } from "@/lib/eligibility";
import type { Competition, UserProfile } from "@/lib/types";
import { Badge } from "@/components/ui";
import { Icon } from "@/components/icons";

const evidenceLabel = (status: string) => status === "verified" ? "Terverifikasi" : status === "ambiguous" ? "Perlu klarifikasi" : "Belum diperiksa";

export function EligibilityPanel({ competition, profile, additionalFacts=[], compact=false, preview=false }: { competition: Competition; profile: UserProfile; additionalFacts?: {label:string;value:string}[]; compact?:boolean; preview?:boolean }) {
  const result = assessEligibility(competition, profile);
  const checks=result.checks.filter(c=>!isCoverageGap(c.requirement));
  const gaps=result.checks.filter(c=>isCoverageGap(c.requirement));
  const missing=briefMissingFields(competition);
  const noProfile=!profile.educationLevel&&!profile.studyProgram.trim()&&!hasBudgetAnswer(profile)&&!hasTeamAnswer(profile);
  const state = {
    eligible: { label: "Sesuai profil", tone: "green" as const, icon: "checkCircle" as const },
    "needs-review": { label: "Perlu pemeriksaan", tone: "amber" as const, icon: "alert" as const },
    "not-eligible": { label: "Belum sesuai", tone: "red" as const, icon: "xCircle" as const },
    incomplete: { label: "Profil belum lengkap", tone: "neutral" as const, icon: "user" as const },
  }[result.state];

  return (
    <section className={compact?"eligibility-panel jk-brief-compact-checks":"panel eligibility-panel"}>
      <div className="panel-heading-row">
        {!compact&&<div><h3>{noProfile?"Persyaratan peserta":"Pemeriksaan persyaratan"}</h3></div>}
        {!noProfile&&<Badge tone={state.tone} dot>{state.label}</Badge>}
      </div>
      {!noProfile&&<p className="assessment-summary">{result.summary}</p>}
      {!preview&&(!profile.educationLevel || profile.educationLevel==="Umum") && <div className="inline-callout"><Icon name="info" size={16}/><span>Isi <Link href="/profile">profil</Link> untuk memeriksa kecocokan persyaratan.</span></div>}
      <div className="check-list">
        {checks.map((check) => {
          const evidence=check.requirement.evidence;
          const placeholder=isPlaceholderSource(evidence.sourceUrl);
          const manual=check.requirement.rule==="manual"&&evidence.status==="verified"&&!placeholder;
          const sourceLabel=placeholder?"Tautan perlu diperbaiki":evidenceLabel(evidence.status);
          const icon = manual ? "file" : check.state === "match" ? "checkCircle" : check.state === "mismatch" ? "xCircle" : "alert";
          const tone = (!compact&&manual) || check.state === "match" ? "success" : check.state === "mismatch" ? "danger" : check.state === "preference-conflict" ? "warning" : "muted";
          const label = placeholder?"Tautan perlu diperbaiki":evidence.status!=="verified"?sourceLabel:manual?(compact?"Periksa manual":"Sumber diperiksa"):check.state === "match" ? "Sesuai" : check.state === "mismatch" ? "Tidak sesuai" : check.state === "preference-conflict" ? "Kesiapan" : noProfile?(compact?"Belum dapat dinilai":"Sumber diperiksa"):"Belum dapat dinilai";

          return (
            <div key={check.requirement.id} className="check-item">
              <div className={`check-symbol ${tone}`}><Icon name={icon} size={16}/></div>
              <div className="check-item-copy"><div className="check-item-title"><strong>{check.requirement.field==="teamSize"&&check.requirement.rule==="team"?"Jumlah anggota tim":check.requirement.label}</strong><span>{check.requirement.field==="teamSize"&&check.requirement.rule==="team"?teamBounds(competition):check.requirement.value}</span></div>{check.explanation&&<p>{check.explanation}</p>}
                <details className="evidence-details"><summary data-jk-monitor="eligibility"><span className={`check-state state-${tone}`}>{label}</span><span className="evidence-trigger-label"><Icon name="file" size={13}/> Sumber <Icon name="chevron" size={12}/></span></summary><div className="evidence-box"><div className="evidence-source"><strong>{check.requirement.evidence.sourceTitle}</strong><span>{check.requirement.evidence.location}</span></div>{check.requirement.evidence.excerpt ? <blockquote>“{check.requirement.evidence.excerpt}”</blockquote> : <p>Kutipan sumber untuk butir ini belum tersedia.</p>}{briefUrl(check.requirement.evidence.sourceUrl)&&<a target="_blank" rel="noopener noreferrer" href={briefUrl(check.requirement.evidence.sourceUrl)}>Buka sumber asli ↗</a>}<div className="evidence-foot"><span>{competition.verificationStatus === "sample" ? "Data contoh" : "Catatan sumber"} · {check.requirement.evidence.checkedAt ? `diperiksa ${check.requirement.evidence.checkedAt}` : "tanggal pemeriksaan belum ada"}</span><Badge tone={check.requirement.evidence.status === "verified"&&!placeholder ? "green" : "amber"}>{sourceLabel}</Badge></div></div></details>
              </div>
            </div>
          );
        })}
      </div>
      {additionalFacts.length>0&&(compact?<details className="jk-brief-extra-facts"><summary>Ketentuan asal dan wilayah peserta <Icon name="chevron" size={14}/></summary><div className="detail-participant-facts">{additionalFacts.map(f=><div key={f.label}><strong>{f.label}</strong><p>{f.value}</p></div>)}</div></details>:<div className="detail-participant-facts">{additionalFacts.map(f=><div key={f.label}><strong>{f.label}</strong><p>{f.value}</p></div>)}</div>)}
      {gaps.length>0&&<div className="inline-callout"><Icon name="info" size={16}/><div><strong>Informasi belum tercatat</strong>{compact?<p>Belum ada butir pemeriksaan bersumber untuk {missing.join(", ")}.</p>:gaps.map(c=><div key={c.requirement.id}>{c.requirement.field==="studyProgram"?"Pembatasan program studi belum diketahui.":`${c.requirement.label}: ${c.requirement.value}`}</div>)}</div></div>}
      <div className="panel-footnote"><Icon name="shield" size={14}/> Hasil ini membantu membaca ketentuan, bukan keputusan resmi penyelenggara.</div>
    </section>
  );
}
