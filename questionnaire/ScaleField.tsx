'use client';
import {choices,choiceLabel,type Question} from './questions';
import styles from './feedback.module.css';
export function ScaleField({q,value,disabled=false,onPick}:{q:Question;value:unknown;disabled?:boolean;onPick:(v:string|number)=>void}){
 const numbers=choices(q).filter((v):v is number=>typeof v==='number');
 const min=numbers[0],max=numbers[numbers.length-1],mid=Math.round((min+max)/2);
 const picked=typeof value==='number'&&numbers.includes(value),position=picked?value:mid;
 const hasNA=choices(q).includes('na');
 const label=(n:number)=>{const text=choiceLabel(q,n);return text===`${n} — ${n}`?String(n):text;};
 return <fieldset className={styles.scaleField} aria-label={q.label} disabled={disabled}>
  <div className={styles.scaleValue} aria-live="polite">{picked?label(value):value==='na'?'Belum menggunakan / tidak tahu':'Pilih nilai'}</div>
  <div className={styles.rangeWrap} data-picked={picked}>
   <input aria-label={q.label+' — skala'} aria-valuetext={picked?label(value):'Belum dipilih; posisi '+position} type="range" min={min} max={max} step={1} value={position} onChange={e=>onPick(Number(e.currentTarget.value))} onPointerUp={e=>{if(!disabled)onPick(Number(e.currentTarget.value));}} onKeyDown={e=>{if(!disabled&&(e.key===' '||e.key==='Enter')){e.preventDefault();onPick(Number(e.currentTarget.value));}}}/>
   <div className={styles.scaleTicks} aria-hidden="true">{numbers.map(n=><span key={n} data-selected={picked&&value===n}>{n}</span>)}</div>
  </div>
  <div className={styles.scaleEnds}><span>{choiceLabel(q,min)}</span><span>{choiceLabel(q,max)}</span></div>
  <div className={styles.scaleConfirm}>{!picked?<button type="button" className={styles.confirmScale} onClick={()=>onPick(mid)}>Pilih nilai {mid}</button>:<small>Geser untuk mengubah nilai</small>}</div>
  {hasNA&&<label className={styles.option}><input type="radio" name={q.key} checked={value==='na'} onChange={()=>onPick('na')}/><span>Belum menggunakan / tidak tahu</span></label>}
 </fieldset>;
}
