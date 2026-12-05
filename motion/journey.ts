import {mark} from "../brand/geometry";
// Presentation-only chapter transition. Navigation is never delayed or intercepted.
export const JOURNEY_EVENT = 'jejakarsa:journey';
export const chapters: Record<string,string> = {'/':'Beranda','/explore':'Cari Lomba','/kisah-juara':'Kisah Juara','/workspace':'Tersimpan','/compare':'Bandingkan','/bagikan-prestasi':'Bagikan Prestasi','/playbook':'Panduan','/profile':'Profil','/about':'Tentang Jejakarsa'};
export const journeyTiming = { cover:150, minimum:1000, reveal:210, watchdog:60000 } as const;
export function journeyTarget(href:string, current:string, origin:string): {path:string; label:string}|null {
  try { const u=new URL(href,origin); const path=u.pathname.replace(/\/$/,'')||'/';
    if(u.origin!==origin || !Object.prototype.hasOwnProperty.call(chapters,path) || path===(current.replace(/\/$/,'')||'/') || current.startsWith('/admin') || u.hash) return null;
    return {path,label:chapters[path]};
  } catch { return null; }
}
export function beginJourney(href:string) {
  if(typeof window==='undefined') return;
  try {const target=journeyTarget(href,window.location.pathname,window.location.origin); if(target) window.dispatchEvent(new CustomEvent(JOURNEY_EVENT,{detail:target}));} catch { /* nonessential */ }
}
export type JourneyClock = { now:()=>number; later:(fn:()=>void,ms:number)=>number; cancel:(id:number)=>void };
export type JourneySurface = { show:(label:string)=>void; reveal:()=>void; hide:()=>void };
export function createJourney(clock:JourneyClock, surface:JourneySurface, enabled:()=>boolean) {
  let target:string|null=null, started=0, generation=0, origin:string|null=null, closing=false, committed=false, ready=false;
  let revealTimer:number|null=null;
  const timers=new Set<number>();
  function clear(){for(const id of timers) clock.cancel(id);timers.clear();revealTimer=null;}
  function later(fn:()=>void,ms:number){const token=generation;const id=clock.later(()=>{timers.delete(id);if(token===generation)fn();},ms);timers.add(id);return id;}
  function abort(){generation++;clear();target=null;origin=null;closing=false;committed=false;ready=false;surface.hide();}
  function cancelReveal(){if(revealTimer!==null){clock.cancel(revealTimer);timers.delete(revealTimer);revealTimer=null;}}
  function finish(){if(!target||closing||!committed||!ready)return;closing=true;clear();surface.reveal();later(abort,journeyTiming.reveal+30);}
  return {
    start(path:string,label:string,current:string){abort();if(!enabled()||current===path)return;target=path;origin=current;started=clock.now();surface.show(label);later(abort,journeyTiming.watchdog);},
    commit(path:string){if(!target||closing)return;if(path===target)committed=true;else if(path!==origin)abort();},
    setReady(path:string,value:boolean){
      if(!target||path!==target||closing||!committed||ready===value)return;
      ready=value;cancelReveal();
      if(ready)revealTimer=later(()=>{revealTimer=null;finish();},Math.max(0,journeyTiming.minimum-(clock.now()-started)));
    },
    pendingPath(){return closing?null:target;},abort
  };
}
// Static authored SVG only. Label is inserted using textContent, never HTML.
export function journeySurface(doc:Document):JourneySurface & {dispose:()=>void} {
  const el=doc.createElement('div'); el.className='jk-journey';el.hidden=true;el.setAttribute('aria-hidden','true');
  el.innerHTML=`<div class="jk-journey-shadow"></div><div class="jk-journey-center"><svg class="jk-journey-mark" viewBox="0 0 112 112" fill="none"><rect class="jk-j-paper-back" x="33" y="20" width="56" height="70" rx="9" transform="rotate(12 61 55)"/><rect class="jk-j-paper" x="24" y="21" width="61" height="72" rx="9"/><g transform="translate(24 26.5) scale(.61)"><path class="jk-j-route" pathLength="1" d="${mark.path}" stroke-linecap="round" stroke-width="${mark.stroke}" stroke="${mark.ink}"/><circle class="jk-j-point" cx="${mark.dotX}" cy="${mark.dotY}" r="${mark.dotR}" fill="${mark.accent}"/></g><path class="jk-j-orbit" pathLength="1" d="M13 60C13 23 44 5 75 15S106 53 97 76" stroke-linecap="round"/></svg><span class="jk-journey-word">jejakarsa<span>.</span></span><span class="jk-journey-label"></span><span class="jk-journey-thread"><i></i></span></div>`;
  doc.body.append(el); const label=el.querySelector('.jk-journey-label')!;
  return {show(text){label.textContent=text;el.hidden=false;el.dataset.phase='cover';},reveal(){el.dataset.phase='reveal';},hide(){el.hidden=true;delete el.dataset.phase;},dispose(){el.remove();}};
}
