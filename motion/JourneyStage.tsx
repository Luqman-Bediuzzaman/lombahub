"use client";
import {useEffect,useLayoutEffect,useRef} from 'react';
import {createJourney,journeySurface,JOURNEY_EVENT,chapters} from './journey';

export function JourneyStage({pathname,hydrated,refreshReady}:{pathname:string;hydrated:boolean;refreshReady:boolean}){
  const controller=useRef<ReturnType<typeof createJourney>|null>(null);
  const state=useRef({pathname,hydrated,refreshReady});
  const inspect=useRef<()=>void>(()=>{});
  useLayoutEffect(()=>{
    state.current={pathname,hydrated,refreshReady};
    controller.current?.commit(pathname);
    if(pathname.startsWith('/admin'))controller.current?.abort();
    inspect.current();
  },[pathname,hydrated,refreshReady]);
  useEffect(()=>{
    if(typeof window.matchMedia!=="function")return;
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    const surface=journeySurface(document);
    const c=createJourney({now:()=>performance.now(),later:(fn,ms)=>window.setTimeout(fn,ms),cancel:id=>window.clearTimeout(id)},surface,()=>!media.matches&&!document.hidden);
    controller.current=c;
    const main=document.querySelector('main.main-content');
    let first=0,second=0;
    const cancelFrames=()=>{cancelAnimationFrame(first);cancelAnimationFrame(second);first=second=0;};
    const ready=()=>{
      const {pathname,hydrated,refreshReady}=state.current;
      if(c.pendingPath()!==pathname||!hydrated||!refreshReady||!main)return false;
      // A cached/offscreen React tree or Suspense fallback must not count as ready.
      return Array.from(main.querySelectorAll<HTMLElement>('[data-jk-journey-ready]')).some(el=>el.dataset.jkJourneyReady===pathname&&el.getClientRects().length>0&&!el.closest('[hidden]'));
    };
    const check=()=>{
      if(c.pendingPath()!==state.current.pathname){cancelFrames();return;}
      if(!ready()){cancelFrames();c.setReady(state.current.pathname,false);return;}
      if(first||second)return;
      // Let committed content and existing layout/scroll restoration paint first.
      first=requestAnimationFrame(()=>{first=0;second=requestAnimationFrame(()=>{second=0;c.setReady(state.current.pathname,ready());});});
    };
    inspect.current=check;
    const observer=main&&typeof MutationObserver!=='undefined'?new MutationObserver(check):null;
    if(main)observer?.observe(main,{subtree:true,childList:true,attributes:true,attributeFilter:['data-jk-journey-ready','hidden','style']});
    const start=(event:Event)=>{const target=(event as CustomEvent<{path:string}>).detail;if(target&&Object.prototype.hasOwnProperty.call(chapters,target.path)&&!state.current.pathname.startsWith('/admin')){cancelFrames();c.start(target.path,chapters[target.path],state.current.pathname);}};
    // Preserve cancellation and non-intercepting behavior from Lembar Jejak.
    const abort=()=>{cancelFrames();c.abort();}; const visibility=()=>{if(document.hidden)abort();};
    window.addEventListener(JOURNEY_EVENT,start);window.addEventListener('pointerdown',abort,true);window.addEventListener('keydown',abort,true);window.addEventListener('popstate',abort);window.addEventListener('pagehide',abort);document.addEventListener('visibilitychange',visibility);media.addEventListener?.('change',abort);
    return()=>{window.removeEventListener(JOURNEY_EVENT,start);window.removeEventListener('pointerdown',abort,true);window.removeEventListener('keydown',abort,true);window.removeEventListener('popstate',abort);window.removeEventListener('pagehide',abort);document.removeEventListener('visibilitychange',visibility);media.removeEventListener?.('change',abort);observer?.disconnect();abort();surface.dispose();controller.current=null;inspect.current=()=>{};};
  },[]);
  return null;
}
