'use client';
import {useState} from 'react';
import {Icon} from '@/components/icons';
import type {Field} from './model';

// Native radio/checkbox semantics; cards share the Profile choice language.
export default function ChoiceField({field,value,onChange}:{field:Field;value:string|string[];onChange:(v:string|string[])=>void}){
  const [open,setOpen]=useState(false);
  const multiple=field.type==='multiple', compact=!multiple&&field.options.length>4;
  const selected=Array.isArray(value)?value:[];
  const name='ach-choice-'+field.id;
  const choices=<div className="ach-choice-list" role={multiple?'group':'radiogroup'} aria-labelledby={'ach-label-'+field.id}>
    {field.options.map(option=>{
      const checked=multiple?selected.includes(option):value===option;
      return <label key={option} className={'ach-choice-card'+(checked?' selected':'')}>
        <input type={multiple?'checkbox':'radio'} name={name} value={option} checked={checked} onChange={e=>{
          if(multiple)onChange(e.target.checked?[...selected,option]:selected.filter(v=>v!==option));
          else onChange(option);
        }}/><span>{option}</span><span className="ach-choice-mark" aria-hidden="true">{checked&&<Icon name="check" size={14}/>}</span>
      </label>;
    })}
    {!multiple&&!field.required&&value!==''&&<button className="ach-text ach-clear-choice" type="button" onClick={()=>onChange('')}>Hapus pilihan</button>}
  </div>;
  if(!compact)return choices;
  return <div className="ach-choice-dropdown" onKeyDown={e=>{if(e.key==='Escape'&&open){e.stopPropagation();e.preventDefault();setOpen(false);document.getElementById(name+'-trigger')?.focus();}}}>
    <button id={name+'-trigger'} type="button" className="ach-choice-trigger" aria-labelledby={'ach-label-'+field.id+' '+name+'-value'} aria-expanded={open} aria-controls={name+'-options'} onClick={()=>setOpen(v=>!v)}><span id={name+'-value'}>{typeof value==='string'&&value?value:'Pilih jawaban'}</span><Icon name="chevron" size={18}/></button>
    <div className={'ach-choice-disclosure'+(open?' open':'')} id={name+'-options'} inert={!open}><div className="ach-choice-disclosure-inner">{choices}<button className="ach-text ach-dropdown-done" type="button" onClick={()=>{setOpen(false);document.getElementById(name+'-trigger')?.focus();}}>Tutup pilihan</button></div></div>
  </div>;
}
