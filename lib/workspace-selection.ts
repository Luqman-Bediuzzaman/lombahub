import type { Competition, WorkspaceItem, WorkspaceStatus } from "./types";

type CatalogMode = "demo" | "live" | "unavailable";
const statuses: readonly WorkspaceStatus[] = ["saved", "evaluating", "preparing", "submitted", "completed"];

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Keep only selections in the complete public catalog; an outage is not an empty catalog. */
export function reconcileWorkspace(
  stored: unknown,
  competitions: readonly Competition[],
  mode: CatalogMode,
): WorkspaceItem[] {
  if (!Array.isArray(stored)) return [];
  const active = mode === "unavailable" ? null : new Map(competitions.map(item => [item.id, item]));
  const seen = new Set<string>();
  const result: WorkspaceItem[] = [];
  for (const item of stored) {
    if (!record(item) || typeof item.competitionId !== "string" || !item.competitionId.trim() || seen.has(item.competitionId)) continue;
    if (active && !active.has(item.competitionId)) continue;
    seen.add(item.competitionId);
    const competition = active?.get(item.competitionId);
    const status = statuses.includes(item.status as WorkspaceStatus) ? item.status as WorkspaceStatus : "saved";
    const notes = typeof item.notes === "string" ? item.notes : "";
    const updatedAt = typeof item.updatedAt === "string" ? item.updatedAt : "";
    const checklistValid = record(item.checklist) && Object.values(item.checklist).every(value => typeof value === "boolean");
    let checklist: Record<string, boolean> = checklistValid ? item.checklist as Record<string, boolean> : Object.fromEntries(Object.entries(record(item.checklist) ? item.checklist : {}).filter(([, value]) => typeof value === "boolean")) as Record<string, boolean>;
    // Migrate legacy checklist titles to stable IDs without touching existing checks.
    for (const step of competition?.checklistItems ?? []) {
      if (!Object.prototype.hasOwnProperty.call(checklist, step.id)) checklist = { ...checklist, [step.id]: Boolean(Object.prototype.hasOwnProperty.call(checklist, step.title) && checklist[step.title]) };
    }
    if (item.status === status && item.notes === notes && item.updatedAt === updatedAt && item.checklist === checklist) {
      result.push(item as unknown as WorkspaceItem);
    } else {
      result.push({ competitionId: item.competitionId, status, checklist, notes, updatedAt });
    }
  }
  return result;
}

export function toggleWorkspaceItem(stored: unknown, id: string, competitions: readonly Competition[], mode: CatalogMode): WorkspaceItem[] {
  const active = reconcileWorkspace(stored, competitions, mode);
  if (active.some(item => item.competitionId === id)) return active.filter(item => item.competitionId !== id);
  const competition = mode === "unavailable" ? undefined : competitions.find(item => item.id === id);
  if (!competition) return active;
  const checklist = Object.fromEntries((competition.checklistItems?.map(step => step.id) ?? competition.checklist).map(key => [key, false]));
  return [...active, { competitionId: id, status: "saved", checklist, notes: "", updatedAt: new Date().toISOString() }];
}
