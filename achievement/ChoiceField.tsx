'use client';
import {Icon} from '@/components/icons';
import type {Field} from './model';

// Single-choice uses the same native picker pattern as Profile.
// The browser handles keyboard navigation, dismissal and mobile fallback.
export default function ChoiceField({field,value,onChange}:{field:Field;value:string|string[];onChange:(v:string|string[])=>void}){
  const labelId='ach-label-'+field.id;
  if(field.type==='select'){
    const selected=typeof value==='string'&&field.options.includes(value)?value:'';
    return <select className="ach-profile-select" id={'ach-'+field.id} aria-labelledby={labelId} aria-required={field.required} value={selected} onChange={e=>onChange(e.target.value)}>
      <option value="" disabled={field.required}>Pilih jawaban</option>
      {field.options.map(option=><option key={option} value={option}>{option}</option>)}
    </select>;
  }
  const selected=Array.isArray(value)?value:[];
  return <div className="ach-choice-list" role="group" aria-labelledby={labelId}>
    {field.options.map(option=>{
      const checked=selected.includes(option);
      return <label key={option} className={'ach-choice-card'+(checked?' selected':'')}>
        <input type="checkbox" name={'ach-choice-'+field.id} value={option} checked={checked} onChange={e=>onChange(e.target.checked?[...selected,option]:selected.filter(v=>v!==option))}/>
        <span>{option}</span><span className="ach-choice-mark" aria-hidden="true">{checked&&<Icon name="check" size={14}/>}</span>
      </label>;
    })}
  </div>;
}
