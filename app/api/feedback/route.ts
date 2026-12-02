import {feedbackGet,feedbackPost} from '@/questionnaire/api';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(){return feedbackGet();}
export async function POST(request:Request){return feedbackPost(request);}
