// Presentation only. No storage, network, router, state or global event listener.
const scheduled = new WeakMap<Element, number>();
const confirmationFrames = new WeakMap<Element, number>();
const playing = new WeakMap<Element, Animation>();
export function allowsMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: no-preference)").matches && !document.hidden;
}
function play(node: Element | null, frames: Keyframe[], duration: number, delay = 0) {
  if (!node?.isConnected || !allowsMotion() || typeof node.animate !== "function") return;
  try {
    playing.get(node)?.cancel();
    const animation = node.animate(frames, {duration, delay, easing:"cubic-bezier(.22,1,.36,1)", fill:"none"});
    playing.set(node, animation);
    animation.onfinish = animation.oncancel = () => { if (playing.get(node) === animation) playing.delete(node); };
  } catch { /* Motion must never block the action. */ }
}
export function resultCue(root: Element | null | undefined, mode: "count" | "results") {
  if (!root || !allowsMotion() || typeof requestAnimationFrame !== "function") return;
  const prior = scheduled.get(root);
  if (prior !== undefined) cancelAnimationFrame(prior);
  scheduled.set(root, requestAnimationFrame(() => {
    scheduled.delete(root);
    if (!root.isConnected || !allowsMotion()) return;
    play(root.querySelector(".result-count strong"), [{opacity:.65,scale:".94"},{opacity:1,scale:"1"}], 220);
    if (mode === "results") {
      // Opacity only: no change to card positions, scroll anchors, hit targets or z-order after completion.
      const nodes = root.querySelectorAll(".explore-grid-tile, .opportunity-list > .opportunity-card, .kj-story-grid > .kj-card");
      Array.from(nodes).slice(0,6).forEach((node,i)=>play(node,[{opacity:.78},{opacity:1}],240,i*16));
    }
    play(root.querySelector(".empty-state-icon svg, .kj-empty > svg"),[{scale:".85"},{scale:"1"}],220);
  }));
}
export function resultChange(root: Element | null | undefined, target: EventTarget | null | undefined) {
  if (typeof Element === "undefined" || !(target instanceof Element)) return;
  if (target.matches("input")) resultCue(root,"count");
  else if (target.matches("select")) resultCue(root,"results");
}
export function resultClick(root: Element | null | undefined, target: EventTarget | null | undefined) {
  if (typeof Element !== "undefined" && target instanceof Element && target.closest("[data-motion-results]")) resultCue(root,"results");
}

// Read the committed aria-pressed state after the real React click. A failed,
// disabled or unchanged action never plays a success cue, including on touch.
export type MobileActionNotice = (kind:"save"|"compare", id:string, added:boolean) => void;
export function confirmationCue(target: EventTarget | null | undefined, notice?:MobileActionNotice) {
  if ((!notice && !allowsMotion()) || typeof Element === "undefined" || !(target instanceof Element)) return;
  const button = target.closest("button[data-motion-confirm][aria-pressed]");
  if (!button || button.hasAttribute("disabled")) return;
  const before = button.getAttribute("aria-pressed");
  const previous = confirmationFrames.get(button);
  if (previous !== undefined) cancelAnimationFrame(previous);
  confirmationFrames.set(button, requestAnimationFrame(() => {
    confirmationFrames.delete(button);
    if (!button.isConnected) return;
    if (!notice && !allowsMotion()) return;
    const after = button.getAttribute("aria-pressed");
    if (before === after || (after !== "true" && after !== "false")) return;
    const icon = button.querySelector(":scope > svg");
    const kind=button.getAttribute("data-motion-confirm");
    play(icon, after === "true" ? [{scale:".8",rotate:kind==="compare"?"-12deg":"0deg"},{scale:"1.18",rotate:"0deg",offset:.55},{scale:"1",rotate:"0deg"}] : [{scale:"1.1"},{scale:".87",offset:.5},{scale:"1"}], 300);
    if(kind==="save"||kind==="compare") {
      const id=button.getAttribute("data-motion-item");
      if(notice&&id&&window.matchMedia("(max-width: 900px)").matches) notice(kind,id,after==="true");
      actionJourney(button,kind,after==="true");
    }
  }));
}

