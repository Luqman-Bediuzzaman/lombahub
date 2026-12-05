'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {usePathname} from 'next/navigation';
import {createPortal} from 'react-dom';
import {mayInvite,queuedPresentation,nextRetry,CONFIG_REFRESH_MS,QUIET_REFRESH_MS,RETRY_MS,EDIT_GRACE_MS} from './invitation';
import {QUESTIONS,QUESTION_VERSION,choices,choiceLabel,validAnswer,validateAnswers,LIMIT_TEXT,type Answers} from './questions';
import {configFor,timeEligible,type FormConfig} from './form-config';
import {publicPath,safePath,terminal,SESSION_IDLE,type Campaign,type Result,type Operation} from './policy';
import {identity,identityIfAllowed,readState,remember,campaignKey,loadClock,tickClock,saveClock,type BrowserIdentity,type Clock} from './browser';
import styles from './feedback.module.css';
import {ScaleField} from './ScaleField';
import {surveyAllowed,subscribePrivacy} from '../privacy/preferences';

type Mode='idle'|'invite'|'form'|'message'|'success';
async function api<T>(body?:unknown):Promise<T>{const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),15000);try{const r=await fetch('/api/feedback',{method:body===undefined?'GET':'POST',cache:'no-store',credentials:'same-origin',headers:body===undefined?undefined:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:controller.signal});const data=await r.json();if(!r.ok)throw Error(typeof data.error==='string'?data.error:'Questionnaire belum tersedia.');return data as T;}finally{clearTimeout(timer);}}
const editing=(lastInteraction:number)=>{const a=document.activeElement;const focused=!!a?.closest('input,textarea,select,[contenteditable="true"]');const keyboard=!!window.visualViewport&&window.visualViewport.height<window.innerHeight*.75;return !!document.querySelector('dialog[open], .jk-privacy-panel')||(focused&&(keyboard||Date.now()-lastInteraction<EDIT_GRACE_MS));};
export default function FeedbackWidget({blocked=false}:{blocked?:boolean}){
 const pathname=usePathname();const path=pathname||'/';const [automaticAllowed,setAutomaticAllowed]=useState(false);
 const [mode,setMode]=useState<Mode>('idle');const [campaign,setCampaign]=useState<Campaign|null>(null);const [answers,setAnswers]=useState<Answers>({});const [step,setStep]=useState(0);const [pending,setPending]=useState(false);const [notice,setNotice]=useState('');const [persistent,setPersistent]=useState(true);
 const [direction,setDirection]=useState<'forward'|'back'|null>(null);const [moving,setMoving]=useState(false);const moveTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const offerConfig=useRef<{id:string;config:FormConfig}|null>(null),lastConfig=useRef(0),nextAttempt=useRef(0),configBusy=useRef(false),refreshRef=useRef<(()=>Promise<void>)|null>(null);
 const queuedOffer=useRef<{campaign:Campaign;expires:number}|null>(null);
 const clock=useRef<Clock|null>(null), current=useRef({path,blocked,mode}), ident=useRef<BrowserIdentity|null>(null), busy=useRef(false), mounted=useRef(false), generation=useRef(0), activeCampaign=useRef<Campaign|null>(null), source=useRef<'manual'|'invite'>('invite'), dialog=useRef<HTMLDialogElement>(null), heading=useRef<HTMLHeadingElement>(null), lastFocus=useRef<HTMLElement|null>(null);
 current.current={path,blocked,mode};activeCampaign.current=campaign;
 const changeMode=(value:Mode)=>{if(moveTimer.current!==null){clearTimeout(moveTimer.current);moveTimer.current=null;}setMoving(false);setDirection(null);current.current.mode=value;setMode(value);};
 const status=async(c:Campaign,id:BrowserIdentity,op:Operation,values?:Answers,origin:'manual'|'invite'=source.current)=>api<Result>({campaignId:c.id,browserId:id.id,version:c.question_version,op,source:origin,...(values?{answers:values}:{})});
 const valid=(run:number)=>mounted.current&&generation.current===run&&publicPath(current.current.path);
 const isEditing=()=>editing(clock.current?.interaction??Date.now());
 const setOfferConfig=(c:Campaign|null)=>{const next=c?{id:c.id,config:configFor(c)}:null;if(next?.id!==offerConfig.current?.id){nextAttempt.current=0;queuedOffer.current=null;}if(!next?.config.automatic)queuedOffer.current=null;offerConfig.current=next;};
 const start=async(manual:boolean)=>{
  if(busy.current||current.current.mode!=='idle'||!publicPath(current.current.path)||(!manual&&!surveyAllowed()))return;
  busy.current=true;const run=++generation.current;setPending(true);if(manual){queuedOffer.current=null;setNotice('');}
  try{
   const {campaign:c}=await api<{campaign:Campaign|null}>();if(!valid(run)||(!manual&&!surveyAllowed()))return;setOfferConfig(c);lastConfig.current=Date.now();
   if(!c){if(manual){setNotice('Survei sedang tidak aktif. Terima kasih atas perhatianmu.');changeMode('message');}return;}
   const cfg=configFor(c);if(!manual&&(!clock.current||!timeEligible(cfg,clock.current.active,clock.current.visible,clock.current.engaged)))return;
   const id=manual?await identity():await identityIfAllowed(surveyAllowed);if(!id||!valid(run)||(!manual&&!surveyAllowed()))return;ident.current=id;setPersistent(id.persistent);
   if(!manual&&!id.persistent){nextAttempt.current=nextRetry(Date.now(),'storage',cfg.cooldownMinutes);return;} // no persistent storage: never repeatedly interrupt.
   const local=readState(c.id);
   if(local?.state==='submitted'){if(manual){setNotice('Kamu sudah mengisi survei periode ini. Terima kasih!');changeMode('message');}return;}
   if(!manual&&(terminal(local?.state)||(local?.until??0)>Date.now()))return;
   if(!manual&&(!surveyAllowed()||!safePath(current.current.path)||current.current.blocked||isEditing()||document.visibilityState!=='visible'))return;
   const r=await status(c,id,manual?'status':'offer',undefined,manual?'manual':'invite');if(!valid(run)||(!manual&&!surveyAllowed()))return;
   if(r.outcome==='submitted'){remember(c.id,'submitted',0);if(manual){setNotice('Kamu sudah mengisi survei periode ini. Terima kasih!');changeMode('message');}return;}
   if(!manual&&r.outcome==='declined'){remember(c.id,'declined',0);return;}
   if(manual&&r.outcome!=='eligible'&&r.outcome!=='declined'){setNotice('Survei sedang tidak tersedia. Coba kembali nanti.');changeMode('message');return;}
   if(!manual&&r.outcome!=='offered'){nextAttempt.current=nextRetry(Date.now(),r.outcome,cfg.cooldownMinutes);if(r.outcome==='wait')remember(c.id,'later',nextAttempt.current);if(r.outcome==='inactive')offerConfig.current=null;return;}
   if(!manual){remember(c.id,'offered',Date.now()+cfg.cooldownMinutes*60000);if(!safePath(current.current.path)||current.current.blocked||isEditing()||document.visibilityState!=='visible'){queuedOffer.current={campaign:c,expires:Date.now()+300000};return;}}
   if(activeCampaign.current?.id!==c.id){setAnswers({});setStep(0);}
   setCampaign(c);activeCampaign.current=c;source.current=manual?'manual':'invite';changeMode(manual?'form':'invite');
  }catch(e){if(!manual)nextAttempt.current=Date.now()+RETRY_MS;if(manual&&valid(run)){setNotice(e instanceof Error?e.message:'Questionnaire belum tersedia.');changeMode('message');}}
  finally{busy.current=false;if(mounted.current)setPending(false);}
 };
 useEffect(()=>{mounted.current=true;const sync=()=>{const allowed=surveyAllowed();setAutomaticAllowed(allowed);if(!allowed){queuedOffer.current=null;offerConfig.current=null;clock.current=null;if(current.current.mode==='invite')changeMode('idle');}};sync();const unsub=subscribePrivacy(sync);return()=>{unsub();mounted.current=false;generation.current++;if(moveTimer.current!==null){clearTimeout(moveTimer.current);moveTimer.current=null;}};},[]);
 useEffect(()=>{
  if(!automaticAllowed||!surveyAllowed())return;
  clock.current=loadClock(Date.now(),current.current.path);
  const touch=()=>{if(!surveyAllowed())return;const c=clock.current;if(c){const now=Date.now();if(now-c.interaction>=SESSION_IDLE){c.active=0;c.visible=0;c.engaged=false;c.attempted=false;c.attemptedId=undefined;c.last=now;}c.interaction=now;}};
  const refreshConfig=async()=>{const cfg=offerConfig.current;const local=cfg?readState(cfg.id):null;const interval=cfg&&(!cfg.config.automatic||terminal(local?.state))?QUIET_REFRESH_MS:CONFIG_REFRESH_MS;if(!surveyAllowed()||configBusy.current||busy.current||Date.now()-lastConfig.current<interval||!publicPath(current.current.path)||document.visibilityState!=='visible'||current.current.mode!=='idle')return;configBusy.current=true;lastConfig.current=Date.now();const run=generation.current;try{const {campaign:c}=await api<{campaign:Campaign|null}>();if(mounted.current&&run===generation.current&&surveyAllowed())setOfferConfig(c);}catch{/* Keep the last known config; start() must revalidate it before offering. */}finally{configBusy.current=false;}};
  refreshRef.current=refreshConfig;void refreshConfig();
  const update=()=>{
   const c=clock.current;if(!c||!surveyAllowed())return;
   const now=Date.now(),visible=document.visibilityState==='visible'&&publicPath(current.current.path);
   const next=tickClock(c,now,visible);clock.current=next;if(Math.floor(next.last/10000)!==Math.floor(c.last/10000))saveClock(next);
   const cfg=offerConfig.current,context={path:current.current.path,blocked:current.current.blocked,editing:isEditing(),visible,idle:current.current.mode==='idle',busy:busy.current||configBusy.current};
   const queued=queuedOffer.current;
   if(queued){
    const decision=queuedPresentation(now,queued.expires,readState(queued.campaign.id),context,!!cfg&&cfg.id===queued.campaign.id&&cfg.config.automatic);
    if(decision==='drop')queuedOffer.current=null;
    else if(decision==='show'){queuedOffer.current=null;const offered=queued.campaign;if(activeCampaign.current?.id!==offered.id){setAnswers({});setStep(0);}setCampaign(offered);activeCampaign.current=offered;source.current='invite';changeMode('invite');return;}
   }
   if(!queuedOffer.current&&cfg&&mayInvite(cfg.config,next,readState(cfg.id),now,nextAttempt.current,context)){nextAttempt.current=now+RETRY_MS;void start(false);}
   else if(visible&&now-lastConfig.current>=CONFIG_REFRESH_MS)void refreshConfig();
  };

  const visibility=()=>{if(document.visibilityState==='visible')void refreshConfig();if(clock.current&&surveyAllowed()){clock.current.last=Date.now();saveClock(clock.current);}};
  for(const e of ['pointerdown','keydown','scroll','touchstart'])window.addEventListener(e,touch,{passive:true});
  document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',visibility);
  const timer=window.setInterval(update,1000);
  return()=>{clearInterval(timer);for(const e of ['pointerdown','keydown','scroll','touchstart'])window.removeEventListener(e,touch);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',visibility);if(clock.current&&surveyAllowed())saveClock(clock.current);clock.current=null;refreshRef.current=null;};
 // Automatic clock exists only while the user permits survey invitations.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[automaticAllowed]);
 useEffect(()=>{
  const changed=(e:StorageEvent)=>{const c=activeCampaign.current;if(!c||e.key!==campaignKey(c.id))return;const s=readState(c.id);if(s?.state==='submitted'){generation.current++;changeMode('idle');setAnswers({});setStep(0);setPending(false);}else if(s?.state==='declined'&&source.current==='invite'&&(current.current.mode==='invite'||current.current.mode==='form')){generation.current++;changeMode('idle');setPending(false);}};
 window.addEventListener('storage',changed);return()=>window.removeEventListener('storage',changed);},[]);
 useEffect(()=>{if(surveyAllowed()&&clock.current&&clock.current.path!==path){clock.current.engaged=true;clock.current.path=path;void refreshRef.current?.();clock.current.interaction=Date.now();saveClock(clock.current);}if(mode==='invite'&&(!safePath(path)||blocked)){if(campaign)queuedOffer.current={campaign,expires:Date.now()+300000};changeMode('idle');}if(!publicPath(path)){queuedOffer.current=null;generation.current++;changeMode('idle');}},[path,blocked,mode]);
 useEffect(()=>{if(mode==='form'||mode==='message'||mode==='success'){const d=dialog.current;if(d&&!d.open){lastFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;if(typeof d.showModal!=='function'){changeMode('idle');return;}d.showModal();}if(d)d.scrollTop=0;heading.current?.focus({preventScroll:true});}else if(dialog.current?.open){dialog.current.close();lastFocus.current?.focus();}},[mode,step]);
 async function dismiss(decline=false){if(busy.current)return;const c=campaign,id=ident.current;changeMode('idle');setNotice('');if(c&&id){busy.current=true;setPending(true);remember(c.id,decline?'declined':'later',Date.now()+configFor(c).cooldownMinutes*60000);try{const r=await status(c,id,decline?'decline':'later');if(r.outcome==='submitted')remember(c.id,'submitted',0);}catch{/* local choice respected even if network unavailable */}finally{busy.current=false;if(mounted.current)setPending(false);}}}
 async function submit(){if(pending||busy.current||!campaign||!ident.current)return;const c=campaign,id=ident.current;try{const cleaned=validateAnswers(answers,configFor(c).questions);if(new TextEncoder().encode(JSON.stringify(cleaned)).length>14000)throw Error('Jawaban terlalu panjang. Ringkas jawaban bebas lalu kirim kembali.');}catch(e){setNotice(e instanceof Error?e.message:'Lengkapi jawaban.');return;}const run=++generation.current;busy.current=true;setPending(true);setNotice('');try{const r=await status(c,id,'submit',answers);if(r.outcome==='submitted')remember(c.id,'submitted',0);if(!valid(run))return;if(r.outcome==='submitted'){setAnswers({});setStep(0);changeMode('success');}else setNotice(r.outcome==='inactive'?'Periode survei telah ditutup. Jawaban tidak dikirim.':r.outcome==='limit'?'Survei sudah mencapai batas respons.':'Jawaban belum tersimpan. Coba buka kembali melalui Beri masukan.');}catch(e){if(valid(run))setNotice(e instanceof Error?e.message:'Gagal mengirim. Coba lagi.');}finally{busy.current=false;if(mounted.current)setPending(false);}}
 function pick(key:string,v:string|number){const q=questions[step];setAnswers(old=>{if(q.kind!=='multi')return {...old,[key]:v};const before=Array.isArray(old[key])?old[key] as string[]:[];const s=String(v);return {...old,[key]:before.includes(s)?before.filter(x=>x!==s):s===q.exclusive?[s]:[...before.filter(x=>x!==q.exclusive),s]};});setNotice('');}
 const cfg=campaign?configFor(campaign):null;const questions=cfg?.questions??QUESTIONS;const legacy=campaign?.question_version===1;const q=questions[Math.max(0,Math.min(step,questions.length-1))];const ready=!q.required||validAnswer(q,answers[q.key]);
 function moveStep(next:number){if(pending||moving||moveTimer.current!==null||next===step||next<0||next>=questions.length||next>step&&!ready)return;const dir=next>step?'forward':'back';setDirection(dir);setNotice('');if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){setStep(next);return;}setMoving(true);moveTimer.current=setTimeout(()=>{moveTimer.current=null;if(current.current.mode==='form')setStep(next);setMoving(false);},130);}
 const stepLabel=legacy?(step<8?`Pertanyaan ${step+1} dari 8`:`Tambahan opsional ${step-7} dari 3`):`Pertanyaan ${step+1} dari ${questions.length}`;
 return <>
  <button type="button" className={styles.manual} onClick={()=>void start(true)} disabled={pending||mode!=='idle'}>Beri masukan</button>
  {mode==='invite'&&automaticAllowed&&createPortal(<aside className={styles.invitation} aria-label="Undangan survei" role="region"><button type="button" className={styles.close} aria-label="Tutup undangan" onClick={()=>void dismiss()}>×</button><h2>{cfg?.inviteTitle}</h2><p>{cfg?.inviteText}</p><small>{questions.length} pertanyaan · Tanpa nama</small><button type="button" className={styles.primary} onClick={()=>{changeMode('form');setNotice('');}}>Bagikan pengalaman</button><div className={styles.actions}><button type="button" onClick={()=>void dismiss()}>Mungkin nanti</button><button type="button" onClick={()=>void dismiss(true)}>Tidak, terima kasih</button></div></aside>,document.body)}
  <dialog ref={dialog} className={styles.dialog} aria-labelledby="jk-feedback-heading" onCancel={e=>{e.preventDefault();if(!pending){if(mode==='message'||mode==='success')changeMode('idle');else void dismiss();}}}>
   {mode==='success'?<><div className={styles.successCard}><div className={styles.celebration} aria-hidden="true"><svg className={styles.successMark} viewBox="0 0 80 80" fill="none"><circle cx="40" cy="40" r="34" fill="#e8f0df" stroke="#9cb48d" strokeWidth="1.5"/><path className={styles.successCheck} pathLength="1" d="M25 40l10 10 21-23" stroke="#416441" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/></svg>{Array.from({length:24},(_,i)=>{const angle=i*Math.PI*2/24;const distance=65+(i%4)*13;return <i key={i} className={styles.confetti} style={{'--dx':`${Math.cos(angle)*distance}px`,'--dy':`${Math.sin(angle)*distance}px`,'--turn':`${(i%2?1:-1)*(95+i*17)}deg`,'--lag':`${70+(i%5)*38}ms`} as CSSProperties}/>;})}<span className={styles.sparkleA}>✦</span><span className={styles.sparkleB}>✧</span><span className={styles.sparkleC}>✦</span></div><h2 id="jk-feedback-heading" ref={heading} tabIndex={-1}>{cfg?.thankYouTitle}</h2><p role="status">{cfg?.thankYouText}</p></div><button type="button" className={styles.primary} onClick={()=>changeMode('idle')}>Selesai</button></>:mode==='message'?<><h2 id="jk-feedback-heading" ref={heading} tabIndex={-1}>Feedback Jejakarsa</h2><p role="status">{notice}</p><button type="button" className={styles.primary} onClick={()=>changeMode('idle')}>Tutup</button></>:mode==='form'?<>
    <div className={styles.top}><span className={styles.stepCounter} aria-live="polite"><span key={step} className={direction==='forward'?styles.countForward:direction==='back'?styles.countBack:undefined}>{stepLabel}</span></span><button type="button" disabled={pending} onClick={()=>void dismiss()} aria-label="Batalkan pengisian">Tutup</button></div>
    <div className={styles.progress} role="progressbar" aria-label="Progres pertanyaan" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={step+1} aria-valuetext={stepLabel}><span style={{width:`${100*(step+1)/questions.length}%`}}/></div>
    <div className={styles.slideViewport}><section key={q.key} inert={moving} className={`${styles.questionSlide} ${moving?(direction==='forward'?styles.exitForward:styles.exitBack):(direction==='forward'?styles.enterForward:direction==='back'?styles.enterBack:'')}`}>
    {step===0&&cfg?.description&&<p className={styles.description}>{cfg.description}</p>}<h2 id="jk-feedback-heading" ref={heading} tabIndex={-1}>{q.label}</h2>
    <p className={styles.hint}>{q.required?'Wajib dijawab':'Opsional'}{q.kind==='multi'?' · Boleh memilih lebih dari satu':''}</p>
    {q.kind==='short'?<input className={styles.textInput} aria-label={q.label} maxLength={200} disabled={pending} value={String(answers[q.key]??'')} onChange={e=>setAnswers(old=>({...old,[q.key]:e.target.value}))}/>:q.kind==='dropdown'?<select className={styles.textInput} aria-label={q.label} disabled={pending} value={String(answers[q.key]??'')} onChange={e=>pick(q.key,e.target.value)}><option value="">Pilih jawaban</option>{choices(q).map(v=><option key={v} value={v}>{v}</option>)}</select>:q.kind==='scale'?<ScaleField q={q} value={answers[q.key]} disabled={pending} onPick={v=>pick(q.key,v)}/>:q.kind==='text'?<><textarea aria-label={q.label} disabled={pending} rows={5} maxLength={LIMIT_TEXT} value={typeof answers[q.key]==='string'?answers[q.key] as string:''} onChange={e=>setAnswers(old=>({...old,[q.key]:e.target.value}))} placeholder="Ceritakan pengalamanmu tanpa menyertakan nama, email, atau NIM."/><small>{String(answers[q.key]??'').length}/{LIMIT_TEXT}</small></>:<fieldset className={styles.options} aria-label={q.label} disabled={pending}>{choices(q).map(v=><label key={v} className={styles.option}><input type={q.kind==='multi'?'checkbox':'radio'} name={q.key} checked={q.kind==='multi'?(Array.isArray(answers[q.key])&&(answers[q.key] as string[]).includes(String(v))):answers[q.key]===v} onChange={()=>pick(q.key,v)}/><span>{choiceLabel(q,v)}</span></label>)}</fieldset>}
    {!q.required&&answers[q.key]!==undefined&&<button type="button" disabled={pending} onClick={()=>setAnswers(old=>{const next={...old};delete next[q.key];return next;})}>Kosongkan jawaban</button>}
    </section></div>
    <p className={styles.privacy}>Jawaban digunakan untuk evaluasi Jejakarsa. ID acak browser dipakai untuk mencegah pengiriman ganda; kami tidak meminta identitas pribadi. {persistent?'':'Penyimpanan browser tidak tersedia; pencegahan pengulangan setelah menutup halaman terbatas.'}</p>
    {notice&&<p role="alert" className={styles.error}>{notice}</p>}
    <div className={styles.actions}><button type="button" disabled={step===0||pending||moving} onClick={()=>moveStep(step-1)}>Kembali</button>{legacy&&step===7?<><button type="button" disabled={pending||moving} onClick={()=>moveStep(8)}>3 pertanyaan tambahan</button><button type="button" className={styles.primary} disabled={pending||moving||!ready} onClick={()=>void submit()}>{pending?'Mengirim…':'Kirim jawaban'}</button></>:step===questions.length-1?<button type="button" className={styles.primary} disabled={pending||moving||!ready} onClick={()=>void submit()}>{pending?'Mengirim…':'Kirim jawaban'}</button>:<button type="button" className={styles.primary} disabled={!ready||pending||moving} onClick={()=>moveStep(step+1)}>Selanjutnya</button>}</div>
   </>:null}
  </dialog>
 </>;
}
