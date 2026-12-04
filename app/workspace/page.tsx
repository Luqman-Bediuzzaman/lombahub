"use client";

import { JourneyLink as Link } from "@/motion/JourneyLink";
import { useMemo } from "react";
import { useSessionValue } from "@/components/use-session-value";
import { useApp } from "@/components/app-provider";
import { EmptyState, PageHeading } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ChecklistMilestone } from "@/motion/ChecklistMilestone";
import { checklistCompletionCue } from "@/motion/cues";
import { formatDate } from "@/lib/eligibility";
import { briefUrl } from "@/lib/competition-brief";
import "./workspace-preparation.css";
import type { WorkspaceStatus } from "@/lib/types";

const statusLabels: Record<WorkspaceStatus, string> = { saved: "Disimpan", evaluating: "Dipertimbangkan", preparing: "Dalam persiapan", submitted: "Sudah dikirim", completed: "Selesai" };
const statusOrder: WorkspaceStatus[] = ["saved", "evaluating", "preparing", "submitted", "completed"];

export default function WorkspacePage() {
  const { workspace, updateStatus, toggleChecklist, updateNotes, removeFromWorkspace, hydrated, competitions, catalogMode } = useApp();
  const [filter, setFilter] = useSessionValue<WorkspaceStatus | "all">("/workspace", "filter", "all", ["all", ...statusOrder]);
  const enriched = useMemo(() => workspace.map((entry) => ({ entry, competition: competitions.find((item) => item.id === entry.competitionId) })).filter((item) => item.competition), [workspace, competitions]);
  const visible = enriched.filter(({ entry }) => filter === "all" || entry.status === filter);
  const completedTasks = enriched.reduce((total, item) => total + (item.competition?.checklistItems ?? item.competition?.checklist.map(title=>({id:title,title})) ?? []).filter(step=>item.entry.checklist[step.id]).length, 0);
  const allTasks = enriched.reduce((total, item) => total + (item.competition?.checklistItems?.length ?? item.competition?.checklist.length ?? 0), 0);

  return <div data-jk-journey-ready={hydrated ? "/workspace" : undefined} className="page-stack page-compact workspace-page"><PageHeading title="Tersimpan" action={<Link href="/explore" className="button button-primary button-md"><Icon name="plus" size={15}/> Tambah lomba</Link>}/>
    {!hydrated ? <p className="small-muted" role="status">Memuat lomba tersimpan...</p> : catalogMode === "unavailable" ? <p role="status" className="small-muted">Katalog belum dapat dimuat. Lomba dan catatanmu tetap tersimpan. Coba muat ulang halaman.</p> : <>
    {enriched.length > 0 && <>
      <div className="workspace-overview"><h2>{enriched.length} lomba tersimpan</h2><div className="workspace-progress">{allTasks > 0 ? <><div className="workspace-progress-label"><strong>{completedTasks}/{allTasks}</strong> persiapan selesai</div><progress aria-label="Persiapan selesai" value={completedTasks} max={allTasks}/></> : <span>Belum ada daftar persiapan.</span>}</div></div>
      <div className="workspace-tabs"><button className={filter === "all" ? "active" : ""} aria-pressed={filter === "all"} onClick={() => setFilter("all")}>Semua <span>{enriched.length}</span></button>{statusOrder.map((status) => <button key={status} className={filter === status ? "active" : ""} aria-pressed={filter === status} onClick={() => setFilter(status)}>{statusLabels[status]} <span>{enriched.filter(({entry}) => entry.status === status).length}</span></button>)}</div>
    </>}
    {visible.length === 0 ? <EmptyState icon="bookmark" title={enriched.length === 0 ? "Belum ada lomba yang disimpan" : "Tidak ada lomba pada status ini"} description={enriched.length === 0 ? "Simpan lomba dari katalog atau halaman detail untuk mulai menyiapkan pendaftaran." : "Pilih status lain untuk melihat lomba tersimpan."} action={enriched.length === 0 ? <Link href="/explore" className="button button-primary button-sm">Cari Lomba</Link> : <button type="button" className="button button-secondary button-sm" onClick={() => setFilter("all")}>Lihat semua tersimpan</button>}/> : <div className="workspace-list">{visible.map(({ entry, competition }) => {
      if (!competition) return null;
      const tasks = competition.checklistItems ?? competition.checklist.map(title=>({id:title,title,mandatory:false,detail:"",sourceId:""}));
      const done = tasks.filter(task => entry.checklist[task.id]).length;
      return <article className="workspace-item panel" key={entry.competitionId}><div className="workspace-item-head"><div className="workspace-item-category"><div><div className="eyebrow">{competition.category}</div><Link href={`/opportunities/${competition.slug}`}><h3>{competition.title}</h3></Link><span className="small-muted">Daftar s/d {formatDate(competition.deadline)}</span></div></div><div className="workspace-item-controls"><select aria-label="Ubah status persiapan" value={entry.status} onChange={(e) => updateStatus(entry.competitionId, e.target.value as WorkspaceStatus)}>{statusOrder.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</select><button className="mini-icon-button" onClick={() => removeFromWorkspace(entry.competitionId)} aria-label="Hapus dari daftar tersimpan"><Icon name="trash" size={15}/></button></div></div>
        <div className="workspace-item-body"><div className="workspace-checklist" data-checklist-done={done} data-checklist-total={tasks.length} data-checklist-key={JSON.stringify(tasks.map(task=>task.id))}><div className="workspace-subheading"><strong>Daftar persiapan</strong>{tasks.length > 0 && <span>{done}/{tasks.length} selesai</span>}</div>{tasks.length > 0 ? <><div className="progress-line"><span style={{ width: `${done / tasks.length * 100}%` }}/></div><ChecklistMilestone done={done} total={tasks.length}/><div className="task-grid">{tasks.map((task) => <div className="workspace-task-row" key={task.id}><label className={`task-check ${entry.checklist[task.id] ? "done" : ""}`}><input type="checkbox" checked={Boolean(entry.checklist[task.id])} onChange={(event) => { const root=event.currentTarget.closest(".workspace-checklist"); const checked=event.currentTarget.checked; toggleChecklist(entry.competitionId, task.id); if(checked) checklistCompletionCue(root,done,tasks.length); }}/><span className="custom-check"><Icon name="check" size={11}/></span>{task.title}</label>{(task.detail||task.sourceId||task.mandatory)&&<details className="workspace-task-details"><summary>Rincian <Icon name="chevron" size={13}/></summary>{task.mandatory&&<small>Wajib menurut panduan, sesuai kondisi yang disebutkan.</small>}{task.detail&&<p>{task.detail}</p>}{(()=>{const source=competition.sources?.find(s=>s.id===task.sourceId);const url=briefUrl(source?.url);return source?(url?<a href={url} target="_blank" rel="noopener noreferrer">{source.title} <Icon name="arrowUpRight" size={13}/></a>:<small>{source.title}</small>):null;})()}</details>}</div>)}</div></> : <p className="small-muted">Belum ada langkah persiapan.</p>}</div><div className="workspace-notes"><label htmlFor={`notes-${entry.competitionId}`}>Catatan pribadi</label><textarea id={`notes-${entry.competitionId}`} value={entry.notes} onChange={(e) => updateNotes(entry.competitionId, e.target.value)} placeholder="Tulis catatan..."/></div></div>
      </article>;
    })}</div>}
    {enriched.length > 0 && <p className="workspace-storage-note">Catatan disimpan di browser ini.</p>}
    </>}
  </div>;
}
