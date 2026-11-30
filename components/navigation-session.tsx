"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useApp } from "@/components/app-provider";
import { currentRoute, detailRoute, NAVIGATION_RESET_EVENT, publicRoute, readRoute, resetRoute, restoreScroll, routeKey, session, touchSession, writeRoute, HISTORY_KEY, type ReturnEntry, type ScrollSnapshot } from "@/lib/navigation-session";

type Pending = { from: string; to: string; session: string };

// Explicit new global search must not resurrect an older search with the same URL.
export function startFreshSearch(href: string) {
  const url = new URL(href, window.location.origin);
  const key = routeKey(url.pathname, url.search);
  resetRoute(key);
  window.dispatchEvent(new CustomEvent(NAVIGATION_RESET_EVENT, { detail: key }));
}

function anchorTop(snapshot?: ScrollSnapshot): number | undefined {
  if (!snapshot?.anchor) return undefined;
  const candidates = [...document.querySelectorAll<HTMLAnchorElement>("main.main-content a[href]")].filter(a => {
    const url = new URL(a.href);
    if (url.origin !== location.origin || routeKey(url.pathname, url.search) !== snapshot.anchor!.href) return false;
    const rect = a.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.right <= 0 || rect.left >= innerWidth) return false;
    const viewport = a.closest(".home-lomba-viewport, .kj-carousel-viewport");
    if (viewport) { const frame = viewport.getBoundingClientRect(); if (rect.right <= frame.left || rect.left >= frame.right) return false; }
    return true;
  });
  const target = candidates.sort((a, b) => Math.abs(a.getBoundingClientRect().top - snapshot.anchor!.offset) - Math.abs(b.getBoundingClientRect().top - snapshot.anchor!.offset))[0];
  return target ? target.getBoundingClientRect().top + window.scrollY : undefined;
}

