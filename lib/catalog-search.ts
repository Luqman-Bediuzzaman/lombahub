import type { Competition } from "./types";

function normalize(value: string | undefined) {
  return (value ?? "").toLowerCase().trim().replace(/\s+/g, " ");
}

/** Same search semantics in the public API and the catalog UI. */
export function catalogSearchScore(item: Competition, query: string): number {
  const q = normalize(query);
  if (!q) return 1;
  const title = normalize(item.title);
  if (title === q) return 5;
  if (title.includes(q)) return 4;
  if ([item.organizer, item.category, item.discipline, item.edition].some(value => normalize(value).includes(q))) return 3;
  if ([item.summary, item.theme].some(value => normalize(value).includes(q))) return 2;
  // Preserve the existing ability to search across adjacent identity fields.
  return normalize([item.title, item.organizer, item.category, item.discipline, item.summary, item.theme, item.edition].join(" ")).includes(q) ? 1 : 0;
}

export function catalogSearch(items: readonly Competition[], query: string, relevance = true): Competition[] {
  const results = items.map(item => ({ item, score: catalogSearchScore(item, query) })).filter(x => x.score > 0);
  if (relevance) results.sort((a, b) => b.score - a.score);
  return results.map(x => x.item);
}
