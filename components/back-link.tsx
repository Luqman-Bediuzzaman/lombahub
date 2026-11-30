"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { backOrigin } from "@/lib/navigation-session";

// Native Back only when this specific history entry was reached from Jejakarsa.
// Deep links, new tabs, expired sessions and external referrers use the parent.
export function BackLink({ href, destination }: { href: string; destination: string }) {
  const router = useRouter();
  return <div className="back-link-row"><Link href={href} aria-label={`Kembali (daftar ${destination} jika halaman asal tidak tersedia)`} onClick={event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (backOrigin()) { event.preventDefault(); router.back(); }
  }}>Kembali</Link></div>;
}
