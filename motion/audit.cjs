// Independent presentation-only tests; no real user data, network or DOM runtime.
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const file = path.join(__dirname,'cues.ts');
const compiled=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod=new Module(file,module);mod.filename=file;mod._compile(compiled,file);
const cue=mod.exports;
let count=0;const check=(label,fn)=>{fn();count++;console.log('PASS Motion:',label);};
let reduced=false, hidden=false, seq=0;const pending=new Map();
class E {
 constructor(){this.isConnected=true;this.calls=[];this.attrs=new Map();this.icon=null;this.cards=[];this.counter=null;this.empty=null;this.marked=false;this.kind='';this.closestTarget=null;}
 animate(frames,options){const a={cancelled:false,cancel(){this.cancelled=true;this.oncancel?.();}};this.calls.push({frames,options,a});return a;}
 querySelector(s){return s.includes('result-count')?this.counter:s.includes('empty-state')?this.empty:this.icon;}
 querySelectorAll(){return this.cards;}
 closest(s){return this.closestTarget || (this.marked ? this:null);}
 hasAttribute(s){return this.attrs.has(s);}
 getAttribute(s){return this.attrs.get(s)??null;}
 matches(s){return this.kind===s;}
}
const flush=()=>{for(const [id,f] of [...pending]){pending.delete(id);f(0);}};
check('SSR safe without window',()=>{assert.equal(cue.allowsMotion(),false);cue.resultCue(null,'results');cue.confirmationCue(null);});
global.window={matchMedia:()=>({matches:!reduced})};global.document={get hidden(){return hidden;}};global.Element=E;global.requestAnimationFrame=f=>{pending.set(++seq,f);return seq;};global.cancelAnimationFrame=id=>pending.delete(id);
const root=new E();root.counter=new E();root.cards=Array.from({length:20},()=>new E());
check('search animates count only; filter animation capped at six',()=>{cue.resultCue(root,'count');flush();assert.equal(root.counter.calls.length,1);assert.equal(root.cards.filter(c=>c.calls.length).length,0);cue.resultCue(root,'results');flush();assert.equal(root.cards.filter(c=>c.calls.length).length,6);assert(root.counter.calls[0].a.cancelled);});
check('rapid intent coalesces; detached root or hidden tab does not animate',()=>{const before=root.counter.calls.length;cue.resultCue(root,'results');cue.resultCue(root,'count');assert.equal(pending.size,1);flush();assert.equal(root.counter.calls.length,before+1);cue.resultCue(root,'results');root.isConnected=false;flush();assert.equal(root.counter.calls.length,before+1);root.isConnected=true;hidden=true;cue.resultCue(root,'results');assert.equal(pending.size,0);hidden=false;});
check('reduced motion prevents new animations including after scheduling',()=>{const before=root.counter.calls.length;cue.resultCue(root,'results');reduced=true;flush();assert.equal(root.counter.calls.length,before);cue.resultCue(root,'results');assert.equal(pending.size,0);reduced=false;});
check('confirmation reflects committed selection, not focus, duplicate click or failure',()=>{const btn=new E();btn.marked=true;btn.icon=new E();btn.attrs.set('aria-pressed','false');cue.confirmationCue(btn);flush();assert.equal(btn.icon.calls.length,0);cue.confirmationCue(btn);btn.attrs.set('aria-pressed','true');flush();assert.equal(btn.icon.calls.length,1);cue.confirmationCue(btn);btn.attrs.set('aria-pressed','false');flush();assert.equal(btn.icon.calls.length,2);btn.attrs.set('disabled','');cue.confirmationCue(btn);flush();assert.equal(btn.icon.calls.length,2);});
check('animation failures do not throw or block UI',()=>{const broken=new E();broken.counter=new E();broken.counter.animate=()=>{throw Error('WAAPI unsupported');};cue.resultCue(broken,'count');assert.doesNotThrow(flush);});
// Resolve the shared brand geometry in the isolated motion harness.
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const jfile=path.join(__dirname,'journey.ts');const jm=new Module(jfile,module);jm.filename=jfile;jm._compile(ts.transpileModule(fs.readFileSync(jfile,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,jfile);const J=jm.exports;
function journeyHarness(enabled=true){let t=0,n=0;const q=new Map(),log=[];const clock={now:()=>t,later:(f,ms)=>{q.set(++n,{at:t+ms,f});return n;},cancel:id=>q.delete(id)};const c=J.createJourney(clock,{show:l=>log.push('show '+l),reveal:()=>log.push('reveal'),hide:()=>log.push('hide')},()=>enabled);function advance(ms){const end=t+ms;while(true){const next=[...q].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;const [id,v]=next;q.delete(id);t=v.at;v.f();}t=end;}return {c,q,log,advance};}
check('journey only main same-origin chapters; excludes admin, same route, detail and hash',()=>{const o='https://jejakarsa.test';assert.equal(J.journeyTarget('/explore?q=robot','/',o).label,'Cari Lomba');for(const [h,c] of [['/explore?q=x','/explore'],['/explore','/explore/'],['/explore','/admin/review'],['/opportunities/a','/'],['/explore#x','/'],['https://outside.test/explore','/'],['/admin/review','/']])assert.equal(J.journeyTarget(h,c,o),null);});
check('fast route: a full second before reveal, and clean fade-out',()=>{const h=journeyHarness();h.c.start('/explore','Cari Lomba','/');h.advance(50);h.c.commit('/explore');h.c.setReady('/explore',true);h.advance(949);assert(!h.log.includes('reveal'));h.advance(1);assert.equal(h.log.at(-1),'reveal');h.advance(240);assert.equal(h.log.at(-1),'hide');assert.equal(h.q.size,0);});
check('pathname alone is not readiness; slow route and refresh can exceed old 1900ms limit',()=>{const h=journeyHarness();h.c.start('/explore','Cari Lomba','/');h.advance(300);h.c.commit('/explore');h.advance(4700);assert(!h.log.includes('reveal'));h.c.setReady('/explore',true);h.advance(0);assert.equal(h.log.at(-1),'reveal');h.advance(240);assert.equal(h.q.size,0);});
check('readiness lost during minimum cancels reveal and waits again',()=>{const h=journeyHarness();h.c.start('/explore','Cari Lomba','/');h.c.commit('/explore');h.c.setReady('/explore',true);h.advance(800);h.c.setReady('/explore',false);h.advance(2200);assert(!h.log.includes('reveal'));h.c.setReady('/explore',true);h.advance(0);assert.equal(h.log.at(-1),'reveal');});
check('stale, wrong-route or pre-commit readiness cannot reveal',()=>{const h=journeyHarness();h.c.start('/profile','Profil','/');h.c.setReady('/profile',true);h.advance(1500);h.c.commit('/profile');h.c.setReady('/explore',true);h.advance(1000);assert(!h.log.includes('reveal'));h.c.setReady('/profile',true);h.advance(0);assert.equal(h.log.at(-1),'reveal');});
check('watchdog is an emergency abort, not a readiness success',()=>{const h=journeyHarness();h.c.start('/workspace','Tersimpan','/');h.advance(J.journeyTiming.watchdog-1);assert.equal(h.log.at(-1),'show Tersimpan');h.advance(1);assert.equal(h.log.at(-1),'hide');assert(!h.log.includes('reveal'));assert.equal(h.q.size,0);});
check('all nine chapters mark actual content; refresh and hydration are separate readiness gates',()=>{const sources={'/':'components/home-content.tsx','/explore':'app/explore/page.tsx','/kisah-juara':'app/kisah-juara/page.tsx','/workspace':'app/workspace/page.tsx','/compare':'app/compare/page.tsx','/bagikan-prestasi':'app/bagikan-prestasi/page.tsx','/playbook':'app/playbook/page.tsx','/profile':'app/profile/page.tsx','/about':'app/about/page.tsx'};for(const route of Object.keys(J.chapters)){const src=fs.readFileSync(path.join(__dirname,'..',sources[route]),'utf8');assert(src.includes('data-jk-journey-ready'));assert(src.includes('"'+route+'"'));}const explore=fs.readFileSync(path.join(__dirname,'../app/explore/page.tsx'),'utf8');assert(explore.indexOf('data-jk-journey-ready')>explore.indexOf('function ExploreContent'));const stage=fs.readFileSync(path.join(__dirname,'JourneyStage.tsx'),'utf8');assert(stage.includes('!hydrated||!refreshReady'));assert(stage.includes('getClientRects()'));const frame=fs.readFileSync(path.join(__dirname,'../components/app-frame.tsx'),'utf8');assert(frame.includes('refreshReady={!catalogRefreshPending && refreshedPath === pathname}'));});
check('stage integration: visible route content, hydration, refresh and two frames must all settle',()=>{
  const keys=['window','document','performance','MutationObserver','requestAnimationFrame','cancelAnimationFrame'];
  const old=new Map(keys.map(k=>[k,Object.getOwnPropertyDescriptor(global,k)]));
  const put=(k,v)=>Object.defineProperty(global,k,{configurable:true,writable:true,value:v});
  const slots=[],effects=[],layouts=[],listeners=new Map(),frames=new Map(),timers=new Map();
  let idx=0,now=0,seq=0,observer,visibleMarker=null,cleanup;
  const overlay={hidden:true,dataset:{},setAttribute(){},querySelector(){return {};},remove(){}};
  const main={querySelectorAll(){return visibleMarker?[visibleMarker]:[];}};
  const eventAPI={addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name)=>listeners.delete(name)};
  const media={matches:false,addEventListener(){},removeEventListener(){}};
  put('window',{...eventAPI,matchMedia:()=>media,setTimeout:(f,ms)=>{timers.set(++seq,{at:now+ms,f});return seq;},clearTimeout:id=>timers.delete(id)});
  put('document',{...eventAPI,hidden:false,body:{append(){}},createElement:()=>overlay,querySelector:()=>main});
  put('performance',{now:()=>now});put('MutationObserver',class{constructor(fn){observer=fn;}observe(){}disconnect(){observer=null;}});
  put('requestAnimationFrame',fn=>{frames.set(++seq,fn);return seq;});put('cancelAnimationFrame',id=>frames.delete(id));
  const frame=()=>{for(const [id,fn] of [...frames]){frames.delete(id);fn(now);}};
  const advance=ms=>{const end=now+ms;while(true){const next=[...timers].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;const [id,v]=next;timers.delete(id);now=v.at;v.f();}now=end;};
  const react={useRef:init=>slots[idx++]??(slots[idx-1]={current:init}),useLayoutEffect:fn=>layouts.push(fn),useEffect:fn=>{if(!effects.length&&!cleanup)effects.push(fn);}};
  const load=Module._load,stageFile=path.join(__dirname,'JourneyStage.tsx');
  Module._load=function(name,...args){if(name==='react')return react;if(name==='./journey')return J;return load.call(this,name,...args);};
  try{
    const stageMod=new Module(stageFile,module);stageMod.filename=stageFile;stageMod._compile(ts.transpileModule(fs.readFileSync(stageFile,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,stageFile);
    const render=props=>{idx=0;stageMod.exports.JourneyStage(props);for(const fn of layouts.splice(0))fn();for(const fn of effects.splice(0))cleanup=fn();};
    render({pathname:'/',hydrated:true,refreshReady:false});
    listeners.get(J.JOURNEY_EVENT)({detail:{path:'/explore'}});assert.equal(overlay.dataset.phase,'cover');
    render({pathname:'/explore',hydrated:false,refreshReady:false});advance(2500);assert.equal(overlay.dataset.phase,'cover');
    visibleMarker={dataset:{jkJourneyReady:'/explore'},getClientRects:()=>[{}],closest:()=>null};observer();frame();frame();advance(500);assert.equal(overlay.dataset.phase,'cover');
    render({pathname:'/explore',hydrated:true,refreshReady:false});frame();frame();advance(500);assert.equal(overlay.dataset.phase,'cover');
    visibleMarker.getClientRects=()=>[];render({pathname:'/explore',hydrated:true,refreshReady:true});frame();frame();advance(500);assert.equal(overlay.dataset.phase,'cover');
    visibleMarker.getClientRects=()=>[{}];observer();frame();advance(10);assert.equal(overlay.dataset.phase,'cover');frame();advance(0);assert.equal(overlay.dataset.phase,'reveal');advance(240);assert(overlay.hidden);
    listeners.get(J.JOURNEY_EVENT)({detail:{path:'/profile'}});listeners.get('pointerdown')();advance(2000);assert(overlay.hidden);
  }finally{cleanup?.();Module._load=load;for(const [k,d] of old){if(d)Object.defineProperty(global,k,d);else delete global[k];}}
});
check('rapid transition, unexpected route, input abort and reduced motion clear timers',()=>{const h=journeyHarness();h.c.start('/explore','Cari Lomba','/');h.advance(150);h.c.start('/profile','Profil','/');h.c.commit('/kisah-juara');assert.equal(h.q.size,0);assert.equal(h.log.at(-1),'hide');h.c.start('/workspace','Tersimpan','/');h.c.abort();h.advance(5000);assert.equal(h.log.at(-1),'hide');assert.equal(h.q.size,0);const r=journeyHarness(false);r.c.start('/explore','Cari Lomba','/');assert.equal(r.q.size,0);assert(!r.log.some(x=>x.startsWith('show')));});
check('checklist milestone requires a real final step, not empty or already complete',()=>{assert(cue.milestoneReached(5,6,6));for(const v of [[0,0,0],[6,6,6],[4,6,6],[5,5,6],[6,5,6],[-1,0,0],[0,1,1.5]])assert(!cue.milestoneReached(...v));const r=new E();r.attrs.set('data-checklist-key','["a"]');r.attrs.set('data-checklist-total','1');r.attrs.set('data-checklist-done','0');cue.checklistCompletionCue(r,0,1);assert.equal(pending.size,1);flush();assert.equal(pending.size,0);cue.checklistCompletionCue(r,1,1);assert.equal(pending.size,0);reduced=true;cue.checklistCompletionCue(r,0,1);assert.equal(pending.size,0);reduced=false;});
check('four real route waypoints match three cubic endpoints',()=>{const hero=fs.readFileSync(path.join(__dirname,'hero-trace.tsx'),'utf8');const pts=JSON.parse(hero.match(/TRACE_POINTS = (\[\[.*?\]\])/)[1]);const legs=JSON.parse(hero.match(/TRACE_SEGMENTS = (\[.*?\])/)[1]);assert.equal(pts.length,4);assert.equal(legs.length,3);legs.forEach((d,i)=>{const nums=d.match(/\d+/g).map(Number);assert.deepEqual(nums.slice(0,2),pts[i]);assert.deepEqual(nums.slice(-2),pts[i+1]);});assert(pts[2][1]>pts[1][1]&&pts[3][1]<pts[2][1]);});
check('release never appends a falling duplicate; grouping and native profile controls stay intact',()=>{const c=fs.readFileSync(file,'utf8');assert(c.includes('if(added){document.body.append(token)'));assert(c.includes('jk-action-release'));assert(!c.includes('added?-32:22'));const frame=fs.readFileSync(path.join(__dirname,'../components/app-frame.tsx'),'utf8');for(const label of ['Menu utama','Ruang kerja','Berbagi','Panduan dan profil','jk-footer-meta','jk-footer-tools'])assert(frame.includes(label));assert(frame.includes('pathname.startsWith("/admin") ? "site-footer" : "jk-site-footer"'));const profile=fs.readFileSync(path.join(__dirname,'../app/profile/page.tsx'),'utf8');assert.equal((profile.match(/<select /g)||[]).length,4);const css=fs.readFileSync(path.join(__dirname,'motion.css'),'utf8');assert(css.includes('@supports (appearance:base-select)'));assert(css.includes('select::picker(select)'));});
check('mobile notices track separate selections and undo without clearing another selection',()=>{
  const f=path.join(__dirname,'mobile-notice.ts'),m=new Module(f,module);m.filename=f;m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
  const {updateMobileNotices:update,retainMobileNotices:retain}=m.exports;
  let n=update([], 'save','a',true);n=update(n,'compare','a',true);n=update(n,'save','b',true);n=update(n,'save','a',false);
  assert.deepEqual(n,[{kind:'compare',id:'a'},{kind:'save',id:'b'}]);assert.deepEqual(retain(n,[],['a']),[{kind:'compare',id:'a'}]);assert.deepEqual(update(update([], 'save','a',true),'save','a',false),[]);assert.deepEqual(retain(n,[],[]),[]);
});
check('mobile notice follows committed action even with reduced motion; disabled or unchanged does not notify',()=>{
  const btn=new E();btn.marked=true;btn.icon=new E();btn.attrs.set('data-motion-confirm','save');btn.attrs.set('data-motion-item','a');btn.attrs.set('aria-pressed','false');const results=[];const notice=(...v)=>results.push(v);const match=window.matchMedia;window.matchMedia=q=>({matches:q.includes('max-width')?true:!reduced});
  try {reduced=true;cue.confirmationCue(btn,notice);btn.attrs.set('aria-pressed','true');flush();assert.deepEqual(results,[['save','a',true]]);assert.equal(btn.icon.calls.length,0);cue.confirmationCue(btn,notice);flush();assert.equal(results.length,1);cue.confirmationCue(btn,notice);btn.attrs.set('aria-pressed','false');flush();assert.deepEqual(results.at(-1),['save','a',false]);btn.attrs.set('disabled','');cue.confirmationCue(btn,notice);flush();assert.equal(results.length,2);}finally{reduced=false;window.matchMedia=match;}
});
console.log(`PASS ${count} motion groups. DOM and frame scheduling simulated; browser runtime not covered by this audit.`);
