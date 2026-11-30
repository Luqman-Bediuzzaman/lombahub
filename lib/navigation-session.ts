// Temporary public browsing context. Never stores profile, notes or admin data.
export const HISTORY_KEY = "__jejakarsaReturn";
export const NAVIGATION_KEY = "jejakarsa.navigation.v1";
export const SESSION_IDLE_MS = 24 * 60 * 60 * 1000;
export const NAVIGATION_RESET_EVENT = "jejakarsa:navigation-reset";
export type ScrollSnapshot = { y: number; anchor?: { href: string; offset: number } };
export type RouteSnapshot = { scroll?: ScrollSnapshot; views?: Record<string, string | number | boolean> };
export type NavigationSession = { id: string; touched: number; routes: Record<string, RouteSnapshot> };
export type ReturnEntry = { session: string; from: string; to: string };
const MAX_ROUTES = 60;

export function publicRoute(path: string): boolean {
  return ["/", "/explore", "/kisah-juara", "/workspace", "/compare", "/playbook", "/profile", "/bagikan-prestasi", "/about"].includes(path)
    || /^\/(opportunities|kisah-juara|playbook)\/[^/]+$/.test(path);
}
export function routeKey(pathname: string, search = ""): string {
  const params = new URLSearchParams(search);
  params.sort();
  const q = params.toString();
  return pathname + (q ? `?${q}` : "");
}
export function detailRoute(path: string): boolean {
  return /^\/(opportunities|kisah-juara|playbook)\/[^/]+$/.test(path.split("?")[0]);
}
export function validSession(value: unknown, now: number): value is NavigationSession {
  if (!value || typeof value !== "object") return false;
  const s = value as NavigationSession;
  return typeof s.id === "string" && typeof s.touched === "number" && Number.isFinite(s.touched)
    && now >= s.touched && now - s.touched < SESSION_IDLE_MS && !!s.routes && typeof s.routes === "object" && !Array.isArray(s.routes);
}
export function returnOrigin(entry: unknown, session: string, current: string): string | null {
  if (!entry || typeof entry !== "object") return null;
  const e = entry as ReturnEntry;
  return e.session === session && e.to === current && typeof e.from === "string" && e.from !== current
    && publicRoute(e.from.split("?")[0]) ? e.from : null;
}
export function restoreScroll(snapshot: ScrollSnapshot | undefined, max: number, anchorTop?: number): number {
  const y = snapshot?.y ?? 0;
  const target = snapshot?.anchor && Number.isFinite(anchorTop) ? anchorTop! - snapshot.anchor.offset : y;
  return Math.max(0, Math.min(Math.max(0, max), Number.isFinite(target) ? target : 0));
}

let memory: NavigationSession | undefined;
let initialized = false;
function fresh(now: number): NavigationSession {
  return { id: `${now}-${Math.random().toString(36).slice(2)}`, touched: now, routes: {} };
}
function persist(s: NavigationSession) {
  try { window.sessionStorage.setItem(NAVIGATION_KEY, JSON.stringify(s)); } catch { /* In-memory fallback. */ }
}
export function session(): NavigationSession {
  const now = Date.now();
  if (typeof window === "undefined") return { id: "", touched: now, routes: {} };
  if (!initialized) {
    initialized = true;
    // A normal new document visit starts fresh (including tabs cloned from an opener).
    // A reload/history document may use its existing sessionStorage.
    const navigation = window.performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (navigation?.type !== "navigate") {
      try { const parsed: unknown = JSON.parse(window.sessionStorage.getItem(NAVIGATION_KEY) ?? "null"); if (validSession(parsed, now)) memory = parsed; } catch { /* Ignore corrupt storage. */ }
    }
  }
  if (!validSession(memory, now)) { memory = fresh(now); persist(memory); }
  return memory;
}
export function touchSession() { const s = session(); s.touched = Date.now(); persist(s); }
export function readRoute(key: string): RouteSnapshot {
  const value = session().routes[key];
  return value && typeof value === "object" ? value : {};
}
export function writeRoute(key: string, update: (previous: RouteSnapshot) => RouteSnapshot) {
  if (typeof window === "undefined" || !publicRoute(key.split("?")[0])) return;
  const s = session();
  const next = update(readRoute(key));
  delete s.routes[key]; s.routes[key] = next;
  for (const old of Object.keys(s.routes).slice(0, -MAX_ROUTES)) delete s.routes[old];
  s.touched = Date.now(); persist(s);
}
export function resetRoute(key: string) {
  const s = session(); delete s.routes[key]; s.touched = Date.now(); persist(s);
}
export function currentRoute() { return routeKey(window.location.pathname, window.location.search); }
export function readView<T extends string | number | boolean>(key: string, name: string, fallback: T): T {
  const value = readRoute(key).views?.[name];
  return typeof value === typeof fallback ? value as T : fallback;
}
export function writeView(key: string, name: string, value: string | number | boolean) {
  writeRoute(key, previous => ({ ...previous, views: { ...previous.views, [name]: value } }));
}

export function backOrigin() { return returnOrigin(history.state?.[HISTORY_KEY], session().id, currentRoute()); }
