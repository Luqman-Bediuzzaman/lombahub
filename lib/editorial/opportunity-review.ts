import type {OpportunityDraft,OpportunityRule,SourceEntry} from "./opportunity-model";
const keys:Record<OpportunityRule["field"],(keyof OpportunityDraft)[]>={
  educationLevel:["level"],studyProgram:[],teamSize:["participation","minTeamSize","maxTeamSize","institutionRules"],
  fee:["feeStatus","feeAmount","currency","feeUnit","feeNote"],region:["institutionRules","regionRules","scope","eligibilityIndonesia","location","mode"],submission:["submissionDeadline"],
};
const common:(keyof OpportunityDraft)[]=["title","edition","organizer"];
const eq=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export function sameSource(a:SourceEntry,b:SourceEntry) {return a.title===b.title && a.url===b.url && a.kind===b.kind;}
export function sameRule(a:OpportunityRule,b:OpportunityRule) {
  return (["label","field","value","rule","allowedPrograms","sourceId","location","quote","note"] as const).every(k=>a[k]===b[k]);
}
export function reviewContextUnchanged(a:OpportunityDraft,b:OpportunityDraft,r:OpportunityRule) {
  if([...common,...keys[r.field]].some(k=>!eq(a[k],b[k]))) return false;
  const old=a.sources.find(s=>s.id===r.sourceId),next=b.sources.find(s=>s.id===r.sourceId);
  return !!old&&!!next&&sameSource(old,next)&&old.checkedAt===next.checkedAt;
}
