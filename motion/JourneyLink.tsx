"use client";
import Link from 'next/link';
import type {ComponentProps} from 'react';
import {beginJourney} from './journey';
export function JourneyLink({href,onNavigate,...props}:ComponentProps<typeof Link>){
  return <Link {...props} href={href} onNavigate={event=>{onNavigate?.(event);if(!onNavigate&&typeof href==='string')beginJourney(href);}}/>;
}
