// Presentation-only fixture audit. Uses a small JSX renderer, not React/Next runtime.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const ts=require('typescript');
const root=path.resolve(__dirname,'..');
const fragment=Symbol('fragment');
const jsx=(type,props)=>({type,props:props||{}});
const oldResolve=Module._resolveFilename,oldLoad=Module._load;
const profile={educationLevel:'',studyProgram:'',region:'',budget:0,preferredCategories:[],preferredMode:'',canJoinTeam:false,availableTeamMembers:0};
Module._resolveFilename=function(name,...args){return oldResolve.call(this,name.startsWith('@/')?path.join(root,name.slice(2)):name,...args);};
Module._load=function(name,...args){
 if(name==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:fragment};
 if(name==='react')return {useState:v=>[v,()=>{}],useRef:v=>({current:v}),useId:()=>':fixture:'};
 if(name==='next/link')return props=>jsx('a',props);
 if(name==='next/navigation')return {useRouter:()=>({}),usePathname:()=>'/opportunities/demo'};
 if(name==='@/components/app-provider')return {useApp:()=>({isSaved:()=>false,toggleSaved:()=>{},compareIds:[],toggleCompare:()=>{},profile,hydrated:true,catalogMode:'live'})};
 if(name==='@/components/home-opportunity-carousel')return {HomeOpportunityCarousel:()=>null};
 if(name==='@/motion/PendingCue')return {LinkPendingCue:()=>null};
 if(name.endsWith('.module.css'))return {};
 return oldLoad.call(this,name,...args);
};
require.extensions['.tsx']=require.extensions['.ts']=function(module,file){module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,file);};
const {competitions}=require(path.join(root,'lib/demo-data.ts'));
const {OpportunityAboutContent,OpportunitySchedule,opportunitySourceLinks,additionalParticipantFacts}=require(path.join(root,'components/opportunity-detail-information.tsx'));
const {OpportunityDetailClient}=require(path.join(root,'components/opportunity-detail-client.tsx'));
const c={...competitions[0],title:'Kompetisi Analisis Data – Contoh Simulasi',scope:'Nasional',eligibilityIndonesia:'Ya',institutionRules:'Seluruh anggota dari kampus yang sama.',regionRules:'Peserta dari Indonesia.',submissionDeadline:'2027-03-02',deadline:'2027-01-31',deadlineTime:'23:59',deadlineTimezone:'WIB',feeStatus:'Berbayar',feeAmount:45000,feeUnit:'Per tim',feeNote:'Gelombang 1: Rp45.000/tim\nGelombang 2: Rp60.000/tim\nFinal: Rp200.000/tim jika lolos',mode:'Hybrid',location:'Samarinda, Kalimantan Timur',registrationUrl:'https://example.test/register',guideUrl:'https://example.test/guide',sourceUrl:'https://example.test/guide',sources:[{id:'s1',title:'Panduan lengkap kompetisi simulasi.pdf',url:'https://example.test/guide',kind:'Panduan',checkedAt:'2026-11-27',note:'INTERNAL_TEST_NOTE'}],eventStages:Array.from({length:8},(_,i)=>({id:'stage-'+i,title:i<3?'Batas gelombang '+(i+1):'Tahap '+(i+1),date:i===7?'':`2027-01-${String(10+i).padStart(2,'0')}`,mode:i===6?'Offline':'Online',location:i===6?'Samarinda':''})),checklistItems:[{id:'p1',title:'Siapkan dokumen',detail:'Rincian dokumen yang perlu disiapkan. '.repeat(6),mandatory:true,sourceId:'s1'},{id:'p2',title:'Isi formulir',detail:'Konfirmasi kepada panitia.',mandatory:true,sourceId:'s1'}]};
const original=JSON.stringify(c);
const flatten=x=>Array.isArray(x)?x.flatMap(flatten):x&&typeof x==='object'&&x.props?[x,...flatten(x.props.children)]:[];
let count=0;const check=(name,fn)=>{fn();count++;console.log('PASS Detail:',name);};
check('all stage IDs and values remain in display order; long schedules expand without losing rows',()=>{const list=OpportunitySchedule({competition:c});const parts=flatten(list).filter(n=>typeof n.type==='function'&&n.props.stages);assert.deepEqual(parts.flatMap(n=>n.props.stages),c.eventStages);assert(flatten(list).some(n=>n.type==='details'));assert.equal(OpportunitySchedule({competition:{...c,eventStages:[]}}),null);});
check('about includes theme and prize but no duplicate organizer',()=>{const t=JSON.stringify(OpportunityAboutContent({competition:c}));assert(t.includes(c.theme)&&t.includes(c.prize));assert(!t.includes(c.organizer));});
check('sources merge matching destinations, retain named references and monitor actions',()=>{const links=opportunitySourceLinks(c);assert.equal(links.length,2);assert.deepEqual(links.map(x=>x.monitor),['registration','guidebook']);assert(links[1].references.includes(c.sources[0].title));assert(!JSON.stringify(links).includes('INTERNAL_TEST_NOTE'));const same=opportunitySourceLinks({...c,registrationUrl:c.guideUrl});assert(same.some(x=>x.monitor==='registration')&&same.some(x=>x.monitor==='guidebook'));});
check('institution and regional restrictions stay visible; no duplicate literal rules; non-affirmative citizenship preserved',()=>{const facts=additionalParticipantFacts(c);assert(facts.some(f=>f.value===c.institutionRules));assert(facts.some(f=>f.value===c.regionRules));assert(!facts.some(f=>f.label==='Peserta Indonesia'));assert(additionalParticipantFacts({...c,eligibilityIndonesia:'Tidak'}).some(f=>f.value==='Tidak dapat mengikuti'));assert(!additionalParticipantFacts({...c,institutionRules:c.requirements[0].value,requirements:[...c.requirements,{...c.requirements[0],id:"region-check",field:"region",rule:"manual"}]}).some(f=>f.label==='Asal kampus'));});
check('no mutation and critical deadline/fee/team controls remain',()=>{const tree=flatten(OpportunityDetailClient({competition:c,related:[]}));const json=JSON.stringify(tree);assert(json.includes(JSON.stringify(c.feeNote).slice(1,-1))&&json.includes('WIB')&&json.includes('Pengumpulan karya:'));assert(tree.some(n=>n.props['data-jk-monitor']==='saved_add'));assert(tree.some(n=>n.props['data-jk-monitor']==='compare_add'));assert.equal(JSON.stringify(c),original);});
// Optional browser fixture: actual JSX tree and production CSS, simulated hook bindings.
if(process.env.JK_DETAIL_FIXTURE){
 const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const hyphen=x=>x.replace(/[A-Z]/g,m=>'-'+m.toLowerCase());
 const render=x=>{if(x==null||typeof x==='boolean')return '';if(Array.isArray(x))return x.map(render).join('');if(typeof x!=='object')return esc(x);if(typeof x.type==='function')return render(x.type(x.props));if(x.type===fragment)return render(x.props.children);const p=x.props,tag=x.type;let attrs='';for(const [k,v] of Object.entries(p)){if(k==='children'||k==='ref'||k==='key'||k.startsWith('on')||v==null||v===false||typeof v==='function')continue;if(k==='style'){attrs+=' style="'+esc(Object.entries(v).map(([k,v])=>hyphen(k)+':'+v).join(';'))+'"';continue;}const name=({className:'class',tabIndex:'tabindex',htmlFor:'for',strokeWidth:'stroke-width',strokeLinecap:'stroke-linecap',strokeLinejoin:'stroke-linejoin'}[k]??k);attrs+=' '+name+'="'+esc(v===true?'':v)+'"';}return `<${tag}${attrs}>${render(p.children)}</${tag}>`;};
 const css=fs.readFileSync(path.join(root,'app/globals.css'),'utf8').replace(/^@import[^;]*;/,'')+fs.readFileSync(path.join(root,'app/opportunities/[slug]/detail-lomba.css'),'utf8');
 const content=render(jsx(OpportunityDetailClient,{competition:c,related:[]}));
 fs.writeFileSync(process.env.JK_DETAIL_FIXTURE,`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><main style="max-width:1100px;margin:auto;padding:12px"><div class="page-stack page-compact opportunity-detail-page"><div class="detail-entrybar"><div class="back-link-row"><a href="#">Kembali</a></div><a class="detail-entry-source" href="#">Pengumuman resmi ↗</a></div>${content}</div></main><script>const d=document.querySelector('dialog'),t=document.querySelector('.detail-about-trigger');t.onclick=()=>d.showModal();document.querySelector('.detail-about-close').onclick=()=>d.close();d.onclick=e=>{if(e.target===d)d.close()};d.onclose=()=>t.focus({preventScroll:true});</script></body></html>`);
}
console.log(`PASS ${count} detail presentation groups (mock JSX; no Next/React runtime).`);
