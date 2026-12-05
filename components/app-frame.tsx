"use client";
import { BrandMark } from "@/brand/BrandMark";

import PartnerIndicator from "@/achievement/PartnerIndicator";

import { JourneyLink as Link } from "@/motion/JourneyLink";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode, type ComponentProps } from "react";
import { JourneyStage } from "@/motion/JourneyStage";
import { beginJourney } from "@/motion/journey";
import { confirmationCue, clearConfirmationJourney } from "@/motion/cues";
import { updateMobileNotices, retainMobileNotices, type WorkspaceNotice } from "@/motion/mobile-notice";
import { PendingCue, LinkPendingCue } from "@/motion/PendingCue";
import { Icon } from "@/components/icons";
import { useApp } from "@/components/app-provider";
import Monitor from "@/monitoring/Monitor";
import PrivacyControls from "@/privacy/PrivacyControls";
import FeedbackWidget from "@/questionnaire/FeedbackBoundary";
import { publicPath as feedbackPublicPath } from "@/questionnaire/policy";
import { CatalogRefresh } from "@/components/catalog-refresh";
import { NavigationSession, startFreshSearch } from "@/components/navigation-session";

type NavItem = { label: string; href: string; icon: ComponentProps<typeof Icon>["name"]; count?: boolean; compare?: boolean };
const navigation: NavItem[] = [
  { label: "Beranda", href: "/", icon: "home" as const },
  { label: "Kisah Juara", href: "/kisah-juara", icon: "trophy" as const },
  { label: "Cari Lomba", href: "/explore", icon: "compass" as const },
];
const workspaceNavigation: NavItem[] = [
  { label: "Tersimpan", href: "/workspace", icon: "layers" as const, count: true },
  { label: "Bandingkan", href: "/compare", icon: "scale" as const, compare: true },
];
const sharing: NavItem[] = [
  { label: "Bagikan Prestasi", href: "/bagikan-prestasi", icon: "edit" as const },
];
const knowledge: NavItem[] = [
  { label: "Panduan", href: "/playbook", icon: "book" as const },
  { label: "Profil", href: "/profile", icon: "user" as const },
];

