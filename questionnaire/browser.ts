import {STORAGE_KEY,uuid,storageState,SESSION_KEY,SESSION_IDLE,IDLE} from './policy';
export type BrowserIdentity={id:string;persistent:boolean};
let ephemeral:string|undefined;
// getRandomValues also works on many HTTP LAN origins; do not fall back to Math.random.
function newId(){if(typeof crypto.randomUUID==='function')return crypto.randomUUID();const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const h=Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;}

function getOrCreate():BrowserIdentity {
 try{let id=localStorage.getItem(STORAGE_KEY);if(!id||!uuid.test(id)){id=newId();localStorage.setItem(STORAGE_KEY,id);}const actual=localStorage.getItem(STORAGE_KEY);if(actual&&uuid.test(actual))return {id:actual,persistent:true};}catch{/* browser storage disabled */}
 ephemeral??=newId();return {id:ephemeral,persistent:false};
}
export async function identity():Promise<BrowserIdentity>{try{if(navigator.locks)return await navigator.locks.request('jejakarsa-feedback-identity-v1',getOrCreate);}catch{/* fallback */}return getOrCreate();}
export async function identityIfAllowed(allowed:()=>boolean):Promise<BrowserIdentity|null>{const create=()=>allowed()?getOrCreate():null;try{if(navigator.locks)return await navigator.locks.request('jejakarsa-feedback-identity-v1',create);}catch{/* fallback */}return create();}
export const campaignKey=(id:string)=>'jejakarsa.feedback.campaign.v1.'+id;
export function readState(id:string){try{return storageState(localStorage.getItem(campaignKey(id)));}catch{return null;}}
export function remember(id:string,state:'submitted'|'declined'|'later'|'offered',until:number){try{const old=readState(id);if(old?.state==='submitted'&&state!=='submitted')return;if(old?.state==='declined'&&state!=='submitted'&&state!=='declined')return;localStorage.setItem(campaignKey(id),JSON.stringify({state,until}));}catch{/* server remains authoritative */}}
export type Clock={visible:number;active:number;last:number;interaction:number;engaged:boolean;attempted:boolean;attemptedId?:string;path:string};
export function loadClock(now:number,path:string):Clock {const blank={visible:0,active:0,last:now,interaction:now,engaged:false,attempted:false,path};try{const s=JSON.parse(sessionStorage.getItem(SESSION_KEY)??'null');if(!s||!Number.isFinite(s.active)||s.active<0||s.active>SESSION_IDLE||!Number.isFinite(s.last)||!Number.isFinite(s.interaction)||s.last>now||s.interaction>now||now-s.interaction>=SESSION_IDLE)return blank;return {...blank,visible:typeof s.visible==='number'&&Number.isFinite(s.visible)?Math.max(0,Math.min(SESSION_IDLE,s.visible)):0,active:s.active,interaction:s.interaction,engaged:s.engaged===true||s.path!==path,attempted:s.attempted===true,attemptedId:typeof s.attemptedId==='string'&&uuid.test(s.attemptedId)?s.attemptedId:undefined};}catch{return blank;}}
export function tickClock(c:Clock,now:number,visible:boolean){if(now<c.last)return {visible:0,active:0,last:now,interaction:now,engaged:false,attempted:false,path:c.path};
 if(now-c.interaction>=SESSION_IDLE)return {...c,last:now,visible:0,active:0,engaged:false,attempted:false,attemptedId:undefined};const elapsed=Math.min(15_000,Math.max(0,now-c.last));return {...c,last:now,visible:Math.min(SESSION_IDLE,c.visible+(visible?elapsed:0)),active:Math.min(SESSION_IDLE,c.active+(visible&&now-c.interaction<=IDLE?elapsed:0))};}
export function saveClock(c:Clock){try{sessionStorage.setItem(SESSION_KEY,JSON.stringify(c));}catch{/* optional */}}
