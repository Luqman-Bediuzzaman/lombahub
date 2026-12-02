"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useState, type FormEvent, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { useApp } from "@/components/app-provider";
import Monitor from "@/monitoring/Monitor";
import FeedbackWidget from "@/questionnaire/FeedbackBoundary";
import { publicPath as feedbackPublicPath } from "@/questionnaire/policy";
import { CatalogRefresh } from "@/components/catalog-refresh";
import { NavigationSession, startFreshSearch } from "@/components/navigation-session";

const navigation = [
  { label: "Beranda", href: "/", icon: "home" as const },
  { label: "Kisah Juara", href: "/kisah-juara", icon: "trophy" as const },
  { label: "Cari Lomba", href: "/explore", icon: "compass" as const },
  { label: "Tersimpan", href: "/workspace", icon: "layers" as const, count: true },
  { label: "Bandingkan", href: "/compare", icon: "scale" as const, compare: true },
  { label: "Bagikan Prestasi", href: "/bagikan-prestasi", icon: "edit" as const },
];
const knowledge = [
  { label: "Panduan", href: "/playbook", icon: "book" as const },
  { label: "Profil", href: "/profile", icon: "user" as const },
];

export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { workspace, compareIds, catalogMode, competitions } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");

  const active = (href: string) => href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const href = `/explore${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`;
    startFreshSearch(href);
    router.push(href);
    setMobileOpen(false);
  };

  const sidebar = (
    <>
      <div className="brand-lockup">
        <Link href="/" className="brand-mark" aria-label="Beranda Jejakarsa"><span>j.</span></Link>
        <div><div className="brand-name">jejakarsa<span>.</span></div><div className="brand-caption">Informasi lomba mahasiswa</div></div>
      </div>
      <div className="sidebar-section-label">Menu utama</div>
      <nav className="nav-group" aria-label="Navigasi utama">
        {navigation.map((item) => (
          <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className={`nav-link ${active(item.href) ? "active" : ""}`} aria-current={pathname === item.href ? "page" : undefined}>
            <Icon name={item.icon} size={17}/><span>{item.label}</span>
            {item.count && catalogMode !== "unavailable" && workspace.length > 0 && <span className="nav-count">{workspace.length}</span>}
            {item.compare && catalogMode !== "unavailable" && compareIds.length > 0 && <span className="nav-count">{compareIds.length}</span>}
          </Link>
        ))}
      </nav>
      <div className="sidebar-section-label second-label">Panduan dan profil</div>
      <nav className="nav-group" aria-label="Navigasi panduan dan profil">
        {knowledge.map((item) => <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className={`nav-link ${active(item.href) ? "active" : ""}`}><Icon name={item.icon} size={17}/><span>{item.label}</span></Link>)}
      </nav>
      <div className="sidebar-bottom">
        <Link href="/about" className="sidebar-about" onClick={() => setMobileOpen(false)}>Tentang Jejakarsa <Icon name="chevronRight" size={13}/></Link>
        <div className="sidebar-foot">{catalogMode === "live" ? "Katalog terbit" : catalogMode==="unavailable"?"Katalog tidak tersedia":"Data contoh"}</div>
      </div>
    </>
  );

  return (
    <div className={`app-layout${pathname.startsWith("/admin") ? "" : " public-interface"}`}>
      <Suspense fallback={null}><NavigationSession/></Suspense>
      <CatalogRefresh/>
      <aside className="desktop-sidebar">{sidebar}</aside>
      {mobileOpen && <div className="mobile-scrim" onClick={() => setMobileOpen(false)} />}
      <aside className={`mobile-sidebar ${mobileOpen ? "open" : ""}`}>{sidebar}</aside>
      <div className="main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu-button" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Buka atau tutup navigasi" aria-expanded={mobileOpen}><Icon name={mobileOpen ? "close" : "menu"}/></button>
            <div className="breadcrumb"><strong>{getPageLabel(pathname)}</strong></div>
          </div>
          <div className="topbar-actions">
            <form data-jk-monitor="global_search" className="global-search" onSubmit={submitSearch}>
              <button type="submit" className="global-search-submit" aria-label="Buka pencarian lomba"><Icon name="search" size={16}/></button><input aria-label="Cari lomba" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari lomba"/>
            </form>
            <Link href="/profile" className="profile-shortcut" title="Atur profil"><span className="avatar"><Icon name="user" size={15}/></span><span className="profile-shortcut-label">Profil</span></Link>
          </div>
        </header>
        <main className="main-content">
          {catalogMode !== "live" && <div className="demo-ribbon"><span><Icon name="info" size={13}/>{catalogMode === "unavailable" ? " Katalog tidak tersedia" : " Data contoh"}</span><p>{catalogMode === "unavailable" ? "Katalog lomba sementara tidak dapat dimuat. Coba muat ulang halaman." : "Data lomba yang ditampilkan masih berupa contoh."}</p><Link href="/about">Tentang</Link></div>}
          {children}
          <footer className="site-footer"><span>© 2026 Jejakarsa</span><Link href="/about">Tentang Jejakarsa</Link>{feedbackPublicPath(pathname) && <FeedbackWidget blocked={mobileOpen}/>}<Monitor detailAllowed={catalogMode!=="unavailable"&&competitions.some(c=>pathname===`/opportunities/${c.slug}`)}/></footer>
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
  return "Tersimpan";
}
