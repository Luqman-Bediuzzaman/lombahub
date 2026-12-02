'use client';
import {useRef,useState} from 'react';
import {parseQuestionJSON,exportQuestionJSON} from './question-json';
import {choiceLabel,choices,type Question} from './questions';
import styles from './admin.module.css';
const typeLabels:Record<Question['kind'],string>={single:'Pilihan ganda',multi:'Kotak centang',dropdown:'Dropdown',scale:'Skala linear',short:'Jawaban singkat',text:'Paragraf'};
export function QuestionJSONPanel({questions,onApply}:{questions:Question[];onApply:(q:Question[])=>void}){
 const [raw,setRaw]=useState(''),[prepared,setPrepared]=useState<{raw:string;before:string;questions:Question[]}|null>(null),[message,setMessage]=useState(''),[error,setError]=useState(false);
 const input=useRef<HTMLTextAreaElement>(null);
 const reset=(value:string)=>{setRaw(value);setPrepared(null);setMessage('');setError(false);};
 const showError=(e:unknown)=>{setPrepared(null);setError(true);setMessage(e instanceof Error?e.message:'JSON tidak dapat diproses.');};
 const preview=()=>{try{const next=parseQuestionJSON(raw);setPrepared({raw,before:JSON.stringify(questions),questions:next});setError(false);setMessage('JSON valid. Periksa daftar pertanyaan sebelum menerapkannya.');}catch(e){showError(e);}};
 const ready=prepared!==null&&prepared.raw===raw&&prepared.before===JSON.stringify(questions);
 const apply=()=>{if(!ready||!prepared)return;onApply(prepared.questions);setPrepared(null);setError(false);setMessage('Pertanyaan diterapkan ke draf editor. Belum tersimpan. Periksa formulir lalu tekan Simpan.');};
 const exportDraft=()=>{try{const text=exportQuestionJSON(questions);reset(text);setMessage('JSON draf tersedia. Salin untuk digunakan bersama AI.');input.current?.focus();}catch(e){showError(e);}};
 return <section className={`${styles.editorCard} ${styles.jsonPanel}`} aria-label="Impor dan ekspor JSON pertanyaan"><div className={styles.builderHead}><div><h3>Impor / ekspor JSON pertanyaan</h3><p className={styles.note}>Susun pertanyaan dengan AI atau salin draf yang ada. Pengaturan waktu, periode, dan respons tidak ikut diimpor.</p></div><button type="button" className="button button-secondary" onClick={exportDraft}>Ambil JSON draf</button></div>
 <label>JSON pertanyaan<textarea ref={input} className={styles.jsonInput} rows={9} spellCheck={false} autoCapitalize="off" autoCorrect="off" value={raw} onChange={e=>reset(e.target.value)} placeholder={'{\n  "schemaVersion": 1,\n  "questions": [...]\n}'}/></label>
 <div className={styles.actions}><button type="button" className="button button-secondary" disabled={!raw.trim()} onClick={()=>{input.current?.focus();input.current?.select();}}>Pilih semua JSON</button><button type="button" className="button button-secondary" disabled={!raw.trim()} onClick={preview}>Validasi & pratinjau</button><button type="button" className="button button-secondary" disabled={!raw} onClick={()=>reset('')}>Kosongkan JSON</button></div>
 {message&&<p role={error?'alert':'status'} className={error?styles.jsonError:styles.note}>{message}</p>}
 {prepared&&<div className={styles.jsonReview}><h3>Pratinjau impor · {prepared.questions.length} pertanyaan</h3><p className={styles.note}>Impor akan mengganti seluruh {questions.length} pertanyaan pada draf, bukan menambahkannya. Belum ada perubahan di database.</p>{!ready&&<p role="alert">Draf telah berubah sejak validasi. Validasi ulang sebelum menerapkan.</p>}<ol>{prepared.questions.map(q=><li key={q.key}><strong>{q.label}</strong><small>{typeLabels[q.kind]} · {q.required?'Wajib':'Opsional'}{q.kind==='scale'?` · ${q.scaleStyle==='slider'?'Slider':'Tombol'}`:''}</small>{choices(q).length>0&&<ul>{choices(q).map(v=><li key={v}>{choiceLabel(q,v)}{q.exclusive===v?' (eksklusif)':''}</li>)}</ul>}</li>)}</ol><div className={styles.actions}><button type="button" className="button" disabled={!ready} onClick={apply}>Ganti pertanyaan draf</button><button type="button" className="button button-secondary" onClick={()=>{setPrepared(null);setMessage('Pratinjau dibatalkan. Draf tidak berubah.');}}>Batalkan pratinjau</button></div></div>}
 </section>;
}
