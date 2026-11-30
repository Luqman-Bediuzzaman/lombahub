"use client";

import { useLayoutEffect, useState } from "react";
import { NAVIGATION_RESET_EVENT, readView, writeView } from "@/lib/navigation-session";

// Stable SSR defaults; restore after hydration and before the scroll coordinator.
export function useSessionValue<T extends string | number | boolean>(key: string, name: string, initial: T, allowed?: readonly T[]) {
  const [value, setValue] = useState(initial);
  useLayoutEffect(() => {
    const restore = () => {
      const saved = readView(key, name, initial);
      setValue(allowed && !allowed.includes(saved) ? initial : saved);
    };
    restore();
    const reset = (event: Event) => { if ((event as CustomEvent<string>).detail === key) setValue(initial); };
    window.addEventListener(NAVIGATION_RESET_EVENT, reset);
    return () => window.removeEventListener(NAVIGATION_RESET_EVENT, reset);
    // The default is tied to key (e.g. the URL query); allowed options are static.
  }, [key, name, initial]);
  return [value, (next: T) => { setValue(next); writeView(key, name, next); }] as const;
}

