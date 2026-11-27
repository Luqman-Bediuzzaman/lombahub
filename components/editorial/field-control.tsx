"use client";
import {useId} from "react";
import {findField,relatedFields,unresolvedField,type FieldEntry} from "@/lib/editorial/fields";
export function FieldControl({value,fields,onChange}:{value:string;fields:FieldEntry[];onChange:(name:string)=>void}){
  const id=useId();const match=findField(fields,value);const unknown=!unresolvedField(value)&&!match;const suggestions=unknown?relatedFields(fields,value):[];
  return <div className="red-input-label jk-field-control"><label htmlFor={id}>Bidang</label><input id={id} list={id+"-list"} value={value} onChange={e=>onChange(e.target.value)} placeholder="Pilih atau ketik bidang baru" maxLength={120}/><datalist id={id+"-list"}>{fields.filter(f=>!f.archived).map(f=><option key={f.key} value={f.label}/>)}</datalist>
    {match?.archived&&<small>Bidang diarsipkan. Tidak tersedia untuk draf baru.</small>}
    {match&&match.label!==value&&<small>Bidang yang dikenali: <strong>{match.label}</strong></small>}
    {unknown&&<small>Bidang baru. Akan ditambahkan saat draf disimpan. Periksa pilihan yang mirip sebelum menyimpan.</small>}
    {!!suggestions.length&&<div className="red-actions">{suggestions.map(f=><button type="button" key={f.key} onClick={()=>onChange(f.label)}>{f.label}</button>)}</div>}
    {unresolvedField(value)&&<small>Belum ditentukan. Pilih bidang sebelum menerbitkan.</small>}
  </div>;
}
