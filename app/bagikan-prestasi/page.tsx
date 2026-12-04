import type { Metadata } from 'next';
import {PageHeading} from '@/components/ui';
import PublicForm from '@/achievement/PublicForm';
import styles from './prestasi.module.css';
export const metadata:Metadata={title:'Bagikan Prestasi — Jejakarsa',description:'Usulkan prestasi mahasiswa atau kirim rekap organisasi.'};
export default function BagikanPrestasiPage(){return <div data-jk-journey-ready="/bagikan-prestasi" className={`page-stack page-compact ${styles.page}`}><PageHeading title="Bagikan Prestasi" description="Kenalkan kami dengan pencapaian yang layak diapresiasi."/><PublicForm/></div>}
