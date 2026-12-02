import type { Competition, UserProfile } from "./types";
import {evidenceUsable,isPlaceholderSource} from "./opportunity-evidence";
import { calendarDaysUntilWib } from "./editorial/opportunity-deadline";
import { assessEligibility } from "./eligibility";
import { hasBudgetAnswer, hasPrimaryProfile, hasTeamAnswer } from "./profile-context";

// Starting editorial policy; this is not an estimate of preparation duration.
export const HOME_MIN_DAYS = 21;

function informationQuality(item: Competition) {
  const checked = item.requirements.filter(r => evidenceUsable(r.evidence)).length;
  return (item.verificationStatus === "verified" && checked===item.requirements.length && !isPlaceholderSource(item.sourceUrl) ? 4 : 0)
    + (/^https?:\/\//i.test(item.sourceUrl) && !isPlaceholderSource(item.sourceUrl) ? 3 : 0)
    + (item.requirements.length ? checked / item.requirements.length : 0)
    + (item.feeStatus !== "Belum diketahui" ? 1 : 0);
}

function knownFit(item: Competition, profile: UserProfile) {
  let score = 0;
  if (profile.preferredCategories.includes(item.category)) score += 4;
  if (profile.preferredMode && profile.preferredMode === item.mode) score += 2;
  const checks=assessEligibility(item,profile).checks;
  const check=(field:string)=>checks.find(c=>c.requirement.field===field&&c.requirement.rule!=="manual");
  if (profile.educationLevel && check("educationLevel")?.state==="match") score += 1;
  if (hasBudgetAnswer(profile) && (!item.feeCurrency || item.feeCurrency==="IDR") && (!item.feeUnit || item.feeUnit==="Per orang") && item.feeAmount !== null && ["match","preference-conflict"].includes(check("fee")?.state||"")) score += item.feeAmount <= profile.budget ? 1 : -2;
  if (hasTeamAnswer(profile) && item.participation === "Tim" && ["match","preference-conflict"].includes(check("teamSize")?.state||"")) {
    if (!profile.canJoinTeam) score -= 1;
    else if (item.maxTeamSize !== null && profile.availableTeamMembers > item.maxTeamSize) score -= 1;
    else if (item.minTeamSize !== null && item.maxTeamSize !== null && profile.availableTeamMembers >= item.minTeamSize && check("teamSize")?.state==="match") score += 1;
  }
  return score;
}

export function getHomeDiscovery(items: Competition[], profile: UserProfile, now: Date, limit = 3) {
  const remaining = items.filter(item => item.title.trim() && item.organizer.trim()
    && item.requirements.length > 0
    && (calendarDaysUntilWib(item.deadline, now) ?? -1) >= HOME_MIN_DAYS
    && assessEligibility(item, profile).state !== "not-eligible");
  const scores = new Map(remaining.map(item => [item, { fit: knownFit(item, profile), quality: informationQuality(item) }]));
  const chosen: Competition[] = [];
  const categories = new Set<string>();
  while (remaining.length && chosen.length < limit) {
    remaining.sort((a, b) => scores.get(b)!.fit - scores.get(a)!.fit
      || Number(categories.has(a.category)) - Number(categories.has(b.category))
      || scores.get(b)!.quality - scores.get(a)!.quality
      || b.publishedAt.localeCompare(a.publishedAt)
      || a.id.localeCompare(b.id));
    const next = remaining.shift()!;
    chosen.push(next);
    categories.add(next.category);
  }

  let title = "Jelajahi Lomba";
  let subtitle = "Telusuri semua pilihan lomba yang tersedia";
  if (hasPrimaryProfile(profile)) {
    title = "Lomba untukmu";
    subtitle = "Rekomendasi pilihan lomba";
  } else if (profile.preferredCategories.length) {
    title = "Pilihan di Bidang Minatmu";
    subtitle = "Mengutamakan bidang pilihanmu";
  } else if (profile.educationLevel) {
    title = "Pilihan Sesuai Jenjangmu";
    subtitle = "Pilihan awal berdasarkan jenjang pendidikanmu";
  } else if (profile.preferredMode) {
    title = "Pilihan Sesuai Formatmu";
    subtitle = "Mengutamakan format pelaksanaan yang kamu pilih.";
  }
  return { items: chosen, title, subtitle };
}