export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { workspace, compareIds, catalogMode, competitions, hydrated } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [unseen, setUnseen] = useState<WorkspaceNotice[]>([]);
  const menuEpoch=useRef(0);
  const hasUnseen=!mobileOpen&&catalogMode!=="unavailable"&&retainMobileNotices(unseen,workspace.map(item=>item.competitionId),compareIds).length>0;
  useEffect(()=>{
    setUnseen(old=>retainMobileNotices(old,workspace.map(item=>item.competitionId),compareIds));
  },[workspace,compareIds]);
  const toggleMobile=()=>{
    if(!mobileOpen){menuEpoch.current++;setUnseen([]);clearConfirmationJourney();}
    setMobileOpen(!mobileOpen);
  };
  const [searchPending, startSearchTransition] = useTransition();
  const [catalogRefreshPending, startCatalogRefresh] = useTransition();
  const [refreshedPath, setRefreshedPath] = useState<string | null>(null);
  // Observe the existing navigation refresh; never add a request or delay the router.
  const onNavigationRefresh = useCallback((path: string, refresh: () => void) => {
    setRefreshedPath(null);
    startCatalogRefresh(() => { refresh(); setRefreshedPath(path); });
  }, [startCatalogRefresh]);

  const active = (href: string) => href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const href = `/explore${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`;
    startFreshSearch(href);
    beginJourney(href);
    startSearchTransition(() => router.push(href));
    setMobileOpen(false);
  };

  const sidebar = (
    <>
      <div className="brand-lockup">
        <Link href="/" className="brand-mark" aria-label="Beranda Jejakarsa"><BrandMark tile/></Link>
        <div><div className="brand-name">jejakarsa<span>.</span></div><div className="brand-caption">Informasi lomba mahasiswa</div></div>
      </div>
      {[{label:"Menu utama",items:navigation},{label:"Ruang kerja",items:workspaceNavigation},{label:"Berbagi",items:sharing},{label:"Panduan dan profil",items:knowledge}].map((group,index)=><div className="jk-nav-section" key={group.label}>
        <div className={`sidebar-section-label ${index ? "second-label" : ""}`}>{group.label}</div>
        <nav className="nav-group" aria-label={group.label}>
          {group.items.map(item=>(
          <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className={`nav-link ${active(item.href) ? "active" : ""}`} aria-current={pathname === item.href ? "page" : undefined} data-motion-destination={item.count?"save":item.compare?"compare":undefined}>
            <Icon name={item.icon} size={17}/><span>{item.label}</span>
            {item.count && catalogMode !== "unavailable" && workspace.length > 0 && <span key={workspace.length} className="nav-count">{workspace.length}</span>}
            {item.compare && catalogMode !== "unavailable" && compareIds.length > 0 && <span key={compareIds.length} className="nav-count">{compareIds.length}</span>}
            <LinkPendingCue/>
          </Link>
          ))}
        </nav>
      </div>)}
      <div className="sidebar-bottom">
        <Link href="/about" className="sidebar-about" onClick={() => setMobileOpen(false)}>Tentang Jejakarsa <Icon name="chevronRight" size={13}/></Link>
        <div className="sidebar-foot">{catalogMode === "live" ? "Katalog terbit" : catalogMode==="unavailable"?"Katalog tidak tersedia":"Data contoh"}</div>
      </div>
    </>
  );

  return (
    <div className={`app-layout${pathname.startsWith("/admin") ? "" : " public-interface"}`} onClickCapture={pathname.startsWith("/admin")?undefined:e=>{
        const epoch=menuEpoch.current;
        confirmationCue(e.target,(kind,id,added)=>{
          if(mobileOpen||epoch!==menuEpoch.current)return;
          setUnseen(old=>updateMobileNotices(old,kind,id,added));
        });
      }}>
      <Suspense fallback={null}><NavigationSession/></Suspense>
      <CatalogRefresh onNavigationRefresh={onNavigationRefresh}/>
      <JourneyStage pathname={pathname} hydrated={hydrated} refreshReady={!catalogRefreshPending && refreshedPath === pathname}/>
      <aside className="desktop-sidebar">{sidebar}</aside>
      {mobileOpen && <div className="mobile-scrim" onClick={() => setMobileOpen(false)} />}
      <aside className={`mobile-sidebar ${mobileOpen ? "open" : ""}`}>{sidebar}</aside>
      <div className="main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu-button" data-motion-mobile-destination="true" onClick={toggleMobile} aria-label={hasUnseen?"Buka navigasi, ada perubahan baru di ruang kerja":"Buka atau tutup navigasi"} aria-expanded={mobileOpen}><Icon name={mobileOpen ? "close" : "menu"}/>{hasUnseen&&<span className="jk-mobile-workspace-dot" aria-hidden="true"/>}</button>
            <div className="breadcrumb"><strong>{getPageLabel(pathname)}</strong></div>
          </div>
          <div className="topbar-actions">
            <form data-jk-monitor="global_search" className="global-search" aria-busy={searchPending} onSubmit={submitSearch}>
              <button type="submit" className="global-search-submit" aria-label="Buka pencarian lomba"><Icon name="search" size={16}/></button><input aria-label="Cari lomba" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari lomba"/><PendingCue pending={searchPending}/>
            </form>
            <PartnerIndicator/><Link href="/profile" className="profile-shortcut" title="Atur profil"><span className="avatar"><Icon name="user" size={15}/></span><span className="profile-shortcut-label">Profil</span></Link>
          </div>
        </header>
        <main className="main-content">
          {catalogMode !== "live" && <div className="demo-ribbon"><span><Icon name="info" size={13}/>{catalogMode === "unavailable" ? " Katalog tidak tersedia" : " Data contoh"}</span><p>{catalogMode === "unavailable" ? "Katalog lomba sementara tidak dapat dimuat. Coba muat ulang halaman." : "Data lomba yang ditampilkan masih berupa contoh."}</p><Link href="/about">Tentang</Link></div>}
          {children}
          <footer className={pathname.startsWith("/admin") ? "site-footer" : "jk-site-footer"}><div className="jk-footer-meta"><span>© 2026 Jejakarsa</span><Link href="/about">Tentang Jejakarsa</Link></div><div className="jk-footer-tools">{feedbackPublicPath(pathname) && <FeedbackWidget blocked={mobileOpen}/>}{!pathname.startsWith("/admin")&&!pathname.startsWith("/mitra")&&<><Link href="/privacy">Kebijakan Privasi</Link><PrivacyControls blocked={mobileOpen}/></>}<Monitor detailAllowed={catalogMode!=="unavailable"&&competitions.some(c=>pathname===`/opportunities/${c.slug}`)}/></div></footer>
        </main>
      </div>
    </div>
  );
}

function getPageLabel(pathname: string) {
  if (pathname === "/") return "Beranda";
  if (pathname.startsWith("/explore")) return "Cari Lomba";
  if (pathname.startsWith("/opportunities")) return "Detail Lomba";
  if (pathname.startsWith("/workspace")) return "Tersimpan";
  if (pathname.startsWith("/compare")) return "Bandingkan";
  if (pathname === "/bagikan-prestasi") return "Bagikan Prestasi";
  if (pathname.startsWith("/playbook")) return "Panduan";
  if (pathname.startsWith("/kisah-juara")) return "Kisah Juara";
  if (pathname.startsWith("/profile")) return "Profil";
  if (pathname.startsWith("/admin/review/kisah-juara")) return "Editorial Kisah Juara";
  if (pathname.startsWith("/admin/review/cari-lomba")) return "Kurasi Data";
  if (pathname.startsWith("/admin/review/feedback")) return "Survei Pengguna";
  if (pathname.startsWith("/admin/review/monitoring")) return "Monitoring Pengguna";
  if (pathname.startsWith("/admin")) return "Ruang Pengelola";
  if (pathname.startsWith("/about")) return "Tentang";
  if (pathname === "/privacy") return "Kebijakan Privasi";
  return "Tersimpan";
}
