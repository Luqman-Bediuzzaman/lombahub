'use client';
import {useEffect,useRef,useState} from 'react';
import {usePathname} from 'next/navigation';
import {QUESTIONS,QUESTION_VERSION,choices,choiceLabel,validAnswer,validateAnswers,LIMIT_TEXT,type Answers} from './questions';
import {configFor,timeEligible,type FormConfig} from './form-config';
import {COOLDOWN,eligibleTime,publicPath,safePath,terminal,SESSION_IDLE,type Campaign,type Result,type Operation} from './policy';
import {identity,readState,remember,campaignKey,loadClock,tickClock,saveClock,type BrowserIdentity,type Clock} from './browser';
import styles from './feedback.module.css';
import {ScaleField} from './ScaleField';

type Mode='idle'|'invite'|'form'|'message';
async function api<T>(body?:unknown):Promise<T>{const r=await fetch('/api/feedback',{method:body===undefined?'GET':'POST',cache:'no-store',credentials:'same-origin',headers:body===undefined?undefined:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});const data=await r.json();if(!r.ok)throw Error(typeof data.error==='string'?data.error:'Questionnaire belum tersedia.');return data as T;}
const editing=()=>{const a=document.activeElement;return !!a?.closest('input,textarea,select,[contenteditable="true"]')||!!document.querySelector('dialog[open]');};
export default function FeedbackWidget({blocked=false}:{blocked?:boolean}){
 const pathname=usePathname();const path=pathname||'/';
 const [mode,setMode]=useState<Mode>('idle');const [campaign,setCampaign]=useState<Campaign|null>(null);const [answers,setAnswers]=useState<Answers>({});const [step,setStep]=useState(0);const [pending,setPending]=useState(false);const [notice,setNotice]=useState('');const [persistent,setPersistent]=useState(true);
 const offerConfig=useRef<{id:string;config:FormConfig}|null>(null),lastConfig=useRef(0),attemptedCampaign=useRef<string|null>(null),configBusy=useRef(false),refreshRef=useRef<(()=>Promise<void>)|null>(null);
 const clock=useRef<Clock|null>(null), current=useRef({path,blocked,mode}), ident=useRef<BrowserIdentity|null>(null), busy=useRef(false), mounted=useRef(false), generation=useRef(0), activeCampaign=useRef<Campaign|null>(null), source=useRef<'manual'|'invite'>('invite'), dialog=useRef<HTMLDialogElement>(null), heading=useRef<HTMLHeadingElement>(null), lastFocus=useRef<HTMLElement|null>(null);
 current.current={path,blocked,mode};activeCampaign.current=campaign;
 const changeMode=(value:Mode)=>{current.current.mode=value;setMode(value);};
 const status=async(c:Campaign,id:BrowserIdentity,op:Operation,values?:Answers,origin:'manual'|'invite'=source.current)=>api<Result>({campaignId:c.id,browserId:id.id,version:c.question_version,op,source:origin,...(values?{answers:values}:{})});
 const valid=(run:number)=>mounted.current&&generation.current===run&&publicPath(current.current.path);
 const start=async(manual:boolean)=>{
  if(busy.current||current.current.mode!=='idle'||!publicPath(current.current.path))return;
  busy.current=true;const run=++generation.current;setPending(true);if(manual)setNotice('');
  try{
   const {campaign:c}=await api<{campaign:Campaign|null}>();if(!valid(run))return;
   if(!c){if(manual){setNotice('Survei sedang tidak aktif. Terima kasih atas perhatianmu.');changeMode('message');}return;}
   const cfg=configFor(c);if(!manual&&(!clock.current||!timeEligible(cfg,clock.current.active,clock.current.visible,clock.current.engaged))){if(!manual){offerConfig.current={id:c.id,config:cfg};attemptedCampaign.current=null;if(clock.current){clock.current.attemptedId=undefined;clock.current.attempted=false;saveClock(clock.current);}}return;}
   const id=await identity();if(!valid(run))return;ident.current=id;setPersistent(id.persistent);
   if(!manual&&!id.persistent)return; // no persistent storage: never repeatedly interrupt.
   const local=readState(c.id);
   if(local?.state==='submitted'){if(manual){setNotice('Kamu sudah mengisi survei periode ini. Terima kasih!');changeMode('message');}return;}
   if(!manual&&(terminal(local?.state)||(local?.until??0)>Date.now()))return;
   if(!manual&&(!safePath(current.current.path)||current.current.blocked||editing()||document.visibilityState!=='visible'))return;
   const r=await status(c,id,manual?'status':'offer',undefined,manual?'manual':'invite');if(!valid(run))return;
   if(r.outcome==='submitted'){remember(c.id,'submitted',0);if(manual){setNotice('Kamu sudah mengisi survei periode ini. Terima kasih!');changeMode('message');}return;}
   if(!manual&&r.outcome==='declined'){remember(c.id,'declined',0);return;}
   if(manual&&r.outcome!=='eligible'&&r.outcome!=='declined'){setNotice('Survei sedang tidak tersedia. Coba kembali nanti.');changeMode('message');return;}
   if(!manual&&r.outcome!=='offered')return;
   if(!manual){remember(c.id,'offered',Date.now()+configFor(c).cooldownMinutes*60000);if(!safePath(current.current.path)||current.current.blocked||editing()||document.visibilityState!=='visible')return;}
   if(activeCampaign.current?.id!==c.id){setAnswers({});setStep(0);}
   setCampaign(c);activeCampaign.current=c;source.current=manual?'manual':'invite';changeMode(manual?'form':'invite');
  }catch(e){if(manual&&valid(run)){setNotice(e instanceof Error?e.message:'Questionnaire belum tersedia.');changeMode('message');}}
  finally{busy.current=false;if(mounted.current)setPending(false);}
 };
 useEffect(()=>{
  mounted.current=true;clock.current=loadClock(Date.now(),current.current.path);attemptedCampaign.current=clock.current.attemptedId??null;
  const touch=()=>{const c=clock.current;if(c){const now=Date.now();if(now-c.interaction>=SESSION_IDLE){c.active=0;c.visible=0;c.engaged=false;c.attempted=false;c.attemptedId=undefined;attemptedCampaign.current=null;c.last=now;}c.interaction=now;}};
  const refreshConfig=async()=>{if(configBusy.current||Date.now()-lastConfig.current<60000||!publicPath(current.current.path)||document.visibilityState!=='visible')return;configBusy.current=true;lastConfig.current=Date.now();try{const {campaign:c}=await api<{campaign:Campaign|null}>();if(mounted.current){offerConfig.current=c?{id:c.id,config:configFor(c)}:null;}}catch{offerConfig.current=null;}finally{configBusy.current=false;}};
  refreshRef.current=refreshConfig;void refreshConfig();
  const update=()=>{const c=clock.current;if(!c)return;const next=tickClock(c,Date.now(),document.visibilityState==='visible'&&publicPath(current.current.path));clock.current=next;if(next.active===0&&next.visible===0&&c.visible>0)attemptedCampaign.current=null;if(Math.floor(next.last/10000)!==Math.floor(c.last/10000))saveClock(next);const cfg=offerConfig.current;if(cfg&&attemptedCampaign.current!==cfg.id&&timeEligible(cfg.config,next.active,next.visible,next.engaged)&&safePath(current.current.path)&&!current.current.blocked&&current.current.mode==='idle'&&!editing()&&document.visibilityState==='visible'&&!busy.current){attemptedCampaign.current=cfg.id;next.attempted=true;next.attemptedId=cfg.id;saveClock(next);void start(false);}};
  const changed=(e:StorageEvent)=>{const c=activeCampaign.current;if(!c||e.key!==campaignKey(c.id))return;const s=readState(c.id);if(s?.state==='submitted'){generation.current++;changeMode('idle');setAnswers({});setStep(0);setPending(false);}else if(s?.state==='declined'&&source.current==='invite'&&(current.current.mode==='invite'||current.current.mode==='form')){generation.current++;changeMode('idle');setPending(false);}};
  const visibility=()=>{if(document.visibilityState==='visible')void refreshConfig();if(clock.current){clock.current.last=Date.now();saveClock(clock.current);}};
  for(const e of ['pointerdown','keydown','scroll','touchstart'])window.addEventListener(e,touch,{passive:true});
  window.addEventListener('storage',changed);document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',visibility);
  const timer=window.setInterval(update,1000);
  return()=>{mounted.current=false;generation.current++;clearInterval(timer);for(const e of ['pointerdown','keydown','scroll','touchstart'])window.removeEventListener(e,touch);window.removeEventListener('storage',changed);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',visibility);if(clock.current)saveClock(clock.current);};
 // One timer for the lifetime of the mounted public shell. Refs supply current route and state.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 useEffect(()=>{if(clock.current&&clock.current.path!==path){clock.current.engaged=true;clock.current.path=path;void refreshRef.current?.();clock.current.interaction=Date.now();saveClock(clock.current);}if(mode==='invite'&&(!safePath(path)||blocked)){changeMode('idle');}if(!publicPath(path)){generation.current++;changeMode('idle');}},[path,blocked,mode]);
 useEffect(()=>{if(mode==='form'||mode==='message'){const d=dialog.current;if(d&&!d.open){lastFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;if(typeof d.showModal!=='function'){changeMode('idle');return;}d.showModal();}heading.current?.focus();}else if(dialog.current?.open){dialog.current.close();lastFocus.current?.focus();}},[mode,step]);
 async function dismiss(decline=false){if(busy.current)return;const c=campaign,id=ident.current;changeMode('idle');setNotice('');if(c&&id){busy.current=true;setPending(true);remember(c.id,decline?'declined':'later',Date.now()+configFor(c).cooldownMinutes*60000);try{const r=await status(c,id,decline?'decline':'later');if(r.outcome==='submitted')remember(c.id,'submitted',0);}catch{/* local choice respected even if network unavailable */}finally{busy.current=false;if(mounted.current)setPending(false);}}}
 async function submit(){if(pending||busy.current||!campaign||!ident.current)return;const c=campaign,id=ident.current;try{const cleaned=validateAnswers(answers,configFor(c).questions);if(new TextEncoder().encode(JSON.stringify(cleaned)).length>14000)throw Error('Jawaban terlalu panjang. Ringkas jawaban bebas lalu kirim kembali.');}catch(e){setNotice(e instanceof Error?e.message:'Lengkapi jawaban.');return;}const run=++generation.current;busy.current=true;setPending(true);setNotice('');try{const r=await status(c,id,'submit',answers);if(r.outcome==='submitted')remember(c.id,'submitted',0);if(!valid(run))return;if(r.outcome==='submitted'){setAnswers({});setStep(0);setNotice('Terima kasih! Jawabanmu sudah tersimpan.');changeMode('message');}else setNotice(r.outcome==='inactive'?'Periode survei telah ditutup. Jawaban tidak dikirim.':r.outcome==='limit'?'Survei sudah mencapai batas respons.':'Jawaban belum tersimpan. Coba buka kembali melalui Beri masukan.');}catch(e){if(valid(run))setNotice(e instanceof Error?e.message:'Gagal mengirim. Coba lagi.');}finally{busy.current=false;if(mounted.current)setPending(false);}}
 function pick(key:string,v:string|number){const q=questions[step];setAnswers(old=>{if(q.kind!=='multi')return {...old,[key]:v};const before=Array.isArray(old[key])?old[key] as string[]:[];const s=String(v);return {...old,[key]:before.includes(s)?before.filter(x=>x!==s):s===q.exclusive?[s]:[...before.filter(x=>x!==q.exclusive),s]};});setNotice('');}
 const cfg=campaign?configFor(campaign):null;const questions=cfg?.questions??QUESTIONS;const legacy=campaign?.question_version===1;const q=questions[Math.max(0,Math.min(step,questions.length-1))];const ready=!q.required||validAnswer(q,answers[q.key]);
 return <>
  <button type="button" className={styles.manual} onClick={()=>void start(true)} disabled={pending||mode!=='idle'}>Beri masukan</button>
  {mode==='invite'&&<aside className={styles.invitation} aria-label="Undangan survei" role="region"><button type="button" className={styles.close} aria-label="Tutup undangan" onClick={()=>void dismiss()}>×</button><h2>{cfg?.inviteTitle}</h2><p>{cfg?.inviteText}</p><small>{questions.length} pertanyaan · Tanpa nama. Undangan dicatat per browser agar tidak berulang.</small><button type="button" className={styles.primary} onClick={()=>{changeMode('form');setNotice('');}}>Bagikan pengalaman</button><div className={styles.actions}><button type="button" onClick={()=>void dismiss()}>Mungkin nanti</button><button type="button" onClick={()=>void dismiss(true)}>Tidak, terima kasih</button></div></aside>}
  <dialog ref={dialog} className={styles.dialog} aria-labelledby="jk-feedback-heading" onCancel={e=>{e.preventDefault();if(!pending){if(mode==='message')changeMode('idle');else void dismiss();}}}>
   {mode==='message'?<><h2 id="jk-feedback-heading" ref={heading} tabIndex={-1}>Feedback Jejakarsa</h2><p role="status">{notice}</p><button type="button" className={styles.primary} onClick={()=>changeMode('idle')}>Tutup</button></>:mode==='form'?<>
    <div className={styles.top}><span>{legacy?(step<8?`Pertanyaan ${step+1} dari 8`:`Tambahan opsional ${step-7} dari 3`):`Pertanyaan ${step+1} dari ${questions.length}`}</span><button type="button" disabled={pending} onClick={()=>void dismiss()} aria-label="Batalkan pengisian">Tutup</button></div>
    <progress className={styles.progress} max={legacy?(step<8?8:11):questions.length} value={step+1}/>
    {step===0&&cfg?.description&&<p className={styles.description}>{cfg.description}</p>}<h2 id="jk-feedback-heading" ref={heading} tabIndex={-1}>{q.label}</h2>
    <p className={styles.hint}>{q.required?'Wajib dijawab':'Opsional'}{q.kind==='multi'?' · Boleh memilih lebih dari satu':''}</p>
    {q.kind==='short'?<input className={styles.textInput} aria-label={q.label} maxLength={200} disabled={pending} value={String(answers[q.key]??'')} onChange={e=>setAnswers(old=>({...old,[q.key]:e.target.value}))}/>:q.kind==='dropdown'?<select className={styles.textInput} aria-label={q.label} disabled={pending} value={String(answers[q.key]??'')} onChange={e=>pick(q.key,e.target.value)}><option value="">Pilih jawaban</option>{choices(q).map(v=><option key={v} value={v}>{v}</option>)}</select>:q.kind==='scale'&&!legacy?<ScaleField q={q} value={answers[q.key]} disabled={pending} onPick={v=>pick(q.key,v)}/>:q.kind==='text'?<><textarea aria-label={q.label} disabled={pending} rows={5} maxLength={LIMIT_TEXT} value={typeof answers[q.key]==='string'?answers[q.key] as string:''} onChange={e=>setAnswers(old=>({...old,[q.key]:e.target.value}))} placeholder="Ceritakan pengalamanmu tanpa menyertakan nama, email, atau NIM."/><small>{String(answers[q.key]??'').length}/{LIMIT_TEXT}</small></>:<fieldset className={styles.options} aria-label={q.label} disabled={pending}>{choices(q).map(v=><label key={v} className={styles.option}><input type={q.kind==='multi'?'checkbox':'radio'} name={q.key} checked={q.kind==='multi'?(Array.isArray(answers[q.key])&&(answers[q.key] as string[]).includes(String(v))):answers[q.key]===v} onChange={()=>pick(q.key,v)}/><span>{choiceLabel(q,v)}</span></label>)}</fieldset>}
    {!q.required&&answers[q.key]!==undefined&&<button type="button" disabled={pending} onClick={()=>setAnswers(old=>{const next={...old};delete next[q.key];return next;})}>Kosongkan jawaban</button>}
    <p className={styles.privacy}>Jawaban digunakan untuk evaluasi Jejakarsa. ID acak browser dipakai untuk mencegah pengiriman ganda; kami tidak meminta identitas pribadi. {persistent?'':'Penyimpanan browser tidak tersedia; pencegahan pengulangan setelah menutup halaman terbatas.'}</p>
    {notice&&<p role="alert" className={styles.error}>{notice}</p>}
    <div className={styles.actions}><button type="button" disabled={step===0||pending} onClick={()=>{setStep(s=>s===step?Math.max(0,s-1):s);setNotice('');}}>Kembali</button>{legacy&&step===7?<><button type="button" disabled={pending} onClick={()=>{setStep(8);setNotice('');}}>3 pertanyaan tambahan</button><button type="button" className={styles.primary} disabled={pending||!ready} onClick={()=>void submit()}>{pending?'Mengirim…':'Kirim jawaban'}</button></>:step===questions.length-1?<button type="button" className={styles.primary} disabled={pending||!ready} onClick={()=>void submit()}>{pending?'Mengirim…':'Kirim jawaban'}</button>:<button type="button" className={styles.primary} disabled={!ready||pending} onClick={()=>{setStep(s=>s===step?Math.min(questions.length-1,s+1):s);setNotice('');}}>Selanjutnya</button>}</div>
   </>:null}
  </dialog>
 </>;
}
