import type { Competition, UserProfile } from "./types";
import { fieldLabel, findField, type FieldEntry } from "./editorial/fields";

export const EMPTY_PROFILE: UserProfile = {
  educationLevel: "", studyProgram: "", region: "", budget: 0,
  preferredCategories: [], preferredMode: "", canJoinTeam: true,
  availableTeamMembers: 1, budgetConfirmed: false, teamConfirmed: false,
};

export function hasPrimaryProfile(profile: UserProfile) {
  return ["SMA", "D3", "D4", "S1", "S2", "Umum"].includes(profile.educationLevel)
    && Boolean(profile.studyProgram.trim());
}
export function hasBudgetAnswer(profile: UserProfile) {
  return profile.budgetConfirmed ?? profile.budget > 0;
}
export function hasTeamAnswer(profile: UserProfile) {
  return profile.teamConfirmed ?? (!profile.canJoinTeam || profile.availableTeamMembers > 1);
}
export function hasRecommendationContext(profile: UserProfile) {
  return Boolean(profile.educationLevel || profile.studyProgram.trim()
    || profile.preferredCategories.length || profile.preferredMode
    || hasBudgetAnswer(profile) || hasTeamAnswer(profile));
}
export function restoreProfile(saved: unknown): UserProfile {
  // Browser storage is untrusted and older versions may have different shapes.
  const raw = saved && typeof saved === "object" && !Array.isArray(saved) ? saved as Record<string, unknown> : {};
  const levels = ["SMA", "D3", "D4", "S1", "S2", "Umum"];
  const modes = ["Online", "Offline", "Hybrid"];
  const budgetValid = typeof raw.budget === "number" && Number.isSafeInteger(raw.budget) && raw.budget >= 0;
  const membersValid = typeof raw.availableTeamMembers === "number" && Number.isSafeInteger(raw.availableTeamMembers) && raw.availableTeamMembers >= 1;
  const budget = budgetValid ? raw.budget as number : 0;
  const availableTeamMembers = membersValid ? raw.availableTeamMembers as number : 1;
  const canJoinTeam = typeof raw.canJoinTeam === "boolean" ? raw.canJoinTeam : true;
  return {
    educationLevel: typeof raw.educationLevel === "string" && levels.includes(raw.educationLevel) ? raw.educationLevel as UserProfile["educationLevel"] : "",
    studyProgram: typeof raw.studyProgram === "string" ? raw.studyProgram : "",
    region: typeof raw.region === "string" ? raw.region : "",
    budget, availableTeamMembers, canJoinTeam,
    preferredCategories: [...new Set(categoryStrings(raw.preferredCategories))],
    preferredMode: typeof raw.preferredMode === "string" && modes.includes(raw.preferredMode) ? raw.preferredMode as UserProfile["preferredMode"] : "",
    budgetConfirmed: budgetValid && (typeof raw.budgetConfirmed === "boolean" ? raw.budgetConfirmed : budget > 0),
    teamConfirmed: typeof raw.canJoinTeam === "boolean" && (!canJoinTeam || membersValid) && (typeof raw.teamConfirmed === "boolean" ? raw.teamConfirmed : !canJoinTeam || availableTeamMembers > 1),
  };
}

// Both public filter and profile must use the actual published catalog labels.
export function catalogCategories(items: readonly Pick<Competition, "category">[]): string[] {
  return [...new Set(items.map(item => item.category).filter(label => label.trim() && label !== "Semua"))];
}

function categoryStrings(values: unknown): string[] {
  return Array.isArray(values) ? values.filter((value): value is string => typeof value === "string" && !!value.trim()) : [];
}

export function activePreferredCategories(values: unknown, fields: FieldEntry[], available: readonly string[]): string[] {
  const active = new Set(available);
  return [...new Set(categoryStrings(values).map(value => fieldLabel(fields, value)).filter(value => active.has(value)))];
}

// Keep dormant preferences in storage, but never show or rank them as active.
// An unavailable catalog is not proof that a preference was removed.
export function savePreferredCategories(previous: unknown, selected: unknown, fields: FieldEntry[], available: readonly string[], catalogUnavailable: boolean): string[] {
  const before = categoryStrings(previous);
  if (catalogUnavailable) return before;
  const active = new Set(available);
  const dormant = before.filter(value => !active.has(fieldLabel(fields, value)));
  return [...new Set([...dormant, ...activePreferredCategories(selected, fields, available)].map(value => findField(fields, value)?.key ?? value))];
}
