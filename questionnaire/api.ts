import 'server-only';
import {activeCampaign,operate,campaignById} from './store';
import {uuid,type Operation} from './policy';
import {configFor,supportedVersion} from './form-config';
import {validateAnswers,QUESTION_VERSION} from './questions';
const headers={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
export const feedbackDisabled=()=>process.env.JEJAKARSA_FEEDBACK_DISABLED==='1';
export async function feedbackGet(){if(feedbackDisabled())return reply({campaign:null});try{return reply({campaign:await activeCampaign()});}catch{return reply({error:'Questionnaire sementara tidak tersedia.'},503);}}
async function boundedJSON(req:Request){const limit=16000;const length=Number(req.headers.get('content-length')??0);if(length>limit)throw Error('Permintaan terlalu besar.');const reader=req.body?.getReader();if(!reader)throw Error('Permintaan kosong.');let size=0;const decoder=new TextDecoder('utf-8',{fatal:true});let text='';try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit)throw Error('Permintaan terlalu besar.');text+=decoder.decode(value,{stream:true});}text+=decoder.decode();return JSON.parse(text);}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}}
export async function feedbackPost(req:Request){
 if(feedbackDisabled())return reply({error:'Questionnaire sementara tidak tersedia.'},503);
 // No cross-site form submissions, including credentialless requests. Origin required for browser writes.
 if(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')return reply({error:'Asal permintaan tidak diizinkan.'},403);
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')??''))return reply({error:'Format permintaan tidak valid.'},415);
 let data;try{data=await boundedJSON(req);}catch{return reply({error:'Permintaan tidak valid atau terlalu besar.'},400);}
 if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(k=>!['campaignId','browserId','op','answers','source','version'].includes(k))||typeof data.campaignId!=='string'||!uuid.test(data.campaignId)||typeof data.browserId!=='string'||!uuid.test(data.browserId)||!supportedVersion(data.version)||!['status','offer','later','decline','submit'].includes(data.op)||!['manual','invite'].includes(data.source))return reply({error:'Permintaan tidak valid.'},400);
 if(data.op==='offer'&&data.source!=='invite')return reply({error:'Sumber undangan tidak valid.'},400);
 let questions; if(data.version===2){try{const c=await campaignById(data.campaignId);if(!c||c.question_version!==2)return reply({outcome:'inactive'});questions=configFor(c).questions;}catch{return reply({error:'Konfigurasi survei belum tersedia.'},503);}}
 let answers=null;try{if(data.op==='submit'){answers=validateAnswers(data.answers,questions);if(new TextEncoder().encode(JSON.stringify(answers)).length>14000)throw Error('Jawaban terlalu panjang.');}else if(data.answers!==undefined)throw Error('Tidak valid.');}catch(e){return reply({error:e instanceof Error?e.message:'Jawaban tidak valid.'},400);}
 try{return reply(await operate(data.campaignId,data.browserId,data.op as Operation,answers,data.source,data.version));}catch{return reply({error:'Jawaban belum dapat dikonfirmasi. Coba kembali.'},503);}
}
