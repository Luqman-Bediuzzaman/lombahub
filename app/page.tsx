import { pageMetadata,canonical,SITE_DESCRIPTION,SITE_NAME } from "@/lib/seo";
import {JsonLd} from "@/components/json-ld";
import HomeContent from "@/components/home-content";
import { publicStories } from "@/lib/editorial/store";

export const metadata=pageMetadata('/', 'Jejakarsa — Informasi Lomba Mahasiswa',SITE_DESCRIPTION);
function Identity(){return <JsonLd data={{'@context':'https://schema.org','@graph':[{'@type':'WebSite','@id':canonical('/#website'),name:SITE_NAME,url:canonical('/')},{'@type':'Organization','@id':canonical('/#organization'),name:SITE_NAME,url:canonical('/'),logo:canonical('/brand/icon-192.png')}]}}/>;}
export const dynamic="force-dynamic";
export default async function HomePage() {
  try {
    const stories = await publicStories();
    return <><Identity/><HomeContent stories={stories.slice(0, 5)} /></>;
  } catch {
    return <><Identity/><HomeContent stories={[]} storiesUnavailable /></>;
  }
}
