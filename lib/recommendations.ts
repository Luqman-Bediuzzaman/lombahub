import type { Competition, UserProfile } from "./types";
import { assessEligibility } from "./eligibility";
import { hasBudgetAnswer, hasTeamAnswer } from "./profile-context";

export interface FitSignals {
  score: number;
  reasons: string[];
  tradeoffs: string[];
}

/**
 * Transparent preference/readiness ranking. This score is only used to order
 * discovery results; it is not an eligibility decision and is not shown as a
 * probability or quality rating.
 */
export function getFitSignals(competition: Competition, profile: UserProfile): FitSignals {
  let score = 0;
  const reasons: string[] = [];
  const tradeoffs: string[] = [];

  if (profile.preferredCategories.length > 0 && profile.preferredCategories.includes(competition.category)) {
    score += 4;
    reasons.push("Sesuai dengan bidang yang kamu minati");
  }

  if (profile.preferredMode) {
    if (competition.mode === profile.preferredMode) {
      score += 2;
      reasons.push(`Sesuai dengan pilihan format ${profile.preferredMode.toLowerCase()}`);
    } else {
      score -= 1;
      tradeoffs.push(`Format pelaksanaannya ${competition.mode.toLowerCase()}, berbeda dari pilihanmu`);
    }
  }

  const eligibility = assessEligibility(competition, profile);
  const feeCheck=eligibility.checks.find(c=>c.requirement.field==="fee"&&["free","paid"].includes(c.requirement.rule));
  const teamCheck=eligibility.checks.find(c=>c.requirement.field==="teamSize"&&c.requirement.rule==="team");
  if (competition.feeStatus === "Gratis" && feeCheck?.state==="match") {
    if (hasBudgetAnswer(profile)) score += profile.budget === 0 ? 2 : 1;
    reasons.push(competition.feeNote?.trim()?"Pendaftaran awal gratis; periksa catatan biaya":"Tidak ada biaya pendaftaran");
  } else if (competition.feeStatus === "Berbayar" && competition.feeCurrency && competition.feeCurrency !== "IDR") {
    tradeoffs.push("Biaya dengan mata uang berbeda dari anggaran rupiah perlu diperiksa manual");
  } else if (competition.feeStatus === "Berbayar" && competition.feeUnit && competition.feeUnit!=="Per orang") {
    tradeoffs.push("Satuan biaya perlu diperiksa sebelum dibandingkan dengan anggaran pribadi");
  } else if (competition.feeStatus === "Berbayar" && competition.feeAmount !== null && hasBudgetAnswer(profile) && (feeCheck?.state==="match"||feeCheck?.state==="preference-conflict")) {
    if (competition.feeAmount <= profile.budget) {
      score += 1;
      reasons.push("Biaya pendaftaran sesuai anggaranmu");
    } else {
      score -= 2;
      tradeoffs.push("Biaya pendaftaran melebihi anggaranmu");
    }
  }

  if (eligibility.state === "eligible") {
    score += 3;
    reasons.push("Persyaratan sesuai dengan profilmu");
  } else if (eligibility.state === "not-eligible") {
    score -= 8;
    tradeoffs.push("Ada persyaratan yang tidak sesuai dengan profilmu");
  } else if (eligibility.state === "needs-review") {
    score -= 1;
    tradeoffs.push("Ada persyaratan yang masih perlu diperiksa");
  } else {
    tradeoffs.push("Lengkapi profil untuk memeriksa persyaratan");
  }

  if (competition.participation === "Tim" && hasTeamAnswer(profile) && (teamCheck?.state==="match"||teamCheck?.state==="preference-conflict")) {
    if (!profile.canJoinTeam) {
      score -= 1;
      tradeoffs.push("Lomba ini memerlukan tim");
    } else if (competition.maxTeamSize !== null && profile.availableTeamMembers > competition.maxTeamSize) {
      score -= 1;
      tradeoffs.push(`Jumlah anggota melebihi maksimum ${competition.maxTeamSize} orang`);
    } else if (competition.minTeamSize !== null && profile.availableTeamMembers < competition.minTeamSize) {
      tradeoffs.push(`Tim perlu beranggotakan minimal ${competition.minTeamSize} orang`);
    } else if (teamCheck?.state==="match" && competition.minTeamSize !== null && competition.maxTeamSize !== null) {
      score += 1;
      reasons.push("Jumlah anggota tim saat ini memenuhi batas yang tercatat");
    }
  }

  return { score, reasons: reasons.slice(0, 3), tradeoffs: tradeoffs.slice(0, 3) };
}

export function rankByFit(items: Competition[], profile: UserProfile) {
  const eligibilityRank = (item: Competition) => {
    const state = assessEligibility(item, profile).state;
    if (state === "eligible") return 3;
    if (state === "needs-review") return 2;
    if (state === "incomplete") return 1;
    return 0;
  };
  return [...items].sort((a, b) =>
    eligibilityRank(b) - eligibilityRank(a)
    || getFitSignals(b, profile).score - getFitSignals(a, profile).score
    || a.deadline.localeCompare(b.deadline)
  );
}
