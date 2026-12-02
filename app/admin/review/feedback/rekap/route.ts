import {downloadFeedback} from '@/questionnaire/download';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function GET(req:Request){return downloadFeedback(req);}
