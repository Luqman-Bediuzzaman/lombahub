import {unresolvedField} from "./fields";
import type { WinnerStory, StoryCategory, StoryAccent } from "../stories";
import type { StoryCredit } from "../story-credits";

export interface Span { text: string; bold?: boolean; italic?: boolean }
export type Block = { kind: "p" | "h2" | "h3" | "quote"; spans: Span[] }
  | { kind: "ol" | "ul"; items: Span[][] }
  | { kind: "highlight"; spans: Span[] }
  | { kind: "divider" }
  | { kind: "table"; rows: Span[][][] }
  | { kind: "photo"; src: string; caption: string };

export interface Draft {
  title: string; cardTitle: string; category: StoryCategory; coverLabel: string;
  accent: StoryAccent; photo: string; caption: string; participants: string;
  participantType: "Tim" | "Individu"; competition: string; achievement: string;
  campus: string; level: string; year: string; body: Block[]; credits: StoryCredit[];
  achievementChecked: boolean; publicationApproved: boolean; featured: boolean;
}
export interface StoryRow {
  id: string; version: number; draft: Draft; live: WinnerStory | null; updated: string;
}
export const emptyDraft = (): Draft => ({
  title:"", cardTitle:"", category:"", coverLabel:"", accent:"moss", photo:"", caption:"",
  participants:"", participantType:"Individu", competition:"", achievement:"", campus:"", level:"",
  year:"", body:[], credits:[], achievementChecked:false, publicationApproved:false, featured:false,
});
export function blockText(b: Block): string {
  if ("spans" in b) return b.spans.map(s=>s.text).join("");
  if ("items" in b) return b.items.map(row=>row.map(s=>s.text).join("")).join(" ");
  if (b.kind === "table") return b.rows.flatMap(row => row.map(cell => cell.map(span => span.text).join(""))).join(" ");
  return b.kind === "photo" ? b.caption : "";
}
export function makeStory(d: Draft, id: string, previous: WinnerStory | null): WinnerStory {
  const text = d.body.map(blockText).join(" ").trim();
  const slugBase = d.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").slice(0,75).replace(/^-|-$/g,"") || "kisah";
  return {
    slug:previous?.slug ?? slugBase+"-"+id, title:d.title, cardTitle:d.cardTitle,
    category:d.category, coverLabel:d.coverLabel || d.cardTitle || d.title, accent:d.accent,
    photo:d.photo ? {src:d.photo,alt:d.caption || "Dokumentasi "+d.participants} : undefined,
    participants:d.participants, participantType:d.participantType, competition:d.competition,
    achievement:d.achievement, campus:d.campus, level:d.level, year:Number(d.year),
    publishedAt:previous?.publishedAt ?? new Date().toISOString().slice(0,10),
    readMinutes:Math.max(1,Math.ceil(text.split(/\s+/).length/200)), featured:d.featured,
    status:"published", publicationApproved:d.publicationApproved, achievementChecked:d.achievementChecked,
    excerpt:text.slice(0,180), subtitle:"", opening:[], sections:[], lessons:[], hindsight:"",
    editorialBody:d.body, credits:d.credits,
  };
}
export function mediaIds(d: Draft) {
  return [d.photo,...d.body.flatMap(b=>b.kind==="photo"?[b.src]:[])].filter(Boolean).map(src=>src.split("/").pop()!);
}
export type StoryEditorSection = "story-cover" | "story-achievement" | "story-body" | "story-credits" | "story-publication";
export type StoryEditorIssue = { message:string; sections:StoryEditorSection[] };
export function publicationIssues(d: Draft):StoryEditorIssue[] {
  const issues:StoryEditorIssue[]=[];
  const add=(message:string,section:StoryEditorSection)=>issues.push({message,sections:[section]});
  if (!d.title.trim() || d.title.trim() === "Kisah tanpa judul") add("Beri judul kisah sebelum menerbitkan.","story-cover");
  if (unresolvedField(d.category)) add("Tentukan bidang kisah sebelum menerbitkan.","story-cover");
  if (!d.participants.trim() || !d.competition.trim() || !d.achievement.trim() || !/^\d{4}$/.test(d.year))
    add("Lengkapi nama peserta atau tim, lomba, pencapaian, dan tahun.","story-achievement");
  const year = Number(d.year);
  const currentYear = new Date().getUTCFullYear();
  if (/^\d{4}$/.test(d.year) && (year < 1900 || year > currentYear)) add("Tahun pencapaian harus masuk akal dan tidak berada di masa depan.","story-achievement");
  if (!d.level.trim()) add("Isi tingkat lomba atau tulis Belum diketahui jika belum dapat dipastikan.","story-achievement");
  if (!d.body.some(b=>b.kind!=="photo" && blockText(b).trim())) add("Tambahkan isi wawancara.","story-body");
  if (d.credits.some(c=>!c.name.trim() || c.profiles?.some(p=>!/^https?:\/\//i.test(p.url)))) add("Lengkapi nama kredit dan tautan akun, atau hapus baris kosong.","story-credits");
  if (!d.achievementChecked || !d.publicationApproved) add("Periksa pencapaian dan catat izin publikasi terlebih dahulu.","story-publication");
  return issues;
}
// The server still rejects publication using the first existing validation message.
export function publicationIssue(d: Draft) {
  return publicationIssues(d)[0]?.message ?? "";
}
