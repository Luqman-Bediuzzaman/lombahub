export const MIN_ACTIVE=120_000, FALLBACK_ACTIVE=300_000, IDLE=120_000, SESSION_IDLE=30*60_000, COOLDOWN=24*60*60_000;
export const MAX_OFFERS=2;
export const STORAGE_KEY='jejakarsa.feedback.browser.v1';
export const SESSION_KEY='jejakarsa.feedback.session.v1';
export const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const publicPath=(p:string)=>p==='/'||/^\/(explore|workspace|compare|profile|about|kisah-juara|opportunities|playbook|bagikan-prestasi)(\/|$)/.test(p);
export const safePath=(p:string)=>['/','/explore','/workspace','/compare','/about','/kisah-juara','/playbook'].includes(p)||/^\/(opportunities|kisah-juara|playbook)\/[^/]+$/.test(p);
export type Campaign={id:string;title:string;question_version:number;active:boolean;created_at:string;form_config?:import('./form-config').FormConfig|null;locked?:boolean};
export type Participation={id:string;campaign_id:string;state:'offered'|'later'|'declined'|'submitted';offers:number;last_offer_at:string|null;updated_at:string;submitted_at:string|null;answers:import('./questions').Answers|null;source:'invite'|'manual'|null};
export type Operation='status'|'offer'|'later'|'decline'|'submit';
export type Result={outcome:'eligible'|'offered'|'wait'|'declined'|'submitted'|'inactive'|'limit'|'later'};
export function eligibleTime(ms:number,engaged:boolean){return ms>=FALLBACK_ACTIVE||(engaged&&ms>=MIN_ACTIVE);}
export function terminal(state:unknown){return state==='submitted'||state==='declined';}
export function storageState(raw:string|null):{state:'submitted'|'declined'|'later'|'offered';until:number}|null {try{const x=JSON.parse(raw??'null');return x&&['submitted','declined','later','offered'].includes(x.state)&&Number.isFinite(x.until)?x:null;}catch{return null;}}
export function canOffer(row:Participation|undefined,now:number){return !row||(!terminal(row.state)&&row.offers<MAX_OFFERS&&now-Date.parse(row.updated_at)>=COOLDOWN);}
