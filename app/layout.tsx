import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "./kisah-juara/visual-kisah.css";
import "./public-discovery.css";
import "../motion/motion.css";
import "../privacy/privacy.css";
import "./privacy/privacy-page.css";
import {SITE_DESCRIPTION,siteOrigin} from "@/lib/seo";
import { AppProvider } from "@/components/app-provider";
import { AppFrame } from "@/components/app-frame";
import { publicFieldRegistry } from "@/lib/editorial/field-store";
import { publicCatalog } from "@/lib/editorial/opportunity-store";


// This shell reads live editorial data. Do not attempt prerendering and swallow Next's dynamic signal.
export const dynamic="force-dynamic";
export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: "Jejakarsa — Informasi Lomba Mahasiswa",
  description: SITE_DESCRIPTION,
  icons: {icon:[{url:"/icon.svg",type:"image/svg+xml"},{url:"/brand/icon-192.png",type:"image/png",sizes:"192x192"}],apple:"/brand/icon-192.png"},
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Availability failure must be labeled; do not silently pretend fallback data is published.
  let catalog: Awaited<ReturnType<typeof publicCatalog>> = {items:[],mode:"live"};
  let unavailable=false;
  try { catalog=await publicCatalog(); } catch (err) { console.error("Cari Lomba editorial unavailable:",err);unavailable=true; }
  const registry=await publicFieldRegistry();
  return <html lang="id" data-scroll-behavior="smooth"><body><AppProvider filterLabels={registry.labels} fields={registry.fields.filter(f=>catalog.items.some(item=>item.category===f.label||item.category===f.key))} competitions={catalog.items} catalogMode={unavailable?"unavailable":catalog.mode}><AppFrame>{children}</AppFrame></AppProvider></body></html>;
}
