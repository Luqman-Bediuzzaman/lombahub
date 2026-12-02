export const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const DAY=86400000, RETENTION=30, CAP=30000, BATCH=40, SLOT=15000, SESSION_IDLE=30*60000;
export const pages=['home','catalog','detail','saved','compare','profile','stories','story','guide','about','share'] as const;
export const kinds=['page','search','no_results','filter','profile_saved','saved_add','compare_add','registration','guidebook','eligibility','active'] as const;
export type Page=typeof pages[number]; export type Kind=typeof kinds[number];
export type EventInput={id:string;kind:Kind;page:Page;target?:string;slot?:number};
export type Row={id:string;visitor:string;session:string;kind:Kind;page:Page;target:string;at:number;device:string;source:string};
export type Settings={enabled:boolean;revision:number};
export const devices=['mobile','desktop','tablet','unknown'];
export const sources=['direct_unknown','instagram','whatsapp','search','social','other'];
export const slug=/^[a-z0-9][a-z0-9-]{0,159}$/;
export function pageFor(path:string):{page:Page;target?:string}|null {
 const map:Record<string,Page>={'/':'home','/explore':'catalog','/workspace':'saved','/compare':'compare','/profile':'profile','/kisah-juara':'stories','/playbook':'guide','/about':'about','/bagikan-prestasi':'share'};
 if(Object.prototype.hasOwnProperty.call(map,path))return {page:map[path]};
 const m=/^\/(opportunities|kisah-juara|playbook)\/([^/]+)$/.exec(path);
 if(!m||!slug.test(m[2]))return null;
 return m[1]==='opportunities'?{page:'detail',target:m[2]}:{page:m[1]==='kisah-juara'?'story':'guide'};
}
export function classifySource(ref:string,origin:string){try{const u=new URL(ref);if(u.origin===origin)return 'direct_unknown';const h=u.hostname.toLowerCase();const is=(s:string)=>h===s||h.endsWith('.'+s);if(is('instagram.com'))return 'instagram';if(is('whatsapp.com')||is('wa.me'))return 'whatsapp';if(is('google.com')||is('google.co.id')||is('bing.com')||is('duckduckgo.com'))return 'search';if(['facebook.com','tiktok.com','x.com','twitter.com','linkedin.com'].some(is))return 'social';return 'other';}catch{return 'direct_unknown';}}
export function validBatch(x:unknown,now=Date.now()):{visitor:string;session:string;revision:number;device:string;source:string;events:EventInput[]}{
 if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Invalid batch');const o=x as Record<string,unknown>;
 if(Object.keys(o).some(k=>!['visitor','session','revision','device','source','events'].includes(k))||typeof o.visitor!=='string'||!UUID.test(o.visitor)||typeof o.session!=='string'||!UUID.test(o.session)||typeof o.revision!=='number'||!Number.isSafeInteger(o.revision)||o.revision<0||typeof o.device!=='string'||!devices.includes(o.device)||typeof o.source!=='string'||!sources.includes(o.source)||!Array.isArray(o.events)||o.events.length<1||o.events.length>BATCH)throw Error('Invalid batch');
 const seen=new Set<string>();const events:EventInput[]=o.events.map(e=>{if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).some(k=>!['id','kind','page','target','slot'].includes(k))||typeof e.id!=='string'||!UUID.test(e.id)||seen.has(e.id.toLowerCase())||!kinds.includes(e.kind)||!pages.includes(e.page))throw Error('Invalid event');seen.add(e.id.toLowerCase());
 if(e.target!==undefined&&(e.page!=='detail'||typeof e.target!=='string'||!slug.test(e.target)||!['page','registration','guidebook'].includes(e.kind)))throw Error('Invalid target');
 if(['registration','guidebook'].includes(e.kind)&&(e.page!=='detail'||!e.target))throw Error('Invalid link event');
 if(e.kind==='page'&&e.page==='detail'&&!e.target)throw Error('Missing slug');
 if(['no_results','filter'].includes(e.kind)&&e.page!=='catalog')throw Error('Invalid catalog event');
 if(e.kind==='profile_saved'&&e.page!=='profile')throw Error('Invalid profile event');
 if(e.kind==='active'){if(!Number.isSafeInteger(e.slot)||e.slot%SLOT!==0||e.slot>now+SLOT||e.slot<now-5*60000)throw Error('Invalid slot');}else if(e.slot!==undefined)throw Error('Invalid slot');
 return {id:e.id.toLowerCase(),kind:e.kind,page:e.page,...(e.target?{target:e.target}:{}),...(e.kind==='active'?{slot:e.slot}:{})};});
 return {visitor:o.visitor.toLowerCase(),session:o.session.toLowerCase(),revision:o.revision,device:o.device,source:o.source,events};
}
export const wibDay=(ms:number)=>new Date(ms+7*3600000).toISOString().slice(0,10);
export function rangeStart(days:number,now=Date.now()){return Date.parse(wibDay(now)+'T00:00:00+07:00')-(days-1)*DAY;}
