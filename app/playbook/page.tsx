import Link from "next/link";
import { playbooks } from "@/lib/demo-data";
import { PageHeading } from "@/components/ui";

export default function PlaybookPage() {
  return <div className="page-stack page-compact playbook-page"><PageHeading title="Panduan"/>
    <div className="playbook-grid">{playbooks.map((item) => <Link href={`/playbook/${item.slug}`} key={item.slug} className={`playbook-card playbook-card-${item.accent}`}><div className="playbook-card-art"><div className="playbook-art-shape"><span>{item.coverLabel?.trim() || "Panduan lomba"}</span></div><div className="playbook-art-footer">Jejakarsa</div></div><div className="playbook-card-copy"><div className="playbook-card-meta"><span>{item.category}</span><span>{item.readTime}</span></div><h2>{item.title}</h2><p>{item.excerpt}</p></div></Link>)}</div>
  </div>;
}
