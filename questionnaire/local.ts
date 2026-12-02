import 'server-only';
import {mkdirSync} from 'node:fs';
import path from 'node:path';
import type {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {canOffer, type Campaign, type Operation, type Participation, type Result} from './policy';
import type {Answers} from './questions';
const g=globalThis as typeof globalThis & {__jkFeedbackDb?:{file:string;db:DatabaseSync}};
async function db(){
 if(process.env.NODE_ENV==='production'||process.env.JEJAKARSA_DB_URL||process.env.JEJAKARSA_DB_KEY)throw Error('SQLite feedback hanya untuk development lokal.');
 const dir=process.env.JEJAKARSA_LOCAL_DB_DIR?.trim();if(dir&&!path.isAbsolute(dir))throw Error('Folder database harus absolut.');
 const file=path.resolve(dir||'.jejakarsa-local','feedback.sqlite');
 const {DatabaseSync}=await import('node:sqlite');
 if(g.__jkFeedbackDb){if(g.__jkFeedbackDb.file!==file)throw Error('Restart server setelah mengganti folder data.');return g.__jkFeedbackDb.db;}
 mkdirSync(path.dirname(file),{recursive:true});const conn=new DatabaseSync(file);
 try{conn.exec(`PRAGMA busy_timeout=4000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
 BEGIN IMMEDIATE;
 CREATE TABLE IF NOT EXISTS feedback_campaigns(id TEXT PRIMARY KEY,title TEXT NOT NULL,question_version INTEGER NOT NULL,active INTEGER NOT NULL,created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS feedback_settings(id INTEGER PRIMARY KEY CHECK(id=1),current_id TEXT REFERENCES feedback_campaigns(id),revision INTEGER NOT NULL);
 INSERT OR IGNORE INTO feedback_settings VALUES(1,NULL,0);
 CREATE TABLE IF NOT EXISTS feedback_participation(id TEXT PRIMARY KEY,campaign_id TEXT NOT NULL REFERENCES feedback_campaigns(id),visitor_hash TEXT NOT NULL,state TEXT NOT NULL,offers INTEGER NOT NULL,last_offer_at TEXT,updated_at TEXT NOT NULL,submitted_at TEXT,answers TEXT,source TEXT,UNIQUE(campaign_id,visitor_hash));
 CREATE INDEX IF NOT EXISTS feedback_campaign_idx ON feedback_participation(campaign_id,id);
 CREATE INDEX IF NOT EXISTS feedback_recent_idx ON feedback_participation(campaign_id,updated_at);
 COMMIT;`);g.__jkFeedbackDb={file,db:conn};return conn;}catch(e){conn.close();throw e;}
}
function transaction<T>(c:DatabaseSync,fn:()=>T):T{c.exec('BEGIN IMMEDIATE');try{const v=fn();c.exec('COMMIT');return v;}catch(e){c.exec('ROLLBACK');throw e;}}
function campaign(r:unknown):Campaign {const x=r as Campaign;return {...x,active:!!x.active};}
function row(r:unknown):Participation {const x=r as Omit<Participation,"answers"> & {answers:string|null};return {...x,answers:x.answers?JSON.parse(x.answers):null};}
export async function localSettings(){const c=await db();const s=c.prepare('SELECT current_id,revision FROM feedback_settings WHERE id=1').get()!;const campaigns=c.prepare('SELECT * FROM feedback_campaigns ORDER BY created_at DESC,id DESC').all().map(campaign);return {revision:Number(s.revision),current_id:s.current_id as string|null,campaigns};}
export async function localManage(action:'new'|'pause'|'resume',revision:number,id:string,title:string,version:number){const c=await db();return transaction(c,()=>{const s=c.prepare('SELECT current_id,revision FROM feedback_settings WHERE id=1').get()!;if(s.revision!==revision)return false;const current=s.current_id as string|null;if(action==='new'){if(current&&c.prepare('SELECT active FROM feedback_campaigns WHERE id=?').get(current)?.active)return false;c.prepare('INSERT INTO feedback_campaigns VALUES(?,?,?,?,?)').run(id,title,version,0,new Date().toISOString());c.prepare('UPDATE feedback_settings SET current_id=?,revision=revision+1 WHERE id=1').run(id);}else{if(!current||current!==id)return false;c.prepare('UPDATE feedback_campaigns SET active=? WHERE id=?').run(action==='resume'?1:0,current);c.prepare('UPDATE feedback_settings SET revision=revision+1 WHERE id=1').run();}return true;});}
export async function localOperate(campaignId:string,hash:string,op:Operation,answers:Answers|null,source:'manual'|'invite'):Promise<Result>{const c=await db();return transaction(c,()=>{
 const raw=c.prepare('SELECT * FROM feedback_participation WHERE campaign_id=? AND visitor_hash=?').get(campaignId,hash);const old=raw?row(raw):undefined;
 if(old?.state==='submitted')return {outcome:'submitted'};
 const current=c.prepare('SELECT c.id,c.active,c.question_version FROM feedback_settings s JOIN feedback_campaigns c ON c.id=s.current_id WHERE s.id=1').get();if(!current||current.id!==campaignId||!current.active||current.question_version!==1)return {outcome:'inactive'};
 if(op==='status')return {outcome:old?.state==='declined'?'declined':'eligible'};
 if(op==='offer'&&!canOffer(old,Date.now()))return {outcome:old?.state==='declined'?'declined':'wait'};
 if(old?.state==='declined'&&op!=='submit')return {outcome:'declined'};
 if(op==='submit'&&source==='invite'&&(!old||old.offers===0||old.state==='declined'))return {outcome:'wait'};
 if(!old&&Number(c.prepare('SELECT COUNT(*) AS n FROM feedback_participation WHERE campaign_id=?').get(campaignId)!.n)>=10000)return {outcome:'limit'};
 const now=new Date().toISOString();
 if(!old&&Number(c.prepare('SELECT COUNT(*) AS n FROM feedback_participation WHERE campaign_id=? AND updated_at>=?').get(campaignId,new Date(Date.now()-60_000).toISOString())!.n)>=120)return {outcome:'limit'};
 const state=op==='offer'?'offered':op==='submit'?'submitted':op==='decline'?'declined':'later';
 // Repeated defer/decline must not move the cooldown forward indefinitely.
 if(old?.state===state&&op!=='offer')return {outcome:state};
 c.prepare(`INSERT INTO feedback_participation(id,campaign_id,visitor_hash,state,offers,last_offer_at,updated_at,submitted_at,answers,source) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(campaign_id,visitor_hash) DO UPDATE SET state=excluded.state,offers=excluded.offers,last_offer_at=excluded.last_offer_at,updated_at=excluded.updated_at,submitted_at=excluded.submitted_at,answers=excluded.answers,source=excluded.source`).run(old?.id??randomUUID(),campaignId,hash,state,(old?.offers??0)+(op==='offer'?1:0),op==='offer'?now:old?.last_offer_at??null,now,op==='submit'?now:null,op==='submit'?JSON.stringify(answers):null,op==='submit'?source:null);
 return {outcome:state};
 });}
export async function localRows(id:string):Promise<Participation[]>{const c=await db();return c.prepare('SELECT id,campaign_id,state,offers,last_offer_at,updated_at,submitted_at,answers,source FROM feedback_participation WHERE campaign_id=? ORDER BY id').all(id).map(row);}
