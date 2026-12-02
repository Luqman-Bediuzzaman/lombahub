import 'server-only';
import {isOwner} from '@/lib/editorial/owner';import {disabled,settings,ingest} from './store';import {validBatch} from './model';
const headers={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
const excluded=async()=>disabled()||await isOwner();
export async function monitorGet(){try{if(await excluded())return reply({enabled:false,revision:0});return reply(await settings());}catch{return reply({enabled:false,revision:0},503);}}
export async function monitorPost(req:Request){try{if(await excluded())return reply({outcome:'inactive'});}catch{return reply({outcome:'unavailable'},503);}
 if(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site')return reply({error:'Asal permintaan tidak diizinkan.'},403);
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')??''))return reply({error:'Format tidak valid.'},415);
 let batch;const now=Date.now();try{const reader=req.body?.getReader();if(!reader||Number(req.headers.get('content-length')??0)>16000)throw Error('Size');let total=0,text='';const decoder=new TextDecoder('utf-8',{fatal:true});try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>16000)throw Error('Size');text+=decoder.decode(value,{stream:true});}text+=decoder.decode();}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}batch=validBatch(JSON.parse(text),now);}catch{return reply({error:'Data monitoring tidak valid.'},400);}
 try{return reply({outcome:await ingest(batch,now)});}catch{return reply({outcome:'unavailable'},503);}}
