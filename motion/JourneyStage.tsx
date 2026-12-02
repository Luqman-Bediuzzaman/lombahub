"use client";
import {useEffect,useLayoutEffect,useRef} from 'react';
import {createJourney,journeySurface,JOURNEY_EVENT,chapters} from './journey';
export function JourneyStage({pathname}:{pathname:string}){
  const controller=useRef<ReturnType<typeof createJourney>|null>(null);
  const path=useRef(pathname);
  useLayoutEffect(()=>{path.current=pathname;controller.current?.commit(pathname);if(pathname.startsWith('/admin'))controller.current?.abort();},[pathname]);
  useEffect(()=>{
    if(typeof window.matchMedia!=="function")return;
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    const surface=journeySurface(document);
    const c=createJourney({now:()=>performance.now(),later:(fn,ms)=>window.setTimeout(fn,ms),cancel:id=>window.clearTimeout(id)},surface,()=>!media.matches&&!document.hidden);
    controller.current=c;
    const start=(event:Event)=>{const target=(event as CustomEvent<{path:string}>).detail;if(target&&Object.prototype.hasOwnProperty.call(chapters,target.path)&&!path.current.startsWith('/admin')) c.start(target.path,chapters[target.path],path.current);};
    // Any new user input immediately removes the decorative cover. No hidden hit target trap.
    const abort=()=>c.abort(); const visibility=()=>{if(document.hidden)abort();};
    window.addEventListener(JOURNEY_EVENT,start);window.addEventListener('pointerdown',abort,true);window.addEventListener('keydown',abort,true);window.addEventListener('popstate',abort);window.addEventListener('pagehide',abort);document.addEventListener('visibilitychange',visibility);media.addEventListener?.('change',abort);
    return()=>{window.removeEventListener(JOURNEY_EVENT,start);window.removeEventListener('pointerdown',abort,true);window.removeEventListener('keydown',abort,true);window.removeEventListener('popstate',abort);window.removeEventListener('pagehide',abort);document.removeEventListener('visibilitychange',visibility);media.removeEventListener?.('change',abort);c.abort();surface.dispose();controller.current=null;};
  },[]);
  return null;
}
