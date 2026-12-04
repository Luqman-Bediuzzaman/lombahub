import type {Level} from './types';
export const educationFilterOptions=['Semua jenjang','SMA','D3','D4','S1','S2','Mahasiswa','Umum'];
const higher:Level[]=['D3','D4','S1','S2','Mahasiswa'];
// Discovery is intentionally broader than an eligibility verdict.
export function matchesEducationFilter(level:Level[],filter:string){if(filter==='Semua jenjang')return true;if(filter==='Mahasiswa')return level.some(l=>higher.includes(l));if(higher.includes(filter as Level)&&level.includes('Mahasiswa'))return true;return level.includes(filter as Level);}
