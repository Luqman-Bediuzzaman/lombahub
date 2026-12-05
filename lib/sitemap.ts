import {canonical,competitionPath,storyPath,guidePath,isPublicCompetition,isPublicStory,validDate} from './seo';
import type {Competition} from './types';import type {WinnerStory} from './stories';
type Catalog={items:Competition[];mode:'live'|'demo'};
const xml=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
export function sitemapEntries(catalog:Catalog,stories:WinnerStory[],guideSlugs:string[]){
 const entries=new Map<string,string|undefined>();const add=(path:string,last?:string)=>{const url=canonical(path);if(!entries.has(url))entries.set(url,validDate(last));};
 for(const p of ['/','/about','/playbook','/bagikan-prestasi','/privacy'])add(p);
 if(catalog.mode==='live')add('/explore');
 if(!stories.some(s=>s.status==='sample')||stories.some(isPublicStory))add('/kisah-juara');
 for(const c of catalog.items)if(isPublicCompetition(c,catalog.mode))add(competitionPath(c.slug),c.updatedAt||c.publishedAt);
 for(const s of stories)if(isPublicStory(s))add(storyPath(s.slug));
 for(const slug of guideSlugs)add(guidePath(slug));
 return [...entries].map(([url,last])=>({url,last}));
}
export function sitemapXml(entries:ReturnType<typeof sitemapEntries>){return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+entries.map(e=>`  <url><loc>${xml(e.url)}</loc>${e.last?`<lastmod>${xml(e.last)}</lastmod>`:''}</url>`).join('\n')+'\n</urlset>\n';}
