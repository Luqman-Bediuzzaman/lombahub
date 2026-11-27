import type { Block, Span } from "./model";

// Read only the article's supported structures, not arbitrary pasted HTML.
function inline(node: Node, bold = false, italic = false): Span[] {
  if (node.nodeType === Node.TEXT_NODE) return [{text: node.textContent || "", ...(bold && {bold}), ...(italic && {italic})}];
  if (!(node instanceof HTMLElement)) return [];
  const tag = node.tagName;
  if (tag === "BR") return [{text: "\n", ...(bold && {bold}), ...(italic && {italic})}];
  const weight = node.style.fontWeight;
  const b = weight ? weight === "bold" || weight === "bolder" || Number(weight) >= 600 : bold || tag === "STRONG" || tag === "B";
  const i = node.style.fontStyle ? node.style.fontStyle === "italic" || node.style.fontStyle === "oblique" : italic || tag === "EM" || tag === "I";
  const result: Span[] = [];
  for (const child of Array.from(node.childNodes)) {
    if (child instanceof HTMLElement && ["DIV", "P"].includes(child.tagName) && result.length && !result.at(-1)?.text.endsWith("\n")) result.push({text:"\n"});
    result.push(...inline(child,b,i));
  }
  return result;
}
function compact(spans: Span[]): Span[] {
  const result: Span[] = [];
  for (const s of spans) {
    if (!s.text) continue;
    const last = result.at(-1);
    if (last && !!last.bold === !!s.bold && !!last.italic === !!s.italic) last.text += s.text;
    else result.push({...s});
  }
  return result;
}
const read = (node: Node) => compact(inline(node));
const structural = "table,aside,hr,figure,ul,ol,h2,h3,blockquote";
export function readStoryDom(root: HTMLElement): Block[] {
  const blocks: Block[] = [];
  let text: Span[] = [];
  function flush() { if (text.length) blocks.push({kind:"p",spans:compact(text)}); text=[]; }
  function table(node: HTMLTableElement) {
    flush();
    if (node.querySelector("table") || Array.from(node.rows).some(row=>Array.from(row.cells).some(c=>c.colSpan!==1||c.rowSpan!==1))) throw new Error("Tabel bertingkat atau sel gabungan belum didukung.");
    blocks.push({kind:"table",rows:Array.from(node.rows).map(row=>Array.from(row.cells).map(read))});
  }
  function visit(node: Node) {
    if (!(node instanceof HTMLElement)) {text.push(...inline(node));return;}
    const tag=node.tagName.toLowerCase();
    if (tag==="table") {table(node as HTMLTableElement);return;}
    if (tag==="hr") {flush();blocks.push({kind:"divider"});return;}
    if (tag==="aside") {flush();blocks.push({kind:"highlight",spans:read(node)});return;}
    if (tag==="figure") {flush();const src=node.querySelector("img")?.getAttribute("src");if (!src) throw new Error("Foto artikel belum lengkap.");blocks.push({kind:"photo",src,caption:node.querySelector("figcaption")?.textContent||""});return;}
    if (tag==="ul"||tag==="ol") {
      flush();
      if (node.querySelector("ul,ol,table,figure")) throw new Error("Daftar bertingkat belum didukung. Gunakan daftar satu tingkat.");
      blocks.push({kind:tag,items:Array.from(node.children).map(read)});return;
    }
    if (tag==="div" && (node.querySelector("div,p,"+structural) || node.hasAttribute("data-story-table"))) {flush();node.childNodes.forEach(visit);flush();return;}
    if (["p","div","h2","h3","blockquote"].includes(tag)) {
      if(node.querySelector(structural)) throw new Error("Struktur artikel tidak dapat digabung ke dalam paragraf. Urungkan perubahan terakhir.");
      flush();blocks.push({kind:tag==="h2"||tag==="h3"?tag:tag==="blockquote"?"quote":"p",spans:read(node)});return;
    }
    if(node.querySelector(structural)) {flush();node.childNodes.forEach(visit);flush();return;}
    text.push(...inline(node));
  }
  root.childNodes.forEach(visit);flush();return blocks;
}
