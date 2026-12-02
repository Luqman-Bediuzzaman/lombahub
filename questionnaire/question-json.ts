import {DEFAULT_CONFIG,validateConfig} from './form-config';
import {type Question} from './questions';

// Exchange format for questions only. It is not a response export or a campaign configuration.
export const QUESTION_JSON_VERSION=1;
export const MAX_QUESTION_JSON_BYTES=65536;
const common=['key','label','kind','required'];
const extra:Record<Question['kind'],string[]>={single:['options'],multi:['options','exclusive'],dropdown:['options'],scale:['options','scaleStart','allowNA','scaleStyle'],short:[],text:[]};
const fail=(message:string):never=>{throw Error(message);};
function record(value:unknown,where:string):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value))return fail(`${where}: harus berupa objek JSON.`);
 return value as Record<string,unknown>;
}
function exact(value:Record<string,unknown>,allowed:string[],where:string){
 const unknown=Object.keys(value).find(k=>!allowed.includes(k));if(unknown!==undefined)fail(`${where}: properti ${unknown.slice(0,80)} tidak didukung.`);
}
function normalizeQuestions(value:unknown):Question[]{
 if(!Array.isArray(value)||value.length<1||value.length>20)return fail('questions harus berisi 1–20 pertanyaan.');
 const seen=new Set<string>();
 return value.map((raw,index)=>{
  const where=`Pertanyaan ${index+1}`,q=record(raw,where),kind=q.kind;
  if(typeof kind!=='string'||!Object.prototype.hasOwnProperty.call(extra,kind))return fail(`${where}: jenis jawaban tidak dikenal.`);
  exact(q,[...common,...extra[kind as Question['kind']]],where);
  if(typeof q.key!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(q.key)||['prototype','__proto__'].includes(q.key)||Object.prototype.hasOwnProperty.call(Object.prototype,q.key))return fail(`${where}: key tidak valid. Gunakan huruf, angka, _ atau -, diawali huruf.`);
  if(seen.has(q.key))return fail(`${where}: key duplikat (${q.key}).`);seen.add(q.key);
  if(typeof q.label!=='string'||!q.label.trim()||q.label.length>300)return fail(`${where}: label wajib, maksimal 300 karakter.`);
  if(typeof q.required!=='boolean')return fail(`${where}: required harus true atau false.`);
  if(kind!=='short'&&kind!=='text'){
   if(!Array.isArray(q.options)||q.options.length<2||q.options.length>(kind==='scale'?11:20)||q.options.some(v=>typeof v!=='string'||!v.trim()||v.length>120))return fail(`${where}: options harus berisi 2–${kind==='scale'?11:20} label teks, masing-masing maksimal 120 karakter.`);
   const labels=q.options.map(v=>(v as string).trim());
   if(kind!=='scale'&&new Set(labels.map(v=>v.toLowerCase())).size!==labels.length)return fail(`${where}: pilihan jawaban duplikat.`);
   if(kind==='multi'&&Object.prototype.hasOwnProperty.call(q,'exclusive')&&(typeof q.exclusive!=='string'||!labels.includes(q.exclusive.trim())))return fail(`${where}: exclusive harus sama dengan salah satu options.`);
   if(kind==='scale'){
    if((q.scaleStart!==0&&q.scaleStart!==1)||q.scaleStart+labels.length-1>10)return fail(`${where}: skala harus mulai 0 atau 1 dan berakhir maksimal 10.`);
    if(q.scaleStyle!=='buttons'&&q.scaleStyle!=='slider')return fail(`${where}: scaleStyle harus buttons atau slider.`);
    if(typeof q.allowNA!=='boolean')return fail(`${where}: allowNA harus true atau false.`);
   }
   q.options=labels;if(typeof q.exclusive==='string')q.exclusive=q.exclusive.trim();
  }
  // Use the same validation as the ordinary builder and server save path.
  try{return validateConfig({...DEFAULT_CONFIG,questions:[q]}).questions[0];}catch{return fail(`${where}: konfigurasi pertanyaan tidak valid.`);}
 });
}
export function parseQuestionJSON(raw:string):Question[]{
 if(new TextEncoder().encode(raw).length>MAX_QUESTION_JSON_BYTES)return fail('JSON terlalu besar (maksimal 64 KiB).');
 let value:unknown;try{value=JSON.parse(raw);}catch{return fail('JSON tidak valid. Salin objek JSON saja, tanpa pagar kode Markdown.');}
 const doc=record(value,'Dokumen');exact(doc,['schemaVersion','questions'],'Dokumen');
 if(doc.schemaVersion!==QUESTION_JSON_VERSION)return fail('schemaVersion harus 1.');
 return normalizeQuestions(doc.questions);
}
export function exportQuestionJSON(questions:Question[]):string{
 const clean=validateConfig({...DEFAULT_CONFIG,questions}).questions;
 const raw=JSON.stringify({schemaVersion:QUESTION_JSON_VERSION,questions:clean},null,2);
 parseQuestionJSON(raw); // Guarantee that an exported draft can be imported again.
 return raw;
}
