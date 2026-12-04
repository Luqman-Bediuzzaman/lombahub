import type {OpportunityDraft} from './opportunity-model';
import {reviewedEvidence} from './opportunity-model';
import {isPlaceholderSource} from '../opportunity-evidence';
export function proposalCounts(d:OpportunityDraft,today:string){return {sources:d.sources.filter(s=>s.proposedCheckedAt&&s.proposedCheckedAt<=today&&!s.checkedAt&&s.title&&s.url&&!isPlaceholderSource(s.url)&&s.kind!=='Lainnya').length,rules:d.requirements.filter(r=>r.proposedReview==='verified'&&r.review==='unverified').length,conflicts:d.requirements.filter(r=>r.proposedReview==='ambiguous').length};}
export function approveReviewProposals(d:OpportunityDraft,today:string):OpportunityDraft{
 const sources=d.sources.map(s=>s.proposedCheckedAt&&s.proposedCheckedAt<=today&&s.title&&s.url&&!isPlaceholderSource(s.url)&&s.kind!=='Lainnya'?{...s,checkedAt:s.checkedAt||s.proposedCheckedAt,proposedCheckedAt:undefined}:s);
 const next={...d,sources};
 const requirements=d.requirements.map(r=>{if(r.proposedReview==='ambiguous')return {...r,review:'ambiguous' as const,proposedReview:undefined};if(r.proposedReview==='unverified')return {...r,review:'unverified' as const,proposedReview:undefined};if(r.proposedReview!=='verified')return r;const candidate={...r,review:'verified' as const};if((r.rule==='programs'&&!r.allowedPrograms.trim())||reviewedEvidence(candidate,next).status!=='verified')return r;return {...candidate,proposedReview:undefined};});
 return {...next,requirements};
}
export function fillUniqueLinks(d:OpportunityDraft):OpportunityDraft{const out={...d};for(const [key,kind] of [['registrationUrl','Pendaftaran'],['guideUrl','Panduan']] as const){const candidates=[...new Set(d.sources.filter(s=>s.kind===kind&&s.url&&!isPlaceholderSource(s.url)).map(s=>s.url))];if(!out[key]&&candidates.length===1)out[key]=candidates[0];}return out;}
