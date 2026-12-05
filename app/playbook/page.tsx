import {pageMetadata} from "@/lib/seo";
import { BrandMark } from "@/brand/BrandMark";
import Link from "next/link";
import { playbooks } from "@/lib/demo-data";
import { PageHeading } from "@/components/ui";

export const metadata=pageMetadata("/playbook","Panduan Mengikuti Lomba — Jejakarsa","Panduan memahami ketentuan dan mempersiapkan kompetisi mahasiswa.");
export default function PlaybookPage() {
  return <div data-jk-journey-ready="/playbook" className="page-stack page-compact playbook-page"><PageHeading title="Panduan"/>
    <section className="playbook-intro panel-dark"><div className="playbook-intro-copy"><h2>Persiapan<br/><em>mengikuti lomba</em></h2></div><div className="playbook-intro-stamp" aria-hidden="true">Jejakarsa<span><BrandMark/></span></div></section>
    <div className="playbook-grid">{playbooks.map((item) => <Link href={`/playbook/${item.slug}`} key={item.slug} className={`playbook-card playbook-card-${item.accent}`}><div className="playbook-card-art"><div className="playbook-art-shape"><span>{item.coverLabel?.trim() || "Panduan lomba"}</span></div><div className="playbook-art-footer">Jejakarsa</div></div><div className="playbook-card-copy"><div className="playbook-card-meta"><span>{item.category}</span><span>{item.readTime}</span></div><h2>{item.title}</h2><p>{item.excerpt}</p></div></Link>)}</div>
  </div>;
}
