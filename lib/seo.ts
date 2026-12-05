import type {Metadata} from 'next';
import type {Competition} from './types';
import type {WinnerStory} from './stories';

export const SITE_NAME='Jejakarsa';
export const DEFAULT_ORIGIN='https://jejakarsa.vercel.app';
export const SITE_DESCRIPTION='Temukan lomba mahasiswa, pahami persyaratan peserta, bandingkan pilihan, dan persiapkan keikutsertaanmu bersama Jejakarsa.';
export function siteOrigin(){try{const u=new URL(process.env.JEJAKARSA_SITE_URL||DEFAULT_ORIGIN);return u.protocol==='https:'&&!u.username&&!u.password&&u.pathname==='/'&&!u.search&&!u.hash?u.origin:DEFAULT_ORIGIN;}catch{return DEFAULT_ORIGIN;}}
export function canonical(path:string){return `${siteOrigin()}${path.startsWith('/')?path:'/'+path}`;}
export const publicPaths=['/','/explore','/kisah-juara','/playbook','/about','/bagikan-prestasi','/privacy'] as const;
export const noIndex={index:false,follow:true};
export function description(text:string,fallback=SITE_DESCRIPTION){const clean=(text||'').replace(/\s+/g,' ').trim();if(!clean)return fallback;if(clean.length<=165)return clean;const p=clean.slice(0,162);const cut=p.lastIndexOf(' ');return (cut>95?p.slice(0,cut):p).trim()+'…';}
export function publicImage(value?:string):string|undefined{if(!value)return undefined;try{const url=new URL(value,siteOrigin());if(url.protocol!=='https:'||url.username||url.password)return undefined;if(url.origin===siteOrigin()&&!(url.pathname.startsWith('/brand/')||url.pathname.startsWith('/kisah-juara/')||/^\/api\/(poster-lomba|kisah-media)\/[a-zA-Z0-9-]+$/.test(url.pathname)))return undefined;return url.href;}catch{return undefined;}}
export const defaultShare=()=>canonical('/brand/share.png');
export function pageMetadata(path:string,title:string,summary:string,options:{index?:boolean;image?:string;article?:boolean}={}):Metadata{
 const desc=description(summary);const url=canonical(path);const image=publicImage(options.image);const images=image?[{url:image,alt:title}]:[{url:defaultShare(),width:1200,height:630,alt:'Jejakarsa — Informasi Lomba Mahasiswa'}];
 return {title,description:desc,alternates:{canonical:url},robots:options.index===false?noIndex:undefined,openGraph:{title,description:desc,url,siteName:SITE_NAME,locale:'id_ID',type:options.article?'article':'website',images},twitter:{card:'summary_large_image',title,description:desc,images:images.map(x=>x.url)}};
}
export const competitionPath=(slug:string)=>'/opportunities/'+encodeURIComponent(slug);
export const storyPath=(slug:string)=>'/kisah-juara/'+encodeURIComponent(slug);
export const guidePath=(slug:string)=>'/playbook/'+encodeURIComponent(slug);
export const isPublicCompetition=(c:Competition,mode:'demo'|'live')=>mode==='live'&&c.verificationStatus!=='sample';
export const isPublicStory=(s:WinnerStory)=>s.status==='published'&&s.achievementChecked&&s.publicationApproved;
export function validDate(value?:string){if(!value||!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value))return undefined;const t=new Date(value);if(!Number.isFinite(t.getTime())||t.getTime()>Date.now())return undefined;const day=new Date(value.slice(0,10)+'T00:00:00Z');if(!Number.isFinite(day.getTime())||day.toISOString().slice(0,10)!==value.slice(0,10))return undefined;return value;}
export function jsonLd(data:object){return JSON.stringify(data).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');}
export function breadcrumbs(items:{name:string;path:string}[]){return {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:items.map((item,i)=>({'@type':'ListItem',position:i+1,name:item.name,item:canonical(item.path)}))};}
export function storyArticle(s:WinnerStory){return {'@context':'https://schema.org','@type':'Article',headline:s.title,description:s.excerpt,mainEntityOfPage:canonical(storyPath(s.slug)),...(validDate(s.publishedAt)?{datePublished:s.publishedAt}:{}),...(publicImage(s.photo?.src)?{image:[publicImage(s.photo?.src)]}:{}),publisher:{'@type':'Organization',name:SITE_NAME,url:canonical('/'),logo:{'@type':'ImageObject',url:canonical('/brand/icon-192.png')}}};}
