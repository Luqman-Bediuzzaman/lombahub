"use client";

import { useId, useRef } from "react";
import type { Competition } from "@/lib/types";
import { Icon } from "./icons";
import { OpportunityAboutContent } from "./opportunity-detail-information";

export function OpportunityAboutSheet({ competition }: { competition: Competition }) {
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const id=useId();
  return <>
    <button ref={trigger} type="button" className="panel detail-about-trigger" aria-haspopup="dialog" aria-controls={`${id}-dialog`} onClick={()=>dialog.current?.showModal()}>
      <Icon name="book" size={20}/><span><strong>Tentang lomba</strong><small>Deskripsi{competition.theme?.trim()?", tema":""}{competition.prize?.trim()?" dan hadiah":""}</small></span><Icon name="chevronRight" size={18}/>
    </button>
    <dialog ref={dialog} id={`${id}-dialog`} className="detail-about-dialog" aria-labelledby={`${id}-title`} onClose={()=>trigger.current?.focus({preventScroll:true})} onClick={e=>{if(e.target===e.currentTarget) dialog.current?.close();}}>
      <div className="detail-about-surface">
        <header className="detail-about-header"><div><h2 id={`${id}-title`}>Tentang lomba</h2><p>{competition.title}</p></div><button type="button" className="detail-about-close" aria-label="Tutup tentang lomba" onClick={()=>dialog.current?.close()}><Icon name="close" size={20}/></button></header>
        <div className="detail-about-scroll" tabIndex={0} role="region" aria-label="Informasi lengkap lomba"><OpportunityAboutContent competition={competition}/></div>
      </div>
    </dialog>
  </>;
}
