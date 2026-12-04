import {cookies} from 'next/headers';
import {hintCookie,refreshSession} from '@/achievement/server';
export const dynamic='force-dynamic';
export async function GET(){const response=(data:unknown)=>Response.json(data,{headers:{'Cache-Control':'no-store'}});try{const p=await refreshSession();if(!p)(await cookies()).delete(hintCookie);return response({partner:p?{name:p.partner.name}:null});}catch{return response({partner:null});}}