export function NavigationSession() {
  const pathname = usePathname();
  const params = useSearchParams();
  const key = routeKey(pathname, params.toString());
  const { hydrated } = useApp();
  const active = useRef<string | null>(null);
  const browserRestoration = useRef<ScrollRestoration | null>(null);
  const pending = useRef<Pending | null>(null);
  const pop = useRef(false);
  const lastY = useRef(0);
  const restoring = useRef(false);
  const cancelRestore = useRef<(() => void) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRestore = useRef<{ key: string; snapshot?: ScrollSnapshot } | null>(null);

  const save = (route: string, y: number, anchor?: ScrollSnapshot["anchor"]) => {
    if (!publicRoute(route.split("?")[0])) return;
    writeRoute(route, old => ({ ...old, scroll: { y: Math.max(0, y), ...(anchor ? { anchor } : {}) } }));
  };
  useEffect(() => {
    const clearTimer = () => { if (timer.current !== null) clearTimeout(timer.current); timer.current = null; };
    const saveActive = () => {
      clearTimer();
      if (active.current && !restoring.current && active.current === currentRoute()) {
        const old = readRoute(active.current).scroll;
        save(active.current, window.scrollY, old?.y === window.scrollY ? old.anchor : undefined);
      }
    };
    const onScroll = () => {
      if (!active.current || active.current !== currentRoute() || restoring.current) return;
      lastY.current = window.scrollY;
      clearTimer(); timer.current = setTimeout(saveActive, 160);
    };
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const a = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!a || a.hasAttribute("download") || (a.target && a.target !== "_self")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      const from = currentRoute(), to = routeKey(url.pathname, url.search);
      if (from === to) return;
      cancelRestore.current?.(); clearTimer();
      if (publicRoute(from.split("?")[0])) {
        const rect = a.getBoundingClientRect();
        save(from, window.scrollY, detailRoute(to) && rect.height > 0 ? { href: to, offset: rect.top } : undefined);
      }
      pending.current = publicRoute(from.split("?")[0]) && publicRoute(url.pathname) && !url.hash
        ? { from, to, session: session().id } : null;
    };
    const onPop = () => {
      clearTimer();
      // popstate fires after URL changes: use the last measured old position.
      if (active.current && active.current !== currentRoute() && !restoring.current) {
        const old = readRoute(active.current).scroll;
        save(active.current, lastY.current, old?.y === lastY.current ? old.anchor : undefined);
      }
      cancelRestore.current?.(); pending.current = null; pop.current = active.current !== currentRoute();
    };
    const onVisibility = () => { if (document.visibilityState === "hidden") saveActive(); };
    const abandonPending = () => {
      if (!cancelRestore.current && pendingRestore.current) { pendingRestore.current = null; restoring.current = false; lastY.current = window.scrollY; }
    };
    const onReset = (event: Event) => {
      clearTimer(); pending.current = null;
      if ((event as CustomEvent<string>).detail === currentRoute()) { cancelRestore.current?.(); pendingRestore.current = null; restoring.current = false; window.scrollTo({ top: 0, behavior: "instant" }); lastY.current = 0; }
      else saveActive();
    };
    const inputEvents = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    inputEvents.forEach(name => window.addEventListener(name, abandonPending, { capture: true, passive: true }));
    document.addEventListener("click", click, true);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("popstate", onPop);
    window.addEventListener("pagehide", saveActive);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener(NAVIGATION_RESET_EVENT, onReset);
    return () => {
      clearTimer();
      inputEvents.forEach(name => window.removeEventListener(name, abandonPending, true));
      if (browserRestoration.current !== null) { history.scrollRestoration = browserRestoration.current; browserRestoration.current = null; }
      document.removeEventListener("click", click, true); window.removeEventListener("scroll", onScroll);
      window.removeEventListener("popstate", onPop); window.removeEventListener("pagehide", saveActive);
      document.removeEventListener("visibilitychange", onVisibility); window.removeEventListener(NAVIGATION_RESET_EVENT, onReset);
    };
  }, []);

  useLayoutEffect(() => {
    const previous = active.current;
    if (previous === key) {
      if (publicRoute(pathname) && browserRestoration.current === null) { browserRestoration.current = history.scrollRestoration; history.scrollRestoration = "manual"; }
      return;
    }
    if (timer.current !== null) { clearTimeout(timer.current); timer.current = null; }
    cancelRestore.current?.();
    active.current = key; lastY.current = window.scrollY;
    const isPublic = publicRoute(pathname);
    if (!isPublic) {
      if (browserRestoration.current !== null) { history.scrollRestoration = browserRestoration.current; browserRestoration.current = null; }
      pending.current = null; pop.current = false; pendingRestore.current = null; restoring.current = false; return;
    }
    if (browserRestoration.current === null) browserRestoration.current = history.scrollRestoration;
    history.scrollRestoration = "manual";
    const s = session();
    const incoming = pending.current;
    const historyMove = pop.current;
    const first = previous === null;
    pending.current = null; pop.current = false;
    if (incoming?.to === key && incoming.session === s.id && !historyMove && detailRoute(key)) {
      const entry: ReturnEntry = incoming;
      // Keep all Next.js history fields. This only annotates the current entry.
      try { history.replaceState({ ...history.state, [HISTORY_KEY]: entry }, ""); } catch { /* Fallback link still works. */ }
    } else if (!first && !historyMove) {
      // A new detail visit must not inherit the previous visit's return origin.
      try { if (history.state?.[HISTORY_KEY]) { const state = { ...history.state }; delete state[HISTORY_KEY]; history.replaceState(state, ""); } } catch { /* No navigation override. */ }
    }
    const snapshot = !detailRoute(key) || historyMove || first ? readRoute(key).scroll : undefined;
    if (detailRoute(key) && !historyMove && !first) save(key, 0);
    touchSession();
    // Browser/Next anchor navigation has precedence.
    pendingRestore.current = location.hash ? null : { key, snapshot };
    restoring.current = !!pendingRestore.current;
  }, [key, pathname]);

  useEffect(() => {
    const request = pendingRestore.current;
    if (!hydrated || !request || request.key !== key) return;
    let frame = 0, second = 0, timeout: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    const main = document.querySelector("main.main-content");
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => apply()) : null;
    const apply = () => {
      if (cancelled || active.current !== key || currentRoute() !== key) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const y = restoreScroll(request.snapshot, max, anchorTop(request.snapshot));
      if (Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: "instant" });
      lastY.current = window.scrollY;
    };
    const events = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    const cancel = () => {
      if (cancelled) return; cancelled = true;
      cancelAnimationFrame(frame); cancelAnimationFrame(second); if (timeout !== undefined) clearTimeout(timeout);
      observer?.disconnect(); events.forEach(name => window.removeEventListener(name, cancel, true));
      if (pendingRestore.current === request) pendingRestore.current = null;
      if (active.current === key) { restoring.current = false; lastY.current = window.scrollY; }
      if (cancelRestore.current === cancel) cancelRestore.current = null;
    };
    cancelRestore.current = cancel;
    events.forEach(name => window.addEventListener(name, cancel, { capture: true, passive: true }));
    // Next/browser scroll and child view hydration settle before restoring.
    frame = requestAnimationFrame(() => { second = requestAnimationFrame(() => {
      apply(); if (main && request.snapshot) observer?.observe(main);
      timeout = setTimeout(() => { apply(); cancel(); }, request.snapshot ? 750 : 0);
    }); });
    return () => {
      const stillPending = !cancelled && active.current === key && pendingRestore.current === request;
      cancel();
      if (stillPending) { pendingRestore.current = request; restoring.current = true; }
    };
  }, [key, hydrated]);
  return null;
}
