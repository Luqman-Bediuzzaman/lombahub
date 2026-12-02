"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { publicRoute } from "@/lib/navigation-session";

// A root layout can survive navigation. Refresh on public navigation
// and when returning to a public tab, not on render, storage writes or a timer.
const COALESCE_MS = 1500;

export function CatalogRefresh({ onNavigationRefresh }: { onNavigationRefresh?: (pathname: string, refresh: () => void) => void } = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const previous = useRef(pathname);
  const lastRefresh = useRef(-Infinity);

  useEffect(() => {
    const navigated = previous.current !== pathname;
    previous.current = pathname;
    if (!publicRoute(pathname)) return;
    const refresh = (force = false) => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      // Focus and visibility often fire together; one request is sufficient.
      if (!force && now - lastRefresh.current < COALESCE_MS) return;
      lastRefresh.current = now;
      if (force && onNavigationRefresh) onNavigationRefresh(pathname, () => router.refresh());
      else router.refresh();
    };
    // No extra request on initial SSR mount. A real path transition is a new
    // opportunity to refresh, even when the preceding route was just refreshed.
    if (navigated) refresh(true);
    const onFocus = () => refresh();
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) refresh(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [pathname, router, onNavigationRefresh]);
  return null;
}
