import type {ReactNode} from 'react';
import {pageMetadata} from '@/lib/seo';
import {publicCatalog} from '@/lib/editorial/opportunity-store';
export async function generateMetadata(){const c=await publicCatalog();return pageMetadata('/explore','Cari Lomba Mahasiswa — Jejakarsa','Temukan kompetisi mahasiswa berdasarkan bidang, jenjang, biaya, dan format pelaksanaan.',{index:c.mode==='live'});}
export default function Layout({children}:{children:ReactNode}){return children;}