// One transient receipt/folio at a time. State, navigation and monitoring are untouched.
let clearAction: (()=>void)|undefined;
export function clearConfirmationJourney(){clearAction?.();}
function actionJourney(button:Element,kind:"save"|"compare",added:boolean) {
  if(typeof document.createElement!=="function"||typeof button.getBoundingClientRect!=="function"||!allowsMotion())return;
  clearAction?.();
  const nodes:HTMLElement[]=[];const animations:Animation[]=[];
  let timer:number|undefined;
  const clear=()=>{if(timer!==undefined)window.clearTimeout(timer);for(const a of animations)a.cancel();for(const n of nodes)n.remove();if(clearAction===clear)clearAction=undefined;};
  clearAction=clear;
  try {
    const r=button.getBoundingClientRect(),w=window.innerWidth,h=window.innerHeight;
    if(r.width<=0||r.height<=0||r.bottom<=0||r.top>=h||r.right<=0||r.left>=w){clear();return;}
    const x=Math.max(20,Math.min(w-20,r.left+r.width/2)),y=Math.max(20,Math.min(h-20,r.top+r.height/2));
    const visible=(e:Element)=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return b.width>0&&b.height>0&&b.left>=0&&b.right<=w&&b.top>=0&&b.bottom<=h&&s.visibility==="visible"&&s.display!=="none"&&!e.closest(".mobile-sidebar:not(.open)");};
    const dest=Array.from(document.querySelectorAll(`[data-motion-destination="${kind}"]`)).find(visible)??Array.from(document.querySelectorAll("[data-motion-mobile-destination]")).find(visible);
    const token=document.createElement("span");token.className="jk-action-token";token.dataset.kind=kind;token.setAttribute("aria-hidden","true");token.style.left=`${x-18}px`;token.style.top=`${y-18}px`;
    // The transfer repeats the actual feature icon. Removal never creates a falling duplicate.
    token.innerHTML=kind==="save"?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M6 4.8A1.8 1.8 0 0 1 7.8 3h8.4A1.8 1.8 0 0 1 18 4.8V21l-6-3.7L6 21V4.8Z"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 3v18M5 7h14M7 7l-4 7h8L7 7Zm10 0-4 7h8l-4-7ZM5 21h14" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const receipt=document.createElement("span");receipt.className="jk-action-receipt";receipt.setAttribute("aria-hidden","true");receipt.textContent=added?(kind==="save"?"Masuk Tersimpan":"Masuk Bandingkan"):(kind==="save"?"Dikeluarkan dari Tersimpan":"Dikeluarkan dari Bandingkan");receipt.style.top=`${r.top>42?r.top-37:Math.min(h-34,r.bottom+5)}px`;receipt.style.left="12px";
    if(added){document.body.append(token);nodes.push(token);}
    document.body.append(receipt);nodes.push(receipt);const rw=receipt.getBoundingClientRect().width;receipt.style.left=`${Math.max(8,Math.min(w-rw-8,x-rw/2))}px`;
    if(typeof token.animate!=="function"){clear();return;}
    if(dest&&added){const b=dest.getBoundingClientRect(),dx=b.left+b.width/2-x,dy=b.top+b.height/2-y;
      animations.push(token.animate([{transform:"translate(0,0) scale(.62)",opacity:.4},{transform:`translate(${dx*.2}px,${dy*.14-24}px) scale(1.08)`,opacity:1,offset:.26},{transform:`translate(${dx}px,${dy}px) scale(.36)`,opacity:0}],{duration:580,easing:"cubic-bezier(.3,.65,.3,1)",fill:"forwards"}));
      play(dest.querySelector(".nav-count")??dest.querySelector("svg"),[{scale:"1"},{scale:"1.3",offset:.55},{scale:"1"}],260,450);
    } else if(added) {
      animations.push(token.animate([{transform:"scale(.65)",opacity:.3},{transform:"translateY(-20px) scale(1.05)",opacity:1,offset:.42},{transform:"translateY(-32px) scale(.78)",opacity:0}],{duration:460,easing:"cubic-bezier(.22,1,.36,1)",fill:"forwards"}));
    } else {
      // Local release: a thin ring opens outward and fades, no extra icon or downward travel.
      const release=document.createElement("span");release.className="jk-action-release";release.setAttribute("aria-hidden","true");release.style.left=`${x-18}px`;release.style.top=`${y-18}px`;document.body.append(release);nodes.push(release);
      animations.push(release.animate([{transform:"scale(.72)",opacity:.85},{transform:"scale(1.32)",opacity:0}],{duration:350,easing:"cubic-bezier(.22,1,.36,1)",fill:"forwards"}));
    }
    animations.push(receipt.animate([{opacity:0,transform:"translateY(4px)"},{opacity:1,transform:"translateY(0)",offset:.16},{opacity:1,transform:"translateY(0)",offset:.76},{opacity:0,transform:"translateY(-3px)"}],{duration:1050,fill:"forwards"}));
    timer=window.setTimeout(clear,1100);
  } catch {clear();}
}

// Only an explicit check that changes the same checklist from incomplete to complete
// may celebrate. A mounted, refreshed, empty or remotely changed checklist never does.
export function milestoneReached(before:number,after:number,total:number):boolean {
  return Number.isInteger(total)&&total>0&&Number.isInteger(before)&&before===total-1&&after===total;
}
export function checklistCompletionCue(root:Element|null, before:number,total:number) {
  if(!root||!allowsMotion()||!milestoneReached(before,total,total)||typeof requestAnimationFrame!=="function")return;
  const key=root.getAttribute("data-checklist-key");
  requestAnimationFrame(()=>{
    if(!root.isConnected||!allowsMotion()||key!==root.getAttribute("data-checklist-key")||Number(root.getAttribute("data-checklist-total"))!==total||!milestoneReached(before,Number(root.getAttribute("data-checklist-done")),total))return;
    const anchor=root.querySelector(".jk-checklist-milestone");
    if(!anchor||anchor.querySelector(".jk-milestone-burst")||typeof document.createElement!=="function")return;
    let burst:HTMLElement|undefined;
    try {
      burst=document.createElement("span");burst.className="jk-milestone-burst";burst.setAttribute("aria-hidden","true");
      for(let i=0;i<10;i++){const particle=document.createElement("i"),angle=(i/10)*Math.PI*2;particle.style.setProperty("--dx",`${Math.cos(angle)*(26+i%3*7)}px`);particle.style.setProperty("--dy",`${Math.sin(angle)*28}px`);particle.style.setProperty("--turn",`${i%2===0?105:-105}deg`);particle.style.setProperty("--lag",`${i*13}ms`);burst.append(particle);}
      anchor.append(burst);const node=burst;window.setTimeout(()=>node.remove(),1050);
    } catch {burst?.remove();}
  });
}
