import type { buildRecap } from "./recap";

type Recap = ReturnType<typeof buildRecap>;
type Snapshot = Record<string, unknown>;
export type RecapFormat = "json" | "print";
export function recapFormat(value: string | null): RecapFormat | null {
  return value === null || value === "json" ? "json" : value === "print" ? "print" : null;
}
const esc = (value: string) => value.replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
const text = (v:unknown):string => Array.isArray(v) ? v.map(text).join(", ") : typeof v === "string" && v.trim() ? v : typeof v === "number" ? String(v) : "Belum tercatat";
const date = (v:unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v.split("-").reverse().join("/") : text(v);
const statusLabels:Record<string,string>={draft:"Draf",published:"Terbit",withdrawn:"Ditarik",expired:"Tenggat lewat"};
const fieldStatus = (f:Recap["taxonomy"]["fields"][number]) => f.archived ? "Arsip" : f.registered ? "Terdaftar" : "Belum terdaftar";
const table=(headers:string[],rows:string[][],widths:number[])=>`<table><colgroup>${widths.map(w=>`<col style="width:${w}%">`).join("")}</colgroup><thead><tr>${headers.map(h=>`<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.length ? rows.map(row=>`<tr>${row.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("") : `<tr><td colspan="${headers.length}">Belum ada data.</td></tr>`}</tbody></table>`;
const cell=(v:unknown)=>esc(text(v));
const joined=(v:unknown[])=>v.filter(x=>x!==undefined&&x!==null&&x!=="").map(text).join("; ");
const list=(v:string[])=>v.length?esc(v.join("; ")):"Tidak ada";
const fee=(s:Snapshot)=>joined([s.feeStatus,typeof s.feeAmount==="number"&&s.feeAmount>0?`${text(s.currency)} ${s.feeAmount.toLocaleString("id-ID")}`:undefined,s.feeUnit,s.feeNote]);
function opportunityColumns(s:Snapshot) {
  return [joined([s.title,s.edition]),text(s.organizer),joined([s.category,s.discipline]),joined([date(s.deadline),s.deadlineTime,s.timezone]),joined([s.participation,s.level,s.mode,fee(s)])];
}
function storyColumns(s:Snapshot) {return [text(s.title??s.cardTitle),text(s.competition),text(s.category),joined([s.level,s.year]),joined([s.participants,s.campus,s.achievement])];}
export function renderRecapPrint(recap:Recap):string {
  const opportunity=recap.kind==="opportunities";
  const title=`Rekap Editorial ${opportunity?"Cari Lomba":"Kisah Juara"}`;
  const s=recap.summary;
  const rows=recap.entries.map(e=>{
    const project=opportunity?opportunityColumns:storyColumns;
    const draft=project(e.draft),live=e.live?project(e.live):null;
    // Same values need no repeated version labels; changed values are explicitly separate.
    const values=draft.map((v,i)=>live&&v!==live[i]?`<strong>Versi terbit:</strong> ${esc(live[i]||"Belum tercatat")}<br><strong>Draf:</strong> ${esc(v||"Belum tercatat")}`:esc(v||"Belum tercatat"));
    return [...values,`${esc(statusLabels[e.status]??e.status)}${e.status==="published"&&!e.publicActive?"<br>Belum aktif publik":""}`];
  });
  const fields=recap.taxonomy.fields.map(f=>[cell(f.label),list(f.aliases),list(f.previousNames),cell(fieldStatus(f)),cell(f.records),cell(f.activeRecords)]);
  const organizers=(recap.organizers??[]).map(o=>[cell(o.name),cell(o.records),cell(o.activeRecords)]);
  const counts=[["Seluruh berkas",s.totalRecords],["Terbit",s.published],["Draf",s.draft],["Ditarik",s.withdrawn],...(opportunity?[["Tenggat lewat",s.expired]]:[]),["Aktif publik",s.activePublicRecords],["Bidang tercatat",s.fieldCount],["Bidang terdaftar",s.registeredFieldCount],...(opportunity?[["Penyelenggara tercatat",s.organizerCount]]:[])];
  const countRows=Array.from({length:Math.ceil(counts.length/3)},(_,i)=>Array.from({length:3},(_,j)=>counts[i*3+j]?.map(cell)??["",""]).flat());
  const notes=["Satu baris mewakili satu berkas editorial. Perbedaan informasi terbit dan draf diberi label pada sel terkait. Tanggal pendaftaran ditulis lengkap (DD/MM/YYYY).", "Rekap internal, bukan sumber resmi atau jaminan verifikasi. Detail sumber, tautan, dan atribut tambahan tersedia dalam rekap JSON.", ...recap.warnings];
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} - ${esc(recap.calendarDayWib)}</title><style>
@page{size:A4 landscape;margin:16mm 15mm}*{box-sizing:border-box}body{font-family:"Times New Roman",Times,serif;font-size:12pt;line-height:1.35;color:#202820;background:#edf0eb;margin:0}main{max-width:297mm;margin:20px auto;padding:16mm 15mm;background:white}h1{font-size:23pt;line-height:1.15;margin:0 0 6pt}h2{font-size:16pt;margin:20pt 0 7pt;break-after:avoid;page-break-after:avoid}p{margin:5pt 0 9pt}header{border-bottom:2px solid #34483a;padding-bottom:9pt;margin-bottom:12pt}table{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 12pt;font-size:12pt}thead{display:table-header-group}th,td{border:0.7pt solid #a8b4a6;padding:6pt 7pt;text-align:left;vertical-align:top;overflow-wrap:anywhere;word-break:normal}th{background:#e5ebe2;color:#29382f;font-weight:bold}tr{break-inside:avoid;page-break-inside:avoid}tbody tr:nth-child(even){background:#f6f7f4}.notes{margin:7pt 0;padding-left:18pt}.notes li{margin-bottom:5pt}.scroll{overflow-x:auto}.toolbar{max-width:297mm;margin:14px auto;padding:10px 16px;display:flex;gap:14px;align-items:center;flex-wrap:wrap}.toolbar button{font:inherit;font-weight:bold;padding:8px 14px;border:1px solid #34483a;border-radius:5px;background:#34483a;color:white;cursor:pointer}.toolbar p{margin:0}button:focus-visible{outline:3px solid #809a72;outline-offset:3px}@media(max-width:760px){main{margin:0;padding:16px}.scroll table{min-width:850px}.summary table{min-width:0}}@media print{body{background:white}main{margin:0;padding:0;max-width:none}.toolbar{display:none}.scroll{overflow:visible}.scroll table{min-width:0}th,td{-webkit-print-color-adjust:exact;print-color-adjust:exact}h2{break-after:avoid}tr{break-inside:avoid}}
</style></head><body><div class="toolbar"><button id="print" type="button">Cetak / Simpan PDF</button><p>Pilih Simpan sebagai PDF, kertas A4 lanskap, skala 100%, dan nonaktifkan header/footer browser.</p></div><main><header><h1>${esc(title)}</h1><p>Jejakarsa | ${esc(date(recap.calendarDayWib))} (WIB) | Dokumen internal redaksi</p></header><section class="summary"><h2>Ringkasan</h2>${table(["Keterangan","Jumlah","Keterangan","Jumlah","Keterangan","Jumlah"],countRows,[24,9,24,9,25,9])}<p>${esc(recap.scope)}</p></section><section><h2>${opportunity?"Daftar lomba":"Daftar kisah"}</h2><div class="scroll">${table(opportunity?["Judul dan edisi","Penyelenggara","Bidang","Tenggat pendaftaran","Peserta, format, biaya","Status"]:["Judul","Kompetisi","Bidang","Tingkat dan tahun","Peserta dan pencapaian publik","Status"],rows,[24,20,14,13,21,8])}</div></section><section><h2>Daftar bidang</h2>${!recap.taxonomy.available?"<p>Daftar resmi admin belum dapat dimuat; nama dari berkas digunakan sementara.</p>":""}<div class="scroll">${table(["Bidang","Padanan","Nama sebelumnya","Status","Berkas","Aktif"],fields,[23,23,23,15,8,8])}</div><p>Jumlah per bidang dapat mencakup lebih dari satu bidang pada satu berkas apabila draf dan terbit berbeda.</p></section>${opportunity?`<section><h2>Daftar penyelenggara</h2><div class="scroll">${table(["Penyelenggara","Berkas","Aktif"],organizers,[70,15,15])}</div><p>Jumlah per penyelenggara dapat mencakup versi draf dan terbit yang berbeda pada satu berkas.</p></section>`:""}<section><h2>Catatan penggunaan</h2><ul class="notes">${notes.map(n=>`<li>${esc(n)}</li>`).join("")}</ul></section></main><script>document.getElementById("print").addEventListener("click",()=>window.print());</script></body></html>`;
}
