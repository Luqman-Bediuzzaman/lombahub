import {pageMetadata,competitionPath,isPublicCompetition,breadcrumbs} from "@/lib/seo";
import {JsonLd} from "@/components/json-ld";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/ui";
import { publicCatalog } from "@/lib/editorial/opportunity-store";
import { OpportunityDetailClient } from "@/components/opportunity-detail-client";

export const dynamic="force-dynamic";

export async function generateMetadata({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;const result=await publicCatalog();const item=result.items.find(c=>c.slug===slug);
 if(!item)return {title:"Lomba tidak ditemukan — Jejakarsa",robots:{index:false,follow:true}};
 return pageMetadata(competitionPath(item.slug),`${item.title} — Jejakarsa`,item.summary||item.description,{index:isPublicCompetition(item,result.mode),image:item.posterUrl});
}
export default async function OpportunityDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const result=await publicCatalog();
  const competitions=result.items;
  const competition = competitions.find((item) => item.slug === slug);
  if (!competition) notFound();
  const related = competitions.filter((item) => item.id !== competition.id && (item.discipline === competition.discipline || item.category === competition.category)).slice(0, 9);
  return (
    <div className="page-stack page-compact opportunity-detail-page">
      {isPublicCompetition(competition,result.mode)&&<JsonLd data={breadcrumbs([{name:"Beranda",path:"/"},{name:"Cari Lomba",path:"/explore"},{name:competition.title,path:competitionPath(competition.slug)}])}/>}
      <div className="detail-entrybar">
        <BackLink href="/explore" destination="Cari Lomba"/>
      </div>
      <OpportunityDetailClient competition={competition} related={related}/>
    </div>
  );
}
