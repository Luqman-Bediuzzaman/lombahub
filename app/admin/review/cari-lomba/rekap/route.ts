import { downloadRecap } from "@/lib/editorial/recap-download";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export async function GET(request:Request){return downloadRecap("opportunities",request);}
