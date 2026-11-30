"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { readRoute, readView, writeView } from "@/lib/navigation-session";
import type { Competition } from "@/lib/types";
import { OpportunityCard } from "@/components/opportunity-card";
import { Icon } from "@/components/icons";

// Same breakpoints as the existing V3 grid. On phones a page contains two
// full-width cards, not two compressed columns. No automatic rotation.
export function HomeOpportunityCarousel({ items, label = "Pilihan lomba" }: { items: Competition[]; label?: string }) {
  const pathname = usePathname();
  const [pageSize, setPageSize] = useState(3);
  const [active, setActive] = useState(0);
  const viewport = useRef<HTMLDivElement>(null);
  const firstIndex = useRef(0);
  const pages = Array.from({ length: Math.ceil(items.length / pageSize) }, (_, i) => items.slice(i * pageSize, (i + 1) * pageSize));
  const pageCount = pages.length;
  const key = JSON.stringify(items.map(item => item.id));
  const previousKey = useRef("");
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1201px)");
    const update = () => setPageSize(desktop.matches ? 3 : 2);
    update();
    desktop.addEventListener("change", update);
    return () => desktop.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const identity = `${pathname}:${key}`;
    if (previousKey.current !== identity) {
      const saved = readView<string>(pathname, "opportunityCarousel", "");
      const anchor = readRoute(pathname).scroll?.anchor?.href;
      const clicked = items.findIndex(item => `/opportunities/${item.slug}` === anchor);
      const remembered = items.findIndex(item => item.id === saved);
      firstIndex.current = Math.max(0, clicked >= 0 ? clicked : remembered);
      previousKey.current = identity;
    }
    const center = () => {
      const next = Math.max(0, Math.min(pageCount - 1, Math.floor(firstIndex.current / pageSize)));
      setActive(next);
      el.scrollTo({ left: next * el.clientWidth, behavior: "instant" });
    };
    center();
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width !== el.clientWidth) { width = el.clientWidth; center(); }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [key, pageCount, pageSize, pathname]);
  const goTo = (index: number) => {
    const el = viewport.current;
    if (!el || index < 0 || index >= pageCount) return;
    el.scrollTo({ left: index * el.clientWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  return <div className="home-lomba-carousel" role="region" aria-roledescription="carousel" aria-label={label}>
    <div ref={viewport} className="home-lomba-viewport" onScroll={() => {
      const el = viewport.current;
      if (!el || !el.clientWidth) return;
      const next = Math.max(0, Math.min(pageCount - 1, Math.round(el.scrollLeft / el.clientWidth)));
      firstIndex.current = next * pageSize;
      const first = items[firstIndex.current];
      if (first) writeView(pathname, "opportunityCarousel", first.id);
      setActive(next);
    }}>
      {pages.map((page, index) => <div className={`home-lomba-slide${page.length < pageSize ? " is-partial" : ""}`} key={index} role="group" aria-roledescription="slide" aria-label={`${index + 1} dari ${pageCount}`} inert={index !== active}>
        <div className="opportunity-grid home-lomba-grid" data-columns={pageSize} data-count={page.length}>
          {page.map(item => <OpportunityCard key={item.id} competition={item} compact listStyle/>)}
        </div>
      </div>)}
    </div>
    {pageCount > 1 && <div className="home-lomba-controls">
      <button type="button" className="home-lomba-arrow is-prev" onClick={() => goTo(active - 1)} disabled={active === 0} aria-label={`${label} sebelumnya`}><Icon name="chevron" size={18}/></button>
      <div className="home-lomba-dots" aria-label="Pilih kelompok lomba">{pages.map((_, index) => <button type="button" key={index} className={index === active ? "is-active" : ""} aria-current={index === active ? "true" : undefined} aria-label={`Kelompok lomba ${index + 1} dari ${pageCount}`} onClick={() => goTo(index)}><span/></button>)}</div>
      <button type="button" className="home-lomba-arrow is-next" onClick={() => goTo(active + 1)} disabled={active >= pageCount - 1} aria-label={`${label} berikutnya`}><Icon name="chevron" size={18}/></button>
    </div>}
  </div>;
}
