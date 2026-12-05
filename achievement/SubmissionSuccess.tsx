'use client';
import {useState,useRef,useEffect,type CSSProperties} from 'react';
import {Icon} from '@/components/icons';

export default function SubmissionSuccess({reference,onClose}:{reference:string;onClose:()=>void}){
  const [copy,setCopy]=useState<'idle'|'done'|'manual'>('idle');
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const code=useRef<HTMLElement>(null);
  const title=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{title.current?.focus({preventScroll:true});return()=>{if(timer.current)clearTimeout(timer.current);};},[]);
  async function copyReference(){
    if(timer.current)clearTimeout(timer.current);
    try{await navigator.clipboard.writeText(reference);setCopy('done');timer.current=setTimeout(()=>setCopy('idle'),2000);}
    catch{const range=document.createRange();if(code.current){range.selectNodeContents(code.current);const selection=window.getSelection();selection?.removeAllRanges();selection?.addRange(range);}setCopy('manual');}
  }
  return <div className="ach-success ach-success-refined">
    <div className="ach-celebration" aria-hidden="true">
      {Array.from({length:14},(_,i)=>{const a=i*2.399,r=48+(i%3)*12;return <i key={i} className="ach-particle" style={{'--dx':`${Math.cos(a)*r}px`,'--dy':`${Math.sin(a)*r}px`,'--rotation':`${i*41}deg`,'--lag':`${i%4*22}ms`} as CSSProperties}/>;})}
      <svg className="ach-success-mark" viewBox="0 0 72 72" fill="none"><circle cx="36" cy="36" r="31" fill="#dce7d4"/><path d="M23 36l9 9 18-19" stroke="#526f48" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
    </div>
    <h2 id="ach-dialog-title" ref={title} tabIndex={-1}>Terima kasih!</h2>
    <p>Informasi prestasi sudah diterima oleh tim Jejakarsa.</p>
    <div className="ach-receipt"><span className="ach-receipt-label">Nomor pengajuan</span><div className="ach-receipt-line"><code ref={code}>{reference}</code><button className="ach-copy" type="button" onClick={()=>void copyReference()} aria-label="Salin nomor pengajuan" title="Salin nomor pengajuan"><Icon name={copy==='done'?'check':'copy'} size={20}/></button></div><small role="status">{copy==='done'?'Tersalin.':copy==='manual'?'Nomor dipilih. Silakan salin secara manual.':'Simpan nomor ini jika diperlukan.'}</small></div>
    <button className="ach-primary ach-success-done" onClick={onClose}>Selesai</button>
  </div>;
}
