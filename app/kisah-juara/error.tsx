'use client';
import {usePathname} from 'next/navigation';
export default function ContentError(){const path=usePathname();return <section className="panel" role="alert" data-jk-journey-ready={path}><h2>Informasi belum dapat dimuat</h2><p>Terjadi gangguan sementara. Coba muat ulang halaman.</p><button type="button" className="button button-secondary" onClick={()=>window.location.reload()}>Muat ulang</button></section>;}
