"use client";
import {formatTeam} from "@/lib/team-size";

import Link from "next/link";
import { LinkPendingCue } from "@/motion/PendingCue";
import { useApp } from "@/components/app-provider";
import { Icon } from "@/components/icons";
import { Badge } from "@/components/ui";
import { assessEligibility, formatCompetitionFee, formatDate, formatCardDeadline } from "@/lib/eligibility";
import { getFitSignals } from "@/lib/recommendations";
import type { Competition } from "@/lib/types";
import { hasRecommendationContext } from "@/lib/profile-context";

const categoryClass: Record<string, string> = {
  "Inovasi & Teknologi": "category-sage",
  "Riset & Karya Tulis": "category-blue",
  "Desain & UI/UX": "category-lilac",
  "Bisnis & Kewirausahaan": "category-orange",
  "Pemrograman": "category-blue",
  "Esai & Karya Tulis": "category-sage",
};

export function OpportunityCardActions({ competitionId }: { competitionId: string }) {
  const { isSaved, toggleSaved, compareIds, toggleCompare, hydrated, catalogMode } = useApp();
  const saved = isSaved(competitionId);
  const compared = compareIds.includes(competitionId);
  const unavailable = !hydrated || catalogMode === "unavailable";
  const limitReached = !compared && compareIds.length >= 3;

  return (
    <div className="opportunity-card-actions">
      <button type="button" disabled={unavailable} data-motion-confirm="save" data-motion-item={competitionId} aria-pressed={saved} className={`mini-icon-button ${saved ? "is-active" : ""}`} data-jk-monitor={saved?undefined:"saved_add"} onClick={() => toggleSaved(competitionId)} aria-label={saved ? "Hapus dari daftar tersimpan" : "Simpan lomba"}><Icon name="bookmark" size={18} fill={saved ? "currentColor" : "none"}/>{saved && <span className="card-action-check" aria-hidden="true"><Icon name="check" size={8}/></span>}</button>
      <button type="button" disabled={unavailable || limitReached} title={limitReached ? "Maksimal tiga lomba. Hapus salah satu pilihan di Bandingkan." : undefined} data-motion-confirm="compare" data-motion-item={competitionId} aria-pressed={compared} className={`mini-icon-button ${compared ? "is-active" : ""}`} data-jk-monitor={compared?undefined:"compare_add"} onClick={() => toggleCompare(competitionId)} aria-label={compared ? "Hapus dari perbandingan" : limitReached ? "Batas tiga lomba tercapai" : "Bandingkan lomba"}><Icon name="scale" size={18}/>{compared && <span className="card-action-check" aria-hidden="true"><Icon name="check" size={8}/></span>}</button>
    </div>
  );
}

export function OpportunityCard({ competition, compact = false, posterGrid = false, listStyle = false }: { competition: Competition; compact?: boolean; posterGrid?: boolean; listStyle?: boolean }) {
  const { profile } = useApp();
  const assessment = assessEligibility(competition, profile);
  const hasProfile = Boolean(profile.educationLevel);
  // Shared compact presentation for home, catalog and related competitions.
  const discoveryCard = compact && (posterGrid || listStyle);
  const hasContext = hasRecommendationContext(profile);
  const showPersonalStatus = discoveryCard ? hasContext : true;
  // Legacy detailed cards may still show a fit explanation. Compact cards do not.
  const fit = !discoveryCard && hasContext ? getFitSignals(competition, profile) : null;
  const discoveryStateLabel = assessment.state === "eligible" ? "Sesuai profil" : assessment.state === "not-eligible" ? "Belum sesuai" : "Cek syarat";
  const participationLabel = competition.participation === "Individu atau Tim" ? "Individu/Tim" : competition.participation;
  const shortDeadline = formatCardDeadline(competition.deadline);
  const fullDeadline = shortDeadline === "Belum diketahui" ? shortDeadline : formatDate(competition.deadline);
  const fullFee = formatCompetitionFee(competition);
  const shortFee = fullFee === "Gratis (pendaftaran)" ? "Gratis (daftar)" : fullFee === "Berbayar · nominal belum diumumkan" ? "Berbayar (nominal belum ada)" : fullFee;
  const stateTone = assessment.state === "eligible" ? "green" : assessment.state === "not-eligible" ? "red" : "amber";
  const stateLabel = !hasProfile ? "Lengkapi profil" : assessment.state === "eligible" ? "Sesuai profil" : assessment.state === "not-eligible" ? "Belum sesuai" : "Perlu pemeriksaan";

  return (
    <article className={`opportunity-card ${compact ? "opportunity-card-compact" : ""}${posterGrid ? " opportunity-card-poster-grid" : ""}${listStyle ? " opportunity-list-card" : ""}${discoveryCard ? " opportunity-card-refined" : ""}`}>
      {!posterGrid && <Link href={`/opportunities/${competition.slug}`} className="opportunity-hit-link" aria-label={`Buka detail ${competition.title}`} draggable={false}><LinkPendingCue/></Link>}
      {!posterGrid && !listStyle && <div className="opportunity-card-top">
        <span className={`category-marker ${categoryClass[competition.category] ?? "category-sage"}`}>{competition.discipline.slice(0, 1)}</span>
        <OpportunityCardActions competitionId={competition.id}/>
      </div>}
      <div className="opportunity-card-body">
        {listStyle ? <div className="opportunity-card-heading"><div className="opportunity-meta-line"><span>{competition.category}</span><span className="meta-dot">·</span><span>{competition.mode}</span></div><OpportunityCardActions competitionId={competition.id}/></div> : <div className="opportunity-meta-line"><span>{competition.category}</span><span className="meta-dot">·</span><span>{competition.mode}</span></div>}
        {discoveryCard ? <div className="opportunity-identity">
          <div className="opportunity-title-link"><h3>{competition.title}</h3></div>
          <p className="opportunity-organizer">{competition.organizer}</p>
        </div> : <>
        <div className="opportunity-title-link"><h3>{competition.title}</h3></div>
        <p className="opportunity-organizer">{competition.organizer}</p>
        </>}
        {!compact && <p className="opportunity-summary">{competition.summary}</p>}
        {fit && (fit.reasons.length > 0 || fit.tradeoffs.length > 0) && <div className="fit-signal-row"><Icon name={fit.reasons.length > 0 ? "check" : "alert"} size={12}/><span>{fit.reasons[0] ?? fit.tradeoffs[0]}</span></div>}
      </div>
      <div className="opportunity-facts">
        <div><Icon name="calendar" size={14}/><span>{discoveryCard ? <>Daftar s/d {shortDeadline === "Belum diketahui" ? shortDeadline : <time dateTime={competition.deadline} title={fullDeadline} aria-label={fullDeadline}>{shortDeadline}</time>}</> : posterGrid ? fullDeadline : `Daftar sampai ${fullDeadline}`}</span></div>
        <div><Icon name="wallet" size={14}/><span>{discoveryCard ? shortFee : fullFee}</span></div>
        <div><Icon name="users" size={14}/><span>{discoveryCard ? participationLabel : formatTeam(competition)}</span></div>
      </div>
      <div className="eligibility-strip">
        {showPersonalStatus && <div className="eligibility-strip-main">
          <Badge tone={stateTone} dot>{discoveryCard ? discoveryStateLabel : stateLabel}</Badge>
          {!discoveryCard && hasProfile && <span className="eligibility-mini-copy">{assessment.matched} pemeriksaan sesuai</span>}
        </div>}
      </div>
    </article>
  );
}
