import {AdminMonitoring} from '@/monitoring/AdminMonitoring';
export const dynamic='force-dynamic';export const runtime='nodejs';
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){const q=await searchParams;return <AdminMonitoring days={q.days==='30'?30:7} result={typeof q.result==='string'?q.result:undefined}/>;}
