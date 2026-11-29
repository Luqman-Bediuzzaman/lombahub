import type { Competition } from "./types";

/** Compare stores only IDs. An unavailable catalog is not proof of withdrawal. */
export function reconcileCompareIds(
  stored: unknown,
  competitions: readonly Pick<Competition, "id">[],
  mode: "demo" | "live" | "unavailable",
): string[] {
  if (!Array.isArray(stored)) return [];
  const active = mode === "unavailable" ? null : new Set(competitions.map(item => item.id));
  return [...new Set(stored.filter((id): id is string =>
    typeof id === "string" && id.trim().length > 0 && (!active || active.has(id))))].slice(0, 3);
}

export function toggleCompareId(
  stored: unknown,
  id: string,
  competitions: readonly Pick<Competition, "id">[],
  mode: "demo" | "live" | "unavailable",
): string[] {
  const active = reconcileCompareIds(stored, competitions, mode);
  if (active.includes(id)) return active.filter(value => value !== id);
  if (mode === "unavailable" || active.length >= 3 || !competitions.some(item => item.id === id)) return active;
  return [...active, id];
}
