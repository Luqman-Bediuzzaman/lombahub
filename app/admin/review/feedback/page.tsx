import {AdminFeedback} from '@/questionnaire/AdminFeedback';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){const raw=await searchParams;const value=(k:string)=>typeof raw[k]==='string'?raw[k] as string:undefined;return <AdminFeedback query={{period:value('period'),result:value('result'),response:value('response'),page:value('page'),find:value('find')}}/>;}
