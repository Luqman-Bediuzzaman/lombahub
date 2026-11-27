import type { Competition, Requirement, Evidence } from "./types";

/** The site's own homepage is not a retrievable original guide. This is a
 * narrow placeholder check, not a claim that any other URL is authentic. */
export function isPlaceholderSource(url?:string):boolean {
  if (!url) return false;
  try {const u=new URL(url);return u.hostname.toLowerCase()==="jejakarsa.vercel.app" && (u.pathname==="/" || u.pathname==="");} catch {return false;}
}
export function isCoverageGap(r:Requirement):boolean {
  return ["audit-level","audit-program","audit-team","audit-fee","audit-region"].includes(r.id) && r.evidence.sourceTitle==="Belum ada butir pemeriksaan";
}
export function evidenceUsable(e:Evidence):boolean {
  return e.status==="verified" && !isPlaceholderSource(e.sourceUrl);
}
/** Legacy records may have lost D4 because the old enum did not support it.
 * Do not infer admission from a quote; flag for human review instead. */
export function hasUnrepresentedD4(level:readonly string[], quote:string):boolean {
  return !level.includes("D4") && /\bD[\s-]?4\b|\bDiploma\s+(?:IV|4|empat)\b/i.test(quote);
}
export function hasUnrepresentedCampusCondition(c:Competition,r:Requirement):boolean {
  return /(?:perguruan tinggi|kampus|institusi)\s+yang\s+sama|(?:satu|same)\s+(?:perguruan tinggi|kampus|institusi|university)|same\s+institution/i.test(`${r.evidence.excerpt||""} ${c.institutionRules||""}`)
    && !c.requirements.some(x=>x.field==="region"&&!isCoverageGap(x)&&x.rule==="manual"&&evidenceUsable(x.evidence)&&/(?:perguruan tinggi|kampus|institusi)\s+yang\s+sama|(?:satu|same)\s+(?:perguruan tinggi|kampus|institusi|university)|same\s+institution/i.test(x.value));
}
