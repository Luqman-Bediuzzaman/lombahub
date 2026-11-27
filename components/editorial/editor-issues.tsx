import type { MouseEvent } from "react";

/** Redaksi only: issues refer to form sections, never to a different route. */
export const opportunitySections={sources:"Sumber",identity:"Informasi",rules:"Persyaratan",steps:"Persiapan",publication:"Publikasi"};
export const storySections={"story-cover":"Judul dan sampul","story-achievement":"Profil pencapaian","story-body":"Isi wawancara","story-credits":"Kredit","story-publication":"Publikasi"};

type Issue = {message:string;sections:readonly string[]};
function jumpToSection(event:MouseEvent<HTMLAnchorElement>) {
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  const target=document.getElementById(event.currentTarget.hash.slice(1));
  if(!target)return;
  event.preventDefault();
  target.focus({preventScroll:true});
  target.scrollIntoView({block:"start",behavior:"instant"});
}
export function EditorSectionNav({sections}:{sections:Record<string,string>}) {
  return <nav className="red-section-nav red-editor-nav" aria-label="Bagian editor">{Object.entries(sections).map(([id,label],i)=><a key={id} href={`#${id}`} onClick={jumpToSection}>{String(i+1).padStart(2,"0")} {label}</a>)}</nav>;
}
export function EditorIssueLinks({issue,sections}:{issue:Issue;sections:Record<string,string>}) {
  return <span className="red-issue-links">{issue.sections.map(id=>sections[id]&&<a key={id} href={`#${id}`} onClick={jumpToSection} aria-label={`Ke bagian ${sections[id]}: ${issue.message}`}>Ke {sections[id]} <span aria-hidden="true">→</span></a>)}</span>;
}
export function EditorIssueList({blocking,warnings=[],sections,clearMessage,id}:{blocking:readonly Issue[];warnings?:readonly Issue[];sections:Record<string,string>;clearMessage:string;id?:string}) {
  const group=(label:string,issues:readonly Issue[])=>issues.length>0&&<div><strong>{label} ({issues.length})</strong><ul className="red-issue-list">{issues.map((issue,i)=><li key={i}><span>{issue.message}</span><EditorIssueLinks issue={issue} sections={sections}/></li>)}</ul></div>;
  return <div className="red-publication-status red-editor-issues" id={id} tabIndex={id?-1:undefined}><h3>Pemeriksaan sebelum terbit</h3><div className="red-check-results">
    {group("Harus dilengkapi",blocking)}{group("Perlu perhatian",warnings)}
    {!blocking.length&&!warnings.length&&<p>{clearMessage}</p>}
  </div></div>;
}
