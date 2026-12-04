/** Safe draft-only bridge for structured suggestions from a browser AI extension.
 * No API connection or automatic verification is involved.
 */
import type { OpportunityDraft, OpportunityRule, SourceEntry } from "./opportunity-model";
import {resolveFilter,emptyRegistry,type FieldRegistry} from "./fields";
import {sameSource,sameRule,reviewContextUnchanged} from "./opportunity-review";
import { validateOpportunity } from "./opportunity-validate";

function object(input:unknown):Record<string,unknown> {
  if (!input || typeof input!=="object" || Array.isArray(input)) throw new Error("Paket impor harus berupa objek JSON.");
  return input as Record<string,unknown>;
}
function rows(input:unknown,label:string):Record<string,unknown>[] {
  if (!Array.isArray(input)) throw new Error(`${label} harus berupa daftar (array JSON).`);
  return input.map(object);
}
const plainFields: (keyof OpportunityDraft)[] = [
  "title","edition","organizer","submitter","category","discipline","summary","description","theme","prize",
  "scope","level","eligibilityIndonesia","institutionRules","regionRules","participation","minTeamSize","maxTeamSize",
  "feeStatus","feeAmount","currency","feeUnit","feeNote","mode","location","deadline","deadlineTime","timezone",
  "submissionDeadline","registrationUrl","guideUrl","posterUrl","verificationNote",
];
export function importOpportunityProposal(input:string,current:OpportunityDraft,registry:FieldRegistry=emptyRegistry()):OpportunityDraft {
  if (input.length>120000) throw new Error("Usulan AI terlalu panjang; maksimal 120.000 karakter.");
  let parsed:unknown;
  try {parsed=JSON.parse(input);}catch {throw new Error("Format JSON belum benar. Periksa koma dan tanda kutip.");}
  const raw=object(parsed);
  const next:Record<string,unknown>={...current};
  const has=(k:string)=>Object.prototype.hasOwnProperty.call(raw,k);
  for (const key of plainFields) if (has(key)) next[key]=raw[key];
  for(const kind of ["feeStatus","participation","mode"] as const) if(has(kind)) next[kind]=resolveFilter(registry,kind,raw[kind]);
  // Do not silently reuse zero from a formerly free registration when a new fee is unknown.
  if(has("feeStatus")&&next.feeStatus==="Berbayar"&&current.feeStatus!=="Berbayar"&&!has("feeAmount"))next.feeAmount=null;
  if(next.participation==="Individu"&&has("participation")&&current.participation!=="Individu"){
    if(!has("minTeamSize"))next.minTeamSize=null;
    if(!has("maxTeamSize"))next.maxTeamSize=null;
  }
  const alias=new Map<string,string>();
  let sources=current.sources;
  if (has("sources")) {
    const used=new Set<string>();
    const identityChanged=["title","edition","organizer"].some(k=>has(k)&&next[k]!==current[k as keyof OpportunityDraft]);
    sources=rows(raw.sources,"sources").map((s,i)=>{
      const candidate={id:"",title:s.title??"",url:s.url??"",kind:s.kind??"Pengumuman resmi",checkedAt:"",note:s.note??""} as SourceEntry;
      const prior=current.sources.filter(x=>!used.has(x.id)&&sameSource(x,candidate));
      const old=prior.length===1?prior[0]:undefined;
      const id=old?.id||crypto.randomUUID();used.add(id);
      if(typeof s.id==="string"){
        if(alias.has(s.id))throw new Error("ID sumber dalam JSON berulang.");
        alias.set(s.id,id);
      }
      if(alias.has(String(i))&&alias.get(String(i))!==id)throw new Error("ID sumber bertabrakan dengan indeks.");
      alias.set(String(i),id);
      return {...candidate,id,checkedAt:!identityChanged&&old?old.checkedAt:"",...(!identityChanged&&old?.checkedAt?{}:typeof s.checkedAt==="string"&&s.checkedAt?{proposedCheckedAt:s.checkedAt}:typeof s.proposedCheckedAt==="string"&&s.proposedCheckedAt?{proposedCheckedAt:s.proposedCheckedAt}:{})};
    });
    next.sources=sources;
  }
  // Fill only absent primary links from a unique matching source. Explicit empty values remain empty
  // when there is no unique eligible source; the editor can inspect or override every suggestion.
  for(const [key,kind] of [["registrationUrl","Pendaftaran"],["guideUrl","Panduan"]] as const){
    if(!next[key]&&!has(key)){const candidates=[...new Set(sources.filter(s=>s.kind===kind&&s.url).map(s=>s.url))];if(candidates.length===1)next[key]=candidates[0];}
  }
  const findSource=(v:unknown)=>{
    if(v===undefined||v===null||v==="")return "";
    if(typeof v!=="number"&&typeof v!=="string")throw new Error("Rujukan sumber JSON tidak valid.");
    const key=String(v);
    if(alias.has(key))return alias.get(key)!;
    if(sources.some(s=>s.id===key))return key;
    const matches=sources.filter(s=>typeof s.title==="string"&&s.title.toLowerCase()===key.toLowerCase());
    if(matches.length===1)return matches[0].id;
    throw new Error(`Rujukan sumber “${key}” tidak ditemukan atau tidak unik.`);
  };
  if(!has("requirements")) next.requirements=current.requirements.map(r=>({...r,...(!reviewContextUnchanged(current,next as unknown as OpportunityDraft,r)?{proposedReview:undefined}:{})}));
  if(has("requirements")) next.requirements=rows(raw.requirements,"requirements").map(r=>({
    id:crypto.randomUUID(), label:r.label??"",field:r.field??"submission",value:r.value??"",rule:r.rule??"manual",
    allowedPrograms:Array.isArray(r.allowedPrograms)?r.allowedPrograms.map(x=>{if(typeof x!=="string")throw new Error("Nama prodi harus berupa teks.");return x;}).join("\n"):r.allowedPrograms??"",
    sourceId:findSource(r.sourceId??r.sourceIndex??r.sourceTitle),location:r.location??"",quote:r.quote??"",
    review:"unverified",note:r.note??"",...(typeof (r.proposedReview??r.review)==="string"?{proposedReview:r.proposedReview??r.review}:{}),
  }));
  if(has("preparation")) next.preparation=rows(raw.preparation,"preparation").map(p=>({
    id: typeof p.id==="string" && current.preparation.some(x=>x.id===p.id) ? p.id :
      current.preparation.find(x=>x.title===p.title)?.id || crypto.randomUUID(),
    title:p.title??"",detail:p.detail??"",mandatory:p.mandatory??false,
    sourceId:findSource(p.sourceId??p.sourceIndex??p.sourceTitle),
  }));
  if(has("stages")) next.stages=rows(raw.stages,"stages").map(x=>({
    id:crypto.randomUUID(),title:x.title??"",date:x.date??"",mode:resolveFilter(registry,"mode",x.mode),location:x.location??"",
  }));
  // Validate untrusted data before comparing it with a previously checked draft.
  // AI-provided review and checkedAt values never grant trust.
  next.requirements=(next.requirements as OpportunityRule[]).map(r=>({...r,review:"unverified"}));
  const result=validateOpportunity(next);
  const used=new Set<string>();
  result.requirements=result.requirements.map(r=>{
    const candidates=current.requirements.filter(old=>!used.has(old.id)&&sameRule(old,r));
    const old=candidates.length===1?candidates[0]:undefined;
    if(!old)return r;
    used.add(old.id);
    const unchanged=reviewContextUnchanged(current,result,old);
    if(unchanged&&old.review!=="unverified"&&r.proposedReview===old.review){const {proposedReview:_,...rest}=r;return {...rest,id:old.id,review:old.review};}
    return {...r,id:old.id,review:unchanged?old.review:"unverified"};
  });
  return validateOpportunity(result);
}
