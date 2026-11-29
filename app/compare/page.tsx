"use client";
import {hasUnrepresentedD4} from "@/lib/opportunity-evidence";
import {formatTeam} from "@/lib/team-size";

import Link from "next/link";
import { useEffect, useRef, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/app-provider";
import type { Competition } from "@/lib/types";
import { assessEligibility, formatCompetitionFee, formatDate } from "@/lib/eligibility";
import { EmptyState, PageHeading } from "@/components/ui";
import { Icon } from "@/components/icons";

export default function ComparePage() {
  const { compareIds, toggleCompare, profile, competitions, catalogMode, hydrated } = useApp();
  const router = useRouter();
  // The root layout can persist across client navigation. Refresh the catalog
  // on entering Compare, without a separate API or polling loop.
  const refreshed = useRef(false);
  useEffect(() => {
    if (refreshed.current) return;
    refreshed.current = true;
    router.refresh();
  }, [router]);
  const selected = compareIds.map((id) => competitions.find((item) => item.id === id)).filter((item): item is Competition => Boolean(item));
  const rows = [
    { label: "Pemeriksaan persyaratan", get: (item: Competition) => { const result = assessEligibility(item, profile); return result.state === "eligible" ? "Sesuai profil" : result.state === "not-eligible" ? "Belum sesuai" : result.state === "incomplete" ? "Profil belum lengkap" : "Perlu pemeriksaan"; } },
    { label: "Bidang", get: (item: Competition) => item.category },
    { label: "Jenjang pendidikan", get: (item: Competition) => item.requirements.some(r=>r.field==="educationLevel"&&r.rule==="levels"&&hasUnrepresentedD4(item.level,r.evidence.excerpt||""))?"Perlu koreksi redaksi":item.level.join(", ")||"Belum diketahui" },
    { label: "Jenis peserta", get: (item: Competition) => item.participation },
    { label: "Jumlah anggota tim", get: (item: Competition) => formatTeam(item) },
    { label: "Biaya pendaftaran", get: (item: Competition) => formatCompetitionFee(item) },
    ...(selected.some(item=>item.feeNote?.trim())?[{label:"Catatan biaya",get:(item:Competition)=>item.feeNote||"Tidak ada catatan"}]:[]),
    { label: "Format pelaksanaan", get: (item: Competition) => item.mode },
    { label: "Lokasi", get: (item: Competition) => item.location },
    { label: "Batas pendaftaran", get: (item: Competition) => formatDate(item.deadline) },
    { label: "Tema", get: (item: Competition) => item.theme },
  ];

  return <div className="page-stack page-compact compare-page"><PageHeading title="Bandingkan" description="Bandingkan persyaratan, biaya, dan tenggat."/>
    {!hydrated ? <p role="status" className="small-muted">Memuat pilihan...</p> : catalogMode === "unavailable" ? <p role="status" className="small-muted">Katalog belum dapat dimuat. Pilihanmu tetap tersimpan. Coba muat ulang halaman.</p> : selected.length === 0 ? <EmptyState icon="layers" title="Belum ada lomba yang dipilih" description="Pilih maksimal tiga lomba melalui kartu atau halaman detail." action={<Link href="/explore" className="button button-primary button-sm">Cari Lomba <Icon name="chevronRight" size={14}/></Link>}/> : <>
      <div className="compare-toolbar"><div><strong>{selected.length} dari 3 lomba dipilih</strong>{catalogMode === "demo" && <span>Data contoh</span>}</div>{selected.length < 3 && <Link href="/explore" className="button button-secondary button-sm">Tambah pilihan <Icon name="plus" size={14}/></Link>}</div>
      {selected.length === 3 && <p className="compare-scroll-hint">Geser tabel untuk melihat semua lomba.</p>}
      <div className="compare-table-wrap panel" role="region" aria-label="Tabel perbandingan lomba" tabIndex={0}><table className="compare-table" data-count={selected.length} role="table" aria-label="Perbandingan lomba" style={{ "--compare-columns": selected.length } as CSSProperties}><thead role="rowgroup"><tr role="row"><th className="compare-label-column" scope="col" role="columnheader">Aspek perbandingan</th>{selected.map((item) => <th key={item.id} scope="col" role="columnheader"><div className="compare-column-head"><div className="eyebrow">{item.category}</div><Link href={`/opportunities/${item.slug}`}><strong>{item.title}</strong></Link><button aria-label={`Hapus ${item.title} dari perbandingan`} onClick={() => toggleCompare(item.id)}><Icon name="close" size={13}/> Hapus</button></div></th>)}</tr></thead><tbody role="rowgroup">{rows.map((row, index) => <tr key={row.label} role="row"><th scope="row" role="rowheader">{row.label}</th>{selected.map((item) => <td role="cell" key={`${item.id}-${row.label}`} className={index === 0 ? "compare-highlight" : ""}>{row.get(item)}</td>)}</tr>)}</tbody></table></div>
      
    </>}
  </div>;
}
