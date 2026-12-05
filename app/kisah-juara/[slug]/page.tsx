import {pageMetadata,storyPath,isPublicStory,storyArticle,breadcrumbs} from "@/lib/seo";
import {JsonLd} from "@/components/json-ld";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/ui";
import { StoryArticle } from "@/components/stories/story-article";
import { StoryCard } from "@/components/stories/story-card";
import { publicStories } from "@/lib/editorial/store";
import { cache } from "react";

export const dynamic="force-dynamic";
const loadStories=cache(async()=>publicStories());

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const stories = await loadStories();
  const story = stories.find((s) => s.slug === slug);
  if (!story) return { title: "Kisah tidak ditemukan — Jejakarsa", robots:{index:false,follow:true} };
  return pageMetadata(storyPath(story.slug),`${story.title} — Jejakarsa`,story.excerpt,{index:isPublicStory(story),image:story.photo?.src,article:isPublicStory(story)});
}

export default async function StoryDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const stories = await loadStories();
  const story = stories.find((s) => s.slug === slug);
  if (!story) notFound();
  const related = stories.filter((item) => item.slug !== story.slug && (item.category === story.category || item.participantType === story.participantType)).slice(0,2);
  return <div className="page-stack page-compact kj-detail-page">
    {isPublicStory(story)&&<><JsonLd data={storyArticle(story)}/><JsonLd data={breadcrumbs([{name:"Beranda",path:"/"},{name:"Kisah Juara",path:"/kisah-juara"},{name:story.title,path:storyPath(story.slug)}])}/></>}
    <BackLink href="/kisah-juara" destination="Kisah Juara"/>
    <StoryArticle story={story}/>
    {related.length > 0 && <section className="kj-related"><div className="kj-archive-heading"><h2>Kisah lainnya</h2></div><div className="kj-story-grid">{related.map((item) => <StoryCard key={item.slug} story={item}/>)}</div></section>}
  </div>;
}
