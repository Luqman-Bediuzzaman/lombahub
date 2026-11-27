import type { Draft } from "./model";

// Separate facts from the public material approved by the interviewee.
const achievementKeys = ["participants", "participantType", "competition", "achievement", "campus", "level", "year"] as const;
const consentKeys = ["title", "cardTitle", "category", "coverLabel", "photo", "caption", "body", "credits"] as const;

// Optional false flags in old Markdown spans have the same meaning as absent flags.
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(Object.keys(record).sort().filter(k => record[k] !== undefined && !((k === "bold" || k === "italic") && record[k] === false)).map(k => [k, canonical(record[k])]));
  }
  return value;
}
function differs(a: Draft, b: Draft, keys: readonly (keyof Draft)[]) {
  return keys.some(k => JSON.stringify(canonical(a[k])) !== JSON.stringify(canonical(b[k])));
}
export function storyReviewChanges(before: Draft, after: Draft) {
  const achievement = differs(before, after, achievementKeys);
  return { achievement, consent: achievement || differs(before, after, consentKeys) };
}
export function pendingStoryReview(before: Draft, after: Draft) {
  const changes = storyReviewChanges(before, after);
  return { achievement: before.achievementChecked && changes.achievement, consent: before.publicationApproved && changes.consent };
}
// Old attestations cannot be reused for changed content. Save the changed draft
// first, then explicitly confirm it in a new version. The server enforces this.
export function invalidateStoryReview(before: Draft, after: Draft): Draft {
  const pending = pendingStoryReview(before, after);
  return {...after, achievementChecked: pending.achievement ? false : after.achievementChecked,
    publicationApproved: pending.consent ? false : after.publicationApproved};
}
