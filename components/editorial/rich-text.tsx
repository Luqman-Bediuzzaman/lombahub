"use client";
import { useRef, useState } from "react";
import { type Block } from "@/lib/editorial/model";
import { readStoryDom } from "@/lib/editorial/story-dom";
import { validateBody } from "@/lib/editorial/validate";
import { StoryBody } from "./story-body";

export function RichText({initial,onChange,onInvalid,upload}:{initial:Block[];onChange:(b:Block[])=>void;onInvalid:(message:string)=>void;upload:(f:File)=>Promise<string|undefined>}) {
  const editable=useRef<HTMLDivElement>(null), snapshot=useRef(initial), selection=useRef<Range|null>(null);
  const [error,setError]=useState("");
  function remember() {
    const s=window.getSelection();
    if (s?.rangeCount && editable.current?.contains(s.anchorNode)) selection.current=s.getRangeAt(0).cloneRange();
  }
  function focus() {
    const el=editable.current;if (!el)return;
    el.focus();const s=window.getSelection();
    if (s && selection.current && el.contains(selection.current.commonAncestorContainer)) {s.removeAllRanges();s.addRange(selection.current);}
  }
  function changed() {
    if(editable.current) {
      try { const body=validateBody(readStoryDom(editable.current)); onChange(body); setError("");onInvalid(""); }
      catch(e) {const message=e instanceof Error?e.message:"Format naskah tidak valid.";setError(message);onInvalid(message);}
    }
    remember();
  }
  function command(cmd:string,arg?:string) {
    focus();
    const selected=window.getSelection();
    const anchor=selected?.anchorNode, end=selected?.focusNode;
    const inside=(node:Node|null|undefined)=>(node instanceof HTMLElement?node:node?.parentElement)?.closest("table,figure,aside");
    if (["formatBlock","insertUnorderedList","insertOrderedList"].includes(cmd) && (inside(anchor)||inside(end))) return;
    document.execCommand(cmd,false,arg);changed();
  }
  async function insertPhoto(f:File) {
    const src=await upload(f);if (!src)return;
    focus();
    const figure=document.createElement("figure"),img=document.createElement("img"),caption=document.createElement("figcaption");
    img.src=src;caption.textContent="Keterangan foto";figure.append(img,caption);
    const root=editable.current;if(!root)return;
    let anchor=window.getSelection()?.anchorNode;
    while(anchor?.parentNode && anchor.parentNode!==root) anchor=anchor.parentNode;
    if(anchor?.parentNode===root) root.insertBefore(figure,anchor.nextSibling);else root.append(figure);
    const p=document.createElement("p");p.append(document.createElement("br"));figure.after(p);
    const r=document.createRange();r.selectNodeContents(p);r.collapse(true);
    const sel=window.getSelection();sel?.removeAllRanges();sel?.addRange(r);changed();
  }
  return <div className="red-writing"><div className="red-toolbar" role="group" aria-label="Format tulisan">
    {([["Paragraf","formatBlock","p"],["Subjudul","formatBlock","h2"],["Subjudul kecil","formatBlock","h3"],["Tebal","bold"],["Miring","italic"],["Kutipan","formatBlock","blockquote"],["Poin","insertUnorderedList"],["Nomor","insertOrderedList"]] as const).map(([label,cmd,...args])=>
      <button type="button" key={label} onMouseDown={e=>e.preventDefault()} onClick={()=>command(cmd,args[0])}>{label}</button>)}
    <label className="red-file">Sisipkan foto<input type="file" accept="image/*" onChange={e=>{const f=e.target.files?.[0];if(f)void insertPhoto(f);e.target.value="";}}/></label>
    </div><div ref={editable} className="red-prose" aria-label="Isi wawancara" aria-multiline="true" role="textbox"
      contentEditable suppressContentEditableWarning onInput={changed} onBlur={remember} onKeyUp={remember} onMouseUp={remember}
      onDrop={e=>e.preventDefault()} onPaste={e=>{e.preventDefault();remember();command("insertText",e.clipboardData.getData("text/plain"));}}>
      <StoryBody structured body={snapshot.current}/>
    </div>{error && <p role="alert">{error} Simpan diblokir sampai format diperbaiki.</p>}</div>;
}
