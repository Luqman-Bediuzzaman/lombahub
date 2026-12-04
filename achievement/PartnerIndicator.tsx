'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {Icon} from '@/components/icons';
export default function PartnerIndicator(){const pathname=usePathname(),[name,setName]=useState('');useEffect(()=>{let active=true;const refresh=()=>{if(!document.cookie.split(';').some(x=>x.trim()==='jk_achievement_hint=1')){setName('');return;}fetch('/api/achievement/session',{cache:'no-store'}).then(r=>r.json()).then(d=>{if(active)setName(d.partner?.name||'');}).catch(()=>{if(active)setName('');});};refresh();window.addEventListener('jk-achievement-session',refresh);return()=>{active=false;window.removeEventListener('jk-achievement-session',refresh)};},[pathname]);return name?<Link href="/bagikan-prestasi" className="jk-achievement-partner-badge" title={`Mitra Jejakarsa · ${name}`} aria-label={`Mitra Jejakarsa: ${name}`}><Icon name="shield" size={14}/><span>Mitra</span></Link>:null;}
