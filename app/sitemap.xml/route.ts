import {publicCatalog} from '@/lib/editorial/opportunity-store';
import {publicStories} from '@/lib/editorial/store';
import {playbooks} from '@/lib/demo-data';
import {sitemapEntries,sitemapXml} from '@/lib/sitemap';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function GET(){try{const [catalog,stories]=await Promise.all([publicCatalog(),publicStories()]);return new Response(sitemapXml(sitemapEntries(catalog,stories,playbooks.map(p=>p.slug))),{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, max-age=0, s-maxage=300'}});}catch{console.error('Sitemap: sumber publik sementara tidak tersedia.');return new Response('Sitemap temporarily unavailable',{status:503,headers:{'Cache-Control':'no-store','Retry-After':'300','Content-Type':'text/plain; charset=utf-8'}});}}
