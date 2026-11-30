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
export function restoreProfile(saved: Partial<UserProfile>): UserProfile {
  return {
    ...EMPTY_PROFILE, ...saved,
    budgetConfirmed: saved.budgetConfirmed ?? (typeof saved.budget === "number" && saved.budget > 0),
    teamConfirmed: saved.teamConfirmed ?? (saved.canJoinTeam === false || (saved.availableTeamMembers ?? 1) > 1),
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
