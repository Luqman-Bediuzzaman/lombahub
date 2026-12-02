import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "./kisah-juara/visual-kisah.css";
import "./public-discovery.css";
import "../motion/motion.css";
import { AppProvider } from "@/components/app-provider";
import { AppFrame } from "@/components/app-frame";
import { publicFieldRegistry } from "@/lib/editorial/field-store";
import { publicCatalog } from "@/lib/editorial/opportunity-store";


export const metadata: Metadata = {
  title: "Jejakarsa — Informasi Lomba Mahasiswa",
  description: "Cari lomba, periksa persyaratan, bandingkan pilihan, dan siapkan pendaftaran.",
};

import {connection} from "next/server";
export default async function RootLayout({ children }: { children: ReactNode }) {
  // Availability failure must be labeled; do not silently pretend fallback data is published.
  let catalog: Awaited<ReturnType<typeof publicCatalog>> = {items:[],mode:"live"};
  if(process.env.JEJAKARSA_KATALOG_LIVE==="1") await connection();
  let unavailable=false;
  try { catalog=await publicCatalog(); } catch (err) { console.error("Cari Lomba editorial unavailable:",err);unavailable=true; }
  const registry=await publicFieldRegistry();
  return <html lang="id" data-scroll-behavior="smooth"><body><AppProvider filterLabels={registry.labels} fields={registry.fields.filter(f=>catalog.items.some(item=>item.category===f.label||item.category===f.key))} competitions={catalog.items} catalogMode={unavailable?"unavailable":catalog.mode}><AppFrame>{children}</AppFrame></AppProvider></body></html>;
}
