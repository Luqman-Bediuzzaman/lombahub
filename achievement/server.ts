import 'server-only';
import {createClient} from '@supabase/supabase-js';
import type {AchievementDatabase,AchievementTableName} from './database.types';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {cookies} from 'next/headers';
import {isIP} from 'node:net';
import {defaults,initialForms,validateForm,validateSettings,type Kind,type Settings,type Form} from './model';
export const bucket='jk-achievement-private';
export const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
export const secret=()=>randomBytes(32).toString('base64url');
export const tokenOK=(s:unknown):s is string=>typeof s==='string'&&/^[A-Za-z0-9_-]{43}$/.test(s);
export const sessionCookie='jk_achievement_partner',hintCookie='jk_achievement_hint',visitorCookie='jk_achievement_visitor';
export function db(){const url=process.env.JEJAKARSA_DB_URL?.trim(),key=process.env.JEJAKARSA_DB_KEY?.trim();if(!url||!key){console.error('[achievement] Missing server configuration:',[!url?'JEJAKARSA_DB_URL':null,!key?'JEJAKARSA_DB_KEY':null].filter(Boolean).join(', '));throw Error('Konfigurasi Supabase Bagikan Prestasi belum lengkap. Periksa JEJAKARSA_DB_URL dan JEJAKARSA_DB_KEY.');}return createClient<AchievementDatabase>(url,key,{auth:{persistSession:false,autoRefreshToken:false}});}
export function table<N extends AchievementTableName>(name:N){return db().from(`jk_achievement_${name}` as const);}
export function checked<T>(result:{data:T;error:unknown},operation="query"):T{if(result.error){const code=typeof result.error==='object'&&result.error!==null&&'code' in result.error?String(result.error.code):'unknown';console.error('[achievement] Database operation failed:',operation,'code:',/^[A-Za-z0-9_-]{1,40}$/.test(code)?code:'unknown');throw Error('Penyimpanan Bagikan Prestasi belum tersedia.');}return result.data;}
export function required<T>(result:{data:T|null;error:unknown}):NonNullable<T>{const value=checked(result);if(value===null||value===undefined)throw Error('Data penyimpanan belum tersedia.');return value as NonNullable<T>;}
export type Partner={id:string;name:string;active:boolean;session_days:number|null;device_limit:number|null;quota:number;created_at:string};
export type Session={id:string;partner_id:string;token_hash:string;expires_at:string|null;revoked:boolean;agent:string;last_seen:string;created_at:string};
export type Attachment={id:string;draft_id:string;owner_hash:string;kind:Kind;version_id:string;field_id:string;path:string;name:string;ext:string;mime:string;bytes:number;submission_id:string|null;created_at:string};
export type Submission={id:string;kind:Kind;partner_id:string|null;session_id:string|null;partner_name:string|null;version_id:string;form:Form;answers:Record<string,string|string[]>;consent:string;ip:string|null;agent:string;created_at:string;read_at:string|null;status:string;notes:string};
export async function settings():Promise<Settings>{const r=checked(await table('settings').select('data').eq('id',1).maybeSingle(),'settings');return r?validateSettings({...defaults,...r.data}):defaults;}
export async function currentForm(kind:Kind){const r=checked(await table('forms').select('version_id').eq('kind',kind).maybeSingle(),'currentForm');if(!r)return null;return version(r.version_id,kind);}
export async function version(id:string,kind:Kind){const r=checked(await table('versions').select('id,form,created_at').eq('id',id).eq('kind',kind).maybeSingle(),'version');return r?{id:r.id as string,form:validateForm(r.form),created_at:r.created_at as string}:null;}
export async function publish(kind:Kind,form:Form){checked(await db().rpc('jk_achievement_publish',{p_id:randomUUID(),p_kind:kind,p_form:validateForm(form)}));}
export async function partnerSession(){const t=(await cookies()).get(sessionCookie)?.value;if(!tokenOK(t))return null;const s=checked(await table('sessions').select('*').eq('token_hash',hash(t)).eq('revoked',false).maybeSingle()) as Session|null;if(!s||s.expires_at&&Date.parse(s.expires_at)<=Date.now())return null;const p=checked(await table('partners').select('*').eq('id',s.partner_id).eq('active',true).maybeSingle()) as Partner|null;return p?{session:s,partner:p}:null;}
export async function setSessionCookie(token:string,expiry:string|null){const maxAge=expiry?Math.min(360*86400,Math.max(0,Math.floor((Date.parse(expiry)-Date.now())/1000))):360*86400;(await cookies()).set(sessionCookie,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge});(await cookies()).set(hintCookie,'1',{httpOnly:false,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge});}
export async function refreshSession(){const current=await partnerSession();if(current){const t=(await cookies()).get(sessionCookie)!.value;await setSessionCookie(t,current.session.expires_at);if(Date.now()-Date.parse(current.session.last_seen)>900000)checked(await table('sessions').update({last_seen:new Date().toISOString()}).eq('id',current.session.id));}return current;}
export async function visitor(create=false){let t=(await cookies()).get(visitorCookie)?.value;if(!tokenOK(t)){if(!create)return null;t=secret();(await cookies()).set(visitorCookie,t,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:30*86400});}return hash(t);}
export function ip(req:Request){const raw=process.env.VERCEL==='1'?req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim():null;return raw&&isIP(raw)?raw:null;}
export function agent(req:Request){return (req.headers.get('user-agent')||'').slice(0,400);}
export async function limit(key:string,max:number,seconds:number){return checked(await db().rpc('jk_achievement_rate',{p_key:hash(key),p_max:max,p_seconds:seconds}))===true;}
export async function scope(kind:Kind){if(kind==='partner'){const p=await partnerSession();return p?{owner:p.session.token_hash,session:p.session.id,partner:p.partner}:null;}const owner=await visitor();return owner?{owner,session:null,partner:null}:null;}
export async function adminData(){const [s,i,p,di,dp]=await Promise.all([settings(),currentForm('individual'),currentForm('partner'),table('form_drafts').select('form').eq('kind','individual').maybeSingle(),table('form_drafts').select('form').eq('kind','partner').maybeSingle()]);const a=checked(di),b=checked(dp);return {settings:s,individual:a?validateForm(a.form):i?.form||initialForms.individual,partner:b?validateForm(b.form):p?.form||initialForms.partner,formMeta:{individual:{active:!!i,draft:!!a},partner:{active:!!p,draft:!!b}}};}
