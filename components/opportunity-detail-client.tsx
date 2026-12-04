"use client";

import { useState } from "react";
import type { Competition } from "@/lib/types";
import { useApp } from "@/components/app-provider";
import { JourneyLink as Link } from "@/motion/JourneyLink";
import { HomeOpportunityCarousel } from "@/components/home-opportunity-carousel";
import { Button } from "@/components/ui";
import { Icon } from "@/components/icons";
import { CompetitionBrief } from "./competition-brief";

export function OpportunityDetailClient({ competition, related }: { competition: Competition; related: Competition[] }) {
  const { isSaved, toggleSaved, compareIds, toggleCompare, profile, hydrated, catalogMode } = useApp();
  const [copied, setCopied] = useState(false);
  const saved = isSaved(competition.id);
  const compared = compareIds.includes(competition.id);
  const unavailable = !hydrated || catalogMode === "unavailable";
  const limitReached = !compared && compareIds.length >= 3;
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); }
  };
  return <>
    <CompetitionBrief competition={competition} profile={hydrated ? profile : undefined} actions={<>
      <Button data-motion-confirm="save" aria-pressed={saved} disabled={unavailable} variant={saved ? "primary" : "secondary"} data-jk-monitor={saved?undefined:"saved_add"} onClick={() => toggleSaved(competition.id)}><Icon name="bookmark" size={16} fill={saved?"currentColor":"none"}/>{saved ? "Tersimpan" : "Simpan"}</Button>
      <Button data-motion-confirm="compare" aria-pressed={compared} disabled={unavailable || limitReached} title={limitReached ? "Hapus salah satu pilihan di Bandingkan terlebih dahulu." : undefined} variant={compared ? "primary" : "secondary"} data-jk-monitor={compared?undefined:"compare_add"} onClick={() => toggleCompare(competition.id)}><Icon name="scale" size={16}/>{compared ? "Dibandingkan" : limitReached ? "Maks. 3 lomba" : "Bandingkan"}</Button>
      <button type="button" className="jk-brief-copy" onClick={copyLink} aria-label={copied?"Tautan tersalin":"Salin tautan lomba"} title={copied?"Tautan tersalin":"Salin tautan"}><Icon name={copied?"check":"copy"} size={18}/></button><span className="jk-brief-sr" role="status">{copied?"Tautan tersalin":""}</span>
    </>}/>
    {related.length > 0 && <section className="content-section detail-related"><div className="section-title"><div><h2>Lomba serupa</h2></div><Link href="/explore" className="section-link">Lihat semua <Icon name="chevronRight" size={14}/></Link></div><HomeOpportunityCarousel items={related} label="Lomba serupa"/></section>}
  </>;
}
