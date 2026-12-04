"use client";
import { useId, useState, type ReactNode } from "react";
import { Icon } from "./icons";

export function BriefStageDisclosure({count,children}:{count:number;children:ReactNode}) {
  const [open,setOpen]=useState(false);
  const id=useId();
  return <div className="detail-more-stages jk-stage-disclosure" data-open={open}>
    <div id={id} className="jk-stage-expand" inert={!open} aria-hidden={!open}><div className="jk-stage-clip">{children}</div></div>
    <button type="button" className="jk-stage-toggle" aria-controls={id} aria-expanded={open} onClick={()=>setOpen(value=>!value)}>{open?"Tutup":`Lihat ${count} tahap lainnya`} <Icon name="chevron" size={15}/></button>
  </div>;
}
