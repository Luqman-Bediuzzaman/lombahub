import {combineFields,findField,fieldToken,filterLabel,filterValues,validateFieldName,type FieldEntry,type FieldRegistry,type FilterKind} from "./fields";

// Additive import. Only an explicit removeAliases entry removes an alias.
// Never accept raw registry snapshots (keys/history/archived/version are server-owned).
type Obj=Record<string,unknown>;
export const filterImportExample=JSON.stringify({fields:[{name:"Robotika",aliases:["Robotics"]}],filters:[{kind:"feeStatus",value:"Gratis",aliases:["Free","Tanpa biaya","Free of charge"]},{kind:"mode",value:"Online",label:"Daring",aliases:["Virtual"]}]},null,2);
function object(value:unknown,keys:string[],where:string):Obj {
 if(!value||typeof value!=="object"||Array.isArray(value))throw new Error(`${where} harus berupa objek.`);
 const obj=value as Obj;for(const k of Object.keys(obj))if(!keys.includes(k))throw new Error(`${where}: kolom ${k} tidak dikenali.`);return obj;
}
function text(v:unknown,where:string){if(typeof v!=="string")throw new Error(`${where} harus berupa teks.`);return validateFieldName(v);}
function list(v:unknown,where:string,max:number):unknown[]{if(!Array.isArray(v)||v.length>max)throw new Error(`${where} harus berupa daftar, maksimal ${max} entri.`);return v;}
function names(v:unknown,where:string){return list(v,where,30).map((x,i)=>text(x,`${where}[${i+1}]`));}
function uniq(values:string[],excluded:string[]=[]){const tokens=new Set(excluded.map(fieldToken));return values.filter(v=>{const k=fieldToken(v);if(tokens.has(k))return false;tokens.add(k);return true;});}
const kindLabels:Record<FilterKind,string>={feeStatus:"Biaya pendaftaran",participation:"Jenis peserta",mode:"Format pelaksanaan"};
export function planFilterImport(raw:string,registry:FieldRegistry,existing:FieldEntry[]){
 if(typeof raw!=="string"||raw.length>40000)throw new Error("JSON maksimal 40.000 karakter.");
 let parsed:unknown;try{parsed=JSON.parse(raw);}catch{throw new Error("JSON tidak valid. Periksa tanda kutip, kurung, dan koma.");}
 const root=object(parsed,["fields","filters"],"JSON");
 if(!("fields" in root)&&!("filters" in root))throw new Error("Gunakan fields atau filters.");
 const data:FieldRegistry={fields:registry.fields.map(f=>({...f,aliases:[...f.aliases],history:f.history?[...f.history]:undefined})),aliases:registry.aliases.map(a=>({...a})),labels:{...registry.labels}};
 const changes:string[]=[];
 const fieldRows="fields" in root?list(root.fields,"fields",100):[];
 const filterRows="filters" in root?list(root.filters,"filters",30):[];
 const touchedFields=new Set<string>(),touchedFilters=new Set<string>();
 for(const [i,rawField] of fieldRows.entries()){
  const where=`fields[${i+1}]`;const f=object(rawField,["name","aliases"],where);const name=text(f.name,where+".name");const add="aliases" in f?names(f.aliases,where+".aliases"):[];
  // Rebuild from the working registry plus legacy/default entries and all stored names.
  const all=combineFields(data,existing.flatMap(e=>[e.key,e.label,...e.aliases,...(e.history??[])]));
  const old=findField(all,name);if(old?.archived)throw new Error(`${name} diarsipkan. Aktifkan kembali secara manual.`);
  const key=old?.key??name;if(touchedFields.has(fieldToken(key)))throw new Error(`${name} disebut lebih dari sekali.`);touchedFields.add(fieldToken(key));
  const base=old??{key,label:name,aliases:[]};
  const aliases=uniq([...base.aliases,...add],[base.key,base.label,...(base.history??[])]);
  if(aliases.length>30)throw new Error(`${base.label}: maksimal 30 padanan.`);
  for(const a of aliases){const hit=findField(all.filter(e=>e.key!==key),a);if(hit)throw new Error(`Padanan ${a} sudah digunakan oleh ${hit.label}.`);}
  if(!old)changes.push(`Tambah bidang ${name}.`);
  const added=aliases.filter(a=>!base.aliases.some(b=>fieldToken(a)===fieldToken(b)));
  for(const a of added)changes.push(`${base.label}: tambah padanan ${a}.`);
  if(!old||added.length)data.fields=[...data.fields.filter(e=>e.key!==key),{...base,aliases}];
 }
 for(const [i,rawFilter] of filterRows.entries()){
  const where=`filters[${i+1}]`;const f=object(rawFilter,["kind","value","label","aliases","removeAliases"],where);
  if(typeof f.kind!=="string"||!Object.prototype.hasOwnProperty.call(filterValues,f.kind))throw new Error(`${where}: jenis filter tidak dikenali.`);
  const kind=f.kind as FilterKind;const value=f.value;
  if(typeof value!=="string"||!(filterValues[kind] as readonly string[]).includes(value))throw new Error(`${where}: gunakan nilai baku ${filterValues[kind].join(", ")}.`);
  const id=kind+":"+value;if(touchedFilters.has(id))throw new Error(`${where}: nilai filter disebut lebih dari sekali.`);touchedFilters.add(id);
  const prefix=`${kindLabels[kind]} – ${value}`;
  const previous=filterLabel(data.labels,kind,value);
  const add="aliases" in f?names(f.aliases,where+".aliases"):[];
  const remove="removeAliases" in f?names(f.removeAliases,where+".removeAliases"):[];
  const removing=new Set(remove.map(fieldToken));
  if(add.some(a=>removing.has(fieldToken(a))))throw new Error(`${prefix}: padanan yang sama tidak boleh ditambah dan dihapus sekaligus.`);
  let label=previous;
  if("label" in f){if(typeof f.label!=="string")throw new Error(`${where}.label harus berupa teks.`);label=f.label.trim()?text(f.label,where+".label"):value;}
  if(["semua biaya","semua peserta","semua format"].includes(fieldToken(label)))throw new Error(`${prefix}: nama tersebut digunakan untuk menghapus filter.`);
  // Remove only aliases belonging to this canonical value; never take another value's alias.
  const original=data.aliases.filter(a=>a.kind===kind&&a.value===value).map(a=>a.alias);
  for(const a of remove){if(!original.some(b=>fieldToken(a)===fieldToken(b)))throw new Error(`${prefix}: padanan ${a} tidak ditemukan.`);}
  const candidates=[...original.filter(a=>!removing.has(fieldToken(a))),...add];
  if(previous!==value&&fieldToken(previous)!==fieldToken(label)&&!removing.has(fieldToken(previous)))candidates.push(previous);
  const aliases=uniq(candidates,[value,label]);
  if(label!==previous){changes.push(`${prefix}: nama tampilan menjadi ${label}.`);data.labels={...data.labels,[kind]:{...data.labels?.[kind],[value]:label}};}
  for(const a of aliases.filter(a=>!original.some(b=>fieldToken(a)===fieldToken(b))))changes.push(`${prefix}: tambah padanan ${a}.`);
  for(const a of original.filter(a=>!aliases.some(b=>fieldToken(a)===fieldToken(b))))changes.push(`${prefix}: hapus padanan ${a}.`);
  data.aliases=[...data.aliases.filter(a=>a.kind!==kind||a.value!==value),...aliases.map(alias=>({kind,value,alias}))];
 }
 // Validate final namespace as one unit. Canonical enum values cannot be shadowed.
 for(const kind of Object.keys(filterValues) as FilterKind[]){const owners=new Map<string,string>();const put=(name:string,value:string)=>{const token=fieldToken(name);const old=owners.get(token);if(old&&old!==value)throw new Error(`${kindLabels[kind]}: istilah ${name} sudah menunjuk ${old}, bukan ${value}.`);owners.set(token,value);};for(const v of filterValues[kind]){put(v,v);put(filterLabel(data.labels,kind,v),v);}for(const a of data.aliases.filter(a=>a.kind===kind))put(a.alias,a.value);}
 if(data.aliases.length>150)throw new Error("Maksimal 150 padanan filter.");
 return {data,changes};
}
