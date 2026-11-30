import type { buildRecap } from "./recap";

type Recap = ReturnType<typeof buildRecap>;
type Snapshot = Record<string, unknown>;
export type RecapFormat = "json" | "print";
export function recapFormat(value: string | null): RecapFormat | null {
  return value === null || value === "json" ? "json" : value === "print" ? "print" : null;
}
const esc = (value: string) => value.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
// Flatten whitespace for print only. Never truncate identifiers or alter the JSON.
const plain = (v:unknown):string => typeof v === "string" ? v.trim().replace(/\s+/g," ") : typeof v === "number" && Number.isFinite(v) ? String(v) : Array.isArray(v) ? v.map(plain).filter(Boolean).join(", ") : "";
const missing = "Belum tercatat";
// A print index cannot let exceptionally long legacy fields consume multiple pages.
// Mark any shortened display explicitly; the original value stays in JSON.
function printText(v:unknown,limit:number):string {
  const value=plain(v);
  if(value.length<=limit)return value;
  const chars=Array.from(value);
  if(chars.length<=limit)return value;
  const prefix=chars.slice(0,limit).join("");
  const lastSpace=prefix.lastIndexOf(" ");
  return (lastSpace>limit*0.75?prefix.slice(0,lastSpace):prefix)+"… [JSON]";
}
const cell = (v:unknown) => esc(plain(v)||missing);
const joined = (...v:unknown[]) => v.map(plain).filter(Boolean).join(" · ");
const date = (v:unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v.split("-").reverse().join("/") : plain(v)||missing;
const statusLabels:Record<string,string> = {draft:"Draf",published:"Terbit",withdrawn:"Ditarik",expired:"Tenggat lewat"};
const fieldStatus = (f:Recap["taxonomy"]["fields"][number]) => f.archived ? "Arsip" : f.registered ? "Terdaftar" : "Belum terdaftar";
const sub = (v:unknown) => plain(v) ? `<span class="sub">${cell(v)}</span>` : "";
const note = (v:string) => `<span class="sub">${esc(v)}</span>`;
function table(headers:string[],rows:string[][],widths:number[],numeric:number[]=[]):string {
  return `<table><colgroup>${widths.map(w=>`<col style="width:${w}%">`).join("")}</colgroup><thead><tr>${headers.map((h,i)=>`<th scope="col"${numeric.includes(i)?' class="number"':''}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.length ? rows.map(row=>`<tr>${row.map((c,i)=>`<td${numeric.includes(i)?' class="number"':''}>${c}</td>`).join("")}</tr>`).join("") : `<tr><td colspan="${headers.length}">Belum ada data.</td></tr>`}</tbody></table>`;
}
function fee(s:Snapshot):string {
  const amount=s.feeAmount;
  const status=plain(s.feeStatus);
  if(status==="Gratis") return "Gratis";
  if(status==="Berbayar") {
    if(typeof amount!=="number"||!Number.isFinite(amount)||amount<=0)return "Berbayar; nominal belum tercatat";
    const unit=plain(s.feeUnit);
    const currency=plain(s.currency);
    return joined(`${currency==="IDR"?"Rp ":currency==="USD"?"USD ":""}${amount.toLocaleString("id-ID",{maximumFractionDigits:2})}`,currency!=="IDR"&&currency!=="USD"?"Mata uang belum spesifik":"",unit&&unit!=="Belum disebutkan"?unit.toLowerCase():"Satuan belum tercatat");
  }
  return "Belum diketahui";
}
function titleLine(s:Snapshot,printing=false):string {
  const title=plain(s.title)||missing;
  const edition=plain(s.edition);
  const visibleTitle=printing?printText(title,280):title;
  return edition&&!title.toLocaleLowerCase("id-ID").includes(edition.toLocaleLowerCase("id-ID"))?`${visibleTitle} (${printing?printText(edition,80):edition})`:visibleTitle;
}
// Compare only fields represented by the PDF; the complete draft/live metadata is in JSON.
function opportunityIndex(s:Snapshot):string[] {
  return [titleLine(s),plain(s.organizer),plain(s.category),plain(s.deadline),plain(s.deadlineTime),plain(s.timezone),plain(s.feeStatus),plain(s.feeAmount),plain(s.currency),plain(s.feeUnit),plain(s.feeNote),plain(s.participation),plain(s.level),plain(s.mode)];
}
function storyIndex(s:Snapshot):string[] {
  return [plain(s.title)||plain(s.cardTitle),plain(s.competition),plain(s.category),plain(s.level),plain(s.year)];
}
function different(a:string[],b:string[]):boolean{return a.some((v,i)=>v!==b[i]);}
function statusCell(e:Recap["entries"][number],changed:boolean):string {
  return cell(statusLabels[e.status]??e.status)+(e.status==="published"&&!e.publicActive?note("Tidak aktif publik"):"")+(changed?note("Draf berbeda"):"");
}
function opportunityRow(e:Recap["entries"][number]):string[] {
  const s=e.live??e.draft;
  const changed=!!e.live&&different(opportunityIndex(e.draft),opportunityIndex(e.live));
  const time=plain(s.deadlineTime),zone=plain(s.timezone);
  return [
    `<strong>${cell(titleLine(s,true))}</strong>${sub(printText(s.organizer,180)) || note("Penyelenggara belum tercatat")}`,
    cell(printText(s.category,120))+sub(printText(joined(s.level,s.participation,s.mode),120)),
    cell(date(s.deadline))+sub(joined(time,zone&&zone!=="Belum disebutkan"?zone:"")),
    cell(fee(s))+(plain(s.feeNote)?" *":""),
    statusCell(e,changed),
  ];
}
function storyRow(e:Recap["entries"][number]):string[] {
  const s=e.live??e.draft;
  const changed=!!e.live&&different(storyIndex(e.draft),storyIndex(e.live));
  const title=plain(s.title)||plain(s.cardTitle)||missing;
  return [`<strong>${cell(printText(title,280))}</strong>${sub(printText(s.competition,180))||note("Kompetisi belum tercatat")}`,
    cell(printText(s.category,120))+sub(printText(joined(s.level,s.year),120)),
    e.live?cell(printText(s.achievement,180))+sub(printText(s.participants,180)):"Tidak ditampilkan pada draf",
    statusCell(e,changed)];
}
export function renderRecapPrint(recap:Recap):string {
  const opportunity=recap.kind==="opportunities";
  const title=`Rekap Editorial ${opportunity?"Cari Lomba":"Kisah Juara"}`;
  const s=recap.summary;
  // Only used or explicitly registered fields in the print index; all aliases remain in JSON.
  const fields=recap.taxonomy.fields.filter(f=>f.records>0||f.registered);
  const rows=recap.entries.map(opportunity?opportunityRow:storyRow);
  const fieldRows=fields.map(f=>[cell(printText(f.label,180)),cell(fieldStatus(f)),cell(f.records),cell(f.activeRecords)]);
  const stats=[`${s.totalRecords} berkas`,`${s.published} terbit`,`${s.draft} draf`,`${s.withdrawn} ditarik`,...(opportunity?[`${s.expired} tenggat lewat`]:[]),`${s.activePublicRecords} aktif publik`];
  const counts=[`${fields.filter(f=>f.records>0).length} bidang digunakan`,`${s.registeredFieldCount} bidang terdaftar`,...(opportunity?[`${s.organizerCount??0} penyelenggara`]:[])];
  const warnings=[...(!recap.taxonomy.available?["Daftar bidang admin tidak dapat dimuat. Nama bidang berasal dari data berkas; padanan tidak dapat dipastikan."]:[]),...(recap.warnings.some(w=>w.startsWith("Mode katalog live"))?["Mode katalog live belum aktif."]:[])];
  const index=table(opportunity?["Lomba dan penyelenggara","Bidang dan peserta","Tenggat daftar","Biaya daftar","Status"]:["Kisah dan kompetisi","Bidang, tingkat, tahun","Pencapaian dan peserta publik","Status"],rows,opportunity?[40,19,15,16,10]:[43,20,25,12]);
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} - ${esc(recap.calendarDayWib)}</title><style>
@page{size:A4 landscape;margin:12mm 13mm}
*{box-sizing:border-box}
html,body{margin:0;padding:0;font-family:"Times New Roman",Times,serif;font-size:12pt;line-height:1.2;color:#222}
main{font:inherit}
h1{font-size:20pt;line-height:1.12;margin:0 0 4pt;color:#29382f}
h2{font-size:15pt;line-height:1.15;margin:12pt 0 5pt;break-after:avoid;page-break-after:avoid}
p{margin:0 0 5pt}
header{border-bottom:1pt solid #536849;padding-bottom:5pt;margin-bottom:7pt;break-inside:avoid}
.summary{margin:0 0 5pt;break-inside:avoid}
.notice{border-left:2pt solid #536849;padding-left:6pt}
table{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 6pt;font-size:12pt;line-height:1.2}
thead{display:table-header-group;break-inside:avoid;page-break-inside:avoid}
th,td{border:.5pt solid #a5afa1;padding:3.5pt 5pt;text-align:left;vertical-align:top;white-space:normal;overflow-wrap:anywhere;word-break:break-word}
th{background:#e6ebe2;color:#26362a;font-weight:bold}
tr{break-inside:avoid;page-break-inside:avoid}
.sub{display:block;margin-top:2pt;color:#444;font-size:12pt}
.number{text-align:right}
@media screen{body{background:#edf0eb}.toolbar{max-width:297mm;margin:12px auto;padding:0 16px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}.toolbar p{margin:0}.toolbar button{font:inherit;font-weight:bold;padding:8px 14px;border:1px solid #34483a;border-radius:5px;background:#34483a;color:white;cursor:pointer}button:focus-visible{outline:3px solid #809a72;outline-offset:3px}main{width:100%;max-width:297mm;margin:12px auto;padding:12mm 13mm;background:white}.table-wrap{overflow-x:auto}.table-wrap table{min-width:720px}}
@media screen and (max-width:760px){main{padding:16px;margin:0}}
@media print{html,body,main{width:auto;max-width:none;min-width:0;margin:0;padding:0;background:white;overflow:visible;display:block} .toolbar{display:none!important} .table-wrap{overflow:visible;width:auto;max-width:none;min-width:0;display:block} .table-wrap table{width:100%;min-width:0;max-width:none}th,td{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body><div class="toolbar"><button id="print" type="button">Cetak / Simpan PDF</button><p>Pilih A4, lanskap, margin Default (mengikuti CSS), skala 100% dan nonaktifkan header/footer browser. Periksa pratinjau sebelum menyimpan.</p></div><main><header><h1>${esc(title)}</h1><p>Jejakarsa · ${esc(date(recap.calendarDayWib))} WIB · Dokumen internal redaksi</p></header><div class="summary"><p><strong>${esc(stats.join(" · "))}</strong></p><p>${esc(counts.join(" · "))}</p></div><p>Indeks seluruh berkas redaksi, tanpa data demo. Baris memakai versi terbit jika tersedia; jika tidak, memakai draf tersimpan. ${opportunity?"Tanda * berarti ada catatan biaya di JSON (termasuk kemungkinan biaya lanjutan). ":""}Draf berbeda, padanan, dan teks yang ditandai [JSON] dapat diperiksa dalam rekap JSON.</p>${warnings.map(w=>`<p class="notice">${esc(w)}</p>`).join("")}<h2>${opportunity?"Daftar lomba":"Daftar kisah"}</h2><div class="table-wrap">${index}</div><h2>Daftar bidang</h2><p>Jumlah per bidang mencakup draf dan terbit; total dapat melebihi jumlah berkas. Rekap bukan sumber resmi. Berkas yang dihapus permanen tidak tercakup.</p><div class="table-wrap">${table(["Bidang","Status","Berkas","Aktif publik"],fieldRows,[57,23,10,10],[2,3])}</div></main><script>document.getElementById("print").addEventListener("click",()=>window.print());</script></body></html>`;
}
