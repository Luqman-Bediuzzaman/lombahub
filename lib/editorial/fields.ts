/** Stable field identity is the original category string; labels/aliases are metadata. */
export type FieldEntry = { key:string; label:string; aliases:string[]; history?:string[]; archived?:boolean };
export type FilterKind = "feeStatus" | "participation" | "mode";
export type FilterAlias = { kind:FilterKind; value:string; alias:string };
export type FilterLabels=Partial<Record<FilterKind,Record<string,string>>>;
export type FieldRegistry = { fields:FieldEntry[]; aliases:FilterAlias[]; labels?:FilterLabels };
export const filterValues = {feeStatus:["Gratis","Berbayar","Belum diketahui"],participation:["Individu","Tim","Individu atau Tim"],mode:["Online","Offline","Hybrid"]} as const;
export const defaultFields=["Inovasi & Teknologi","Riset & Karya Tulis","Desain & UI/UX","Bisnis & Kewirausahaan","Pemrograman","Esai & Karya Tulis","Desain & Kreatif"];
export const emptyRegistry=():FieldRegistry=>({fields:[],aliases:[]});
export const cleanField=(s:string)=>s.trim().replace(/\s+/g," ");
export const fieldToken=(s:string)=>cleanField(s).toLocaleLowerCase("id-ID");
export const unresolvedField=(s:string)=>["","lainnya","belum ditentukan","semua","unknown","other"].includes(fieldToken(s));
export function validateFieldName(s:string){const name=cleanField(s);if(unresolvedField(name)||name.length>120||/[\u0000-\u001f\u007f]/.test(name))throw new Error("Isi nama bidang yang spesifik, maksimal 120 karakter.");return name;}
export function findField(fields:FieldEntry[],name:string){const n=fieldToken(name);return fields.find(f=>[f.key,f.label,...f.aliases,...(f.history??[])].some(s=>fieldToken(s)===n));}
export function resolveField(fields:FieldEntry[],name:string){return unresolvedField(name)?"":findField(fields,name)?.key??cleanField(name);}
export function fieldLabel(fields:FieldEntry[],name:string){return findField(fields,name)?.label??name;}
export function combineFields(registry:FieldRegistry,existing:string[]):FieldEntry[]{
  const result=registry.fields.map(f=>({...f,aliases:[...f.aliases]}));
  for(const raw of [...defaultFields,...existing].sort((a,b)=>a.localeCompare(b,"id"))){const name=cleanField(raw);if(!unresolvedField(name)&&!findField(result,name))result.push({key:name,label:name,aliases:[]});}
  return result.sort((a,b)=>a.label.localeCompare(b.label,"id"));
}
export function resolveFilter(registry:FieldRegistry,kind:FilterKind,value:unknown):unknown{
  if(typeof value!=="string")return value;
  const match=filterValues[kind].find(v=>fieldToken(v)===fieldToken(value));
  const label=filterValues[kind].find(v=>fieldToken(filterLabel(registry.labels,kind,v))===fieldToken(value));
  return match??label??registry.aliases.find(a=>a.kind===kind&&fieldToken(a.alias)===fieldToken(value))?.value??value;
}
// Only suggestions; never silently merge near matches.
export function relatedFields(fields:FieldEntry[],name:string){const words=fieldToken(name).split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>2&&!['dan','atau','untuk','lomba','kompetisi'].includes(w));return fields.filter(f=>!f.archived&&words.some(w=>fieldToken(f.label).split(/[^\p{L}\p{N}]+/u).includes(w))).slice(0,5);}

export function filterLabel(labels:FilterLabels|undefined,kind:FilterKind,value:string){return labels?.[kind]?.[value]??value;}
export function fieldForSave(fields:FieldEntry[],name:string,previous:string,available:boolean){
  if(unresolvedField(name))return name===previous?previous:"";
  if(!available){if(name===previous)return previous;throw new Error("Daftar bidang belum tersedia. Jalankan migrasi bidang atau muat ulang sebelum mengubahnya.");}
  const entry=findField(fields,name);
  if(entry?.archived&&findField(fields,previous)?.key!==entry.key)throw new Error("Bidang diarsipkan. Pilih bidang aktif atau aktifkan kembali di Kelola filter.");
  if(entry)return entry.key;
  return validateFieldName(name);
}
