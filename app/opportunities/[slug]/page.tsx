import { notFound } from "next/navigation";
import { BackLink } from "@/components/ui";
import { publicCatalog } from "@/lib/editorial/opportunity-store";
import { OpportunityDetailClient } from "@/components/opportunity-detail-client";

export const dynamic="force-dynamic";

export default async function OpportunityDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const result=await publicCatalog().catch(()=>null);
  if(!result)return <div role="status">Data lomba belum dapat dimuat. Coba muat ulang halaman ini.</div>;
  const competitions=result.items;
  const competition = competitions.find((item) => item.slug === slug);
  if (!competition) notFound();
  const related = competitions.filter((item) => item.id !== competition.id && (item.discipline === competition.discipline || item.category === competition.category)).slice(0, 9);
  return (
    <div className="page-stack page-compact opportunity-detail-page">
      <div className="detail-entrybar">
        <BackLink href="/explore" destination="Cari Lomba"/>
      </div>
      <OpportunityDetailClient competition={competition} related={related}/>
    </div>
  );
}
