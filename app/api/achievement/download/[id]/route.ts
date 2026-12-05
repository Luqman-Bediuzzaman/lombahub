import {isOwner} from '@/lib/editorial/owner';
import {uuid} from '@/achievement/model';
import {db,checked,required,bucket} from '@/achievement/server';
export const dynamic='force-dynamic';
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){if(!await isOwner())return new Response('Akses ditolak',{status:403});const {id}=await params;if(!uuid(id))return new Response('Tidak ditemukan',{status:404});try{const f=checked(await db().from('jk_achievement_files').select('path,name,submission_id').eq('id',id).maybeSingle());if(!f?.submission_id)return new Response('Tidak ditemukan',{status:404});const d=required(await db().storage.from(bucket).createSignedUrl(f.path,60,{download:f.name}));return new Response(null,{status:302,headers:{Location:d.signedUrl,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});}catch{return new Response('Lampiran belum tersedia',{status:503});}}
