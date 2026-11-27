// Diagnostic tests for source and local editorial stores. No user database is touched.
// Run: node scripts/audit-regression.cjs (after npm ci).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const Module = require('node:module');
const ts = require('typescript');
const { randomUUID } = require('node:crypto');
const root = path.resolve(__dirname, '..');
let passed = 0;
function check(name, fn) { return Promise.resolve().then(fn).then(() => { passed++; console.log('PASS', name); }); }
function walk(dir) { return fs.readdirSync(dir, {withFileTypes:true}).flatMap(x => x.isDirectory() ? walk(path.join(dir,x.name)) : [path.join(dir,x.name)]); }
function existsModule(p) { return [p,p+'.ts',p+'.tsx',p+'.js',path.join(p,'index.ts'),path.join(p,'index.tsx')].some(x=>fs.existsSync(x)&&fs.statSync(x).isFile()); }
const oldResolve=Module._resolveFilename, oldLoad=Module._load;
let token, redirects=0, revalidated=[];
let hookValues=[], hookIndex=0;
const jsx=(type,props,key)=>({type,props:props||{},key});
Module._resolveFilename=function(name,...args){return oldResolve.call(this,name.startsWith('@/')?path.join(root,name.slice(2)):name,...args);};
// Only external framework calls are mocked. Actual stores, validators and SQLite run below.
Module._load=function(name,...args){
 if(name==='server-only') return {};
 if(name==='react') return {cache:fn=>fn,useMemo:fn=>fn(),useState:init=>{const i=hookIndex++;if(!(i in hookValues))hookValues[i]=init;return [hookValues[i],v=>{hookValues[i]=typeof v==='function'?v(hookValues[i]):v;}];}};
 if(name==='react/jsx-runtime') return {jsx,jsxs:jsx,Fragment:Symbol.for('audit.fragment')};
 if(name==='next/link'||name==='next/image') return ()=>null;
 if(name==='next/server') return {NextResponse:{json:(value,opts)=>({value,status:opts?.status??200})}};
 if(name==='next/headers') return {cookies:async()=>({set:(_k,v)=>{token=v},get:()=>token?{value:token}:undefined,delete:()=>{token=undefined}})};
 if(name==='next/navigation') return {redirect:()=>{redirects++;throw Error('TEST_REDIRECT')}};
 if(name==='next/cache') return {revalidatePath:(...args)=>revalidated.push(args)};
 return oldLoad.call(this,name,...args);
};
require.extensions['.ts']=require.extensions['.tsx']=function(module,file){const r=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true,jsx:ts.JsxEmit.ReactJSX}});module._compile(r.outputText,file);};
(async()=>{
 await check('Syntax TS/TSX + local imports',()=>{
  let count=0,imports=0;
  for(const f of ['app','components','lib'].flatMap(x=>walk(path.join(root,x))).filter(f=>/\.tsx?$/.test(f))){
   const s=fs.readFileSync(f,'utf8'); const sf=ts.createSourceFile(f,s,ts.ScriptTarget.Latest,true,f.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
   assert.equal(sf.parseDiagnostics.length,0,f);count++;
   const checkImport=v=>{if(v.startsWith('@/')||v.startsWith('.')){const target=v.startsWith('@/')?path.join(root,v.slice(2)):path.resolve(path.dirname(f),v);assert(existsModule(target),f+': '+v);imports++;}};
   function visit(n){if((ts.isImportDeclaration(n)||ts.isExportDeclaration(n))&&n.moduleSpecifier&&ts.isStringLiteral(n.moduleSpecifier))checkImport(n.moduleSpecifier.text);if(ts.isCallExpression(n)&&n.expression.kind===ts.SyntaxKind.ImportKeyword&&n.arguments[0]&&ts.isStringLiteral(n.arguments[0]))checkImport(n.arguments[0].text);ts.forEachChild(n,visit)}visit(sf);
  } console.log('  files:',count,'local imports:',imports);
 });
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'jejakarsa-audit-'));
 const cwd=process.cwd();const env={...process.env};
 try{
  process.chdir(tmp);for(const k of ['JEJAKARSA_DB_URL','JEJAKARSA_DB_KEY'])delete process.env[k];process.env.NODE_ENV='development';process.env.JEJAKARSA_OWNER_KEY='audit-only-key-'.repeat(4);process.env.JEJAKARSA_KATALOG_LIVE='1';
  const load=n=>require(path.join(root,n));
  const d=load('lib/editorial/opportunity-deadline.ts'), model=load('lib/editorial/opportunity-model.ts'), valid=load('lib/editorial/opportunity-validate.ts'), o=load('lib/editorial/opportunity-store.ts'), sm=load('lib/editorial/model.ts'), sv=load('lib/editorial/validate.ts'), s=load('lib/editorial/store.ts'), owner=load('lib/editorial/owner.ts');
  const pa=load('app/admin/review/cari-lomba/actions.ts'), sa=load('app/admin/review/actions.ts');
  const profile=load('lib/profile-context.ts').EMPTY_PROFILE, eligibility=load('lib/eligibility.ts'), home=load('lib/home-discovery.ts'), rank=load('lib/recommendations.ts'), demos=load('lib/demo-data.ts').competitions;
  await check('WIB boundary and invalid dates',()=>{assert(!d.isPastDeadlineWib('2026-12-01',new Date('2026-12-01T16:59:59Z')));assert(d.isPastDeadlineWib('2026-12-01',new Date('2026-12-01T17:00:00Z')));assert(!d.isPastDeadlineWib('2026-02-30',new Date('2026-12-01')));assert.equal(d.expiryInstantWib('2026-12-01').toISOString(),'2026-12-01T17:00:00.000Z');});
  await check('Recommendation policy, 21 days and unknown profile',()=>{const now=new Date(2026,10,1,12);const a={...demos[0],deadline:'2026-11-21',id:'a'},b={...demos[0],deadline:'2026-11-22',id:'b'};assert.equal(home.HOME_MIN_DAYS,21);assert.deepEqual(home.getHomeDiscovery([a,b],profile,now).items.map(x=>x.id),['b']);assert.notEqual(eligibility.assessEligibility(demos[0],profile).state,'eligible');assert.equal(rank.rankByFit(demos,profile).length,demos.length);});
  await check('Kisah archive search, combined filter, reset and featured story',()=>{
    const stories=load('lib/stories.ts').getPublicStories();const {StoryArchive}=load('components/stories/story-archive.tsx');
    function nodes(x){if(Array.isArray(x))return x.flatMap(nodes);if(!x||typeof x!=="object"||!x.props)return [];return [x,...nodes(x.props.children)];}
    function render(){hookIndex=0;return nodes(StoryArchive({stories,featuredSlug:stories[0].slug}));}
    function results(list){return list.filter(x=>x.props.story&&x.props.archive).map(x=>x.props.story.slug);}
    hookValues=[];let list=render();assert.equal(results(list).length,stories.length-1);assert(!results(list).includes(stories[0].slug));
    const button=list.find(x=>x.props["aria-controls"]==="kj-filter-panel");assert.equal(button.props["aria-expanded"],false);button.props.onClick();list=render();assert.equal(list.find(x=>x.props.id==="kj-filter-panel").props.hidden,false);
    list.filter(x=>x.type==="select")[1].props.onChange({target:{value:"Individu"}});list=render();assert.deepEqual(results(list),stories.filter(x=>x.participantType==="Individu").map(x=>x.slug));
    list.find(x=>x.type==="input").props.onChange({target:{value:"nonexistent-query-audit"}});list=render();assert.equal(results(list).length,0);
    list.find(x=>x.type==="button"&&x.props.children?.[0]==="Reset pencarian ").props.onClick();list=render();assert.equal(results(list).length,stories.length-1);
    list.find(x=>x.type==="input").props.onChange({target:{value:stories[0].participants}});assert(results(render()).includes(stories[0].slug));
  });
  await check('Cron rejects missing/wrong secret',async()=>{const {GET}=load('app/api/cron/tenggat-lomba/route.ts');delete process.env.CRON_SECRET;assert.equal((await GET(new Request('https://example.org/cron'))).status,401);process.env.CRON_SECRET='audit-only';assert.equal((await GET(new Request('https://example.org/cron',{headers:{authorization:'Bearer wrong'}}))).status,401);});
  await check('Admin rejects unauthenticated actions and bad owner key',async()=>{assert.equal(await owner.isOwner(),false);assert.equal(await owner.signIn('wrong'),false);assert((await pa.writeOpportunity(randomUUID(),1,'delete')).error);assert((await sa.writeStory(randomUUID(),1,'delete')).error);assert(await owner.signIn(process.env.JEJAKARSA_OWNER_KEY));assert(await owner.isOwner());});
  await check('Demo before first publication',async()=>{assert.equal((await o.publicCatalog()).mode,'demo');assert((await s.publicStories()).every(x=>x.status==='sample'));});
  const id=randomUUID();const tomorrow=new Date(Date.now()+3*86400000).toISOString().slice(0,10);
  const draft={...model.emptyOpportunity(),title:'Uji katalog',organizer:'Panitia uji',category:'Teknik',discipline:'Teknik Elektro',summary:'Ringkasan uji',description:'Deskripsi uji',deadline:tomorrow,sources:[{id:'source-1',title:'Sumber uji',url:'https://example.org/guide',kind:'Panduan',checkedAt:tomorrow,note:''}]};
  await check('Opportunity validation and publication gate',()=>{assert(model.editorialIssues(model.emptyOpportunity()).blocking.length>0);assert.throws(()=>valid.validateOpportunity({...draft,deadline:'2026-02-30'}));assert.throws(()=>valid.validateOpportunity({...draft,registrationUrl:'javascript:alert(1)'}));assert.equal(model.editorialIssues(valid.validateOpportunity(draft)).blocking.length,0);});
  let row;
  await check('Opportunity draft, publish, stale version, draft/live separation',async()=>{await o.createOpportunity(id,model.emptyOpportunity());row=await o.readOpportunity(id);assert.equal(row.live,null);let result=await pa.writeOpportunity(id,row.version,'publish',draft);assert(!result.error,result.error);row=await o.readOpportunity(id);assert.equal(row.live.title,draft.title);assert.equal((await o.publicCatalog()).mode,'live');assert((await o.publicCatalog()).items.some(x=>x.id===id));assert((await pa.writeOpportunity(id,1,'save',draft)).error);result=await pa.writeOpportunity(id,row.version,'save',{...draft,title:'Draf baru'});assert(!result.error,result.error);row=await o.readOpportunity(id);assert.equal(row.draft.title,'Draf baru');assert.equal(row.live.title,'Uji katalog');assert(revalidated.length>0);});
  await check('Opportunity withdraw, republish permalink, expire and delete',async()=>{const slug=row.live.slug;let r=await pa.writeOpportunity(id,row.version,'withdraw');assert(!r.error,r.error);assert.equal((await o.publicCatalog()).items.length,0);row=await o.readOpportunity(id);r=await pa.writeOpportunity(id,row.version,'publish',{...draft,title:'Judul revisi'});assert(!r.error,r.error);row=await o.readOpportunity(id);assert.equal(row.live.slug,slug);assert((await pa.writeOpportunity(id,row.version,'delete')).error);const expired=await o.expireOverdueOpportunities(new Date(tomorrow+'T17:00:00Z'));assert.equal(expired.expired,1);assert.equal((await o.expireOverdueOpportunities(new Date(tomorrow+'T17:00:00Z'))).expired,0);row=await o.readOpportunity(id);assert.equal(row.live,null);assert(row.expired_at);assert.equal((await o.opportunitySummaries())[0].status,'expired');assert(!(await pa.writeOpportunity(id,row.version,'delete')).error);assert.equal(await o.readOpportunity(id),null);assert.equal((await o.publicCatalog()).mode,'live');});
  const sid=randomUUID(), mid=randomUUID();const sd={...sm.emptyDraft(),title:'Kisah uji',participants:'Tim uji',competition:'Lomba uji',achievement:'Juara uji',year:'2026',body:[{kind:'p',spans:[{text:'Naskah uji'}]}],achievementChecked:true,publicationApproved:true};
  await check('Story validation and photo access before/after publish',async()=>{assert(sm.publicationIssue({...sd,publicationApproved:false}));assert.equal(sm.publicationIssue(sv.validateDraft(sd)),'');await s.createRow(sid,sm.emptyDraft());await s.addMedia(mid,sid,'/9j/AA==');assert.equal(await s.readMedia(mid,false),null);assert(await s.readMedia(mid,true));const draftWithPhoto={...sd,photo:'/api/kisah-media/'+mid};let r=await sa.writeStory(sid,1,'publish',draftWithPhoto);assert(!r.error,r.error);let sr=await s.readRow(sid);assert.equal(sr.live.title,sd.title);assert(await s.readMedia(mid,false));assert((await sa.writeStory(sid,1,'save',sd)).error);const slug=sr.live.slug;r=await sa.writeStory(sid,sr.version,'withdraw');assert(!r.error,r.error);assert.equal(await s.readMedia(mid,false),null);assert.equal((await s.publicStories()).length,0);sr=await s.readRow(sid);r=await sa.writeStory(sid,sr.version,'publish',{...sd,title:'Kisah revisi'});assert(!r.error,r.error);sr=await s.readRow(sid);assert.equal(sr.live.slug,slug);r=await sa.writeStory(sid,sr.version,'delete');assert(!r.error,r.error);assert.equal(await s.readRow(sid),null);assert.equal(await s.mediaOwner(mid),null);});
  await check('Logout revokes local session',async()=>{await owner.endSession();assert.equal(await owner.isOwner(),false);});
 } finally { process.chdir(cwd); for(const k of Object.keys(process.env))if(!(k in env))delete process.env[k];Object.assign(process.env,env);fs.rmSync(tmp,{recursive:true,force:true}); }
 console.log(`PASS ${passed} groups. Framework stubs used; no browser/Supabase/Vercel tests.`);
})().catch(e=>{console.error(e);process.exitCode=1});
