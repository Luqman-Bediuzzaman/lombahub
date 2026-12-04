import type { Competition, Requirement } from "./types";
import { isCoverageGap, isPlaceholderSource, hasUnrepresentedD4 } from "./opportunity-evidence";

export const briefTextKey = (s?: string) => (s??"").normalize("NFC").trim().replace(/\s+/g," ").replace(/[.;]+$/,"").toLowerCase();
export const briefUrl = (value?: string): string => {
  const s=value?.trim()??"";
  return /^https?:\/\//i.test(s)&&!isPlaceholderSource(s)?s:"";
};
export function briefPoster(value?:string):string {
  const s=value?.trim()??"";
  return /^https?:\/\//i.test(s)||/^\/api\/poster-lomba\/[\w-]+(?:\?[^\s]*)?$/.test(s)||/^\/(?!\/)[^\s\\]+\.(?:png|jpe?g|webp|gif)(?:\?[^\s]*)?$/i.test(s)?s:"";
}
export function briefReview(c:Competition) {
  const levelIssue=c.requirements.some(r=>r.field==="educationLevel"&&r.rule==="levels"&&hasUnrepresentedD4(c.level,r.evidence.excerpt||""));
  const sourceIssue=isPlaceholderSource(c.sourceUrl)||c.requirements.some(r=>isPlaceholderSource(r.evidence.sourceUrl));
  const verified=c.verificationStatus==="verified"&&!sourceIssue&&!levelIssue;
  return {verified,levelIssue,label:c.verificationStatus==="sample"?"Data contoh":verified?"Sumber diperiksa":"Perlu pemeriksaan"};
}
/** Only suppress literal duplicates; never guess that two different restrictions mean the same thing. */
export function participantSupplement(c:Competition, rules:Requirement[]=c.requirements) {
  const seen=new Set(rules.filter(r=>!isCoverageGap(r)&&r.rule!=="unknown").map(r=>briefTextKey(r.value)).filter(Boolean));
  const rows:{label:string;value:string}[]=[];
  for(const [label,value] of [["Asal institusi",c.institutionRules],["Wilayah peserta",c.regionRules]] as const){
    if(!value?.trim()||seen.has(briefTextKey(value)))continue;
    seen.add(briefTextKey(value));rows.push({label,value:value.trim()});
  }
  if(c.eligibilityIndonesia && (c.eligibilityIndonesia!=="Ya"||c.scope==="Internasional")) rows.push({label:"Peserta Indonesia",value:c.eligibilityIndonesia==="Ya"?"Dapat mengikuti":c.eligibilityIndonesia==="Tidak"?"Tidak dapat mengikuti":"Belum dipastikan"});
  return rows;
}
export function briefMissingFields(c:Competition){
  return [...new Set(c.requirements.filter(isCoverageGap).map(r=>({educationLevel:"jenjang",studyProgram:"program studi",teamSize:"jumlah anggota",fee:"biaya",region:"asal institusi/wilayah",submission:"pengumpulan"}[r.field])))];
}
/** Non-blocking editorial diagnostics. They do not modify a draft or infer facts. */
export function briefEditorialNotes(c:Competition){
  const notes:string[]=[];
  if(c.description.trim().length>650)notes.push("Tentang lomba cukup panjang. Periksa apakah ada prosedur atau jadwal yang lebih tepat di Tersimpan atau panduan.");
  if(c.summary.trim()&&briefTextKey(c.summary)===briefTextKey(c.description))notes.push("Ringkasan kartu dan Tentang lomba identik. Cukup pertahankan bila memang tidak ada informasi tambahan.");
  if(participantSupplement(c).some(r=>r.label!=="Peserta Indonesia")&&c.requirements.some(r=>!isCoverageGap(r)&&["region","teamSize"].includes(r.field)))notes.push("Periksa tumpang tindih asal institusi/wilayah dengan butir persyaratan. Gunakan redaksi yang sama untuk fakta yang sama; jangan hapus pengecualian.");
  if(c.submissionDeadline&&c.eventStages?.some(s=>s.date===c.submissionDeadline&&/penyisihan|final|pengumuman/i.test(s.title)&&!/pengumpulan|unggah|submit/i.test(s.title)))notes.push("Tenggat karya bertepatan dengan tahap lomba. Pastikan ada batas pengumpulan yang nyata, bukan sekadar tanggal pelaksanaan.");
  if(c.checklistItems?.some(s=>s.title.length>80))notes.push("Beberapa judul persiapan panjang. Simpan tindakan singkat pada judul, rincian di kolom keterangan.");
  return notes;
}
