import 'server-only';
import Link from 'next/link';
import {requireOwner} from '@/lib/editorial/owner';
import {settings,rowsFor} from './store';
import {report} from './report';
import {feedbackDisabled} from './api';
import {manageFeedback} from './actions';
import {QUESTIONS,QUESTION_VERSION,choiceLabel} from './questions';
import styles from './admin.module.css';
const path='/admin/review/feedback';
export async function AdminFeedback({query}:{query:{period?:string;result?:string;response?:string}}){
 await requireOwner();
 try{
 const s=await settings();const current=s.campaigns.find(c=>c.id===s.current_id);const selected=query.period?s.campaigns.find(c=>c.id===query.period):current;let r:ReturnType<typeof report>|null=null;let reportFailed=false;if(selected){try{r=report(selected,await rowsFor(selected.id));}catch{reportFailed=true;}}const response=r?.responses.find(x=>x.id===query.response);const messages:Record<string,string>={saved:'Pengaturan tersimpan.',stale:'Pengaturan berubah atau survei masih aktif. Muat ulang dan coba lagi.',failed:'Pengaturan belum dapat disimpan. Periksa penyimpanan.',invalid:'Data pengaturan tidak valid.'};
 return <section className={styles.root}><Link href="/admin/review">‹ Ruang redaksi</Link><h1>Feedback Pengguna</h1><p>Survei pengalaman pengguna, tanpa login dan tanpa monitoring aktivitas umum.</p>
 {query.result&&Object.prototype.hasOwnProperty.call(messages,query.result)&&messages[query.result]&&<p role="status" className={styles.note}>{messages[query.result]}</p>}
 <div className={styles.panel}><h2>Pengaturan survei</h2>{feedbackDisabled()&&<p role="alert">Saklar darurat aktif. API publik dinonaktifkan meskipun periode berstatus aktif.</p>}<p>Periode saat ini: <strong>{current?.title??'Belum ada'}</strong> · {current?.active?'Aktif':'Nonaktif'}</p><p>Undangan otomatis setelah 2 menit aktif dengan navigasi bermakna, atau 5 menit aktif. Maksimal 2 alokasi undangan per browser, jeda minimal 24 jam.</p>
 {current&&<form action={manageFeedback} className={styles.actions}><input type="hidden" name="revision" value={s.revision}/><input type="hidden" name="id" value={current.id}/><button className="button button-secondary" name="action" value={current.active?'pause':'resume'} disabled={!current.active&&current.question_version!==QUESTION_VERSION}>{current.active?'Nonaktifkan survei':'Aktifkan survei'}</button></form>}
 {!current?.active&&<form action={manageFeedback} className={styles.actions}><input type="hidden" name="revision" value={s.revision}/><label>Nama periode baru <input name="title" required maxLength={100} placeholder="Evaluasi MVP 01"/></label><button className="button button-secondary" name="action" value="new">Buat periode nonaktif</button></form>}
 <p>Periode baru tidak menghapus jawaban lama. Aktifkan setelah memeriksa pertanyaan dan pemberitahuan privasi. Versi pertanyaan: {QUESTION_VERSION}.</p></div>
 <details className={styles.panel}><summary>Lihat pertanyaan survei</summary><ol>{QUESTIONS.map(q=><li key={q.key}>{q.label} ({q.required?'wajib':'opsional'})</li>)}</ol></details>
 {s.campaigns.length>0&&<form method="get" action={path} className={styles.actions}><label>Periode hasil <select name="period" defaultValue={selected?.id??''}>{s.campaigns.map(c=><option key={c.id} value={c.id}>{c.title} {c.active?'(aktif)':''}</option>)}</select></label><button className="button button-secondary">Lihat hasil</button></form>}
 {query.period&&!selected&&<p>Periode tidak ditemukan.</p>}{reportFailed&&<p role="alert">Hasil periode belum dapat dimuat. Pengaturan survei tetap tersedia; coba muat ulang atau periksa penyimpanan.</p>}
 {r&&<><div className={styles.actions}><h2>Hasil: {r.campaign.title}</h2><a className="button button-secondary" href={`${path}/rekap?period=${r.campaign.id}`}>Unduh JSON</a><a className="button button-secondary" href={`${path}/rekap?period=${r.campaign.id}&format=print`} target="_blank" rel="noopener">Simpan PDF</a></div><div className={styles.stats}>{[['Respons berhasil',r.summary.responses],['Browser ditawari',r.summary.offeredBrowsers],['Respons melalui undangan',r.summary.inviteResponses],['Respons manual',r.summary.manualResponses],['Tingkat respons undangan',r.summary.inviteResponseRate===null?'—':(r.summary.inviteResponseRate*100).toFixed(1)+'%'],['Ditolak / ditunda',`${r.summary.declined} / ${r.summary.deferred}`]].map(([label,value])=><div key={label} className={styles.panel}><small>{label}</small><strong>{value}</strong></div>)}</div>
 <p className={styles.note}>Angka undangan adalah alokasi server, bukan bukti undangan dibaca. Satu ID browser tidak selalu berarti satu orang.</p>
 <div className={styles.questions}>{r.questions.filter(q=>q.kind!=='text').map(q=><div className={styles.panel} key={q.key}><h3>{q.label}</h3><p>{q.answered} jawaban{q.average!==null?` · ${q.average.toFixed(2)}/5 (n=${q.validRatings})`:''}</p>{q.options.map(o=><div className={styles.bar} key={String(o.value)}><span>{o.label}</span><span>{o.count}</span><progress value={o.count} max={Math.max(1,q.answered)}/></div>)}</div>)}</div>
 <div className={styles.panel}><h2>Respons terbaru</h2><p>Menampilkan maksimal 50 respons terakhir. Unduh JSON untuk seluruh jawaban periode ini.</p>{r.responses.length===0?<p>Belum ada respons.</p>:<ul className={styles.responses}>{r.responses.slice(0,50).map(x=><li key={x.id}><Link href={`${path}?period=${r.campaign.id}&response=${x.id}#respons`}>{new Date(x.submittedAt!).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})} WIB · {x.source==='manual'?'Manual':'Undangan'}</Link><p>{String(x.answers?.suggestion??'Tidak ada masukan bebas.')}</p></li>)}</ul>}</div>
 {response&&<div id="respons" className={styles.panel}><h2>Detail respons</h2><dl>{QUESTIONS.map(q=>{const v=response.answers?.[q.key];return <div key={q.key}><dt>{q.label}</dt><dd>{v===undefined?'Tidak dijawab':Array.isArray(v)?v.join('; '):choiceLabel(q,v)}</dd></div>;})}</dl></div>}
 <div className={styles.panel}><h2>Catatan interpretasi</h2><ul>{r.notes.map(n=><li key={n}>{n}</li>)}</ul></div></>}
 </section>;
 }catch{return <section className={styles.root}><Link href="/admin/review">‹ Ruang redaksi</Link><h1>Feedback Pengguna</h1><p role="alert">Penyimpanan feedback belum tersedia. Jika memakai Supabase, jalankan questionnaire/supabase.sql dan periksa konfigurasi. Sistem utama tidak terpengaruh.</p></section>;}
}
