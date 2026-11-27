import "server-only";
import {cache} from "react";
import {mkdirSync} from "node:fs";
import path from "node:path";
import {emptyRegistry,combineFields,findField,fieldToken,validateFieldName,filterValues,filterLabel,unresolvedField,type FieldRegistry,type FilterKind,type FieldEntry} from "./fields";

type RegistryRow={id:number;version:number;data:FieldRegistry};
type Usage={opportunities:number;stories:number};
function config(){const base=process.env.JEJAKARSA_DB_URL?.replace(/\/$/,""),key=process.env.JEJAKARSA_DB_KEY;if(base&&key)return {base,key};if(base||key||process.env.NODE_ENV==="production")throw new Error("Penyimpanan bidang belum dikonfigurasi.");return null;}
async function request(table:string,query:string,method="GET",data?:unknown){const c=config();if(!c)throw new Error("Konfigurasi tidak tersedia.");const headers:Record<string,string>={apikey:c.key,"Content-Type":"application/json",Prefer:"return=representation"};if(!c.key.startsWith("sb_secret_"))headers.Authorization="Bearer "+c.key;const r=await fetch(c.base+"/rest/v1/"+table+"?"+query,{method,headers,cache:"no-store",body:data===undefined?undefined:JSON.stringify(data)});if(!r.ok)throw new Error("Penyimpanan bidang tidak dapat diakses. Periksa koneksi dan editorial/migrasi-bidang.sql.");return r.json();}
// Short-lived connection: no persistent SQLite handle added by this feature.
async function local<T>(fn:(db:import("node:sqlite").DatabaseSync)=>T):Promise<T>{const {DatabaseSync}=await import("node:sqlite");const dir=path.resolve(".jejakarsa-local");mkdirSync(dir,{recursive:true});const db=new DatabaseSync(path.join(dir,"editor.sqlite"));try{db.exec("PRAGMA busy_timeout=4000; CREATE TABLE IF NOT EXISTS field_registry (id INTEGER PRIMARY KEY CHECK(id=1),version INTEGER NOT NULL,data TEXT NOT NULL); INSERT OR IGNORE INTO field_registry VALUES(1,1,'{\"fields\":[],\"aliases\":[]}');");return fn(db);}finally{db.close();}}
async function readRegistry():Promise<RegistryRow>{if(config()){const rows=await request("jk_field_registry","id=eq.1&select=id,version,data") as RegistryRow[];if(!rows[0])throw new Error("Jalankan migrasi bidang terlebih dahulu.");return rows[0];}return local(db=>{const row=db.prepare("SELECT * FROM field_registry WHERE id=1").get()!;return {id:1,version:Number(row.version),data:JSON.parse(String(row.data)) as FieldRegistry};});}
// Public availability must not depend on optional taxonomy migration. Legacy labels stay intact if unavailable.
export const publicFieldRegistry=cache(async ():Promise<FieldRegistry>=>{if(!process.env.JEJAKARSA_DB_URL&&!process.env.JEJAKARSA_DB_KEY&&(process.env.NODE_ENV==="production"||!process.env.JEJAKARSA_OWNER_KEY))return emptyRegistry();try{return (await readRegistry()).data;}catch(e){console.error("Daftar bidang belum dapat dimuat:",e instanceof Error?e.message:"error");return emptyRegistry();}});
async function readUsage(){const entries:{kind:"opportunities"|"stories";draft:string;live:string}[]=[];
  if(config()){
    for(const kind of ["opportunities","stories"] as const){for(let offset=0;;){const rows=await request("jk_"+kind,`select=id,draft:draft->>category,live:live->>category&order=id&limit=100&offset=${offset}`) as {draft:string|null;live:string|null}[];entries.push(...rows.map(r=>({kind,draft:r.draft??"",live:r.live??""})));if(rows.length<100)break;offset+=rows.length;}}
  }else await local(db=>{for(const kind of ["opportunities","stories"] as const){if(!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(kind))continue;const rows=db.prepare(`SELECT json_extract(data,'$.draft.category') AS draft,json_extract(data,'$.live.category') AS live FROM ${kind}`).all();entries.push(...rows.map(r=>({kind,draft:String(r.draft??""),live:String(r.live??"")})));}});
  return entries;
}
export async function fieldCatalog(){const row=await readRegistry();const usage=await readUsage();const fields=combineFields(row.data,usage.flatMap(r=>[r.draft,r.live]));const counts:Record<string,Usage>=Object.fromEntries(fields.map(f=>[f.key,{opportunities:0,stories:0}]));for(const r of usage){const keys=new Set([r.draft,r.live].map(v=>findField(fields,v)?.key).filter((v):v is string=>!!v));for(const k of keys)counts[k][r.kind]++;}return {version:row.version,registry:row.data,fields,counts};}
export async function safeFieldCatalog(){try{return {...await fieldCatalog(),available:true};}catch{return {version:0,registry:emptyRegistry(),fields:combineFields(emptyRegistry(),[]),counts:{} as Record<string,Usage>,available:false};}}
async function update(row:RegistryRow,data:FieldRegistry){if(config()){const rows=await request("jk_field_registry",`id=eq.1&version=eq.${row.version}&select=id`,"PATCH",{version:row.version+1,data}) as unknown[];if(!rows.length)throw new Error("Daftar bidang berubah. Muat ulang sebelum menyimpan.");}else await local(db=>{if(!db.prepare("UPDATE field_registry SET version=?,data=? WHERE id=1 AND version=?").run(row.version+1,JSON.stringify(data),row.version).changes)throw new Error("Daftar bidang berubah. Muat ulang sebelum menyimpan.");});}
function uniqueNames(values:string[],exclude:string[]=[]){const seen=new Set(exclude.map(fieldToken));return values.filter(v=>{const n=fieldToken(v);if(seen.has(n))return false;seen.add(n);return true;});}
export async function saveField(version:number,key:string,label:string,aliases:string[]){
  const current=await fieldCatalog();if(current.version!==version)throw new Error("Daftar bidang berubah. Muat ulang halaman.");
  const name=validateFieldName(label);const existing=key?current.fields.find(f=>f.key===key):undefined;if(key&&!existing)throw new Error("Bidang tidak ditemukan.");
  if(!Array.isArray(aliases)||aliases.length>30)throw new Error("Maksimal 30 padanan per bidang.");
  const stable=existing?.key??name;
  const history=uniqueNames([...(existing?.history??[]),...(existing?[existing.label]:[])],[stable,name]);
  const next:FieldEntry={key:stable,label:name,aliases:uniqueNames(aliases.map(validateFieldName),[stable,name,...history]),history,archived:existing?.archived??false};
  if(history.length>200)throw new Error("Riwayat nama terlalu panjang; tinjau daftar bidang terlebih dahulu.");
  for(const value of [next.key,next.label,...next.aliases,...history]){const hit=findField(current.fields.filter(f=>f.key!==existing?.key),value);if(hit)throw new Error(`Nama atau padanan sudah digunakan oleh ${hit.label}. Pilih bidang yang ada.`);}
  await update({id:1,version,data:current.registry},{...current.registry,fields:[...current.registry.fields.filter(f=>f.key!==next.key),next]});return next;
}
export async function changeFieldState(version:number,key:string,action:"archive"|"restore"|"merge",targetKey=""){
  const current=await fieldCatalog();if(current.version!==version)throw new Error("Daftar bidang berubah. Muat ulang halaman.");
  const source=current.fields.find(f=>f.key===key);if(!source)throw new Error("Bidang tidak ditemukan.");
  let next:FieldEntry;let removed=[key];
  if(action==="merge"){
    const target=current.fields.find(f=>f.key===targetKey);if(!target||target.key===source.key||target.archived)throw new Error("Pilih bidang tujuan aktif yang berbeda.");
    // Old keys and labels remain resolvable; no content snapshots are rewritten.
    const history=uniqueNames([...(target.history??[]),source.key,source.label,...(source.history??[]),...source.aliases],[target.key,target.label,...target.aliases]);
    if(history.length>200)throw new Error("Riwayat penggabungan terlalu panjang.");next={...target,history};removed.push(target.key);
  }else if(action==="archive"||action==="restore")next={...source,archived:action==="archive"};
  else throw new Error("Tindakan tidak tersedia.");
  await update({id:1,version,data:current.registry},{...current.registry,fields:[...current.registry.fields.filter(f=>!removed.includes(f.key)),next]});
}
// The saved draft itself is a durable source of the field. The second, independent write
// retains a newly used field even after the last draft is deleted. Never report a committed draft as failed.
export async function rememberField(name:string):Promise<boolean>{
  if(unresolvedField(name))return true;
  for(let attempt=0;attempt<3;attempt++){try{const row=await readRegistry();if(findField(row.data.fields,name))return true;const label=validateFieldName(name);await update(row,{...row.data,fields:[...row.data.fields,{key:label,label,aliases:[]}]});return true;}catch{ /* retry optimistic update */ }}return false;
}
function assertFilterValue(kind:FilterKind,value:string){if(!Object.prototype.hasOwnProperty.call(filterValues,kind)||!(filterValues[kind] as readonly string[]).includes(value))throw new Error("Nilai filter tidak dikenali.");}
export async function saveFilterAlias(version:number,kind:FilterKind,value:string,alias:string,remove=false){
  const current=await fieldCatalog();if(current.version!==version)throw new Error("Daftar filter berubah. Muat ulang halaman.");assertFilterValue(kind,value);
  const name=validateFieldName(alias);const token=fieldToken(name);
  if((filterValues[kind] as readonly string[]).some(v=>fieldToken(v)===token||fieldToken(filterLabel(current.registry.labels,kind,v))===token))throw new Error("Padanan tidak boleh sama dengan nama atau nilai baku filter.");
  const old=current.registry.aliases.find(a=>a.kind===kind&&fieldToken(a.alias)===token);if(old&&old.value!==value)throw new Error("Padanan sudah menunjuk nilai lain.");
  const aliases=current.registry.aliases.filter(a=>a.kind!==kind||fieldToken(a.alias)!==token);if(!remove)aliases.push({kind,value,alias:name});if(aliases.length>150)throw new Error("Terlalu banyak padanan filter.");
  await update({id:1,version,data:current.registry},{...current.registry,aliases});
}
export async function saveFilterLabel(version:number,kind:FilterKind,value:string,label:string){
  const current=await fieldCatalog();if(current.version!==version)throw new Error("Daftar filter berubah. Muat ulang halaman.");assertFilterValue(kind,value);
  const name=label.trim()?validateFieldName(label):value;const token=fieldToken(name);
  if(["semua biaya","semua peserta","semua format"].includes(token))throw new Error("Nama tersebut digunakan untuk menghapus filter.");
  if((filterValues[kind] as readonly string[]).some(v=>v!==value&&(fieldToken(v)===token||fieldToken(filterLabel(current.registry.labels,kind,v))===token))||current.registry.aliases.some(a=>a.kind===kind&&a.value!==value&&fieldToken(a.alias)===token))throw new Error("Nama tampilan sudah menunjuk nilai lain.");
  // Keep the previous noncanonical label as an import alias unless it is already present.
  const previous=filterLabel(current.registry.labels,kind,value);const aliases=current.registry.aliases.filter(a=>!(a.kind===kind&&a.value===value&&fieldToken(a.alias)===token));
  if(previous!==value&&fieldToken(previous)!==token&&!aliases.some(a=>a.kind===kind&&fieldToken(a.alias)===fieldToken(previous)))aliases.push({kind,value,alias:previous});
  if(aliases.length>150)throw new Error("Terlalu banyak padanan filter.");
  await update({id:1,version,data:current.registry},{...current.registry,aliases,labels:{...current.registry.labels,[kind]:{...current.registry.labels?.[kind],[value]:name}}});
}

/** Preview is read-only; apply uses a single version-checked registry write. */
export async function importFilterSettings(version:number,raw:string,apply:boolean){
  const current=await fieldCatalog();if(current.version!==version)throw new Error("Daftar filter berubah. Muat ulang halaman sebelum meneruskan.");
  const {planFilterImport}=await import("./filter-import");
  const plan=planFilterImport(raw,current.registry,current.fields);
  if(apply&&plan.changes.length)await update({id:1,version,data:current.registry},plan.data);
  return plan.changes;
}
