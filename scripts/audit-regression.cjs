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
let providerHooks=null;
let auditPath="/", auditRouter={refresh:()=>{},push:()=>{}};
const openDatabases=new Set();
const jsx=(type,props,key)=>({type,props:props||{},key});
Module._resolveFilename=function(name,...args){return oldResolve.call(this,name.startsWith('@/')?path.join(root,name.slice(2)):name,...args);};
// Only external framework calls are mocked. Actual stores, validators and SQLite run below.
Module._load=function(name,...args){
 if(name==='server-only') return {};
 if(name.endsWith('.css')) return new Proxy({},{get:(_target,key)=>key==='__esModule'?false:String(key)});
 if(name==='node:sqlite'){const sqlite=oldLoad.call(this,name,...args);return {...sqlite,DatabaseSync:class extends sqlite.DatabaseSync{constructor(...params){super(...params);openDatabases.add(this);}close(){openDatabases.delete(this);return super.close();}}};}
 if(name==='react'&&providerHooks) return Object.assign(providerHooks,{useTransition:()=>[false,fn=>fn()],Component:class AuditComponent{constructor(props){this.props=props;}}});
 if(name==='react') return {Component:class AuditComponent{constructor(props){this.props=props;}},cache:fn=>fn,useMemo:fn=>fn(),useLayoutEffect:()=>{},useState:init=>{const i=hookIndex++;if(!(i in hookValues))hookValues[i]=init;return [hookValues[i],v=>{hookValues[i]=typeof v==='function'?v(hookValues[i]):v;}];}};
 if(name==='react-dom')return {createPortal:(node)=>node}; // Framework-only fixture
 if(name==='react/jsx-runtime') return {jsx,jsxs:jsx,Fragment:Symbol.for('audit.fragment')};
 if(name==='next/link') return Object.assign(()=>null,{useLinkStatus:()=>({pending:false})});
 if(name==='next/image') return ()=>null;
 if(name==='next/server') return {NextResponse:{json:(value,opts)=>({value,status:opts?.status??200})}};
 if(name==='next/headers') return {cookies:async()=>({set:(_k,v)=>{token=v},get:()=>token?{value:token}:undefined,delete:()=>{token=undefined}})};
 if(name==='next/navigation') return {redirect:()=>{redirects++;throw Error('TEST_REDIRECT')},usePathname:()=>auditPath,useRouter:()=>auditRouter};
 if(name==='next/cache') return {revalidatePath:(...args)=>revalidated.push(args)};
 return oldLoad.call(this,name,...args);
};
require.extensions['.ts']=require.extensions['.tsx']=function(module,file){const r=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true,jsx:ts.JsxEmit.ReactJSX}});module._compile(r.outputText,file);};
(async()=>{
 await check('Syntax TS/TSX + local imports',()=>{
  let count=0,imports=0;
  for(const f of ['app','components','lib','motion'].flatMap(x=>walk(path.join(root,x))).filter(f=>/\.tsx?$/.test(f))){
   const s=fs.readFileSync(f,'utf8'); const sf=ts.createSourceFile(f,s,ts.ScriptTarget.Latest,true,f.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
   assert.equal(sf.parseDiagnostics.length,0,f);count++;
   const checkImport=v=>{if(v.startsWith('@/')||v.startsWith('.')){const target=v.startsWith('@/')?path.join(root,v.slice(2)):path.resolve(path.dirname(f),v);assert(existsModule(target),f+': '+v);imports++;}};
   function visit(n){if((ts.isImportDeclaration(n)||ts.isExportDeclaration(n))&&n.moduleSpecifier&&ts.isStringLiteral(n.moduleSpecifier))checkImport(n.moduleSpecifier.text);if(ts.isCallExpression(n)&&n.expression.kind===ts.SyntaxKind.ImportKeyword&&n.arguments[0]&&ts.isStringLiteral(n.arguments[0]))checkImport(n.arguments[0].text);ts.forEachChild(n,visit)}visit(sf);
  } console.log('  files:',count,'local imports:',imports);
 });
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'jejakarsa-audit-'));
 const cwd=process.cwd();const env={...process.env};
 try{
  process.chdir(tmp);for(const k of ['JEJAKARSA_DB_URL','JEJAKARSA_DB_KEY','JEJAKARSA_LOCAL_DB_DIR'])delete process.env[k];process.env.NODE_ENV='development';process.env.JEJAKARSA_OWNER_KEY='audit-only-key-'.repeat(4);process.env.JEJAKARSA_KATALOG_LIVE='1';
  const load=n=>require(path.join(root,n));
  const d=load('lib/editorial/opportunity-deadline.ts'), model=load('lib/editorial/opportunity-model.ts'), valid=load('lib/editorial/opportunity-validate.ts'), o=load('lib/editorial/opportunity-store.ts'), sm=load('lib/editorial/model.ts'), sv=load('lib/editorial/validate.ts'), s=load('lib/editorial/store.ts'), owner=load('lib/editorial/owner.ts');
  const pa=load('app/admin/review/cari-lomba/actions.ts'), sa=load('app/admin/review/actions.ts');
  const profile=load('lib/profile-context.ts').EMPTY_PROFILE, eligibility=load('lib/eligibility.ts'), home=load('lib/home-discovery.ts'), rank=load('lib/recommendations.ts'), demos=load('lib/demo-data.ts').competitions;
  await check('SQLite shared connection, HMR reuse, safe path and remote guard',async()=>{
    const local=load('lib/editorial/local-db.ts');
    assert.equal(local.localDatabasePath(),path.join(tmp,'.jejakarsa-local','editor.sqlite'));
    const connections=await Promise.all(Array.from({length:8},()=>local.editorialDatabase()));
    const db=connections[0];assert(connections.every(c=>c===db));assert.equal(openDatabases.size,1);
    assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys,1);
    const modulePath=path.join(root,'lib/editorial/local-db.ts');delete require.cache[modulePath];
    assert.equal(await load('lib/editorial/local-db.ts').editorialDatabase(),db);
    const fieldStore=load('lib/editorial/field-store.ts');
    const before=db.prepare('SELECT total_changes() AS n').get().n;
    for(let i=0;i<8;i++){await fieldStore.fieldCatalog();await o.publicCatalog();await s.publicStories();}
    assert.equal(db.prepare('SELECT total_changes() AS n').get().n,before);assert.equal(openDatabases.size,1);
    try{
      process.env.JEJAKARSA_LOCAL_DB_DIR='relative';assert.throws(local.localDatabasePath,/absolut/);
      process.env.JEJAKARSA_LOCAL_DB_DIR=path.join(tmp,'missing');assert.throws(local.localDatabasePath,/belum tersedia/);assert(!fs.existsSync(process.env.JEJAKARSA_LOCAL_DB_DIR));
      delete process.env.JEJAKARSA_LOCAL_DB_DIR;
      process.env.NODE_ENV='production';await assert.rejects(local.editorialDatabase(),/development/);
      process.env.NODE_ENV='development';process.env.JEJAKARSA_DB_URL='https://example.invalid';await assert.rejects(local.editorialDatabase(),/development/);
    }finally{delete process.env.JEJAKARSA_LOCAL_DB_DIR;delete process.env.JEJAKARSA_DB_URL;process.env.NODE_ENV='development';}
  });
  await check('WIB boundary and invalid dates',()=>{assert(!d.isPastDeadlineWib('2026-12-01',new Date('2026-12-01T16:59:59Z')));assert(d.isPastDeadlineWib('2026-12-01',new Date('2026-12-01T17:00:00Z')));assert(!d.isPastDeadlineWib('2026-02-30',new Date('2026-12-01')));assert.equal(d.expiryInstantWib('2026-12-01').toISOString(),'2026-12-01T17:00:00.000Z');});
  await check('Recommendation policy, 21 days and unknown profile',()=>{const now=new Date('2026-11-01T05:00:00Z');const a={...demos[0],deadline:'2026-11-21',id:'a'},b={...demos[0],deadline:'2026-11-22',id:'b'};assert.equal(home.HOME_MIN_DAYS,21);assert.deepEqual(home.getHomeDiscovery([a,b],profile,now).items.map(x=>x.id),['b']);assert.notEqual(eligibility.assessEligibility(demos[0],profile).state,'eligible');assert.equal(rank.rankByFit(demos,profile).length,demos.length);});
  await check('Kisah archive search, combined filter, reset and featured story',()=>{
    const stories=load('lib/stories.ts').getPublicStories();const {StoryArchive}=load('components/stories/story-archive.tsx');
    function nodes(x){if(Array.isArray(x))return x.flatMap(nodes);if(!x||typeof x!=="object"||!x.props)return [];return [x,...nodes(x.props.children)];}
    function render(){hookIndex=0;return nodes(StoryArchive({stories}));}
    function results(list){return list.filter(x=>x.props.story&&x.props.archive).map(x=>x.props.story.slug);}
    hookValues=[];let list=render();assert.equal(results(list).length,stories.length);assert(results(list).includes(stories[0].slug));
    const button=list.find(x=>x.props["aria-controls"]==="kj-filter-panel");assert.equal(button.props["aria-expanded"],false);button.props.onClick();list=render();assert.equal(list.find(x=>x.props.id==="kj-filter-panel").props.hidden,false);
    list.filter(x=>x.type==="select")[1].props.onChange({target:{value:"Individu"}});list=render();assert.deepEqual(results(list),stories.filter(x=>x.participantType==="Individu").map(x=>x.slug));
    list.find(x=>x.type==="input").props.onChange({target:{value:"nonexistent-query-audit"}});list=render();assert.equal(results(list).length,0);
    list.find(x=>x.type==="button"&&x.props.children?.[0]==="Reset pencarian ").props.onClick();list=render();assert.equal(results(list).length,stories.length);
    list.find(x=>x.type==="input").props.onChange({target:{value:stories[0].participants}});assert(results(render()).includes(stories[0].slug));
    hookValues=[];hookIndex=0;assert.deepEqual(results(nodes(StoryArchive({stories:[stories[0]]}))),[stories[0].slug]);
  });
  await check('Public navigation routes, safe Back origin and session expiry',()=>{
    const n=load('lib/navigation-session.ts'), now=1700000000000;
    assert(n.publicRoute('/opportunities/sample'));assert(n.publicRoute('/kisah-juara/sample'));assert(!n.publicRoute('/admin/review'));assert(!n.publicRoute('//external.test'));
    assert.equal(n.routeKey('/explore','z=1&q=hello%20world'),'/explore?q=hello+world&z=1');
    const session={id:'tab-a',touched:now,routes:{}};
    assert(n.validSession(session,now+n.SESSION_IDLE_MS-1));assert(!n.validSession(session,now+n.SESSION_IDLE_MS));assert(!n.validSession(session,now-1));assert(!n.validSession({id:'a',touched:now,routes:[]},now));
    const entry={session:'tab-a',from:'/explore?q=robot',to:'/opportunities/one'};
    assert.equal(n.returnOrigin(entry,'tab-a',entry.to),entry.from);
    assert.equal(n.returnOrigin(entry,'tab-b',entry.to),null);assert.equal(n.returnOrigin(entry,'tab-a','/opportunities/two'),null);
    assert.equal(n.returnOrigin({...entry,from:'/admin/review'},'tab-a',entry.to),null);assert.equal(n.returnOrigin({...entry,from:'https://external.test'},'tab-a',entry.to),null);
  });
  await check('Scroll restoration uses card anchor, pixel fallback and document bounds',()=>{
    const n=load('lib/navigation-session.ts');const snap={y:800,anchor:{href:'/opportunities/one',offset:90}};
    assert.equal(n.restoreScroll(snap,2000,1200),1110);assert.equal(n.restoreScroll(snap,2000),800);assert.equal(n.restoreScroll(snap,500),500);
    assert.equal(n.restoreScroll(undefined,2000),0);assert.equal(n.restoreScroll({y:-10},2000),0);assert.equal(n.restoreScroll({y:NaN},2000),0);assert.equal(n.restoreScroll(snap,-10),0);
  });
  await check('Navigation storage isolates new visits, view keys, reset and idle expiration',()=>{
    const n=load('lib/navigation-session.ts'), store=new Map();const oldNow=Date.now;let now=1700000000000;Date.now=()=>now;
    store.set(n.NAVIGATION_KEY,JSON.stringify({id:'cloned',touched:now,routes:{'/':{scroll:{y:999}}}}));store.set('jejakarsa.profile','unchanged');
    global.window={performance:{getEntriesByType:()=>[{type:'navigate'}]},sessionStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}};
    try{
      assert.notEqual(n.session().id,'cloned');assert.equal(n.readRoute('/').scroll,undefined);
      n.writeView('/explore','category','Robotika');n.writeView('/explore?q=robot','query','robot');n.writeRoute('/explore',old=>({...old,scroll:{y:700}}));
      assert.equal(n.readView('/explore','category','Semua'),'Robotika');assert.equal(n.readView('/explore?q=robot','category','Semua'),'Semua');assert.equal(n.readRoute('/explore').scroll.y,700);
      n.writeView('/admin/review','query','secret');assert.equal(n.readRoute('/admin/review').views,undefined);
      n.resetRoute('/explore?q=robot');assert.equal(n.readView('/explore?q=robot','query',''),'');assert.equal(n.readRoute('/explore').scroll.y,700);
      now+=n.SESSION_IDLE_MS;assert.equal(n.readRoute('/explore').scroll,undefined);assert.equal(store.get('jejakarsa.profile'),'unchanged');
    }finally{delete global.window;Date.now=oldNow;}
  });
  await check('Cron rejects missing/wrong secret',async()=>{const {GET}=load('app/api/cron/tenggat-lomba/route.ts');delete process.env.CRON_SECRET;assert.equal((await GET(new Request('https://example.org/cron'))).status,401);process.env.CRON_SECRET='audit-only';assert.equal((await GET(new Request('https://example.org/cron',{headers:{authorization:'Bearer wrong'}}))).status,401);});
  await check('Admin rejects unauthenticated actions and bad owner key',async()=>{assert.equal(await owner.isOwner(),false);assert.equal(await owner.signIn('wrong'),false);assert((await pa.writeOpportunity(randomUUID(),1,'delete')).error);assert((await sa.writeStory(randomUUID(),1,'delete')).error);assert(await owner.signIn(process.env.JEJAKARSA_OWNER_KEY));assert(await owner.isOwner());});
  let demoSnapshot,liveSnapshot,withdrawnSnapshot,republishedSnapshot,expiredSnapshot;
  await check('Demo before first publication',async()=>{demoSnapshot=await o.publicCatalog();assert.equal(demoSnapshot.mode,'demo');assert((await s.publicStories()).every(x=>x.status==='sample'));});
  const id=randomUUID();const tomorrow=new Date(Date.now()+3*86400000).toISOString().slice(0,10);
  const draft={...model.emptyOpportunity(),title:'Uji katalog',organizer:'Panitia uji',category:'Teknik',discipline:'Teknik Elektro',summary:'Ringkasan uji',description:'Deskripsi uji',deadline:tomorrow,sources:[{id:'source-1',title:'Sumber uji',url:'https://example.org/guide',kind:'Panduan',checkedAt:tomorrow,note:''}]};
  await check('Opportunity validation and publication gate',()=>{assert(model.editorialIssues(model.emptyOpportunity()).blocking.length>0);assert.throws(()=>valid.validateOpportunity({...draft,deadline:'2026-02-30'}));assert.throws(()=>valid.validateOpportunity({...draft,registrationUrl:'javascript:alert(1)'}));assert.equal(model.editorialIssues(valid.validateOpportunity(draft)).blocking.length,0);});
  let row;
  await check('Opportunity draft, publish, stale version, draft/live separation',async()=>{await o.createOpportunity(id,model.emptyOpportunity());row=await o.readOpportunity(id);assert.equal(row.live,null);let result=await pa.writeOpportunity(id,row.version,'publish',draft);assert(!result.error,result.error);row=await o.readOpportunity(id);assert.equal(row.live.title,draft.title);liveSnapshot=await o.publicCatalog();assert.equal(liveSnapshot.mode,'live');assert(liveSnapshot.items.some(x=>x.id===id));assert((await pa.writeOpportunity(id,1,'save',draft)).error);result=await pa.writeOpportunity(id,row.version,'save',{...draft,title:'Draf baru'});assert(!result.error,result.error);row=await o.readOpportunity(id);assert.equal(row.draft.title,'Draf baru');assert.equal(row.live.title,'Uji katalog');assert(revalidated.length>0);});
  await check('Opportunity withdraw, republish permalink, expire and delete',async()=>{const slug=row.live.slug;let r=await pa.writeOpportunity(id,row.version,'withdraw');assert(!r.error,r.error);withdrawnSnapshot=await o.publicCatalog();assert.equal(withdrawnSnapshot.items.length,0);row=await o.readOpportunity(id);r=await pa.writeOpportunity(id,row.version,'publish',{...draft,title:'Judul revisi'});assert(!r.error,r.error);row=await o.readOpportunity(id);assert.equal(row.live.slug,slug);republishedSnapshot=await o.publicCatalog();assert((await pa.writeOpportunity(id,row.version,'delete')).error);const expired=await o.expireOverdueOpportunities(new Date(tomorrow+'T17:00:00Z'));assert.equal(expired.expired,1);assert.equal((await o.expireOverdueOpportunities(new Date(tomorrow+'T17:00:00Z'))).expired,0);row=await o.readOpportunity(id);assert.equal(row.live,null);assert(row.expired_at);assert.equal((await o.opportunitySummaries())[0].status,'expired');expiredSnapshot=await o.publicCatalog();assert.equal(expiredSnapshot.items.length,0);assert(!(await pa.writeOpportunity(id,row.version,'delete')).error);assert.equal(await o.readOpportunity(id),null);assert.equal((await o.publicCatalog()).mode,'live');});
  const sid=randomUUID(), mid=randomUUID();const sd={...sm.emptyDraft(),title:'Kisah uji',category:'Teknik',participants:'Tim uji',competition:'Lomba uji',achievement:'Juara uji',year:'2026',level:'Nasional',body:[{kind:'p',spans:[{text:'Naskah uji'}]}],achievementChecked:true,publicationApproved:true};
  await check('Story validation and photo access before/after publish',async()=>{assert(sm.publicationIssue({...sd,publicationApproved:false}));assert.equal(sm.publicationIssue(sv.validateDraft(sd)),'');await s.createRow(sid,sm.emptyDraft());await s.addMedia(mid,sid,'/9j/AA==');assert.equal(await s.readMedia(mid,false),null);assert(await s.readMedia(mid,true));const draftWithPhoto={...sd,photo:'/api/kisah-media/'+mid};let r=await sa.writeStory(sid,1,'publish',draftWithPhoto);assert(!r.error,r.error);let sr=await s.readRow(sid);assert.equal(sr.live.title,sd.title);assert(await s.readMedia(mid,false));assert((await sa.writeStory(sid,1,'save',sd)).error);const slug=sr.live.slug;r=await sa.writeStory(sid,sr.version,'withdraw');assert(!r.error,r.error);assert.equal(await s.readMedia(mid,false),null);assert.equal((await s.publicStories()).length,0);sr=await s.readRow(sid);r=await sa.writeStory(sid,sr.version,'publish',{...sd,title:'Kisah revisi'});assert(r.error);r=await sa.writeStory(sid,sr.version,'save',{...sd,title:'Kisah revisi'});assert(!r.error,r.error);sr=await s.readRow(sid);assert.equal(sr.draft.publicationApproved,false);r=await sa.writeStory(sid,sr.version,'publish',{...sr.draft,publicationApproved:true});assert(!r.error,r.error);sr=await s.readRow(sid);assert.equal(sr.live.slug,slug);r=await sa.writeStory(sid,sr.version,'delete');assert(!r.error,r.error);assert.equal(await s.readRow(sid),null);assert.equal(await s.mediaOwner(mid),null);});
  const fields=load('lib/editorial/fields.ts'), fieldStore=load('lib/editorial/field-store.ts'), fieldActions=load('app/admin/review/field-actions.ts'), importer=load('lib/editorial/opportunity-import.ts'), team=load('lib/team-size.ts');
  await check('Partial team bounds are displayed and checked independently',()=>{
    const c={...demos[0],participation:'Tim',minTeamSize:null,maxTeamSize:3,verificationStatus:'verified',requirements:[{id:'t',label:'Tim',field:'teamSize',rule:'team',value:'Maksimal 3 orang',evidence:{status:'verified'}}]};
    const p={...profile,educationLevel:'S1',teamConfirmed:true,canJoinTeam:true,availableTeamMembers:2};
    assert.equal(team.formatTeam(c),'Tim · maksimal 3 orang');assert.equal(team.formatTeam({...c,minTeamSize:2,maxTeamSize:null}),'Tim · minimal 2 orang');assert.equal(team.formatTeam({...c,minTeamSize:3,maxTeamSize:3}),'Tim · 3 orang');assert.equal(team.formatTeam({...c,participation:'Individu'}),'Individu');
    assert.equal(eligibility.assessEligibility(c,p).checks[0].state,'unknown');assert.equal(eligibility.assessEligibility(c,{...p,availableTeamMembers:4}).checks[0].state,'preference-conflict');
    assert.equal(eligibility.assessEligibility({...c,minTeamSize:3,maxTeamSize:null},p).checks[0].state,'preference-conflict');assert.equal(eligibility.assessEligibility({...c,minTeamSize:3,maxTeamSize:null},{...p,availableTeamMembers:4}).checks[0].state,'unknown');assert.equal(eligibility.assessEligibility({...c,minTeamSize:2},p).checks[0].state,'match');
    assert.equal(eligibility.assessEligibility({...c,requirements:c.requirements.map(r=>({...r,evidence:{status:'unverified'}}))},{...p,availableTeamMembers:4}).checks[0].state,'unknown');
    assert(!rank.getFitSignals({...c,minTeamSize:2},{...p,availableTeamMembers:4}).reasons.some(x=>x.includes('Jumlah anggota')));
    assert.equal(model.resolvedRuleValue({rule:'team'},{...draft,minTeamSize:null,maxTeamSize:3}),'Maksimal 3 orang');
  });
  await check('Field management: add, case and alias normalization, collision, version checks',async()=>{
    let cat=await fieldStore.fieldCatalog();const initial=cat.version;
    let r=await fieldActions.editField(initial,'','Robotika',['Robotics']);assert(!r.error,r.error);
    cat=await fieldStore.fieldCatalog();assert.equal(fields.resolveField(cat.fields,'  robotika '),'Robotika');assert.equal(fields.resolveField(cat.fields,'Robotics'),'Robotika');
    assert((await fieldActions.editField(initial,'','Teknologi Pangan',[])).error);assert((await fieldActions.editField(cat.version,'','robotika',[])).error);assert((await fieldActions.editField(cat.version,'','Lainnya',[])).error);
    assert.equal(fields.relatedFields(cat.fields,'Robotika dan Otomasi')[0].key,'Robotika');
    assert.equal(fields.resolveField(cat.fields,'Robotika dan Otomasi'),'Robotika dan Otomasi');
  });
  await check('Field import is draft-only; saved unknown field is shared and survives deletion',async()=>{
    let cat=await fieldStore.fieldCatalog();const version=cat.version;
    const proposal=importer.importOpportunityProposal(JSON.stringify({category:'Teknologi Pangan'}),draft,cat.registry);
    assert.equal(proposal.category,'Teknologi Pangan');assert.equal((await fieldStore.fieldCatalog()).version,version);assert(!fields.findField((await fieldStore.fieldCatalog()).fields,'Teknologi Pangan'));
    const oid=randomUUID();await o.createOpportunity(oid,model.emptyOpportunity());let r=await pa.writeOpportunity(oid,1,'save',proposal);assert(!r.error,r.error);assert(!r.warning,r.warning);
    cat=await fieldStore.fieldCatalog();assert(fields.findField(cat.fields,'Teknologi Pangan'));assert.equal(cat.counts['Teknologi Pangan'].opportunities,1);assert(!(await o.publicCatalog()).items.some(x=>x.category==='Teknologi Pangan'));
    assert(!(await pa.writeOpportunity(oid,r.version,'delete')).error);assert(fields.findField((await fieldStore.fieldCatalog()).fields,'Teknologi Pangan'));
  });
  await check('Shared fields, rename, merge and archive preserve published snapshots',async()=>{
    const oid=randomUUID(),storyId=randomUUID();await o.createOpportunity(oid,model.emptyOpportunity());await s.createRow(storyId,sm.emptyDraft());
    let op=await pa.writeOpportunity(oid,1,'publish',{...draft,category:'  ROBOTIKA '});assert(!op.error,op.error);let st=await sa.writeStory(storyId,1,'publish',{...sd,category:'Robotics'});assert(!st.error,st.error);
    const original=(await o.readOpportunity(oid)).live;const originalStory=(await s.readRow(storyId)).live;
    let cat=await fieldStore.fieldCatalog();assert.deepEqual(cat.counts.Robotika,{opportunities:1,stories:1});
    let r=await fieldActions.editField(cat.version,'Robotika','Robotika dan Otomasi',['Robotics']);assert(!r.error,r.error);
    assert.equal((await o.publicCatalog()).items.find(x=>x.id===oid).category,'Robotika dan Otomasi');assert.equal((await s.publicStories()).find(x=>x.slug===originalStory.slug).category,'Robotika dan Otomasi');
    assert.deepEqual((await o.readOpportunity(oid)).live,original);assert.deepEqual((await s.readRow(storyId)).live,originalStory);
    cat=await fieldStore.fieldCatalog();assert.equal(fields.findField(cat.fields,'Robotika dan Otomasi').key,'Robotika');
    r=await fieldActions.manageFieldState(cat.version,'Robotika','merge','Inovasi & Teknologi');assert(!r.error,r.error);
    cat=await fieldStore.fieldCatalog();assert.equal(fields.findField(cat.fields,'Robotika dan Otomasi').key,'Inovasi & Teknologi');assert.equal(fields.findField(cat.fields,'Robotics').key,'Inovasi & Teknologi');assert.deepEqual(cat.counts['Inovasi & Teknologi'],{opportunities:1,stories:1});
    assert.equal((await o.publicCatalog()).items.find(x=>x.id===oid).category,'Inovasi & Teknologi');assert.equal((await s.publicStories()).find(x=>x.slug===originalStory.slug).category,'Inovasi & Teknologi');
    r=await fieldActions.manageFieldState(cat.version,'Inovasi & Teknologi','archive');assert(!r.error,r.error);
    const newId=randomUUID();await o.createOpportunity(newId,model.emptyOpportunity());assert((await pa.writeOpportunity(newId,1,'save',{...draft,category:'Robotics'})).error);
    assert(!(await pa.writeOpportunity(oid,op.version,'save',{...draft,category:'Robotika'})).error);assert.equal((await o.publicCatalog()).items.find(x=>x.id===oid).category,'Inovasi & Teknologi');
    cat=await fieldStore.fieldCatalog();r=await fieldActions.manageFieldState(cat.version,'Inovasi & Teknologi','restore');assert(!r.error,r.error);assert(!(await pa.writeOpportunity(newId,1,'save',{...draft,category:'Robotics'})).error);
    assert.equal((await o.readOpportunity(newId)).draft.category,'Inovasi & Teknologi');assert(sm.publicationIssue({...sd,category:''}));
  });
  await check('Controlled filter labels/aliases preserve canonical rules and reject unknown values',async()=>{
    let cat=await fieldStore.fieldCatalog();let r=await fieldActions.editFilterLabel(cat.version,'mode','Online','Daring');assert(!r.error,r.error);
    cat=await fieldStore.fieldCatalog();r=await fieldActions.editFilterAlias(cat.version,'feeStatus','Gratis','Tanpa biaya');assert(!r.error,r.error);
    cat=await fieldStore.fieldCatalog();const d=importer.importOpportunityProposal(JSON.stringify({feeStatus:'Tanpa biaya',mode:'Daring',stages:[{title:'Seleksi',date:'2027-12-01',mode:'Daring'}]}),draft,cat.registry);
    assert.equal(d.feeStatus,'Gratis');assert.equal(d.feeAmount,0);assert.equal(d.mode,'Online');assert.equal(d.stages[0].mode,'Online');
    assert.throws(()=>importer.importOpportunityProposal(JSON.stringify({feeStatus:'Gratis/Berbayar'}),draft,cat.registry));
    assert((await fieldActions.editFilterLabel(cat.version,'mode','Offline','Daring')).error);
  });
  await check('Filter JSON: read-only preview, batch commit, shared labels and idempotence',async()=>{
    let cat=await fieldStore.fieldCatalog();const version=cat.version;
    const raw=JSON.stringify({fields:[{name:'Robotika Maritim',aliases:['Marine Robotics','Robot Laut']},{name:'Teknologi Pangan',aliases:['Food Tech']}],filters:[{kind:'feeStatus',value:'Gratis',aliases:['Free','Free of charge','Tanpa biaya']},{kind:'participation',value:'Tim',aliases:['Team']},{kind:'mode',value:'Hybrid',label:'Hibrida',aliases:['Mixed mode']}]});
    let r=await fieldActions.importFilters(version,raw,false);assert(!r.error,r.error);assert(r.changes.length>=7);assert.equal((await fieldStore.fieldCatalog()).version,version);assert(!fields.findField((await fieldStore.fieldCatalog()).fields,'Robotika Maritim'));
    r=await fieldActions.importFilters(version,raw,true);assert(!r.error,r.error);cat=await fieldStore.fieldCatalog();assert.equal(cat.version,version+1);
    assert.equal(fields.resolveField(cat.fields,'Marine Robotics'),'Robotika Maritim');assert.equal(fields.resolveField(cat.fields,'Food Tech'),'Teknologi Pangan');assert.equal(fields.resolveFilter(cat.registry,'feeStatus','FREE OF CHARGE'),'Gratis');assert.equal(fields.resolveFilter(cat.registry,'participation','Team'),'Tim');assert.equal(fields.resolveFilter(cat.registry,'mode','Hibrida'),'Hybrid');
    const d=importer.importOpportunityProposal(JSON.stringify({category:'Marine Robotics',feeStatus:'Free',participation:'Team',mode:'Hibrida'}),draft,cat.registry);assert.equal(d.category,'Marine Robotics');assert.equal(d.feeStatus,'Gratis');assert.equal(d.feeAmount,0);assert.equal(d.participation,'Tim');assert.equal(d.mode,'Hybrid');
    r=await fieldActions.importFilters(cat.version,raw,true);assert(!r.error,r.error);assert.equal(r.changes.length,0);assert.equal((await fieldStore.fieldCatalog()).version,cat.version);
    const oid=randomUUID();await o.createOpportunity(oid,model.emptyOpportunity());const saved=await pa.writeOpportunity(oid,1,'save',d);assert(!saved.error,saved.error);assert.equal((await o.readOpportunity(oid)).draft.category,'Robotika Maritim');
  });
  await check('Filter JSON: explicit removal, rename alias, reset label and preserve omitted data',async()=>{
    let cat=await fieldStore.fieldCatalog();const raw=JSON.stringify({filters:[{kind:'feeStatus',value:'Gratis',aliases:['No entry fee'],removeAliases:['Free of charge']},{kind:'mode',value:'Hybrid',label:''}]});
    const r=await fieldActions.importFilters(cat.version,raw,true);assert(!r.error,r.error);cat=await fieldStore.fieldCatalog();assert.equal(fields.resolveFilter(cat.registry,'feeStatus','Free of charge'),'Free of charge');assert.equal(fields.resolveFilter(cat.registry,'feeStatus','No entry fee'),'Gratis');assert.equal(fields.resolveFilter(cat.registry,'feeStatus','Free'),'Gratis');assert.equal(fields.filterLabel(cat.registry.labels,'mode','Hybrid'),'Hybrid');assert.equal(fields.resolveFilter(cat.registry,'mode','Hibrida'),'Hybrid');assert.equal(fields.resolveField(cat.fields,'Marine Robotics'),'Robotika Maritim');
  });
  await check('Filter JSON: invalid enum, collision, unknown keys and stale writes are atomic',async()=>{
    const cat=await fieldStore.fieldCatalog();const bad=[
      '{',JSON.stringify({fields:[{name:'Tidak Jadi'}],filters:[{kind:'feeStatus',value:'Gratis/Berbayar'}]}),
      JSON.stringify({fields:[{name:'Tidak Jadi',aliases:['Marine Robotics']}]}),
      JSON.stringify({fields:[{name:'Tidak Jadi'}],filters:[{kind:'feeStatus',value:'Berbayar',aliases:['Free']}]}),
      JSON.stringify({filters:[{kind:'mode',value:'Offline',label:'Daring'}]}),
      JSON.stringify({filters:[{kind:'feeStatus',value:'Gratis',removeAliases:['Tidak ada']}]}),
      JSON.stringify({fields:[{name:'Tidak Jadi',archived:true}]}),
      JSON.stringify({fields:[{name:'Lainnya'}]}),
      JSON.stringify({filters:[{kind:'__proto__',value:'x'}]}),
      JSON.stringify({filters:[{kind:'mode',value:'Online',aliases:'Virtual'}]}),
    ];
    for(const raw of bad){assert((await fieldActions.importFilters(cat.version,raw,true)).error,raw);assert.deepEqual((await fieldStore.fieldCatalog()).registry,cat.registry);assert.equal((await fieldStore.fieldCatalog()).version,cat.version);}
    assert((await fieldActions.importFilters(cat.version-1,JSON.stringify({fields:[{name:'Tidak Jadi'}]}),true)).error);assert(!fields.findField((await fieldStore.fieldCatalog()).fields,'Tidak Jadi'));
  });
  const reviewDraft={...draft,level:['D3','D4','S1'],participation:'Tim',minTeamSize:2,maxTeamSize:3,feeStatus:'Gratis',feeAmount:0,feeNote:'Rp150.000 per tim jika lolos.',requirements:[
    {id:'rule-level',label:'Jenjang',field:'educationLevel',rule:'levels',value:'D3, D4 atau S1',allowedPrograms:'',sourceId:'source-1',quote:'Mahasiswa S1/D4/D3.',location:'Halaman 4',review:'verified',note:''},
    {id:'rule-manual',label:'Biaya tahap lanjutan',field:'fee',rule:'manual',value:'Rp150.000 per tim jika lolos.',allowedPrograms:'',sourceId:'source-1',quote:'Tim lolos membayar Rp150.000.',location:'Halaman 5',review:'verified',note:''},
    {id:'rule-team',label:'Ukuran dan asal tim',field:'teamSize',rule:'team',value:'2–3 orang',allowedPrograms:'',sourceId:'source-1',quote:'Tim 2–3 orang dari perguruan tinggi yang sama.',location:'Halaman 4',review:'verified',note:''},
  ]};
  const liveReview=()=>model.toPublishedCompetition(valid.validateOpportunity(reviewDraft),'review-test',null,new Date().toISOString());
  const fitProfile={...profile,educationLevel:'D4',teamConfirmed:true,canJoinTeam:true,availableTeamMembers:2,budgetConfirmed:true,budget:100000};
  await check('Manual verified evidence is not an automated match or an unverified source',()=>{
    const c=liveReview();const result=eligibility.assessEligibility(c,fitProfile);
    const manual=result.checks.find(x=>x.requirement.id==='rule-manual');assert.equal(manual.requirement.evidence.status,'verified');assert.equal(manual.state,'unknown');assert.equal(manual.explanation,'');assert.equal(result.state,'needs-review');
    const {EligibilityPanel}=load('components/eligibility-panel.tsx');
    function nodes(x){if(Array.isArray(x))return x.flatMap(nodes);if(!x||typeof x!=='object'||!x.props)return [];return [x,...nodes(x.props.children)];}
    const el=nodes(EligibilityPanel({competition:c,profile:fitProfile}));
    const labels=el.filter(x=>x.props.className?.startsWith?.('check-state')).map(x=>x.props.children);
    assert(labels.includes('Sumber diperiksa'));assert(!labels.includes('Belum terverifikasi'));assert.equal(labels.length,3);
    assert(el.some(x=>x.props.children==='Informasi belum tercatat'));
    assert(!JSON.stringify(EligibilityPanel({competition:c,profile})).includes('Ketentuan pada sumber belum cukup jelas atau belum terverifikasi.'));
  });
  await check('D4 supported and legacy missing D4 cannot produce an automatic rejection',()=>{
    const c=liveReview();assert.equal(eligibility.assessEligibility(c,fitProfile).checks[0].state,'match');
    assert.equal(eligibility.assessEligibility(c,{...fitProfile,educationLevel:'SMA'}).checks[0].state,'mismatch');
    assert.equal(eligibility.assessEligibility({...c,level:['D3','S1']},fitProfile).checks[0].state,'unknown');
    assert(model.editorialIssues({...reviewDraft,level:['D3','S1']}).blocking.some(x=>x.includes('D4')));
    assert.equal(valid.validateOpportunity({...reviewDraft,level:['SMA','D3','D4','S1','S2','Umum']}).level.length,6);
  });
  await check('Compound team condition remains uncertain; fee note and source gating',()=>{
    const c=liveReview();assert.equal(eligibility.assessEligibility(c,fitProfile).checks[2].state,'unknown');
    assert.equal(eligibility.assessEligibility(c,{...fitProfile,availableTeamMembers:1}).checks[2].state,'preference-conflict');
    assert.equal(eligibility.formatCompetitionFee(c),'Gratis (pendaftaran)');
    assert(!rank.getFitSignals(c,fitProfile).reasons.some(x=>x.includes('Tidak ada biaya')||x.includes('Jumlah anggota')));
    const bogus={...c,requirements:c.requirements.map(x=>({...x,evidence:{...x.evidence,sourceUrl:'https://jejakarsa.vercel.app'}}))};
    assert(eligibility.assessEligibility(bogus,fitProfile).checks.every(x=>x.state==='unknown'));
    const bad={...reviewDraft,sources:reviewDraft.sources.map(x=>({...x,url:'https://jejakarsa.vercel.app'}))};
    assert(model.editorialIssues(bad).blocking.some(x=>x.includes('beranda Jejakarsa')));
    assert.equal(model.reviewedEvidence(bad.requirements[0],bad).status,'unverified');
  });
  await check('Partial JSON keeps reviewed evidence; changed dependencies revoke only affected checks',()=>{
    const p=importer.importOpportunityProposal(JSON.stringify({summary:'Ringkasan baru'}),reviewDraft);
    assert.deepEqual(p.requirements,reviewDraft.requirements);assert.deepEqual(p.sources,reviewDraft.sources);
    const d=importer.importOpportunityProposal(JSON.stringify({minTeamSize:3}),reviewDraft);
    assert.deepEqual(d.requirements.map(x=>x.review),['verified','verified','unverified']);
    const fee=importer.importOpportunityProposal(JSON.stringify({feeNote:'Biaya diperbarui'}),reviewDraft);
    assert.deepEqual(fee.requirements.map(x=>x.review),['verified','unverified','verified']);
    const identity=importer.importOpportunityProposal(JSON.stringify({edition:'Edisi lain'}),reviewDraft);
    assert(identity.requirements.every(x=>x.review==='unverified'));
  });
  await check('Full JSON retains exact evidence only; changed quote, missing source and fake review',()=>{
    const raw={sources:reviewDraft.sources.map(x=>({...x,id:'s1',checkedAt:'2099-01-01'})),requirements:reviewDraft.requirements.map(x=>({...x,sourceId:'s1',review:'verified'}))};
    const p=importer.importOpportunityProposal(JSON.stringify(raw),reviewDraft);
    assert.deepEqual(p.requirements,reviewDraft.requirements);assert.deepEqual(p.sources,reviewDraft.sources);
    raw.requirements[1].quote='Kutipan baru';
    const changed=importer.importOpportunityProposal(JSON.stringify(raw),reviewDraft);
    assert.deepEqual(changed.requirements.map(x=>x.review),['verified','unverified','verified']);
    const replaced=importer.importOpportunityProposal(JSON.stringify({...raw,sources:[{...raw.sources[0],url:'https://example.org/new'}]}),reviewDraft);
    assert(replaced.requirements.every(x=>x.review==='unverified'));assert.equal(replaced.sources[0].checkedAt,'');
    assert.throws(()=>importer.importOpportunityProposal(JSON.stringify({sources:[]}),reviewDraft));
    assert.throws(()=>importer.importOpportunityProposal(JSON.stringify({requirements:[{...raw.requirements[0],sourceId:'not-found'}]}),reviewDraft));
    assert.throws(()=>importer.importOpportunityProposal(JSON.stringify({preparation:[{title:'Tugas',mandatory:'false'}]}),reviewDraft));
    assert.throws(()=>importer.importOpportunityProposal(JSON.stringify({stages:[{title:'Final',date:'2027-01-01'}]}),reviewDraft));
  });
  await check('Kisah Markdown preserves supported blocks and rejects malformed table',()=>{
    const {parseManuscript}=load('lib/editorial/manuscript.ts');
    const body=parseManuscript('Paragraf **tebal**.\n\n| Tahap | Kegiatan |\n| --- | --- |\n| Awal | *Riset* |\n\n---\n\n> [!NOTE]\n> Catatan\n\n- Satu\n- Dua');
    assert.deepEqual(body.map(x=>x.kind),['p','table','divider','highlight','ul']);assert.equal(body[1].rows[1][1][0].italic,true);
    assert.throws(()=>parseManuscript('| A | B |\n| --- | --- |\n| Satu |'));
    assert.deepEqual(sv.validateBody(body),body);
  });
  await check('Kisah semantic table styling is opt-in; Cari Lomba renderer unchanged',()=>{
    const {StoryBody}=load('components/editorial/story-body.tsx');const {parseManuscript}=load('lib/editorial/manuscript.ts');
    const body=parseManuscript('| Tahap | Aktivitas |\n| --- | --- |\n| Awal | Riset |\n\n---\n\n> [!NOTE]\n> Catatan');
    const flatten=node=>Array.isArray(node)?node.flatMap(flatten):node&&typeof node==='object'?[node,...flatten(node.props?.children)]:[];
    const story=flatten(StoryBody({body,structured:true}));const other=flatten(StoryBody({body}));
    assert.equal(story.filter(n=>n.type==='th'&&n.props.scope==='col').length,2);assert(story.some(n=>n.type==='thead'));assert(story.some(n=>n.props?.className==='tableScroll'));
    assert.equal(other.filter(n=>n.type==='th').length,0);assert.equal(other.filter(n=>n.type==='td').length,4);assert(!other.some(n=>n.props?.className==='tableScroll'));
  });
  await check('Kisah publication rejects impossible year or missing level',()=>{
    assert(sm.publicationIssue({...sd,year:'0000'}));assert(sm.publicationIssue({...sd,year:String(new Date().getUTCFullYear()+1)}));assert(sm.publicationIssue({...sd,level:''}));assert.equal(sm.publicationIssue(sd),'');
  });
  await check('Kisah approved draft changes require fresh confirmation, keep old live',async()=>{
    const id=randomUUID();await s.createRow(id,sm.emptyDraft());let r=await sa.writeStory(id,1,'publish',sd);assert(!r.error,r.error);
    let row=await s.readRow(id);const live=row.live;const updated={...row.draft,achievement:'Juara I',body:[{kind:'p',spans:[{text:'Naskah baru'}]}]};
    assert((await sa.writeStory(id,row.version,'publish',updated)).error);r=await sa.writeStory(id,row.version,'save',updated);assert(!r.error,r.error);row=await s.readRow(id);assert.equal(row.draft.achievementChecked,false);assert.equal(row.draft.publicationApproved,false);assert.deepEqual(row.live,live);
    assert((await sa.writeStory(id,row.version,'publish',row.draft)).error);r=await sa.writeStory(id,row.version,'publish',{...row.draft,achievementChecked:true,publicationApproved:true});assert(!r.error,r.error);
    row=await s.readRow(id);assert.equal(row.live.achievement,'Juara I');assert.equal(row.live.slug,live.slug);
    r=await sa.writeStory(id,row.version,'save',{...row.draft,accent:'clay',featured:true});assert(!r.error,r.error);row=await s.readRow(id);assert.equal(row.draft.achievementChecked,true);assert.equal(row.draft.publicationApproved,true);
    r=await sa.writeStory(id,row.version,'save',{...row.draft,body:[{kind:'p',spans:[{text:'Koreksi'}]}]});assert(!r.error,r.error);row=await s.readRow(id);assert.equal(row.draft.achievementChecked,true);assert.equal(row.draft.publicationApproved,false);
    assert(!(await sa.writeStory(id,row.version,'delete')).error);
  });
  await check('Editor issue navigation maps real blocks and keeps publication rules',()=>{
    const ui=load('components/editorial/editor-issues.tsx');
    const empty=model.emptyOpportunity();
    const target=(d,pattern)=>model.editorialIssueDetails(d).blocking.find(x=>pattern.test(x.message))?.sections;
    const warning=(d,pattern)=>model.editorialIssueDetails(d).warnings.find(x=>pattern.test(x.message))?.sections;
    const home='https://jejakarsa.vercel.app';
    const badSources={...draft,sources:draft.sources.map(x=>({...x,url:home}))};
    assert.deepEqual(target(badSources,/beranda Jejakarsa/),['sources']);
    assert.deepEqual(target({...draft,guideUrl:home},/beranda Jejakarsa/),['identity']);
    assert.deepEqual(target({...badSources,registrationUrl:home,guideUrl:home},/beranda Jejakarsa/),['sources','identity']);
    assert.deepEqual(target(empty,/Nama resmi lomba/),['identity']);
    assert.deepEqual(target(empty,/tautan sumber resmi/),['sources']);
    assert.deepEqual(target({...reviewDraft,level:['D3','S1']},/D4/),['identity','rules']);
    assert.deepEqual(target({...draft,preparation:[{id:'prep-1',title:'',detail:'',sourceId:'',mandatory:true}]},/judul tiap langkah/),['steps']);
    assert.deepEqual(warning(empty,/Jam atau zona/),['identity']);
    assert.deepEqual(warning(empty,/Daftar persiapan/),['steps']);
    assert.deepEqual(warning(empty,/belum mempunyai butir/),['rules']);
    for(const d of [empty,draft,reviewDraft,badSources,{...badSources,guideUrl:home}]){
      const detailed=model.editorialIssueDetails(d);const original=model.editorialIssues(d);
      assert.deepEqual(original.blocking,detailed.blocking.map(x=>x.message));
      assert.deepEqual(original.warnings,detailed.warnings.map(x=>x.message));
      for(const issue of [...detailed.blocking,...detailed.warnings])assert(issue.sections.length&&issue.sections.every(x=>x in ui.opportunitySections));
    }
    assert.deepEqual(sm.publicationIssues(sd),[]);
    const missing=sm.publicationIssues({...sm.emptyDraft(),credits:[{role:'Penulis',name:'',profiles:[]}]});
    assert.deepEqual([...new Set(missing.flatMap(x=>x.sections))],Object.keys(ui.storySections));
    assert.equal(sm.publicationIssue(sm.emptyDraft()),missing[0].message);
    assert.equal(sm.publicationIssue({...sd,year:'0000'}),sm.publicationIssues({...sd,year:'0000'})[0].message);
    const flat=n=>Array.isArray(n)?n.flatMap(flat):n&&typeof n==='object'?(typeof n.type==='function'?flat(n.type(n.props)):[n,...flat(n.props?.children)]):[];
    for(const [sections,file] of [[ui.opportunitySections,'app/admin/review/cari-lomba/[id]/editor.tsx'],[ui.storySections,'components/editorial/story-editor.tsx']]){
      const actual=fs.readFileSync(path.join(root,file),'utf8');
      const links=flat(ui.EditorSectionNav({sections})).filter(n=>n.type==='a');
      assert.equal(links.length,5);
      for(const a of links){const id=a.props.href.slice(1);assert.equal(actual.split(`id="${id}"`).length,2,`Expected one target: ${id}`);}
    }
    const issue=model.editorialIssueDetails({...badSources,guideUrl:home}).blocking.find(x=>x.message.includes('beranda Jejakarsa'));
    const links=flat(ui.EditorIssueList({blocking:[issue],sections:ui.opportunitySections,clearMessage:'Lengkap'})).filter(n=>n.type==='a');
    assert.deepEqual(links.map(n=>n.props.href),['#sources','#identity']);
    assert(links.every(n=>n.props['aria-label']&&n.props.target===undefined));
    const previousDocument=global.document;let focused=0,scrolled=0,prevented=0;
    try {
      global.document={getElementById:id=>id==='sources'?{focus:opts=>{assert(opts.preventScroll);focused++;},scrollIntoView:opts=>{assert.equal(opts.block,'start');scrolled++;}}:null};
      links[0].props.onClick({currentTarget:{hash:'#sources'},preventDefault:()=>prevented++});
      assert.deepEqual([focused,scrolled,prevented],[1,1,1]);
      links[0].props.onClick({ctrlKey:true,currentTarget:{hash:'#sources'},preventDefault:()=>prevented++});
      links[1].props.onClick({currentTarget:{hash:'#identity'},preventDefault:()=>prevented++});
      assert.deepEqual([focused,scrolled,prevented],[1,1,1]);
    } finally {if(previousDocument===undefined)delete global.document;else global.document=previousDocument;}

  });
  await check('Compare selection cleanup preserves valid IDs and tolerates catalog failure',()=>{
    const {reconcileCompareIds:clean,toggleCompareId:toggle}=load('lib/compare-selection.ts');
    const ids=['a','b','c','d'].map(id=>({id}));
    assert.deepEqual(clean(['demo-1','demo-2'],ids,'live'),[]);
    assert.deepEqual(clean(['a','withdrawn','b','a','c','d'],ids,'live'),['a','b','c']);
    assert.deepEqual(clean(['a','b'],[],'live'),[]);
    assert.deepEqual(clean(['a','b'],[],'unavailable'),['a','b']);
    assert.deepEqual(clean(['demo-1','a'],[{id:'demo-1'}],'demo'),['demo-1']);
    assert.deepEqual(clean({id:'a'},ids,'live'),[]);
    assert.deepEqual(clean([null,1,'','  ','a'],ids,'live'),['a']);
    assert.deepEqual(toggle(['withdrawn','a','b'],'c',ids,'live'),['a','b','c']);
    assert.deepEqual(toggle(['a','b','c'],'d',ids,'live'),['a','b','c']);
    assert.deepEqual(toggle(['a','b','c'],'b',ids,'live'),['a','c']);
    assert.deepEqual(toggle(['a'],'withdrawn',ids,'live'),['a']);
    assert.deepEqual(toggle(['a'],'b',ids,'unavailable'),['a']);
  });
  await check('Catalog fields and profile preferences share published labels, aliases and dormant values',()=>{
    const {catalogCategories,activePreferredCategories,savePreferredCategories}=load('lib/profile-context.ts');
    const fields=[{key:'Robotika',label:'Robotika Maritim',aliases:['Marine Robotics'],history:['Robotika Lama']},{key:'Draf saja',label:'Draf saja',aliases:[]}];
    const available=catalogCategories([{category:'Robotika Maritim'},{category:'Analisis Data'},{category:'Robotika Maritim'},{category:'Semua'},{category:''}]);
    assert.deepEqual(available,['Robotika Maritim','Analisis Data']);
    const previous=['Robotika Lama','Marine Robotics','Pemrograman','Draf saja',null,42];
    assert.deepEqual(activePreferredCategories(previous,fields,available),['Robotika Maritim']);
    assert.deepEqual(savePreferredCategories(previous,['Analisis Data','Draf saja'],fields,available,false),['Pemrograman','Draf saja','Analisis Data']);
    assert.deepEqual(savePreferredCategories(['Robotika','Pemrograman'],['Marine Robotics'],fields,available,false),['Pemrograman','Robotika']);
    assert.deepEqual(savePreferredCategories(['Robotika','Pemrograman'],[],[],[],true),['Robotika','Pemrograman']);
    assert.deepEqual(savePreferredCategories(['Robotika','Pemrograman'],[],fields,[],false),['Robotika','Pemrograman']);
    assert.deepEqual(activePreferredCategories(['Robotika','Pemrograman'],fields,[]),[]);
    assert.deepEqual(activePreferredCategories(['Robotika','Pemrograman'],fields,['Pemrograman','Robotika Maritim']),['Robotika Maritim','Pemrograman']);
  });
  await check('AppProvider cleans browser storage and shared count on catalog changes',()=>{
    // A deterministic hook harness exercises the actual provider, not React DOM.
    const slots=[], pending=[]; let index=0,dirty=false;
    const same=(a,b)=>a&&b&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
    const memo=(fn,deps)=>{const i=index++;if(!slots[i]||!same(slots[i].deps,deps))slots[i]={deps,value:fn()};return slots[i].value;};
    providerHooks={createContext:()=>({Provider:'mock-provider'}),useContext:()=>null,useMemo:memo,useRef:init=>{const i=index++;if(!slots[i])slots[i]={current:init};return slots[i];},useCallback:(fn,deps)=>memo(()=>fn,deps),useState:init=>{const i=index++;if(!slots[i])slots[i]={value:typeof init==='function'?init():init};return [slots[i].value,v=>{const next=typeof v==='function'?v(slots[i].value):v;if(!Object.is(next,slots[i].value)){slots[i].value=next;dirty=true;}}];},useEffect:(fn,deps)=>{const i=index++;if(!slots[i]||!same(slots[i].deps,deps)){slots[i]={deps};pending.push(fn);}}};
    const previousStorage=global.localStorage;
    const key='jejakarsa-compare-v1', workspaceKey='jejakarsa-workspace-v1';
    const saved=[{competitionId:'old',status:'saved',checklist:{task:true},notes:'Jangan dihapus',updatedAt:'2026-11-01'}];
    const profileKey='jejakarsa-profile-v1';
    const store=new Map([[key,JSON.stringify(['demo-1','demo-2'])],[workspaceKey,JSON.stringify(saved)],[profileKey,JSON.stringify({...profile,preferredCategories:['Pemrograman','Robotika Lama']})]]);
    let writes=0;global.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>{writes++;store.set(k,String(v));}};
    try {
      const {AppProvider}=load('components/app-provider.tsx');
      const a={...demos[0],id:'a',category:'Robotika Maritim'}, b={...demos[0],id:'b',category:'Analisis Data'}, c={...demos[0],id:'c',category:'Analisis Data'};
      const props={children:null,fields:[{key:'Robotika',label:'Robotika Maritim',aliases:[],history:['Robotika Lama']}],competitions:[a,b,c],catalogMode:'live'};
      const render=()=>{let value;for(let i=0;i<10;i++){index=0;dirty=false;value=AppProvider(props).props.value;for(const effect of pending.splice(0))effect();if(!dirty)return value;}throw Error('Provider did not settle');};
      let ctx=render();assert.deepEqual(ctx.compareIds,[]);assert.equal(store.get(key),'[]');assert.deepEqual(ctx.workspace,[]);assert.equal(store.get(workspaceKey),'[]');
      assert.deepEqual(ctx.availableCategories,['Robotika Maritim','Analisis Data']);assert.deepEqual(ctx.profile.preferredCategories,['Robotika Maritim']);
      ctx.updateProfile({...ctx.profile,preferredCategories:['Analisis Data']});ctx=render();assert.deepEqual(ctx.profile.preferredCategories,['Analisis Data']);assert.deepEqual(JSON.parse(store.get(profileKey)).preferredCategories,['Pemrograman','Analisis Data']);
      ctx.toggleCompare('a');ctx=render();ctx.toggleCompare('b');ctx=render();ctx.toggleCompare('c');ctx=render();assert.deepEqual(ctx.compareIds,['a','b','c']);
      props.competitions=[];props.catalogMode='unavailable';ctx=render();assert.deepEqual(ctx.compareIds,['a','b','c']);assert.equal(store.get(key),'["a","b","c"]');
      assert.deepEqual(ctx.availableCategories,[]);ctx.updateProfile({...ctx.profile,studyProgram:'Teknik Elektro'});ctx=render();assert.deepEqual(JSON.parse(store.get(profileKey)).preferredCategories,['Pemrograman','Analisis Data']);
      props.competitions=[b,c];props.catalogMode='live';ctx=render();assert.deepEqual(ctx.compareIds,['b','c']);assert.equal(store.get(key),'["b","c"]');
      props.competitions=[a,b,c];ctx=render();assert.deepEqual(ctx.compareIds,['b','c']);ctx.toggleCompare('a');ctx=render();assert.deepEqual(ctx.compareIds,['b','c','a']);
      props.competitions=[];ctx=render();assert.deepEqual(ctx.compareIds,[]);assert.equal(store.get(key),'[]');assert.deepEqual(JSON.parse(store.get(workspaceKey)),[]);
      // First load during outage keeps previous selections until a known catalog arrives.
      slots.length=0;store.set(key,'["demo-1","a"]');props.catalogMode='unavailable';ctx=render();assert.deepEqual(ctx.compareIds,['demo-1','a']);
      props.catalogMode='live';props.competitions=[a];ctx=render();assert.deepEqual(ctx.compareIds,['a']);assert.equal(store.get(key),'["a"]');
      const selectSnapshot=snapshot=>{props.catalogMode=snapshot.mode;props.competitions=snapshot.items;return render();};
      const savedItem=(competitionId,notes='Catatan asli')=>({competitionId,status:'preparing',checklist:{task:true},notes,updatedAt:'2026-11-01'});
      const idsOf=items=>items.map(item=>item.competitionId);
      // Actual snapshots collected from the real SQLite publication lifecycle above.
      const demoId=demoSnapshot.items[0].id, realId=liveSnapshot.items[0].id;
      slots.length=0;store.set(key,JSON.stringify([demoId]));store.set(workspaceKey,JSON.stringify([savedItem(demoId)]));
      ctx=selectSnapshot(demoSnapshot);assert.deepEqual(idsOf(ctx.workspace),[demoId]);assert.deepEqual(ctx.compareIds,[demoId]);
      const {AppFrame}=load('components/app-frame.tsx');
      const nodes=x=>Array.isArray(x)?x.flatMap(nodes):x&&typeof x==='object'&&x.props?[x,...nodes(x.props.children)]:[];
      function badges(context){const oldState=providerHooks.useState,oldContext=providerHooks.useContext;providerHooks.useContext=()=>context;providerHooks.useState=init=>[init,()=>{}];try{return nodes(AppFrame({children:null})).filter(n=>n.props.className==='nav-count').map(n=>n.props.children);}finally{providerHooks.useState=oldState;providerHooks.useContext=oldContext;}}
      assert.deepEqual(badges(ctx),[1,1,1,1]); // desktop and mobile share the same source
      ctx=selectSnapshot(liveSnapshot);assert.deepEqual(ctx.workspace,[]);assert.deepEqual(ctx.compareIds,[]);assert.deepEqual(badges(ctx),[]);assert.equal(store.get(key),'[]');assert.equal(store.get(workspaceKey),'[]');
      ctx.toggleSaved(demoId);ctx.toggleCompare(demoId);ctx=render();assert.deepEqual(ctx.workspace,[]);assert.deepEqual(ctx.compareIds,[]);
      ctx.toggleSaved(realId);ctx.toggleCompare(realId);ctx=render();ctx.updateNotes(realId,'Catatan yang valid');ctx.updateStatus(realId,'preparing');ctx=render();
      const validSaved=JSON.parse(store.get(workspaceKey));assert.deepEqual(idsOf(ctx.workspace),[realId]);assert.deepEqual(ctx.compareIds,[realId]);assert.deepEqual(badges(ctx),[1,1,1,1]);
      const writesBeforeRefresh=writes;ctx=selectSnapshot({...liveSnapshot,items:liveSnapshot.items.map(item=>({...item}))});assert.equal(writes,writesBeforeRefresh);assert.deepEqual(JSON.parse(store.get(workspaceKey)),validSaved);
      // During a real outage retain stored choices, but do not show unverified counts.
      ctx=selectSnapshot({mode:'unavailable',items:[]});assert.deepEqual(JSON.parse(store.get(workspaceKey)),validSaved);assert.deepEqual(ctx.compareIds,[realId]);assert.deepEqual(badges(ctx),[]);
      ctx=selectSnapshot(liveSnapshot);assert.equal(ctx.workspace[0].notes,'Catatan yang valid');assert.equal(ctx.workspace[0].status,'preparing');assert.deepEqual(badges(ctx),[1,1,1,1]);
      ctx=selectSnapshot(withdrawnSnapshot);assert.deepEqual(ctx.workspace,[]);assert.deepEqual(ctx.compareIds,[]);assert.deepEqual(badges(ctx),[]);assert.equal(store.get(workspaceKey),'[]');assert.equal(store.get(key),'[]');
      ctx=selectSnapshot(republishedSnapshot);assert.deepEqual(ctx.workspace,[]);assert.deepEqual(ctx.compareIds,[]);ctx.toggleSaved(realId);ctx.toggleCompare(realId);ctx=render();assert.deepEqual(idsOf(ctx.workspace),[realId]);assert.deepEqual(ctx.compareIds,[realId]);
      ctx=selectSnapshot(expiredSnapshot);assert.deepEqual(ctx.workspace,[]);assert.deepEqual(ctx.compareIds,[]);assert.deepEqual(badges(ctx),[]);
      // A malformed profile must not block the other two storage keys on startup.
      slots.length=0;store.set(profileKey,'{broken');store.set(workspaceKey,JSON.stringify([savedItem(realId)]));store.set(key,JSON.stringify([realId]));ctx=selectSnapshot(liveSnapshot);assert.deepEqual(idsOf(ctx.workspace),[realId]);assert.deepEqual(ctx.compareIds,[realId]);

    } finally {providerHooks=null;if(previousStorage===undefined)delete global.localStorage;else global.localStorage=previousStorage;}
  });
  await check('Workspace reconciliation: malformed entries, legacy checks, invalid IDs and valid notes',()=>{
    const {reconcileWorkspace:clean,toggleWorkspaceItem:toggle}=load('lib/workspace-selection.ts');
    const a={...demos[0],id:'a',checklistItems:[{id:'stable',title:'Legacy title'}]}, b={...demos[0],id:'b'};
    const old={competitionId:'a',status:'preparing',checklist:{'Legacy title':true},notes:'Keep',updatedAt:'2026-11-01'};
    const lost={...old,competitionId:'gone'};
    const entries=[null,42,{},old,{...old,notes:'duplicate'},lost];
    const kept=clean(entries,[a,b],'live');assert.equal(kept.length,1);assert.deepEqual(kept[0],{...old,checklist:{'Legacy title':true,stable:true}});
    assert.equal(clean(kept,[a,b],'live')[0],kept[0]);assert.deepEqual(clean(entries,[],'unavailable'),[old,lost]);assert.deepEqual(clean(entries,[],'live'),[]);
    assert.deepEqual(clean({bad:true},[a],'live'),[]);assert.deepEqual(clean([{competitionId:'b',checklist:{x:'true',y:false}}],[b],'live'),[{competitionId:'b',status:'saved',checklist:{y:false},notes:'',updatedAt:''}]);
    assert.deepEqual(toggle(kept,'gone',[a,b],'live'),kept);assert.deepEqual(toggle(kept,'b',[],'unavailable'),kept);assert.deepEqual(toggle(kept,'a',[a,b],'live'),[]);assert.deepEqual(toggle(kept,'b',[a,b],'live').map(x=>x.competitionId),['a','b']);
    assert.deepEqual(clean([{...old,checklist:{'Legacy title':true,stable:false}}],[a],'live')[0].checklist,{'Legacy title':true,stable:false});
  });
  await check('Catalog refresh is event-driven, coalesces focus and never loops on same-path renders',()=>{
    const oldWindow=global.window,oldDoc=global.document,oldNow=Date.now,oldPath=auditPath,oldRouter=auditRouter;
    let now=10000,calls=0,index=0,cleanup;const refs=[], listeners=new Map();let deps;
    function events(prefix){return {addEventListener:(name,fn)=>listeners.set(prefix+name,fn),removeEventListener:(name,fn)=>{assert.equal(listeners.get(prefix+name),fn);listeners.delete(prefix+name);}};}
    global.window=events('w:');global.document={...events('d:'),visibilityState:'visible'};Date.now=()=>now;auditPath='/';auditRouter={refresh:()=>calls++};
    providerHooks={useRef:init=>{const i=index++;return refs[i]??(refs[i]={current:init});},useEffect:(fn,next)=>{if(!deps||next.some((v,i)=>v!==deps[i])){cleanup?.();deps=next;cleanup=fn();}}};
    const file=path.join(root,'components/catalog-refresh.tsx');delete require.cache[require.resolve(file)];
    try{const {CatalogRefresh}=load('components/catalog-refresh.tsx');const navigationRefreshes=[];const onNavigationRefresh=(route,refresh)=>{navigationRefreshes.push(route);refresh();};const render=()=>{index=0;CatalogRefresh({onNavigationRefresh});};render();assert.equal(calls,0);render();assert.equal(calls,0);
      auditPath='/explore';render();assert.equal(calls,1);render();assert.equal(calls,1);auditRouter={refresh:()=>calls++};render();assert.equal(calls,1);
      listeners.get('w:focus')();listeners.get('d:visibilitychange')();assert.equal(calls,1);now+=2000;listeners.get('d:visibilitychange')();listeners.get('w:focus')();assert.equal(calls,2);
      global.document.visibilityState='hidden';now+=2000;listeners.get('w:focus')();listeners.get('d:visibilitychange')();assert.equal(calls,2);global.document.visibilityState='visible';listeners.get('d:visibilitychange')();assert.equal(calls,3);
      auditPath='/admin/review';render();assert.equal(listeners.size,0);assert.equal(calls,3);auditPath='/workspace';render();assert.equal(calls,4);auditPath='/compare';render();assert.equal(calls,5);
      now+=2000;listeners.get('w:pageshow')({persisted:false});assert.equal(calls,5);listeners.get('w:pageshow')({persisted:true});assert.equal(calls,6);auditPath='/kisah-juara';render();assert.equal(calls,7);auditPath='/about';render();assert.equal(calls,8);render();assert.equal(calls,8);assert.deepEqual(navigationRefreshes,['/explore','/workspace','/compare','/kisah-juara','/about']);cleanup();cleanup=undefined;assert.equal(listeners.size,0);
    }finally{cleanup?.();providerHooks=null;auditPath=oldPath;auditRouter=oldRouter;Date.now=oldNow;if(oldWindow===undefined)delete global.window;else global.window=oldWindow;if(oldDoc===undefined)delete global.document;else global.document=oldDoc;}
  });
  await check('Compact deadline keeps full distant dates and rejects invalid calendar days',()=>{
    const now=new Date('2026-11-29T10:00:00Z');
    const f=(date)=>eligibility.formatCardDeadline(date,now);
    assert.equal(f('2026-12-27'),'27 Des');assert.equal(f('2027-01-31'),'31 Jan');
    assert.equal(f('2027-11-29'),'29 Nov');assert.equal(f('2027-11-30'),'30 Nov 2027');
    assert.equal(f('2026-11-28'),'28 Nov 2026');assert.equal(f('2027-02-30'),'Belum diketahui');assert.equal(f(''),'Belum diketahui');
    assert.equal(eligibility.formatCardDeadline('2026-11-29',new Date('2026-11-29T17:00:00Z')),'29 Nov 2026');
    assert.equal(eligibility.formatDate('2027-01-31'),'31 Jan 2027');
  });
  await check('Editorial recap: all statuses, separate live/draft, taxonomy, safe projection and WIB boundary',async()=>{
    const recap=load('lib/editorial/recap.ts');
    const taxonomy={available:true,version:9,fields:[{key:'old',label:'Robotika',aliases:['Robotics'],history:['Old Name'],archived:false},{key:'unused',label:'Belum dipakai',aliases:[],archived:true}],registry:{fields:[{key:'old',label:'Robotika',aliases:['Robotics'],history:['Old Name']},{key:'unused',label:'Belum dipakai',aliases:[],archived:true}],aliases:[{kind:'feeStatus',value:'Gratis',alias:'Free'}],labels:{mode:{Online:'Daring'}}}};
    const now=new Date('2026-11-30T17:00:00Z');
    const base={id:'x',version:2,updated:'2026-11-30',first_slug:null,first_published:null,expired_at:null,draft:{title:'Draf baru',category:'Old Name',organizer:'Panitia A',deadline:'2026-12-30',feeStatus:'Belum diketahui',feeAmount:null,posterUpload:'SECRET_POSTER',submitter:'SECRET_PERSON',verificationNote:'SECRET_NOTE',sources:[{title:'Panduan',url:'https://example.org/guide',kind:'Panduan',checkedAt:'2026-11-30',note:'SECRET_SOURCE'},{title:'Privat',url:'https://example.org/file?token=SECRET_TOKEN'}]},live:null};
    const published={...base,id:'p',first_slug:'old-slug',first_published:'2026-11-29',live:{title:'Versi terbit',category:'Robotics',organizer:'Panitia A',deadline:'2026-12-01',slug:'old-slug',feeAmount:0,feeCurrency:'IDR',deadlineTimezone:'WIB'}};
    const result=recap.buildRecap('opportunities',[base,published,{...published,id:'e',live:{...published.live,deadline:'2026-11-30'}},{...base,id:'w',first_slug:'withdrawn'},{...base,id:'c',expired_at:'2026-11-30'}],taxonomy,now);
    assert.deepEqual([result.summary.totalRecords,result.summary.draft,result.summary.published,result.summary.withdrawn,result.summary.expired,result.summary.activePublicRecords],[5,1,1,1,2,1]);
    assert.equal(result.entries[1].draft.title,'Draf baru');assert.equal(result.entries[1].live.title,'Versi terbit');assert.equal(result.entries[1].live.currency,'IDR');assert.equal(result.entries[1].live.timezone,'WIB');assert.equal(result.entries[1].live.category,'Robotika');assert.equal(result.entries[1].publicPath,'/opportunities/old-slug');assert.equal(result.entries[2].publicActive,false);
    assert.equal(result.entries[0].draft.feeAmount,null);assert.equal(result.entries[0].draft.sources[1].url,null);assert(!JSON.stringify(result).includes('SECRET_'));assert.equal(result.summary.organizerCount,1);assert.equal(result.taxonomy.fields.find(f=>f.key==='old').records,5);assert.equal(result.taxonomy.fields.find(f=>f.key==='old').activeRecords,1);assert(result.taxonomy.fields.find(f=>f.key==='unused').archived);assert.equal(result.taxonomy.filterOptions.mode[0].label,'Daring');
    const fallback=recap.buildRecap('opportunities',[published],{...taxonomy,available:false},now,false);assert.equal(fallback.entries[0].live.category,'Robotics');assert.equal(fallback.summary.activePublicRecords,0);assert.equal(fallback.taxonomy.version,null);assert(fallback.warnings.length>=3);
    const story=recap.buildRecap('stories',[{...base,draft:{title:'Private draft',competition:'Lomba',category:'old',participants:'SECRET_PERSON',body:'SECRET_BODY'},live:{title:'Published',category:'old',participants:'Public team',achievement:'Juara',featured:1,slug:'story',body:'SECRET_BODY'}}],taxonomy,now);
    assert.equal(story.entries[0].live.participants,'Public team');assert.equal(story.entries[0].live.featured,true);assert(!JSON.stringify(story).includes('SECRET_'));
  });
  await check('Recap pagination follows all remote rows and refuses malformed or failed reads',async()=>{
    const recap=load('lib/editorial/recap.ts');
    const ids=Array.from({length:103},(_,i)=>`00000000-0000-0000-0000-${String(i+1).padStart(12,'0')}`);let calls=0;
    const rows=await recap.readRecapPages('opportunities',async query=>{calls++;assert(query.includes('order=id.asc'));assert(!query.includes('posterUpload'));assert(!query.includes('poster_live'));assert(query.includes('d_category:draft->category'));const last=query.split('&id=gt.')[1];const start=last?ids.indexOf(last)+1:0;return ids.slice(start,start+37).map(id=>({id,version:1,d_title:'Test',d_sources:[],live_slug:null}));});
    assert.equal(calls,4);assert.deepEqual(rows.map(r=>r.id),ids);assert.equal(rows[0].draft.title,'Test');assert.equal(rows[0].live,null);
    await assert.rejects(recap.readRecapPages('stories',async()=>[{id:'invalid'}]));
    await assert.rejects(recap.readRecapPages('stories',async()=>{throw Error('connection');}));
    assert(!recap.recapRemoteSelect('stories').includes('body'));assert(!recap.recapLocalSelect('stories').includes('credits'));
  });
  await check('Owner-only JSON download reads actual SQLite, includes all records and does not mutate data',async()=>{
    const opRoute=load('app/admin/review/cari-lomba/rekap/route.ts'), storyRoute=load('app/admin/review/kisah-juara/rekap/route.ts');
    const oid=randomUUID(),storyId=randomUUID();
    await o.createOpportunity(oid,{...draft,title:'Export integration',posterUpload:'SECRET_IMAGE',sources:[{id:'s',title:'Guide',url:'https://example.org/guide',kind:'Panduan',checkedAt:tomorrow,note:'SECRET_NOTE'}]});
    await s.createRow(storyId,{...sd,title:'Draft export integration',participants:'SECRET_PARTICIPANT',body:[{kind:'p',spans:[{text:'SECRET_STORY'}]}]});
    const before=await o.readOpportunity(oid),beforeStory=await s.readRow(storyId);
    const op=await opRoute.GET(),story=await storyRoute.GET();assert.equal(op.status,200);assert.equal(story.status,200);assert.match(op.headers.get('content-disposition'),/attachment; filename="Jejakarsa-Rekap-Cari-Lomba-\d{4}-\d{2}-\d{2}\.json"/);assert.match(op.headers.get('cache-control'),/no-store/);assert.match(story.headers.get('x-robots-tag'),/noindex/);
    const body=await op.text(),storyBody=await story.text();assert(!body.includes('SECRET_'));assert(!storyBody.includes('SECRET_'));
    const data=JSON.parse(body),stories=JSON.parse(storyBody);assert.equal(data.summary.totalRecords,(await o.opportunitySummaries()).length);assert.equal(stories.summary.totalRecords,(await s.summaries()).length);
    const item=data.entries.find(e=>e.id===oid);assert.equal(item.status,'draft');assert.equal(item.draft.title,'Export integration');assert(Array.isArray(item.draft.sources));assert.equal(item.draft.sources[0].url,'https://example.org/guide');assert.equal(item.live,null);assert.equal(stories.entries.find(e=>e.id===storyId).draft.competition,sd.competition);
    const liveEntry=data.entries.find(e=>e.live);assert(liveEntry&&typeof liveEntry.live.title==='string');assert(Array.isArray(liveEntry.live.level));
    assert.deepEqual(await o.readOpportunity(oid),before);assert.deepEqual(await s.readRow(storyId),beforeStory);
    await owner.endSession();assert.equal((await opRoute.GET()).status,401);assert.equal((await storyRoute.GET()).status,401);assert(await owner.signIn(process.env.JEJAKARSA_OWNER_KEY));
    // A storage outage must never create a fake empty download.
    const prev=global.fetch;try{process.env.JEJAKARSA_DB_URL='https://example.invalid';process.env.JEJAKARSA_DB_KEY='audit-secret';global.fetch=async()=>new Response('',{status:503});const failed=await opRoute.GET();assert.equal(failed.status,503);assert.equal(failed.headers.get('content-disposition'),null);assert(!(await failed.text()).includes('audit-secret'));}finally{global.fetch=prev;delete process.env.JEJAKARSA_DB_URL;delete process.env.JEJAKARSA_DB_KEY;}
  });
  await check('Recap formats: full JSON, print safety, private access and rejected formats',async()=>{
    const formats=load('lib/editorial/recap-formats.ts'), rec=load('lib/editorial/recap.ts');
    const taxonomy={available:true,fields:[],registry:{fields:[],labels:[],aliases:[]},version:1};
    const row={id:'x',version:1,updated:'2026-11-30',first_slug:null,first_published:null,draft:{title:'<script>alert(1)</script>',organizer:'Panitia',category:'Teknik',deadline:'2027-01-31',summary:'FULL_JSON_DETAIL',feeNote:'FULL_JSON_DETAIL',sources:[{title:'Panduan',url:'https://example.org/guide',kind:'Panduan'}]},live:null};
    const recap=rec.buildRecap('opportunities',[row],taxonomy,new Date('2026-11-30T05:00:00Z'));
    const html=formats.renderRecapPrint(recap);
    assert.equal(formats.recapFormat(null),'json');assert.equal(formats.recapFormat('json'),'json');assert.equal(formats.recapFormat('print'),'print');assert.equal(formats.recapFormat('compact'),null);
    assert.equal(recap.entries.length,1);assert.equal(recap.entries[0].draft.deadline,'2027-01-31');assert.equal(recap.entries[0].live,null);assert.equal(recap.entries[0].draft.summary,'FULL_JSON_DETAIL');assert.equal(recap.entries[0].draft.sources[0].url,'https://example.org/guide');
    assert(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));assert(!html.includes('<script>alert(1)</script>'));assert(html.includes('31/01/2027'));assert(html.includes('12pt'));assert(html.includes('Times New Roman'));assert(html.includes('A4 landscape'));
    for(const [kind,pathName] of [['opportunities','cari-lomba'],['stories','kisah-juara']]){
      const route=load(`app/admin/review/${pathName}/rekap/route.ts`);const req=f=>new Request(`https://example.org/rekap?format=${f}`);
      const full=await route.GET(req('json')),defaultJson=await route.GET(),print=await route.GET(req('print'));
      assert.equal(full.status,200);assert.equal(defaultJson.status,200);assert.equal(print.status,200);assert.match(full.headers.get('content-disposition'),/\.json"$/);assert.match(print.headers.get('content-type'),/text\/html/);assert.match(print.headers.get('cache-control'),/no-store/);
      const fullData=await full.json(),defaultData=await defaultJson.json();assert.equal(fullData.kind,kind);assert.deepEqual(fullData.entries,defaultData.entries);assert.deepEqual(fullData.taxonomy,defaultData.taxonomy);assert(!JSON.stringify(fullData).includes('SECRET_'));
      const retired=await route.GET(req('compact'));assert.equal(retired.status,400);assert.equal(retired.headers.get('content-disposition'),null);
      const page=fs.readFileSync(path.join(root,`app/admin/review/${pathName}/page.tsx`),'utf8');assert(!page.includes('format=compact'));assert.equal((page.match(/>Unduh JSON<\/a>/g)||[]).length,1);assert.equal((page.match(/>Simpan PDF<\/a>/g)||[]).length,1);
      const body=await print.text();assert(!body.includes('SECRET_'));const script=body.match(/<script>(.*?)<\/script>/s)[1];const hash=require('node:crypto').createHash('sha256').update(script).digest('base64');assert(print.headers.get('content-security-policy').includes('sha256-'+hash));assert.equal((await route.GET(req('other'))).status,400);
      await owner.endSession();assert.equal((await route.GET(req('print'))).status,401);assert.equal((await route.GET(req('json'))).status,401);assert(await owner.signIn(process.env.JEJAKARSA_OWNER_KEY));
    }
  });
  await check('Recap A4 print index: bounded rows, all records, explicit revisions and fee notes',()=>{
    const formats=load('lib/editorial/recap-formats.ts'),rec=load('lib/editorial/recap.ts');
    const tax={available:true,version:1,fields:[],registry:{fields:[],aliases:[]}};
    const draft={title:'Draf judul terbaru',organizer:'Panitia A',category:'Teknik',deadline:'2027-01-31',feeStatus:'Gratis',feeAmount:0,feeNote:'PRIVATE_LONG_FEE_NOTE '.repeat(40),summary:'FULL_JSON_DETAIL',edition:'2027'};
    const live={...draft,title:'Versi terbit',slug:'live',feeCurrency:'IDR',deadlineTimezone:'WIB'};
    const base={id:'one',version:2,updated:'2026-11-30',first_slug:'live',first_published:'2026-11-30',draft,live};
    const long={...base,id:'two',first_slug:null,first_published:null,live:null,draft:{...draft,title:'LONG_TITLE '+ 'W'.repeat(480),organizer:'W'.repeat(500),edition:'W'.repeat(500),category:'W'.repeat(500)}};
    const r=rec.buildRecap('opportunities',[base,long],tax,new Date('2026-11-30T05:00:00Z'));
    const html=formats.renderRecapPrint(r);
    assert.equal(r.entries.length,2);assert.equal(r.entries[1].draft.organizer.length,500);assert(html.includes('Versi terbit'));assert(html.includes('LONG_TITLE'));assert(!html.includes('Draf judul terbaru'));assert(html.includes('Draf berbeda'));assert(html.includes('[JSON]'));assert(html.includes('Gratis *'));assert(!html.includes('PRIVATE_LONG_FEE_NOTE'));assert(!html.includes('FULL_JSON_DETAIL'));assert(html.includes('size:A4 landscape'));assert(html.includes('margin:12mm 13mm'));assert(html.includes('@media screen and (max-width:760px)'));assert(html.includes('thead{display:table-header-group'));assert(!html.includes('Daftar penyelenggara</h2>'));assert.equal((html.match(/<thead>/g)||[]).length,2);
    assert(r.organizers.some(o=>o.name==='Panitia A'));assert(r.entries[0].draft.feeNote.includes('PRIVATE_LONG_FEE_NOTE'));
    const stories=rec.buildRecap('stories',[{...base,draft:{title:'Judul draf',competition:'Lomba',category:'Teknik',year:'2026',participants:'SECRET_DRAFT'},live:{title:'Judul terbit',competition:'Lomba',category:'Teknik',year:2026,slug:'story',participants:'Tim Publik',achievement:'Juara 1'}}],tax);
    const storyHtml=formats.renderRecapPrint(stories);assert(storyHtml.includes('Tim Publik'));assert(!storyHtml.includes('SECRET_DRAFT'));assert(!storyHtml.includes('Tanda * berarti'));
  });
  await check('Recap JSON: unknown legacy fees stay null, fallback categories deduplicate without aliases',()=>{
    const rec=load('lib/editorial/recap.ts');
    const tax={available:false,version:0,fields:[],registry:{fields:[],aliases:[]}};
    const base={id:'one',version:1,updated:'2026-11-30',first_slug:null,first_published:null,live:null,draft:{title:'A',category:'Teknik Robotika',feeStatus:'Belum diketahui',feeAmount:0}};
    const r=rec.buildRecap('opportunities',[base,{...base,id:'two',draft:{title:'B',category:'  teknik  robotika ',feeStatus:'Gratis',feeAmount:0}},{...base,id:'three',draft:{title:'C',category:'Teknik Robotika',feeStatus:'Berbayar',feeAmount:150000}}],tax);
    assert.equal(r.entries[0].draft.feeAmount,null);assert.equal(r.entries[1].draft.feeAmount,0);assert.equal(r.entries[2].draft.feeAmount,150000);assert.equal(r.taxonomy.fields.length,1);assert.equal(r.taxonomy.fields[0].records,3);assert.equal(r.taxonomy.fields[0].registered,false);assert.equal(r.entries[1].draft.originalCategory,'  teknik  robotika ');assert.equal(r.taxonomy.available,false);assert(r.instructions.some(t=>t.includes('Gratis pendaftaran tidak berarti seluruh tahapan gratis')));
  });
  await check('Shared remote pagination: capped pages, repeated cursor and public stores',async()=>{
    const pages=load('lib/editorial/remote-pages.ts');const ids=Array.from({length:13},(_,i)=>`00000000-0000-0000-0000-${String(i+1).padStart(12,'0')}`);
    const get=async query=>{const last=new URLSearchParams(query).get('id')?.slice(3);return ids.filter(id=>!last||id>last).slice(0,3).map(id=>({id}));};
    assert.deepEqual((await pages.readEditorialPages(get,'id')).map(x=>x.id),ids);
    await assert.rejects(pages.readEditorialPages(async()=>[{id:ids[0]}],'id'),/Urutan/);
    await assert.rejects(pages.readEditorialPages(async()=>null,'id'),/Respons/);
    const oldFetch=global.fetch;const fieldStore=load('lib/editorial/field-store.ts');
    const live={...demos[0],deadline:'2099-12-31',publishedAt:'2026-11-30'};
    const storyLive={...load('lib/stories.ts').getPublicStories()[0],publishedAt:'2026-11-30'};
    try{
      process.env.JEJAKARSA_DB_URL='https://example.invalid';process.env.JEJAKARSA_DB_KEY='audit-only';
      global.fetch=async raw=>{
        const url=new URL(raw),table=url.pathname.split('/').pop(),p=url.searchParams;
        if(table==='jk_field_registry')return Response.json([{id:1,version:1,data:{fields:[],aliases:[]}}]);
        assert(p.get('select').includes('id'));assert.equal(p.get('order'),'id.asc');
        const last=p.get('id')?.slice(3),chunk=ids.filter(id=>!last||id>last).slice(0,3);
        const select=p.get('select');return Response.json(chunk.map((id)=>{
          const i=ids.indexOf(id);const updated=`2026-11-${String(i+1).padStart(2,'0')}`;
          if(select==='id,live')return {id,live:table==='jk_stories'?{...storyLive,slug:id}:{...live,id}};
          if(select.includes('draft:draft->>category'))return {id,draft:'Robotika',live:'Robotika'};
          if(table==='jk_stories')return {id,title:'Test',updated};
          return {...draft,id,version:1,updated,first_published:null,expired_at:null,published:null,publishedDeadline:null};
        }));
      };
      assert.equal((await o.publicCatalog()).items.length,13);assert.equal((await s.publicStories()).length,13);
      assert.deepEqual((await o.opportunitySummaries()).map(x=>x.id),[...ids].reverse());
      assert.deepEqual((await s.summaries()).map(x=>x.id),[...ids].reverse());
      const fields=await fieldStore.fieldCatalog();assert.deepEqual(fields.counts.Robotika,{opportunities:13,stories:13});
    }finally{global.fetch=oldFetch;delete process.env.JEJAKARSA_DB_URL;delete process.env.JEJAKARSA_DB_KEY;}
  });
  await check('Profile recovery validates JSON values and preserves explicit zero budget',()=>{
    const {restoreProfile}=load('lib/profile-context.ts');
    assert.deepEqual(restoreProfile(null),profile);assert.deepEqual(restoreProfile([]),profile);
    const broken=restoreProfile({educationLevel:'S9',studyProgram:null,region:7,budget:-1,budgetConfirmed:true,preferredCategories:['Robotika','Robotika',null,8],preferredMode:'invalid',canJoinTeam:'false',availableTeamMembers:-2,teamConfirmed:true});
    assert.deepEqual(broken,{...profile,preferredCategories:['Robotika']});
    const good=restoreProfile({...profile,educationLevel:'D4',studyProgram:'Teknik Elektro',budgetConfirmed:true,teamConfirmed:true});assert.equal(good.budget,0);assert.equal(good.budgetConfirmed,true);assert.equal(good.teamConfirmed,true);assert.equal(good.educationLevel,'D4');
    const legacy=restoreProfile({budget:100000,canJoinTeam:false,availableTeamMembers:1});assert(legacy.budgetConfirmed);assert(legacy.teamConfirmed);assert.equal(legacy.canJoinTeam,false);
    assert.doesNotThrow(()=>eligibility.assessEligibility(demos[0],broken));assert.doesNotThrow(()=>rank.rankByFit(demos,broken));
  });
  await check('Profile draft survives catalog refresh; saves and resets deliberately',()=>{
    const provider=load('components/app-provider.tsx'),oldUse=provider.useApp, oldWindow=global.window;
    const slots=[],pending=[];let index=0,dirty=false;let current={...profile,studyProgram:'Sebelum'},savedProfile;
    const context={availableCategories:['Robotika'],catalogMode:'live',profile:current,hydrated:true,updateProfile:next=>{savedProfile=next;context.profile={...next};},resetProfile:()=>{context.profile={...profile};}};
    const same=(a,b)=>a&&b&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
    providerHooks={useState:init=>{const i=index++;if(!slots[i])slots[i]={value:init};return [slots[i].value,v=>{const n=typeof v==='function'?v(slots[i].value):v;if(!Object.is(n,slots[i].value)){slots[i].value=n;dirty=true;}}];},useRef:init=>{const i=index++;return slots[i]??(slots[i]={current:init});},useEffect:(fn,deps)=>{const i=index++;if(!slots[i]||!same(slots[i].deps,deps)){slots[i]={deps};pending.push(fn);}}};
    provider.useApp=()=>context;global.window={setTimeout:()=>0};
    try {
      const Page=load('app/profile/page.tsx').default;
      const nodes=x=>Array.isArray(x)?x.flatMap(nodes):x&&typeof x==='object'&&x.props?[x,...nodes(x.props.children)]:[];
      const render=()=>{let tree;for(let i=0;i<10;i++){index=0;dirty=false;tree=Page();for(const effect of pending.splice(0))effect();if(!dirty)return nodes(tree);}throw Error('Profile did not settle');};
      let tree=render();const program=t=>t.find(n=>n.type==='input'&&n.props.placeholder==='Contoh: Teknik Elektro');
      assert.equal(program(tree).props.value,'Sebelum');program(tree).props.onChange({target:{value:'Isian belum disimpan'}});tree=render();
      context.profile={...context.profile};context.availableCategories=['Robotika','Riset'];tree=render();assert.equal(program(tree).props.value,'Isian belum disimpan');
      tree.find(n=>n.type==='form').props.onSubmit({preventDefault(){}});tree=render();assert.equal(savedProfile.studyProgram,'Isian belum disimpan');
      context.profile={...context.profile,studyProgram:'Perubahan tersimpan'};tree=render();assert.equal(program(tree).props.value,'Perubahan tersimpan');
      tree.find(n=>n.type==='button'&&n.props.children?.some?.(x=>typeof x==='string'&&x.trim()==='Hapus profil')).props.onClick();tree=render();assert.equal(program(tree).props.value,'');
    }finally{provider.useApp=oldUse;providerHooks=null;if(oldWindow===undefined)delete global.window;else global.window=oldWindow;}
  });
  await check('Public dates and 21-day discovery use WIB at midnight, reject malformed legacy dates',()=>{
    const before=new Date('2026-11-30T16:59:59Z'),after=new Date('2026-11-30T17:00:00Z');
    assert.equal(d.calendarDaysUntilWib('2026-12-21',before),21);assert.equal(d.calendarDaysUntilWib('2026-12-21',after),20);
    assert.equal(eligibility.daysUntil('2026-12-01',after),0);assert.equal(eligibility.daysUntil('2026-11-30',after),-1);
    const item={...demos[0],deadline:'2026-12-21'};assert.equal(home.getHomeDiscovery([item],profile,before).items.length,1);assert.equal(home.getHomeDiscovery([item],profile,after).items.length,0);
    for(const bad of ['','2026-02-30','2026-13-01','2026-12-01T00:00:00Z']){assert.equal(d.parseCalendarDay(bad),null);assert.equal(eligibility.formatDate(bad),'Belum diketahui');assert.equal(load('lib/stories.ts').formatStoryDate(bad),'Belum diketahui');}
    assert.equal(eligibility.formatDate('2028-02-29'),'29 Feb 2028');
  });
  await check('Shared catalog query prioritizes title, searches theme and edition; public API agrees',async()=>{
    const search=load('lib/catalog-search.ts');const a={...demos[0],title:'Riset',theme:'Robotika Maritim',edition:'2027'},b={...demos[0],title:'Robotika Maritim',theme:'Tema lain'};
    assert.deepEqual(search.catalogSearch([a,b],' ROBOTIKA   MARITIM '),[b,a]);assert.deepEqual(search.catalogSearch([a,b],'robotika maritim',false),[a,b]);assert.deepEqual(search.catalogSearch([a,b],''),[a,b]);assert.deepEqual(search.catalogSearch([a,b],'2027'),[a]);assert.deepEqual(search.catalogSearch([a,b],'no-match'),[]);
    const previous=process.env.JEJAKARSA_KATALOG_LIVE;try{process.env.JEJAKARSA_KATALOG_LIVE='0';const api=load('app/api/opportunities/route.ts');const q='Ketahanan Sehari-hari';const result=await api.GET({nextUrl:new URL('https://example.org/api/opportunities?q='+encodeURIComponent(q))});assert.equal(result.status,200);assert.equal(result.value.demo,true);assert.deepEqual(result.value.data.map(x=>x.id),search.catalogSearch(demos,q).map(x=>x.id));assert(result.value.data.length>0);}finally{process.env.JEJAKARSA_KATALOG_LIVE=previous;}
  });
  await check('Remote empty catalog distinguishes launched, demo and missing launch state',async()=>{
    const oldFetch=global.fetch;let launched=false;
    try{process.env.JEJAKARSA_DB_URL='https://example.invalid';process.env.JEJAKARSA_DB_KEY='audit-only';global.fetch=async raw=>{const table=new URL(raw).pathname.split('/').pop();if(table==='jk_field_registry')return Response.json([{id:1,version:1,data:{fields:[],aliases:[]}}]);if(table==='jk_opportunity_state'||table==='jk_editor_state')return Response.json(launched===null?[]:[{launched}]);return Response.json([]);};
      assert.equal((await o.publicCatalog()).mode,'demo');assert((await s.publicStories()).length>0);
      launched=true;assert.deepEqual(await o.publicCatalog(),{items:[],mode:'live'});assert.deepEqual(await s.publicStories(),[]);
      launched=null;await assert.rejects(o.publicCatalog(),/Status peluncuran/);await assert.rejects(s.publicStories(),/Status peluncuran/);
    }finally{global.fetch=oldFetch;delete process.env.JEJAKARSA_DB_URL;delete process.env.JEJAKARSA_DB_KEY;}
  });
  await check('Card actions protect hydration, outage and comparison capacity',()=>{
    const provider=load('components/app-provider.tsx'),oldUse=provider.useApp;
    const ctx={hydrated:false,catalogMode:'live',compareIds:[],isSaved:()=>false,toggleSaved:()=>{},toggleCompare:()=>{}};
    provider.useApp=()=>ctx;
    try{const {OpportunityCardActions}=load('components/opportunity-card.tsx');const buttons=()=>OpportunityCardActions({competitionId:'a'}).props.children;
      assert(buttons().every(x=>x.props.disabled));ctx.hydrated=true;assert(buttons().every(x=>!x.props.disabled));
      ctx.compareIds=['b','c','d'];assert.equal(buttons()[0].props.disabled,false);assert.equal(buttons()[1].props.disabled,true);assert.equal(buttons()[1].props['aria-label'],'Batas tiga lomba tercapai');
      ctx.compareIds=['a','b','c'];assert.equal(buttons()[1].props.disabled,false);ctx.catalogMode='unavailable';assert(buttons().every(x=>x.props.disabled));
    }finally{provider.useApp=oldUse;}
  });
  await check('Optimized fit ordering preserves original eligibility priorities and stable ties',()=>{
    const samples=Array.from({length:150},(_,i)=>({...demos[i%demos.length],id:String(i)}));
    const priority={eligible:3,'needs-review':2,incomplete:1,'not-eligible':0};
    const candidates=[profile,{...profile,educationLevel:'S1',studyProgram:'Teknik Elektro',budget:100000,budgetConfirmed:true,canJoinTeam:true,availableTeamMembers:3,teamConfirmed:true,preferredCategories:['Inovasi & Teknologi'],preferredMode:'Online'}];
    for(const p of candidates){const old=[...samples].sort((a,b)=>priority[eligibility.assessEligibility(b,p).state]-priority[eligibility.assessEligibility(a,p).state]||rank.getFitSignals(b,p).score-rank.getFitSignals(a,p).score||a.deadline.localeCompare(b.deadline));assert.deepEqual(rank.rankByFit(samples,p).map(x=>x.id),old.map(x=>x.id));}
  });
  await check('Logout revokes local session' ,async()=>{await owner.endSession();assert.equal(await owner.isOwner(),false);assert((await fieldActions.editField(1,'','Tanpa sesi',[])).error);assert((await fieldActions.importFilters(1,'{\"fields\":[]}',false)).error);assert((await fieldActions.importFilters(1,'{\"fields\":[]}',true)).error);});
 } finally { process.chdir(cwd); for(const k of Object.keys(process.env))if(!(k in env))delete process.env[k];Object.assign(process.env,env);for(const db of openDatabases)db.close();fs.rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:200}); }
 console.log(`PASS ${passed} groups. Framework stubs used; no browser/Supabase/Vercel tests.`);
})().catch(e=>{console.error(e);process.exitCode=1});
